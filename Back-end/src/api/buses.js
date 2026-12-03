const express = require('express');
const crypto = require('crypto');
const QRCode = require('qrcode');
const archiver = require('archiver');
const Bus = require('../models/Bus');
const RouteModel = require('../models/Route');
const BusTransaction = require('../models/BusTransaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validate');
const { ROLES } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();
router.use(authenticate, authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'buses.view'));
const SA = authorize(ROLES.SUPER_ADMIN, 'buses.delete');

const QR_PREFIX = 'BUSGATE:';
const newQrId = () => crypto.randomBytes(12).toString('base64url');
const payload = (qrId) => QR_PREFIX + qrId;
const qrOpts = { errorCorrectionLevel: 'H', margin: 2, width: 600, color: { dark: '#1f1147', light: '#ffffff' } };
const snap = (b) => ({ regNo: b.regNo, name: b.name, route: b.route?._id || b.route, capacity: b.capacity, isActive: b.isActive });

async function routeOrNull(id) {
  const rid = v.objectId(id, 'Route', false);
  if (!rid) return null;
  const r = await RouteModel.findById(rid);
  if (!r) throw new ApiError(400, 'Selected route does not exist');
  return r._id;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = {};
    if (req.query.active === '1') q.isActive = true;
    if (req.query.active === '0') q.isActive = false;
    if (req.query.status === 'IN' || req.query.status === 'OUT') q.currentStatus = req.query.status;
    if (req.query.q) {
      const s = String(req.query.q).slice(0, 40);
      q.$or = [{ regNoKey: new RegExp(v.escapeRegex(Bus.normalizeReg(s)), 'i') }, { name: new RegExp(v.escapeRegex(s), 'i') }];
    }
    const items = await Bus.find(q).populate('route', 'name code distanceKm').sort({ regNo: 1 }).limit(2000);
    res.json({ items });
  })
);

router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'buses.add'),
  asyncHandler(async (req, res) => {
    const regNo = v.str(req.body.regNo, 'Registration number', { min: 4, max: 30 });
    const capacityVal = req.body.capacity !== undefined && req.body.capacity !== null && req.body.capacity !== ''
      ? v.num(req.body.capacity, 'Bus capacity', { min: 1, max: 500, integer: true })
      : null;
    const bus = await Bus.create({
      regNo,
      name: v.str(req.body.name, 'Bus name', { required: false, max: 120 }),
      route: await routeOrNull(req.body.routeId),
      capacity: capacityVal,
      isActive: req.body.isActive === undefined ? true : v.bool(req.body.isActive),
      qrId: newQrId(),
      createdBy: req.user._id,
    });
    await logActivity(req, 'BUS_CREATE', { entity: 'Bus', entityId: bus._id, updated: snap(bus) });
    await logActivity(req, 'QR_GENERATE', { entity: 'Bus', entityId: bus._id, meta: { regNo: bus.regNo, reason: 'initial' } });
    res.status(201).json({ item: await bus.populate('route', 'name code distanceKm') });
  })
);

// ---- QR endpoints (declared before '/:id') ----
router.post(
  '/qr/batch',
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.slice(0, 500).map((i) => v.objectId(i, 'Bus id')) : null;
    const buses = await Bus.find(ids ? { _id: { $in: ids } } : {}).sort({ regNo: 1 }).limit(500);
    const items = await Promise.all(
      buses.map(async (b) => ({ id: b._id, regNo: b.regNo, name: b.name, dataUrl: await QRCode.toDataURL(payload(b.qrId), qrOpts) }))
    );
    res.json({ items });
  })
);

router.post(
  '/qr/zip',
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body.ids) && req.body.ids.length ? req.body.ids.slice(0, 500).map((i) => v.objectId(i, 'Bus id')) : null;
    const buses = await Bus.find(ids ? { _id: { $in: ids } } : {}).sort({ regNo: 1 }).limit(500);
    if (!buses.length) throw new ApiError(404, 'No buses found');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="bus-qr-codes.zip"');
    const zip = archiver('zip', { zlib: { level: 6 } });
    zip.on('error', (e) => res.destroy(e));
    zip.pipe(res);
    for (const b of buses) {
      const buf = await QRCode.toBuffer(payload(b.qrId), qrOpts);
      zip.append(buf, { name: `${b.regNo.replace(/[^A-Z0-9]+/g, '_')}.png` });
    }
    await zip.finalize();
    await logActivity(req, 'QR_BULK_DOWNLOAD', { meta: { count: buses.length } });
  })
);

router.get(
  '/:id/qr',
  asyncHandler(async (req, res) => {
    const bus = await Bus.findById(v.objectId(req.params.id, 'Bus id'));
    if (!bus) throw new ApiError(404, 'Bus not found');
    res.json({ id: bus._id, regNo: bus.regNo, name: bus.name, code: payload(bus.qrId), dataUrl: await QRCode.toDataURL(payload(bus.qrId), qrOpts) });
  })
);

router.post(
  '/:id/regenerate-qr',
  SA,
  asyncHandler(async (req, res) => {
    const bus = await Bus.findById(v.objectId(req.params.id, 'Bus id'));
    if (!bus) throw new ApiError(404, 'Bus not found');
    bus.qrId = newQrId();
    await bus.save();
    await logActivity(req, 'QR_GENERATE', { entity: 'Bus', entityId: bus._id, meta: { regNo: bus.regNo, reason: 'regenerated (old QR no longer valid)' } });
    res.json({ id: bus._id, regNo: bus.regNo, dataUrl: await QRCode.toDataURL(payload(bus.qrId), qrOpts) });
  })
);

router.put(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'buses.edit'),
  asyncHandler(async (req, res) => {
    const bus = await Bus.findById(v.objectId(req.params.id, 'Bus id'));
    if (!bus) throw new ApiError(404, 'Bus not found');
    const before = snap(bus);
    if (req.body.regNo !== undefined) bus.regNo = v.str(req.body.regNo, 'Registration number', { min: 4, max: 30 });
    if (req.body.name !== undefined) bus.name = v.str(req.body.name, 'Bus name', { required: false, max: 120 }) || '';
    if (req.body.routeId !== undefined) bus.route = await routeOrNull(req.body.routeId);
    if (req.body.capacity !== undefined) {
      bus.capacity = (req.body.capacity === null || req.body.capacity === '')
        ? null
        : v.num(req.body.capacity, 'Bus capacity', { min: 1, max: 500, integer: true });
    }
    if (req.body.isActive !== undefined) bus.isActive = v.bool(req.body.isActive);
    await bus.save();
    await logActivity(req, 'BUS_UPDATE', { entity: 'Bus', entityId: bus._id, previous: before, updated: snap(bus) });
    res.json({ item: await bus.populate('route', 'name code distanceKm') });
  })
);

router.delete(
  '/:id',
  SA,
  asyncHandler(async (req, res) => {
    const bus = await Bus.findById(v.objectId(req.params.id, 'Bus id'));
    if (!bus) throw new ApiError(404, 'Bus not found');
    if (await BusTransaction.exists({ bus: bus._id })) {
      throw new ApiError(409, 'This bus has gate history. Deactivate it instead of deleting to preserve records.');
    }
    await bus.deleteOne();
    await logActivity(req, 'BUS_DELETE', { entity: 'Bus', entityId: bus._id, previous: snap(bus) });
    res.json({ message: 'Bus deleted' });
  })
);

module.exports = router;
