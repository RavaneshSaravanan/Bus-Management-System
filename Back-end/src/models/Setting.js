const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'app', unique: true },
    appName: { type: String, default: 'TRANSPORT MANAGEMENT SYSTEM', maxlength: 60 },
    primaryColor: { type: String, default: '#7c3aed' },
    secondaryColor: { type: String, default: '#f5f3ff' },
    logoFile: { type: String, default: null },
    timezone: { type: String, default: 'Asia/Kolkata' },
    duplicateScanWindowSeconds: { type: Number, default: 30, min: 0, max: 3600 },
    securityCanCorrect: { type: Boolean, default: true },
    maxHeadcount: { type: Number, default: 200, min: 1, max: 1000 },
    // which transactions are summed for "headcount": ALL | IN | OUT
    headcountBasis: { type: String, enum: ['ALL', 'IN', 'OUT'], default: 'ALL' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

settingSchema.statics.get = async function () {
  return this.findOneAndUpdate({ key: 'app' }, { $setOnInsert: { key: 'app' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
};

module.exports = mongoose.model('Setting', settingSchema);
