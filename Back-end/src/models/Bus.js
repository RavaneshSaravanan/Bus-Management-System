const mongoose = require('mongoose');

const busSchema = new mongoose.Schema(
  {
    regNo: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
    // normalised key (letters/digits only) so "TN 45 AB 1234" and "TN45AB1234" are the same bus
    regNoKey: { type: String, required: true, unique: true },
    name: { type: String, trim: true, maxlength: 120 },
    qrId: { type: String, required: true, unique: true },
    route: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', default: null },
    capacity: { type: Number, min: 1, max: 500, default: null },
    isActive: { type: Boolean, default: true, index: true },

    // Live state – only changed by the atomic gate logic (never by CRUD endpoints)
    currentStatus: { type: String, enum: ['IN', 'OUT'], default: 'OUT', index: true },
    lastScanAt: { type: Date, default: null },
    openInTxn: { type: mongoose.Schema.Types.ObjectId, default: null },
    lastTxn: { type: mongoose.Schema.Types.ObjectId, ref: 'BusTransaction', default: null },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

busSchema.statics.normalizeReg = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

busSchema.pre('validate', function (next) {
  if (this.regNo) {
    this.regNo = this.regNo.replace(/\s+/g, ' ').trim().toUpperCase();
    this.regNoKey = this.regNo.replace(/[^A-Z0-9]/g, '');
  }
  next();
});

module.exports = mongoose.model('Bus', busSchema);
