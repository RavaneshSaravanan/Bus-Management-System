const mongoose = require('mongoose');

const routeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    distanceKm: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ci = { locale: 'en', strength: 2 };
routeSchema.index({ name: 1 }, { unique: true, collation: ci });
routeSchema.index({ code: 1 }, { unique: true, collation: ci });

module.exports = mongoose.model('Route', routeSchema);
