const express = require('express');
const Bus = require('../models/Bus');
const BusTransaction = require('../models/BusTransaction');
const Setting = require('../models/Setting');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { now, dayKey, hourKey, fmt } = require('../utils/time');
const { routeMap, newAcc, addTxn, round, loadTxns } = require('../services/stats');

const router = express.Router();
router.use(authenticate);

router.get(
  '/summary',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SECURITY),
  asyncHandler(async (req, res) => {
    const s = await Setting.get();
    const tz = s.timezone;
    const start = now(tz).startOf('day').toJSDate();
    const end = now(tz).endOf('day').toJSDate();
    const today = { timestamp: { $gte: start, $lte: end } };
    const [totalBuses, activeBuses, inside, todays, activeBusList] = await Promise.all([
      Bus.countDocuments(),
      Bus.countDocuments({ isActive: true }),
      Bus.countDocuments({ isActive: true, currentStatus: 'IN' }),
      loadTxns(today),
      Bus.find({ isActive: true }).populate('lastTxn').populate('route', 'name').lean(),
    ]);
    const rmap = await routeMap();
    const acc = todays.reduce((a, t) => addTxn(a, t, rmap, s.headcountBasis), newAcc());

    // Calculate Capacity Analytics
    let totalCapacity = 0;
    let unconfiguredCount = 0;
    let capacityUsed = 0;

    const insideBuses = [];
    activeBusList.forEach((b) => {
      if (b.capacity && b.capacity > 0) {
        totalCapacity += b.capacity;
      } else {
        unconfiguredCount += 1;
      }

      if (b.currentStatus === 'IN') {
        const hc = b.lastTxn && !b.lastTxn.isCorrection ? (b.lastTxn.headcount || 0) : 0;
        capacityUsed += hc;
        insideBuses.push({
          id: b._id,
          regNo: b.regNo,
          route: b.lastTxn?.routeName || b.route?.name || '-',
          shift: b.lastTxn?.shiftName || '-',
          capacity: b.capacity || null,
          headcount: hc,
          status: !b.capacity ? 'Capacity Not Set' : hc > b.capacity ? 'Over Capacity' : hc === b.capacity ? 'Full' : 'Within Capacity',
        });
      }
    });

    const availableCapacity = Math.max(0, totalCapacity - capacityUsed);
    const overCapacity = capacityUsed > totalCapacity ? capacityUsed - totalCapacity : 0;
    const capacityUsedPct = totalCapacity > 0 ? Math.round((capacityUsed / totalCapacity) * 100) : 0;
    const availableCapacityPct = totalCapacity > 0 ? Math.max(0, Math.round((availableCapacity / totalCapacity) * 100)) : 0;
    const overCapacityPct = totalCapacity > 0 && overCapacity > 0 ? Math.round((overCapacity / totalCapacity) * 100) : 0;

    res.json({
      totalBuses,
      activeBuses,
      inside,
      busesOut: Math.max(0, activeBuses - inside),
      enteredToday: acc.INs,
      exitedToday: acc.OUTs,
      headcountToday: acc.headcount,
      tripsToday: acc.trips,
      kmToday: round(acc.km),
      capacity: {
        totalCapacity,
        capacityUsed,
        availableCapacity,
        overCapacity,
        capacityUsedPct,
        availableCapacityPct,
        overCapacityPct,
        busesWithoutCapacity: unconfiguredCount,
        configuredBusesCount: activeBusList.length - unconfiguredCount,
        totalActiveBuses: activeBusList.length,
        insideBusesCount: insideBuses.length,
        isOverCapacity: capacityUsed > totalCapacity,
        insideBuses,
      },
      generatedAt: new Date(),
      timezone: tz,
    });
  })
);

router.get(
  '/capacity',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SECURITY),
  asyncHandler(async (req, res) => {
    const activeBusList = await Bus.find({ isActive: true }).populate('lastTxn').populate('route', 'name').lean();
    let totalCapacity = 0;
    let unconfiguredCount = 0;
    let capacityUsed = 0;

    const buses = activeBusList.map((b) => {
      const cap = b.capacity || null;
      if (cap && cap > 0) totalCapacity += cap;
      else unconfiguredCount += 1;

      const isInside = b.currentStatus === 'IN';
      const curHead = isInside ? (b.lastTxn && !b.lastTxn.isCorrection ? (b.lastTxn.headcount || 0) : 0) : 0;
      if (isInside) capacityUsed += curHead;

      return {
        id: b._id,
        regNo: b.regNo,
        route: b.lastTxn?.routeName || b.route?.name || '-',
        shift: b.lastTxn?.shiftName || '-',
        currentStatus: b.currentStatus,
        capacity: cap,
        headcount: curHead,
        availableCapacity: cap !== null ? (isInside ? Math.max(0, cap - curHead) : cap) : null,
        capacityUsedPct: cap !== null && isInside ? Math.round((curHead / cap) * 100) : isInside ? null : 0,
        status: cap === null ? 'Capacity Not Set' : curHead > cap ? 'Over Capacity' : curHead === cap ? 'Full' : 'Within Capacity',
      };
    });

    const availableCapacity = Math.max(0, totalCapacity - capacityUsed);
    const overCapacity = capacityUsed > totalCapacity ? capacityUsed - totalCapacity : 0;

    res.json({
      totalCapacity,
      capacityUsed,
      availableCapacity,
      overCapacity,
      capacityUsedPct: totalCapacity > 0 ? Math.round((capacityUsed / totalCapacity) * 100) : 0,
      availableCapacityPct: totalCapacity > 0 ? Math.max(0, Math.round((availableCapacity / totalCapacity) * 100)) : 0,
      overCapacityPct: totalCapacity > 0 && overCapacity > 0 ? Math.round((overCapacity / totalCapacity) * 100) : 0,
      busesWithoutCapacity: unconfiguredCount,
      configuredBusesCount: activeBusList.length - unconfiguredCount,
      totalActiveBuses: activeBusList.length,
      isOverCapacity: capacityUsed > totalCapacity,
      buses,
    });
  })
);

router.get(
  '/live',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SECURITY),
  asyncHandler(async (req, res) => {
    const q = { isActive: true };
    if (req.query.status === 'IN' || req.query.status === 'OUT') q.currentStatus = req.query.status;
    if (req.query.q) q.regNoKey = new RegExp(Bus.normalizeReg(String(req.query.q).slice(0, 30)).replace(/[^A-Z0-9]/g, ''), 'i');
    const buses = await Bus.find(q).populate('lastTxn').populate('route', 'name').sort({ currentStatus: -1, lastScanAt: -1, regNo: 1 }).limit(1000).lean();
    res.json({
      items: buses.map((b) => ({
        id: b._id,
        regNo: b.regNo,
        status: b.currentStatus,
        route: b.lastTxn?.routeName || b.route?.name || '-',
        shift: b.lastTxn?.shiftName || '-',
        lastAt: b.lastTxn?.timestamp || null,
        headcount: b.lastTxn ? (b.lastTxn.isCorrection ? null : b.lastTxn.headcount) : null,
        lastUser: b.lastTxn?.userName || null,
        corrected: !!b.lastTxn?.isCorrection,
      })),
    });
  })
);

router.get(
  '/analytics',
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const s = await Setting.get();
    const tz = s.timezone;
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
    const startDay = now(tz).minus({ days: days - 1 }).startOf('day');
    const txns = await loadTxns({ timestamp: { $gte: startDay.toJSDate() } });
    const rmap = await routeMap();
    const basis = s.headcountBasis;

    const dailyMap = new Map();
    for (let i = 0; i < days; i += 1) dailyMap.set(startDay.plus({ days: i }).toFormat('yyyy-LL-dd'), newAcc());
    const hourly = Array.from({ length: 24 }, (_, h) => ({ hour: String(h).padStart(2, '0'), IN: 0, OUT: 0 }));
    const todayKey = now(tz).toFormat('yyyy-LL-dd');
    const routes = new Map();
    const shifts = new Map();
    const rEntry = (id, name) => {
      const k = String(id || 'none');
      if (!routes.has(k)) routes.set(k, { route: name || '-', movements: 0, trips: 0, km: 0, headcount: 0 });
      return routes.get(k);
    };

    txns.forEach((t) => {
      const dk = dayKey(t.timestamp, tz);
      if (dailyMap.has(dk)) addTxn(dailyMap.get(dk), t, rmap, basis);
      if (!t.isCorrection) {
        if (dk === todayKey) hourly[Number(hourKey(t.timestamp, tz))][t.type] += 1;
        const re = rEntry(t.route, rmap.get(String(t.route))?.name || t.routeName);
        re.movements += 1;
        re.headcount += basis === 'ALL' || basis === t.type ? t.headcount || 0 : 0;
        const sk = String(t.shift);
        if (!shifts.has(sk)) shifts.set(sk, { shift: t.shiftName || '-', IN: 0, OUT: 0, movements: 0, headcount: 0 });
        const se = shifts.get(sk);
        se[t.type] += 1;
        se.movements += 1;
        se.headcount += basis === 'ALL' || basis === t.type ? t.headcount || 0 : 0;
      }
      if (t.type === 'OUT' && t.tripCompleted) {
        const tr = rmap.get(String(t.tripRoute));
        const re = rEntry(t.tripRoute, tr?.name);
        re.trips += 1;
        re.km += tr?.distanceKm || 0;
      }
    });

    const daily = [...dailyMap.entries()].map(([date, a]) => ({ date, IN: a.INs, OUT: a.OUTs, trips: a.trips, headcount: a.headcount, km: round(a.km) }));
    const monthlyAgg = await BusTransaction.aggregate([
      { $match: { isCorrection: false, timestamp: { $gte: now(tz).minus({ months: 5 }).startOf('month').toJSDate() } } },
      { $group: { _id: { m: { $dateToString: { format: '%Y-%m', date: '$timestamp', timezone: tz } }, t: '$type' }, c: { $sum: 1 } } },
    ]);
    const months = new Map();
    monthlyAgg.forEach(({ _id, c }) => {
      if (!months.has(_id.m)) months.set(_id.m, { month: _id.m, IN: 0, OUT: 0 });
      months.get(_id.m)[_id.t] = c;
    });
    const recent = txns.slice(-15).reverse().map((t) => ({
      id: t._id, bus: t.busRegNo, type: t.type, at: fmt(t.timestamp, tz, 'dd LLL, HH:mm'), user: t.userName, corrected: t.isCorrection, headcount: t.isCorrection ? null : t.headcount,
    }));
    res.json({
      hourly,
      daily,
      weekly: daily.slice(-7),
      movementTrend: daily.map((d) => ({ ...d, movements: d.IN + d.OUT })),
      monthly: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
      routeUsage: [...routes.values()].map((r) => ({ ...r, km: round(r.km) })).sort((a, b) => b.movements - a.movements),
      shiftUsage: [...shifts.values()].sort((a, b) => b.movements - a.movements),
      recent,
      days,
    });
  })
);

module.exports = router;
