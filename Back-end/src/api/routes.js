const express = require('express');
const RouteModel = require('../models/Route');
const Bus = require('../models/Bus');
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
const snap = (r) => ({ name: r.name, code: r.code, distanceKm: r.distanceKm, isActive: r.isActive });

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = {};
    if (req.query.active === '1' || req.user.role === ROLES.SECURITY) q.isActive = true;
    res.json({ items: await RouteModel.find(q).sort({ name: 1 }).collation({ locale: 'en', numericOrdering: true }) });
  })
);

router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'routes.add'),
  asyncHandler(async (req, res) => {
    const r = await RouteModel.create({
      name: v.str(req.body.name, 'Route name', { max: 80 }),
      code: v.str(req.body.code, 'Route code', { max: 20 }),
      distanceKm: v.num(req.body.distanceKm, 'Distance (km)', { min: 0, max: 5000 }),
      isActive: req.body.isActive === undefined ? true : v.bool(req.body.isActive),
    });
    await logActivity(req, 'ROUTE_CREATE', { entity: 'Route', entityId: r._id, updated: snap(r) });
    res.status(201).json({ item: r });
  })
);

router.put(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'routes.edit'),
  asyncHandler(async (req, res) => {
    const r = await RouteModel.findById(v.objectId(req.params.id, 'Route id'));
    if (!r) throw new ApiError(404, 'Route not found');
    const before = snap(r);
    if (req.body.name !== undefined) r.name = v.str(req.body.name, 'Route name', { max: 80 });
    if (req.body.code !== undefined) r.code = v.str(req.body.code, 'Route code', { max: 20 });
    if (req.body.distanceKm !== undefined) r.distanceKm = v.num(req.body.distanceKm, 'Distance (km)', { min: 0, max: 5000 });
    if (req.body.isActive !== undefined) r.isActive = v.bool(req.body.isActive);
    await r.save();
    await logActivity(req, 'ROUTE_UPDATE', { entity: 'Route', entityId: r._id, previous: before, updated: snap(r) });
    res.json({ item: r });
  })
);

router.delete(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, 'routes.delete'),
  asyncHandler(async (req, res) => {
    const r = await RouteModel.findById(v.objectId(req.params.id, 'Route id'));
    if (!r) throw new ApiError(404, 'Route not found');
    const used = (await Bus.exists({ route: r._id })) || (await BusTransaction.exists({ $or: [{ route: r._id }, { tripRoute: r._id }] }));
    if (used) throw new ApiError(409, 'This route is used by buses or past transactions. Deactivate it instead of deleting.');
    await r.deleteOne();
    await logActivity(req, 'ROUTE_DELETE', { entity: 'Route', entityId: r._id, previous: snap(r) });
    res.json({ message: 'Route deleted' });
  })
);

module.exports = router;
