const RouteModel = require('../models/Route');
const BusTransaction = require('../models/BusTransaction');
const mongoose = require('mongoose');
const { dayRange } = require('../utils/time');

async function routeMap() {
  const routes = await RouteModel.find().lean();
  const map = new Map();
  routes.forEach((r) => map.set(String(r._id), r));
  return map;
}

// Builds a Mongo filter for BusTransaction from request query params (dates in app timezone)
function buildMatch(query, tz, defaults) {
  const { start, end, from, to } = dayRange(query.from, query.to, tz, defaults);
  const m = { timestamp: { $gte: start, $lte: end } };
  const oid = (x) => (x && mongoose.isValidObjectId(x) ? new mongoose.Types.ObjectId(String(x)) : null);
  if (query.busId && oid(query.busId)) m.bus = oid(query.busId);
  if (query.routeId && oid(query.routeId)) m.route = oid(query.routeId);
  if (query.shiftId && oid(query.shiftId)) m.shift = oid(query.shiftId);
  if (query.userId && oid(query.userId)) m.user = oid(query.userId);
  if (query.status === 'IN' || query.status === 'OUT') m.type = query.status;
  return { match: m, from, to, start, end };
}

const newAcc = () => ({ INs: 0, OUTs: 0, movements: 0, corrections: 0, trips: 0, km: 0, headcount: 0 });

const countsHeadcount = (basis, type) => basis === 'ALL' || basis === type;

// Movements = real gate scans (IN + OUT). Trips = completed IN->OUT cycles, counted once on the OUT row.
// Headcount comes from scans only. Km = route distance x completed trips.
function addTxn(acc, t, rmap, basis) {
  if (t.isCorrection) acc.corrections += 1;
  else {
    if (t.type === 'IN') acc.INs += 1;
    else acc.OUTs += 1;
    acc.movements += 1;
    if (countsHeadcount(basis, t.type)) acc.headcount += t.headcount || 0;
  }
  if (t.type === 'OUT' && t.tripCompleted) {
    acc.trips += 1;
    acc.km += rmap.get(String(t.tripRoute))?.distanceKm || 0;
  }
  return acc;
}

const round = (n) => Math.round(n * 100) / 100;

async function loadTxns(match, limit = 200000) {
  return BusTransaction.find(match).sort({ timestamp: 1 }).limit(limit).lean();
}

module.exports = { routeMap, buildMatch, newAcc, addTxn, round, loadTxns };
