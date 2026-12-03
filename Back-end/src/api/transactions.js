const express = require('express');
const BusTransaction = require('../models/BusTransaction');
const Setting = require('../models/Setting');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { buildMatch } = require('../services/stats');
const { now } = require('../utils/time');

const router = express.Router();
router.use(authenticate, authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, 'transactions.view'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const s = await Setting.get();
    const { match } = buildMatch(req.query, s.timezone, { from: now(s.timezone).minus({ days: 6 }) });
    if (req.query.corrections === '1') match.isCorrection = true;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 25));
    const [items, total] = await Promise.all([
      BusTransaction.find(match).sort({ timestamp: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      BusTransaction.countDocuments(match),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) || 1, timezone: s.timezone });
  })
);

module.exports = router;
