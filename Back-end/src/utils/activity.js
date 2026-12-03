const ActivityLog = require('../models/ActivityLog');

const SENSITIVE = /pass|token|secret|hash/i;
const clean = (v) => {
  if (v === undefined || v === null) return v;
  if (v instanceof Date) return v;
  if (Array.isArray(v)) return v.map(clean);
  if (typeof v === 'object') {
    const plain = typeof v.toObject === 'function' ? v.toObject() : v;
    if (plain._bsontype) return String(plain);
    return Object.fromEntries(Object.entries(plain).filter(([k]) => !SENSITIVE.test(k)).map(([k, val]) => [k, clean(val)]));
  }
  return v;
};

// Never throws: an audit-log failure must not break the business operation.
async function logActivity(req, action, { entity, entityId, previous, updated, meta, actor } = {}) {
  try {
    const u = actor || req?.user;
    await ActivityLog.create({
      user: u?._id,
      userName: u?.name || meta?.username,
      userRole: u?.role,
      action,
      entity,
      entityId: entityId ? String(entityId) : undefined,
      previousValue: clean(previous),
      updatedValue: clean(updated),
      meta: clean(meta),
      ip: req?.ip,
      timestamp: new Date(),
    });
  } catch (e) {
    console.error('Activity log failed:', e.message);
  }
}

module.exports = { logActivity };
