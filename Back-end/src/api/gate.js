const express = require('express');
const Bus = require('../models/Bus');
const RouteModel = require('../models/Route');
const Shift = require('../models/Shift');
const BusTransaction = require('../models/BusTransaction');
const Setting = require('../models/Setting');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validate');
const { ROLES } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');
const { recordScan, recordCorrection, summarize } = require('../services/gate');

const router = express.Router();
router.use(authenticate, authorize(ROLES.SECURITY, ROLES.SUPER_ADMIN, 'scanner.access'));

const QR_PREFIX = 'BUSGATE:';

const busView = (b) => ({
  id: b._id,
  regNo: b.regNo,
  name: b.name,
  isActive: b.isActive,
  currentStatus: b.currentStatus,
  nextType: b.currentStatus === 'IN' ? 'OUT' : 'IN',
  lastScanAt: b.lastScanAt,
  route: b.route ? { id: b.route._id, name: b.route.name, code: b.route.code, distanceKm: b.route.distanceKm } : null,
});

router.get(
  '/options',
  asyncHandler(async (req, res) => {
    const [routes, shifts, s] = await Promise.all([
      RouteModel.find({ isActive: true }).sort({ name: 1 }),
      Shift.find({ isActive: true }).sort({ startTime: 1, name: 1 }),
      Setting.get(),
    ]);
    res.json({
      routes,
      shifts,
      settings: {
        maxHeadcount: s.maxHeadcount,
        securityCanCorrect: s.securityCanCorrect,
        duplicateScanWindowSeconds: s.duplicateScanWindowSeconds,
        timezone: s.timezone,
      },
    });
  })
);

router.get(
  '/lookup',
  asyncHandler(async (req, res) => {
    let code = v.str(req.query.code, 'QR code', { max: 100 });
    if (!code.startsWith(QR_PREFIX)) throw new ApiError(404, 'This is not a bus QR code from this system.', 'UNKNOWN_QR');
    code = code.slice(QR_PREFIX.length);
    const bus = await Bus.findOne({ qrId: code }).populate('route', 'name code distanceKm');
    if (!bus) throw new ApiError(404, 'Unknown QR code. The bus may have been removed or its QR regenerated.', 'UNKNOWN_QR');
    if (!bus.isActive) throw new ApiError(409, `Bus ${bus.regNo} is inactive and cannot be scanned.`, 'BUS_INACTIVE');
    res.json({ bus: busView(bus) });
  })
);

router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const key = Bus.normalizeReg(String(req.query.q || '').slice(0, 30));
    if (key.length < 2) return res.json({ items: [] });
    const buses = await Bus.find({ isActive: true, regNoKey: new RegExp(v.escapeRegex(key)) })
      .populate('route', 'name code distanceKm')
      .sort({ regNo: 1 })
      .limit(8);
    res.json({ items: buses.map(busView) });
  })
);

router.get(
  '/bus/:id',
  asyncHandler(async (req, res) => {
    const bus = await Bus.findById(v.objectId(req.params.id, 'Bus id')).populate('route', 'name code distanceKm');
    if (!bus || !bus.isActive) throw new ApiError(404, 'Bus not found or inactive');
    res.json({ bus: busView(bus) });
  })
);

router.post(
  '/record',
  asyncHandler(async (req, res) => {
    const settings = await Setting.get();
    const busId = v.objectId(req.body.busId, 'Bus');
    const routeId = v.objectId(req.body.routeId, 'Route');
    const shiftId = v.objectId(req.body.shiftId, 'Shift');
    const headcount = v.num(req.body.headcount, 'Headcount', { min: 0, max: settings.maxHeadcount, integer: true });
    const expectedType = ['IN', 'OUT'].includes(req.body.expectedType) ? req.body.expectedType : undefined;
    const source = req.body.source === 'MANUAL_SEARCH' ? 'MANUAL_SEARCH' : 'QR';

    const [bus, route, shift] = await Promise.all([Bus.findById(busId), RouteModel.findById(routeId), Shift.findById(shiftId)]);
    if (!bus) throw new ApiError(404, 'Bus not found');
    if (!bus.isActive) throw new ApiError(409, 'Bus is inactive');
    if (!route || !route.isActive) throw new ApiError(400, 'Selected route is not available');
    if (!shift || !shift.isActive) throw new ApiError(400, 'Selected shift is not available');

    const txn = await recordScan({ bus, route, shift, headcount, user: req.user, source, expectedType, settings });
    await logActivity(req, txn.type === 'IN' ? 'BUS_IN' : 'BUS_OUT', {
      entity: 'Bus',
      entityId: bus._id,
      updated: { bus: bus.regNo, type: txn.type, route: route.name, shift: shift.name, headcount, source },
    });
    res.status(201).json({ transaction: summarize(txn), timezone: settings.timezone });
  })
);

router.post(
  '/correct',
  asyncHandler(async (req, res) => {
    const settings = await Setting.get();
    if (req.user.role === ROLES.SECURITY && !settings.securityCanCorrect) {
      throw new ApiError(403, 'Manual corrections by Security users are currently disabled by the Super Admin.');
    }
    const bus = await Bus.findById(v.objectId(req.body.busId, 'Bus'));
    if (!bus) throw new ApiError(404, 'Bus not found');
    if (!['IN', 'OUT'].includes(req.body.newStatus)) throw new ApiError(400, 'New status must be IN or OUT');
    const reason = v.str(req.body.reason, 'Reason', { min: 5, max: 300 });
    const routeId = v.objectId(req.body.routeId, 'Route', false);
    const shiftId = v.objectId(req.body.shiftId, 'Shift', false);
    const [route, shift] = await Promise.all([
      RouteModel.findById(routeId || bus.route || null),
      shiftId ? Shift.findById(shiftId) : null,
    ]);

    const previous = bus.currentStatus;
    const txn = await recordCorrection({ bus, newStatus: req.body.newStatus, reason, route, shift, user: req.user });
    await logActivity(req, 'MANUAL_CORRECTION', {
      entity: 'Bus',
      entityId: bus._id,
      previous: { bus: bus.regNo, status: previous },
      updated: { bus: bus.regNo, status: txn.type },
      meta: { reason, transactionId: txn._id },
    });
    res.status(201).json({ transaction: summarize(txn), timezone: settings.timezone });
  })
);

router.get(
  '/recent',
  asyncHandler(async (req, res) => {
    const q = req.query.mine === '1' ? { user: req.user._id } : {};
    const items = await BusTransaction.find(q).sort({ timestamp: -1 }).limit(Math.min(Number(req.query.limit) || 20, 50)).lean();
    res.json({ items: items.map((t) => summarize({ ...t, bus: t.bus })) });
  })
);

module.exports = router;
