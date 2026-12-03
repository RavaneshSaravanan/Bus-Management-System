const mongoose = require('mongoose');

const { Schema } = mongoose;

// Append-only ledger. Corrections are NEW rows (isCorrection = true); history is never overwritten.
const txnSchema = new Schema(
  {
    bus: { type: Schema.Types.ObjectId, ref: 'Bus', required: true },
    busRegNo: { type: String, required: true },
    type: { type: String, enum: ['IN', 'OUT'], required: true },
    timestamp: { type: Date, required: true, default: Date.now },

    route: { type: Schema.Types.ObjectId, ref: 'Route' },
    routeName: String,
    shift: { type: Schema.Types.ObjectId, ref: 'Shift' },
    shiftName: String,
    headcount: { type: Number, min: 0, default: 0 },

    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userName: String,
    userRole: String,

    source: { type: String, enum: ['QR', 'MANUAL_SEARCH', 'CORRECTION'], default: 'QR' },
    isCorrection: { type: Boolean, default: false },
    originalStatus: { type: String, enum: ['IN', 'OUT'] },
    correctionReason: String,

    // Set on the OUT row that closes an IN -> OUT cycle (a completed trip)
    tripCompleted: { type: Boolean, default: false },
    pairedIn: { type: Schema.Types.ObjectId },
    tripRoute: { type: Schema.Types.ObjectId, ref: 'Route' },
  },
  { versionKey: false }
);

txnSchema.index({ bus: 1, timestamp: -1 });
txnSchema.index({ timestamp: -1 });
txnSchema.index({ user: 1, timestamp: -1 });
txnSchema.index({ route: 1, timestamp: -1 });
txnSchema.index({ shift: 1, timestamp: -1 });

const blocked = () => {
  throw new Error('Bus transactions are append-only and cannot be modified or deleted.');
};
['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace', 'replaceOne', 'deleteOne', 'deleteMany'].forEach((op) =>
  txnSchema.pre(op, blocked)
);

module.exports = mongoose.model('BusTransaction', txnSchema);
