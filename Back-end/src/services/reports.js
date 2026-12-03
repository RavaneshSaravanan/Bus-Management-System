const mongoose = require('mongoose');
const { DateTime } = require('luxon');
const Bus = require('../models/Bus');
const RouteModel = require('../models/Route');
const Shift = require('../models/Shift');
const User = require('../models/User');
const BusTransaction = require('../models/BusTransaction');
const ApiError = require('../utils/ApiError');
const { fmt, dayKey, monthKey, duration, now } = require('../utils/time');
const { routeMap, buildMatch, newAcc, addTxn, round, loadTxns } = require('./stats');

const REPORT_TYPES = {
  'shift-wise-movement': 'Shift-wise Bus Movement Report',
  capacity: 'Bus Capacity Report',
  daily: 'Daily Bus Movement Report',
  monthly: 'Monthly Bus Movement Report',
  'bus-history': 'Bus-wise History Report',
  'route-wise': 'Route-wise Report',
  'shift-wise': 'Shift-wise Report',
  headcount: 'Headcount Report',
  kilometres: 'Total Kilometres Report',
  inside: 'Current Inside Buses Report',
};

const col = (key, label, align) => ({ key, label, align });
const MOVE_NOTE = [
  { label: 'Movements', value: 'every real gate scan (IN or OUT)' },
  { label: 'Completed trips', value: 'one IN -> OUT cycle, counted once' },
  { label: 'Est. route KM', value: 'route distance x completed trips' },
];

async function filterText(q, from, to) {
  const parts = [`Period: ${from} to ${to}`];
  const [bus, route, shift] = await Promise.all([
    q.busId ? Bus.findById(q.busId).select('regNo').lean().catch(() => null) : null,
    q.routeId ? RouteModel.findById(q.routeId).select('name').lean().catch(() => null) : null,
    q.shiftId ? Shift.findById(q.shiftId).select('name').lean().catch(() => null) : null,
  ]);
  if (bus) parts.push(`Bus: ${bus.regNo}`);
  if (route) parts.push(`Route: ${route.name}`);
  if (shift) parts.push(`Shift: ${shift.name}`);
  if (q.status === 'IN' || q.status === 'OUT') parts.push(`Movement: ${q.status}`);
  return parts.join('  |  ');
}

async function buildReport(type, query, settings, { maxRows = 5000 } = {}) {
  if (!REPORT_TYPES[type]) throw new ApiError(404, 'Unknown report type');
  const tz = settings.timezone || 'Asia/Kolkata';
  const basis = settings.headcountBasis;
  const today = now(tz);
  const defaults = type === 'monthly' ? { from: today.minus({ months: 5 }).startOf('month') } : undefined;
  const { match, from, to } = buildMatch(query, tz, defaults);
  const rmap = await routeMap();
  const rows = [];
  let columns = [];
  let summary = [];
  let truncated = false;
  let customFilters = '';
  let selectedDateForFilename = '';

  /* =========================================================================
     1. SHIFT-WISE BUS MOVEMENT REPORT (NEW CORE REPORT)
     ========================================================================= */
  if (type === 'shift-wise-movement') {
    let dtObj;
    if (query.date) {
      const s = String(query.date).trim();
      if (s.includes('-')) {
        const parts = s.split('-');
        if (parts[0].length === 4) {
          // YYYY-MM-DD
          dtObj = DateTime.fromISO(s, { zone: tz });
        } else {
          // DD-MM-YYYY
          dtObj = DateTime.fromObject({ year: Number(parts[2]), month: Number(parts[1]), day: Number(parts[0]) }, { zone: tz });
        }
      } else {
        dtObj = DateTime.fromISO(s, { zone: tz });
      }
    }
    if (!dtObj || !dtObj.isValid) dtObj = now(tz);

    const formattedDate = dtObj.toFormat('dd-LL-yyyy');
    selectedDateForFilename = formattedDate;
    const dayStart = dtObj.startOf('day').toJSDate();
    const dayEnd = dtObj.endOf('day').toJSDate();

    // Parse shiftIds (string or array)
    let shiftIds = [];
    if (Array.isArray(query.shiftIds)) {
      shiftIds = query.shiftIds.map(String);
    } else if (typeof query.shiftIds === 'string' && query.shiftIds.trim()) {
      shiftIds = query.shiftIds.split(',').map((x) => x.trim()).filter(Boolean);
    } else if (query.shiftId) {
      shiftIds = [String(query.shiftId).trim()];
    }

    columns = [
      col('sno', 'S.No'),
      col('busNo', 'Bus No'),
      col('route', 'Route'),
      col('shift', 'Shift'),
      col('inTime', 'IN Time'),
      col('inHeadcount', 'IN Headcount', 'right'),
      col('outTime', 'OUT Time'),
      col('outHeadcount', 'OUT Headcount', 'right'),
    ];

    if (!shiftIds.length) {
      return {
        type,
        title: 'Shift-wise Bus Movement Report',
        filters: `Date: ${formattedDate}  |  No shifts selected`,
        columns,
        rows: [],
        summary: [{ label: 'Message', value: 'Please select at least one shift to view movement records.' }],
        notes: [],
        truncated: false,
        generatedAt: fmt(new Date(), tz),
        selectedDate: formattedDate,
        selectedShifts: [],
      };
    }

    const shiftObjectIds = shiftIds.filter((id) => mongoose.isValidObjectId(id)).map((id) => new mongoose.Types.ObjectId(id));
    const shiftsFound = await Shift.find({ _id: { $in: shiftObjectIds } }).lean();
    const shiftNames = shiftsFound.map((s) => s.name).join(', ');
    customFilters = `Date: ${formattedDate}  |  Shifts: ${shiftNames || 'None'}`;

    // Load matching transactions for the date and shifts
    const txns = await BusTransaction.find({
      timestamp: { $gte: dayStart, $lte: dayEnd },
      shift: { $in: shiftObjectIds },
      isCorrection: false,
    }).sort({ bus: 1, timestamp: 1 }).lean();

    // Group into bus movement cycles (IN -> OUT)
    const busMap = new Map();
    txns.forEach((t) => {
      const k = String(t.bus);
      if (!busMap.has(k)) busMap.set(k, []);
      busMap.get(k).push(t);
    });

    const movements = [];
    busMap.forEach((busTxns) => {
      let pendingIn = null;
      busTxns.forEach((t) => {
        if (t.type === 'IN') {
          if (pendingIn) {
            movements.push({
              busNo: pendingIn.busRegNo,
              route: pendingIn.routeName || '-',
              shift: pendingIn.shiftName || '-',
              inTime: fmt(pendingIn.timestamp, tz, 'HH:mm'),
              inHeadcount: Number(pendingIn.headcount ?? 0),
              outTime: '-',
              outHeadcount: '-',
              status: 'INSIDE',
              timeSort: pendingIn.timestamp,
            });
          }
          pendingIn = t;
        } else if (t.type === 'OUT') {
          if (pendingIn) {
            movements.push({
              busNo: t.busRegNo,
              route: t.routeName || pendingIn.routeName || '-',
              shift: t.shiftName || pendingIn.shiftName || '-',
              inTime: fmt(pendingIn.timestamp, tz, 'HH:mm'),
              inHeadcount: Number(pendingIn.headcount ?? 0),
              outTime: fmt(t.timestamp, tz, 'HH:mm'),
              outHeadcount: Number(t.headcount ?? 0),
              status: 'COMPLETED',
              timeSort: pendingIn.timestamp,
            });
            pendingIn = null;
          } else {
            // OUT without earlier IN on this date
            movements.push({
              busNo: t.busRegNo,
              route: t.routeName || '-',
              shift: t.shiftName || '-',
              inTime: '-',
              inHeadcount: '-',
              outTime: fmt(t.timestamp, tz, 'HH:mm'),
              outHeadcount: Number(t.headcount ?? 0),
              status: 'COMPLETED',
              timeSort: t.timestamp,
            });
          }
        }
      });
      if (pendingIn) {
        movements.push({
          busNo: pendingIn.busRegNo,
          route: pendingIn.routeName || '-',
          shift: pendingIn.shiftName || '-',
          inTime: fmt(pendingIn.timestamp, tz, 'HH:mm'),
          inHeadcount: Number(pendingIn.headcount ?? 0),
          outTime: '-',
          outHeadcount: '-',
          status: 'INSIDE',
          timeSort: pendingIn.timestamp,
        });
      }
    });

    movements.sort((a, b) => new Date(a.timeSort) - new Date(b.timeSort));

    movements.forEach((m, idx) => {
      rows.push({
        sno: idx + 1,
        busNo: m.busNo,
        route: m.route,
        shift: m.shift,
        inTime: m.inTime,
        inHeadcount: m.inHeadcount,
        outTime: m.outTime,
        outHeadcount: m.outHeadcount,
        status: m.status,
      });
    });

    const sumInHead = rows.reduce((acc, r) => acc + (typeof r.inHeadcount === 'number' ? r.inHeadcount : 0), 0);
    const sumOutHead = rows.reduce((acc, r) => acc + (typeof r.outHeadcount === 'number' ? r.outHeadcount : 0), 0);
    const insideCount = rows.filter((r) => r.status === 'INSIDE').length;

    summary = [
      { label: 'Date', value: formattedDate },
      { label: 'Selected Shifts', value: shiftNames || 'None' },
      { label: 'Total Movement Records', value: rows.length },
      { label: 'Total IN Headcount', value: sumInHead },
      { label: 'Total OUT Headcount', value: sumOutHead },
      { label: 'Buses Currently Inside', value: insideCount },
    ];
  }

  /* =========================================================================
     2. BUS CAPACITY REPORT (NEW CORE REPORT)
     ========================================================================= */
  if (type === 'capacity') {
    const busQuery = { isActive: true };
    if (query.busId) busQuery._id = query.busId;
    if (query.routeId) busQuery.route = query.routeId;

    const buses = await Bus.find(busQuery).populate('lastTxn').populate('route', 'name').sort({ regNo: 1 }).lean();

    columns = [
      col('sno', 'S.No'),
      col('busNo', 'Bus No'),
      col('capacity', 'Bus Capacity', 'right'),
      col('headcount', 'Current Headcount', 'right'),
      col('available', 'Available Capacity', 'right'),
      col('usedPct', 'Capacity Used %', 'right'),
      col('status', 'Status'),
    ];

    let totalCap = 0;
    let totalHead = 0;
    let totalAvail = 0;
    let totalOver = 0;
    let overCapacityBusesCount = 0;
    let unconfiguredCount = 0;

    const allRows = [];
    buses.forEach((b) => {
      const cap = b.capacity || null;
      const isInside = b.currentStatus === 'IN';
      const curHead = isInside ? (b.lastTxn && !b.lastTxn.isCorrection ? (b.lastTxn.headcount || 0) : 0) : 0;

      let avail = '-';
      let usedPct = '-';
      let status = 'Capacity Not Set';

      if (cap !== null && cap > 0) {
        totalCap += cap;
        totalHead += curHead;

        if (isInside) {
          avail = Math.max(0, cap - curHead);
          usedPct = `${Math.round((curHead / cap) * 100)}%`;
          if (curHead > cap) {
            status = 'Over Capacity';
            totalOver += (curHead - cap);
            overCapacityBusesCount += 1;
          } else if (curHead === cap) {
            status = 'Full';
          } else {
            status = 'Within Capacity';
          }
          totalAvail += avail;
        } else {
          avail = cap;
          usedPct = '0%';
          status = 'Within Capacity';
          totalAvail += cap;
        }
      } else {
        unconfiguredCount += 1;
      }

      allRows.push({
        busNo: b.regNo,
        capacity: cap ? cap : 'Capacity Not Set',
        headcount: curHead,
        available: avail,
        usedPct,
        status,
      });
    });

    // Optional capacityStatus filter
    const statusFilter = query.capacityStatus ? String(query.capacityStatus).trim() : '';
    const filteredRows = statusFilter ? allRows.filter((r) => r.status === statusFilter) : allRows;

    filteredRows.forEach((r, idx) => {
      rows.push({
        sno: idx + 1,
        ...r,
      });
    });

    const overallPct = totalCap > 0 ? `${Math.round((totalHead / totalCap) * 100)}%` : '0%';
    customFilters = `Snapshot of ${filteredRows.length} transport buses`;

    summary = [
      { label: 'Total Buses', value: buses.length },
      { label: 'Total Capacity', value: totalCap },
      { label: 'Capacity Used', value: totalHead },
      { label: 'Available Capacity', value: totalAvail },
      { label: 'Over Capacity Buses', value: overCapacityBusesCount },
      { label: 'Capacity Used %', value: overallPct },
    ];
    if (unconfiguredCount > 0) {
      summary.push({ label: 'Buses with Capacity Not Set', value: unconfiguredCount });
    }
  }

  /* =========================================================================
     3. DAILY & MONTHLY BUS MOVEMENT REPORTS
     ========================================================================= */
  if (type === 'daily' || type === 'monthly') {
    const keyFn = type === 'daily' ? dayKey : monthKey;
    const txns = await loadTxns(match);
    const groups = new Map();
    txns.forEach((t) => {
      const k = keyFn(t.timestamp, tz);
      if (!groups.has(k)) groups.set(k, newAcc());
      addTxn(groups.get(k), t, rmap, basis);
    });
    columns = [
      col('period', type === 'daily' ? 'Date' : 'Month'),
      col('INs', 'Bus IN', 'right'),
      col('OUTs', 'Bus OUT', 'right'),
      col('movements', 'Total Movements', 'right'),
      col('corrections', 'Manual Corrections', 'right'),
      col('trips', 'Completed Trips', 'right'),
      col('headcount', 'Headcount', 'right'),
      col('km', 'Est. Route KM', 'right'),
    ];
    [...groups.keys()].sort().forEach((k) => rows.push({ period: k, ...groups.get(k), km: round(groups.get(k).km) }));
    const tot = rows.reduce(
      (a, r) => ({
        INs: a.INs + r.INs,
        OUTs: a.OUTs + r.OUTs,
        movements: a.movements + r.movements,
        corrections: a.corrections + r.corrections,
        trips: a.trips + r.trips,
        headcount: a.headcount + r.headcount,
        km: a.km + r.km,
      }),
      newAcc()
    );
    summary = [
      { label: 'Total movements (IN + OUT)', value: tot.movements },
      { label: 'Completed trips', value: tot.trips },
      { label: 'Estimated route KM', value: round(tot.km) },
      { label: 'Total headcount', value: tot.headcount },
      { label: 'Manual corrections', value: tot.corrections },
    ];
  }

  /* =========================================================================
     4. BUS-WISE HISTORY REPORT (CLEANED: Removed Recorded By, Entry Type, Source, Type)
     ========================================================================= */
  if (type === 'bus-history') {
    const total = await BusTransaction.countDocuments(match);
    const limit = Math.min(total, maxRows);
    truncated = total > limit;
    const txns = await BusTransaction.find(match).sort({ timestamp: -1 }).limit(limit).lean();
    columns = [
      col('time', 'Time'),
      col('bus', 'Bus No'),
      col('movement', 'Movement'),
      col('route', 'Route'),
      col('shift', 'Shift'),
      col('headcount', 'Headcount', 'right'),
      col('note', 'Notes'),
    ];
    txns.forEach((t) =>
      rows.push({
        time: fmt(t.timestamp, tz, 'dd-LL-yyyy HH:mm'),
        bus: t.busRegNo,
        movement: t.type,
        route: t.routeName || '-',
        shift: t.shiftName || '-',
        headcount: t.isCorrection ? '-' : (t.headcount ?? 0),
        note: t.isCorrection ? `Corrected from ${t.originalStatus}. ${t.correctionReason || ''}` : '',
      })
    );
    summary = [{ label: 'Total Transactions', value: total }];
    if (truncated) summary.push({ label: 'Note', value: `Showing latest ${limit} rows. Narrow the date range to see all.` });
  }

  /* =========================================================================
     5. ROUTE-WISE & SHIFT-WISE REPORTS
     ========================================================================= */
  if (type === 'route-wise' || type === 'shift-wise') {
    const isRoute = type === 'route-wise';
    const txns = await loadTxns(match);
    const groups = new Map();
    const get = (id, name, extra) => {
      const k = String(id || 'none');
      if (!groups.has(k)) groups.set(k, { name: name || '-', ...extra, ...newAcc() });
      return groups.get(k);
    };
    txns.forEach((t) => {
      if (isRoute) {
        const r = rmap.get(String(t.route));
        const g = get(t.route, r?.name || t.routeName, { code: r?.code || '', distanceKm: r?.distanceKm ?? 0 });
        if (!t.isCorrection) addTxn(g, { ...t, tripCompleted: false }, rmap, basis);
        else g.corrections += 1;
        if (t.type === 'OUT' && t.tripCompleted) {
          const tr = rmap.get(String(t.tripRoute));
          const tg = get(t.tripRoute, tr?.name, { code: tr?.code || '', distanceKm: tr?.distanceKm ?? 0 });
          tg.trips += 1;
          tg.km += tr?.distanceKm || 0;
        }
      } else {
        const g = get(t.shift, t.shiftName, {});
        addTxn(g, t, rmap, basis);
      }
    });
    columns = isRoute
      ? [
          col('name', 'Route'),
          col('code', 'Code'),
          col('distanceKm', 'Distance (KM)', 'right'),
          col('INs', 'Bus IN', 'right'),
          col('OUTs', 'Bus OUT', 'right'),
          col('movements', 'Movements', 'right'),
          col('trips', 'Completed Trips', 'right'),
          col('headcount', 'Headcount', 'right'),
          col('km', 'Est. Route KM', 'right'),
        ]
      : [
          col('name', 'Shift'),
          col('INs', 'Bus IN', 'right'),
          col('OUTs', 'Bus OUT', 'right'),
          col('movements', 'Movements', 'right'),
          col('trips', 'Completed Trips', 'right'),
          col('headcount', 'Headcount', 'right'),
          col('km', 'Est. Route KM', 'right'),
        ];
    [...groups.values()].sort((a, b) => a.name.localeCompare(b.name)).forEach((g) => rows.push({ ...g, km: round(g.km) }));
    summary = [
      { label: 'Total movements', value: rows.reduce((s, r) => s + r.movements, 0) },
      { label: 'Completed trips', value: rows.reduce((s, r) => s + r.trips, 0) },
      { label: 'Estimated route KM', value: round(rows.reduce((s, r) => s + r.km, 0)) },
      { label: 'Total headcount', value: rows.reduce((s, r) => s + r.headcount, 0) },
    ];
  }

  /* =========================================================================
     6. HEADCOUNT REPORT
     ========================================================================= */
  if (type === 'headcount') {
    const txns = (await loadTxns({ ...match, isCorrection: false })).filter((t) => basis === 'ALL' || t.type === basis);
    const groups = new Map();
    txns.forEach((t) => {
      const date = dayKey(t.timestamp, tz);
      const k = `${date}|${t.routeName || '-'}|${t.shiftName || '-'}`;
      if (!groups.has(k)) groups.set(k, { date, route: t.routeName || '-', shift: t.shiftName || '-', movements: 0, headcount: 0 });
      const g = groups.get(k);
      g.movements += 1;
      g.headcount += t.headcount || 0;
    });
    columns = [
      col('date', 'Date'),
      col('route', 'Route'),
      col('shift', 'Shift'),
      col('movements', 'Movements', 'right'),
      col('headcount', 'Headcount', 'right'),
    ];
    [...groups.values()].sort((a, b) => a.date.localeCompare(b.date) || a.route.localeCompare(b.route)).forEach((g) => rows.push(g));
    const total = rows.reduce((s, r) => s + r.headcount, 0);
    const days = new Set(rows.map((r) => r.date)).size;
    summary = [
      { label: 'Total headcount', value: total },
      { label: 'Average per day', value: days ? round(total / days) : 0 },
      { label: 'Count basis', value: basis === 'ALL' ? 'IN and OUT' : `${basis} only` },
    ];
  }

  /* =========================================================================
     7. TOTAL KILOMETRES REPORT
     ========================================================================= */
  if (type === 'kilometres') {
    const txns = await loadTxns(match);
    const movements = txns.filter((t) => !t.isCorrection).length;
    const groups = new Map();
    txns.filter((t) => t.type === 'OUT' && t.tripCompleted).forEach((t) => {
      const r = rmap.get(String(t.tripRoute));
      const k = `${t.bus}|${t.tripRoute}`;
      if (!groups.has(k)) groups.set(k, { bus: t.busRegNo, route: r?.name || '-', distanceKm: r?.distanceKm ?? 0, trips: 0, km: 0 });
      const g = groups.get(k);
      g.trips += 1;
      g.km += r?.distanceKm || 0;
    });
    columns = [
      col('bus', 'Bus No'),
      col('route', 'Route'),
      col('distanceKm', 'Distance (KM)', 'right'),
      col('trips', 'Completed Trips', 'right'),
      col('km', 'Est. Route KM', 'right'),
    ];
    [...groups.values()].sort((a, b) => a.bus.localeCompare(b.bus)).forEach((g) => rows.push({ ...g, km: round(g.km) }));
    summary = [
      { label: 'Total movements', value: movements },
      { label: 'Completed trips', value: rows.reduce((s, r) => s + r.trips, 0) },
      { label: 'Estimated kilometres', value: round(rows.reduce((s, r) => s + r.km, 0)) },
    ];
  }

  /* =========================================================================
     8. CURRENT INSIDE BUSES REPORT (CLEANED: Removed Recorded By)
     ========================================================================= */
  if (type === 'inside') {
    const q = { isActive: true, currentStatus: 'IN' };
    if (query.busId) q._id = query.busId;
    const buses = await Bus.find(q).populate('lastTxn').sort({ regNo: 1 }).lean();
    columns = [
      col('bus', 'Bus No'),
      col('route', 'Route'),
      col('shift', 'Shift'),
      col('time', 'Time'),
      col('duration', 'Duration'),
      col('headcount', 'Headcount', 'right'),
    ];
    buses.forEach((b) => {
      const t = b.lastTxn || {};
      if (query.routeId && String(t.route) !== String(query.routeId)) return;
      if (query.shiftId && String(t.shift) !== String(query.shiftId)) return;
      rows.push({
        bus: b.regNo,
        route: t.routeName || '-',
        shift: t.shiftName || '-',
        time: fmt(t.timestamp, tz, 'dd-LL-yyyy HH:mm'),
        duration: t.timestamp ? duration(t.timestamp) : '-',
        headcount: t.isCorrection ? '-' : (t.headcount ?? 0),
      });
    });
    summary = [
      { label: 'Buses currently inside', value: rows.length },
      { label: 'Snapshot time', value: fmt(new Date(), tz) },
    ];
  }

  const needsNote = ['daily', 'monthly', 'route-wise', 'shift-wise', 'kilometres'].includes(type);
  return {
    type,
    title: REPORT_TYPES[type],
    filters: customFilters || (await filterText(query, from, to)),
    columns,
    rows,
    summary,
    notes: needsNote ? MOVE_NOTE : [],
    truncated,
    generatedAt: fmt(new Date(), tz),
    selectedDate: selectedDateForFilename,
  };
}

module.exports = { buildReport, REPORT_TYPES };
