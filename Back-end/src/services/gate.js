const mongoose = require('mongoose');
const Bus = require('../models/Bus');
const BusTransaction = require('../models/BusTransaction');
const ApiError = require('../utils/ApiError');

/*
 * IN/OUT algorithm (race-safe, no multi-document transaction / replica set required)
 * ------------------------------------------------------------------------------
 * The Bus document is the single source of truth for the live state (currentStatus).
 * A scan is accepted by ONE atomic findOneAndUpdate whose filter contains:
 *    - the status the server expects (the opposite of the one being written)
 *    - the duplicate-scan window (lastScanAt must be older than the cut-off)
 * MongoDB applies a single-document update atomically, so if two phones scan the same bus
 * at the same instant only one update matches; the other receives a 409.
 * The immutable ledger row is written right after; if that write fails the bus state is rolled back.
 */

const summarize = (t) => ({
  id: t._id,
  busId: t.bus,
  busRegNo: t.busRegNo,
  type: t.type,
  timestamp: t.timestamp,
  routeName: t.routeName,
  shiftName: t.shiftName,
  headcount: t.headcount,
  userName: t.userName,
  source: t.source,
  isCorrection: t.isCorrection,
  correctionReason: t.correctionReason,
  originalStatus: t.originalStatus,
  tripCompleted: t.tripCompleted,
});

async function recordScan({ bus, route, shift, headcount, user, source, expectedType, settings }) {
  const now = new Date();
  const windowMs = (settings.duplicateScanWindowSeconds || 0) * 1000;
  const prevStatus = bus.currentStatus;
  const type = prevStatus === 'IN' ? 'OUT' : 'IN';

  if (expectedType && expectedType !== type) {
    throw new ApiError(409, `This bus status changed to ${prevStatus} since you scanned it. Scan again to continue.`, 'STATE_CHANGED');
  }
  if (windowMs > 0 && bus.lastScanAt && now - bus.lastScanAt < windowMs) {
    const wait = Math.ceil((windowMs - (now - bus.lastScanAt)) / 1000);
    throw new ApiError(409, `Duplicate scan blocked. This bus was just recorded. Try again in ${wait}s.`, 'DUPLICATE_SCAN');
  }

  const txnId = new mongoose.Types.ObjectId();
  const filter = { _id: bus._id, isActive: true, currentStatus: prevStatus };
  if (windowMs > 0) filter.lastScanAt = { $not: { $gt: new Date(now - windowMs) } };

  const set = { currentStatus: type, lastScanAt: now, lastTxn: txnId, openInTxn: type === 'IN' ? txnId : null };
  const before = await Bus.findOneAndUpdate(filter, { $set: set }, { new: false });
  if (!before) {
    throw new ApiError(409, 'Another scan for this bus was processed at the same moment. Please scan again.', 'CONCURRENT_SCAN');
  }

  const doc = {
    _id: txnId,
    bus: bus._id,
    busRegNo: bus.regNo,
    type,
    timestamp: now,
    route: route._id,
    routeName: route.name,
    shift: shift._id,
    shiftName: shift.name,
    headcount,
    user: user._id,
    userName: user.name,
    userRole: user.role,
    source,
  };

  if (type === 'OUT' && before.openInTxn) {
    const inTxn = await BusTransaction.findById(before.openInTxn).select('route').lean();
    doc.tripCompleted = true;
    doc.pairedIn = before.openInTxn;
    doc.tripRoute = inTxn?.route || route._id;
  }

  try {
    const txn = await BusTransaction.create(doc);
    return txn;
  } catch (e) {
    await Bus.updateOne(
      { _id: bus._id, lastTxn: txnId },
      { $set: { currentStatus: before.currentStatus, lastScanAt: before.lastScanAt, openInTxn: before.openInTxn, lastTxn: before.lastTxn } }
    );
    throw e;
  }
}

async function recordCorrection({ bus, newStatus, reason, route, shift, user }) {
  const prevStatus = bus.currentStatus;
  if (newStatus === prevStatus) throw new ApiError(400, `This bus is already marked ${prevStatus}.`);
  const now = new Date();
  const txnId = new mongoose.Types.ObjectId();

  const set = { currentStatus: newStatus, lastTxn: txnId, openInTxn: newStatus === 'IN' ? txnId : null };
  const before = await Bus.findOneAndUpdate({ _id: bus._id, currentStatus: prevStatus }, { $set: set }, { new: false });
  if (!before) throw new ApiError(409, 'Bus status changed while you were correcting it. Please reload and try again.', 'CONCURRENT_SCAN');

  const doc = {
    _id: txnId,
    bus: bus._id,
    busRegNo: bus.regNo,
    type: newStatus,
    timestamp: now,
    route: route?._id,
    routeName: route?.name,
    shift: shift?._id,
    shiftName: shift?.name,
    headcount: 0,
    user: user._id,
    userName: user.name,
    userRole: user.role,
    source: 'CORRECTION',
    isCorrection: true,
    originalStatus: prevStatus,
    correctionReason: reason,
  };
  if (newStatus === 'OUT' && before.openInTxn) {
    const inTxn = await BusTransaction.findById(before.openInTxn).select('route').lean();
    doc.tripCompleted = true;
    doc.pairedIn = before.openInTxn;
    doc.tripRoute = inTxn?.route || route?._id;
  }

  try {
    return await BusTransaction.create(doc);
  } catch (e) {
    await Bus.updateOne(
      { _id: bus._id, lastTxn: txnId },
      { $set: { currentStatus: before.currentStatus, lastScanAt: before.lastScanAt, openInTxn: before.openInTxn, lastTxn: before.lastTxn } }
    );
    throw e;
  }
}

module.exports = { recordScan, recordCorrection, summarize };
