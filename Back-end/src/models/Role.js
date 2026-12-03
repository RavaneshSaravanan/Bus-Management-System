const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    slug: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 250, default: '' },
    permissions: [{ type: String, trim: true }],
    isBuiltIn: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

roleSchema.index({ isActive: 1 });

module.exports = mongoose.model('Role', roleSchema);
