const express = require('express');
const Shift = require('../models/Shift');
const BusTransaction = require('../models/BusTransaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validate');
const { ROLES } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();
router.use(authenticate);
const SA = authorize(ROLES.SUPER_ADMIN);
const snap = (s) => ({ name: s.name, startTime: s.startTime, endTime: s.endTime, isActive: s.isActive });

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = {};
    if (req.query.active === '1' || req.user.role === ROLES.SECURITY) q.isActive = true;
    res.json({ items: await Shift.find(q).sort({ startTime: 1, name: 1 }) });
  })
);

router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'shifts.add'),
  asyncHandler(async (req, res) => {
    const s = await Shift.create({
      name: v.str(req.body.name, 'Shift name', { max: 60 }),
      startTime: v.time(req.body.startTime, 'Start time'),
      endTime: v.time(req.body.endTime, 'End time'),
      isActive: req.body.isActive === undefined ? true : v.bool(req.body.isActive),
    });
    await logActivity(req, 'SHIFT_CREATE', { entity: 'Shift', entityId: s._id, updated: snap(s) });
    res.status(201).json({ item: s });
  })
);

router.put(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'shifts.edit'),
  asyncHandler(async (req, res) => {
    const s = await Shift.findById(v.objectId(req.params.id, 'Shift id'));
    if (!s) throw new ApiError(404, 'Shift not found');
    const before = snap(s);
    if (req.body.name !== undefined) s.name = v.str(req.body.name, 'Shift name', { max: 60 });
    if (req.body.startTime !== undefined) s.startTime = v.time(req.body.startTime, 'Start time');
    if (req.body.endTime !== undefined) s.endTime = v.time(req.body.endTime, 'End time');
    if (req.body.isActive !== undefined) s.isActive = v.bool(req.body.isActive);
    await s.save();
    await logActivity(req, 'SHIFT_UPDATE', { entity: 'Shift', entityId: s._id, previous: before, updated: snap(s) });
    res.json({ item: s });
  })
);

router.delete(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, 'shifts.delete'),
  asyncHandler(async (req, res) => {
    const s = await Shift.findById(v.objectId(req.params.id, 'Shift id'));
    if (!s) throw new ApiError(404, 'Shift not found');
    if (await BusTransaction.exists({ shift: s._id })) throw new ApiError(409, 'This shift is used by past transactions. Deactivate it instead of deleting.');
    await s.deleteOne();
    await logActivity(req, 'SHIFT_DELETE', { entity: 'Shift', entityId: s._id, previous: snap(s) });
    res.json({ message: 'Shift deleted' });
  })
);

module.exports = router;
