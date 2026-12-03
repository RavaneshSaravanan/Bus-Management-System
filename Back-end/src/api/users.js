const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Role = require('../models/Role');
const BusTransaction = require('../models/BusTransaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validate');
const { ROLES, ROLE_LIST } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();
router.use(authenticate);

const snap = (u) => ({ name: u.name, username: u.username, email: u.email, role: u.role, isActive: u.isActive });

async function getValidRoleSlugs() {
  const customRoles = await Role.find({ isActive: true }).select('slug').lean();
  return new Set([...ROLE_LIST, ...customRoles.map((r) => r.slug)]);
}

router.get(
  '/',
  authorize(ROLES.SUPER_ADMIN, 'users.view'),
  asyncHandler(async (req, res) => {
    const q = {};
    if (req.user.role === ROLES.ADMIN) q.role = { $ne: ROLES.SUPER_ADMIN };
    if (req.query.role) q.role = String(req.query.role).toUpperCase();
    if (req.query.q) {
      const rx = new RegExp(v.escapeRegex(String(req.query.q).slice(0, 50)), 'i');
      q.$or = [{ name: rx }, { username: rx }];
    }
    const users = await User.find(q).sort({ role: 1, name: 1 });
    res.json({ items: users });
  })
);

router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN, 'users.add'),
  asyncHandler(async (req, res) => {
    const name = v.str(req.body.name, 'Name', { max: 100 });
    const username = v.str(req.body.username, 'Username', { min: 3, max: 40 }).toLowerCase();
    if (!/^[a-z0-9._-]+$/.test(username)) throw new ApiError(400, 'Username may contain letters, numbers, dot, dash and underscore only');

    const targetRole = String(req.body.role || '').toUpperCase();
    const validSlugs = await getValidRoleSlugs();
    if (!validSlugs.has(targetRole)) throw new ApiError(400, 'Invalid or inactive role');

    // Prevent non-superadmins from assigning SUPER_ADMIN
    if (targetRole === ROLES.SUPER_ADMIN && req.user.role !== ROLES.SUPER_ADMIN) {
      throw new ApiError(403, 'Only Super Admin can create Super Admin accounts');
    }

    v.password(req.body.password);
    const user = await User.create({
      name,
      username,
      email: v.str(req.body.email, 'Email', { required: false, max: 120 }),
      role: targetRole,
      passwordHash: await bcrypt.hash(req.body.password, 12),
    });
    await logActivity(req, 'USER_CREATE', { entity: 'User', entityId: user._id, updated: snap(user) });
    res.status(201).json({ user });
  })
);

router.put(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, 'users.edit'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(v.objectId(req.params.id, 'User id'));
    if (!user) throw new ApiError(404, 'User not found');
    const before = snap(user);
    const isSelf = String(user._id) === String(req.user._id);

    if (req.body.name !== undefined) user.name = v.str(req.body.name, 'Name', { max: 100 });
    if (req.body.email !== undefined) user.email = v.str(req.body.email, 'Email', { required: false, max: 120 }) || undefined;
    if (req.body.role !== undefined) {
      const targetRole = String(req.body.role).toUpperCase();
      const validSlugs = await getValidRoleSlugs();
      if (!validSlugs.has(targetRole)) throw new ApiError(400, 'Invalid or inactive role');
      if (targetRole === ROLES.SUPER_ADMIN && req.user.role !== ROLES.SUPER_ADMIN) {
        throw new ApiError(403, 'Only Super Admin can assign the Super Admin role');
      }
      if (isSelf && targetRole !== user.role) throw new ApiError(400, 'You cannot change your own role');
      user.role = targetRole;
    }
    if (req.body.isActive !== undefined) {
      const active = v.bool(req.body.isActive);
      if (isSelf && !active) throw new ApiError(400, 'You cannot deactivate your own account');
      user.isActive = active;
    }
    // never leave the system without an active Super Admin
    if (before.role === ROLES.SUPER_ADMIN && (user.role !== ROLES.SUPER_ADMIN || !user.isActive)) {
      const others = await User.countDocuments({ role: ROLES.SUPER_ADMIN, isActive: true, _id: { $ne: user._id } });
      if (!others) throw new ApiError(400, 'At least one active Super Admin is required');
    }
    if (user.isModified('role') || user.isModified('isActive')) user.tokenVersion += 1;
    await user.save();
    await logActivity(req, 'USER_UPDATE', { entity: 'User', entityId: user._id, previous: before, updated: snap(user) });
    res.json({ user });
  })
);

router.post(
  '/:id/reset-password',
  authorize(ROLES.SUPER_ADMIN, 'users.edit'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(v.objectId(req.params.id, 'User id'));
    if (!user) throw new ApiError(404, 'User not found');
    v.password(req.body.newPassword);
    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    user.tokenVersion += 1; // signs the user out everywhere
    await user.save();
    await logActivity(req, 'USER_PASSWORD_RESET', { entity: 'User', entityId: user._id, meta: { target: user.username } });
    res.json({ message: 'Password reset. The user has been signed out of all devices.' });
  })
);

router.delete(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, 'users.deactivate'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(v.objectId(req.params.id, 'User id'));
    if (!user) throw new ApiError(404, 'User not found');
    if (String(user._id) === String(req.user._id)) throw new ApiError(400, 'You cannot delete your own account');
    if (user.role === ROLES.SUPER_ADMIN) {
      const others = await User.countDocuments({ role: ROLES.SUPER_ADMIN, isActive: true, _id: { $ne: user._id } });
      if (!others) throw new ApiError(400, 'At least one active Super Admin is required');
    }
    const hasTxns = await BusTransaction.exists({ user: user._id });
    if (hasTxns) {
      // deactivate instead to preserve audit logs
      user.isActive = false;
      user.tokenVersion += 1;
      await user.save();
      await logActivity(req, 'USER_DEACTIVATE', { entity: 'User', entityId: user._id, meta: { reason: 'Has audit records' } });
      return res.json({ message: 'User has recorded gate transactions; account deactivated to preserve audit history.' });
    }
    await user.deleteOne();
    await logActivity(req, 'USER_DELETE', { entity: 'User', entityId: user._id, meta: { username: user.username } });
    res.json({ message: 'User deleted permanently' });
  })
);

module.exports = router;
