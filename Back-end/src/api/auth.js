const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validate');
const { authenticate, signToken } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again in 15 minutes.' },
});

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const username = v.str(req.body.username, 'Username', { max: 60 }).toLowerCase();
    const pwd = typeof req.body.password === 'string' ? req.body.password : '';
    const user = await User.findOne({ username }).select('+passwordHash');
    const ok = await bcrypt.compare(pwd, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) {
      await logActivity(req, 'LOGIN_FAILED', { meta: { username } });
      throw new ApiError(401, 'Invalid username or password');
    }
    if (!user.isActive) {
      await logActivity(req, 'LOGIN_BLOCKED', { actor: user, meta: { reason: 'inactive' } });
      throw new ApiError(403, 'This account has been deactivated. Contact the Super Admin.');
    }
    user.lastLoginAt = new Date();
    await user.save();
    await logActivity(req, 'LOGIN', { actor: user, entity: 'User', entityId: user._id });
    const { getRolePermissions } = require('../services/roleService');
    const permissions = await getRolePermissions(user.role);
    const userJson = user.toJSON();
    userJson.permissions = permissions;
    res.json({ token: signToken(user), user: userJson });
  })
);

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    await logActivity(req, 'LOGOUT', { entity: 'User', entityId: req.user._id });
    res.json({ message: 'Signed out' });
  })
);

router.post(
  '/change-password',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await bcrypt.compare(String(req.body.currentPassword || ''), user.passwordHash))) {
      throw new ApiError(400, 'Current password is incorrect');
    }
    v.password(req.body.newPassword);
    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    user.tokenVersion += 1; // invalidates every other session
    await user.save();
    await logActivity(req, 'PASSWORD_CHANGE', { entity: 'User', entityId: user._id });
    res.json({ token: signToken(user), message: 'Password changed' });
  })
);

module.exports = router;
