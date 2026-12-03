const mongoose = require('mongoose');

const logSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: String,
    userRole: String,
    action: { type: String, required: true, index: true },
    entity: String,
    entityId: String,
    previousValue: mongoose.Schema.Types.Mixed,
    updatedValue: mongoose.Schema.Types.Mixed,
    meta: mongoose.Schema.Types.Mixed,
    ip: String,
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false }
);
logSchema.index({ userRole: 1, timestamp: -1 });
logSchema.index({ user: 1, timestamp: -1 });

module.exports = mongoose.model('ActivityLog', logSchema);
