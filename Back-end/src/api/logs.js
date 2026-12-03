const express = require('express');
const ActivityLog = require('../models/ActivityLog');
const Setting = require('../models/Setting');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validate');
const { ROLES, ROLE_LIST } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { dayRange, now } = require('../utils/time');

const router = express.Router();
router.use(authenticate, authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'logs.view'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const s = await Setting.get();
    const { start, end } = dayRange(req.query.from, req.query.to, s.timezone, { from: now(s.timezone).minus({ days: 6 }) });
    const q = { timestamp: { $gte: start, $lte: end } };
    if (req.query.action) q.action = String(req.query.action).slice(0, 40);
    if (req.query.userId) q.user = v.objectId(req.query.userId, 'User');
    if (ROLE_LIST.includes(req.query.role)) q.userRole = req.query.role;
    // Admins may only audit Security users' activity
    if (req.user.role === ROLES.ADMIN) q.userRole = ROLES.SECURITY;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 30));
    const [items, total, actions] = await Promise.all([
      ActivityLog.find(q).sort({ timestamp: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      ActivityLog.countDocuments(q),
      ActivityLog.distinct('action'),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) || 1, actions: actions.sort(), timezone: s.timezone });
  })
);

module.exports = router;
