const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getRolePermissions, userHasPermission } = require('../services/roleService');

const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new ApiError(401, 'Authentication required');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Session expired or invalid. Please sign in again.');
  }
  const user = await User.findById(payload.sub).populate('roleRef');
  if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
    throw new ApiError(401, 'Session expired or invalid. Please sign in again.');
  }

  // Load live permissions for this user
  const permissions = await getRolePermissions(user.role);
  
  // Attach user with permissions to request
  const userObj = user.toObject();
  userObj.permissions = permissions;
  req.user = userObj;
  next();
});

/**
 * Authorize middleware: checks if user has one of the specified roles OR possesses the specified permissions
 */
const authorize = (...rolesOrPermissions) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'Authentication required'));

  // Super Admin has complete access to everything
  if (req.user.role === 'SUPER_ADMIN') return next();

  const allowed = rolesOrPermissions.some((item) => {
    // Role match
    if (req.user.role === item) return true;
    // Permission match
    if (userHasPermission(req.user, item)) return true;
    return false;
  });

  if (!allowed) {
    return next(new ApiError(403, 'You do not have permission to perform this action'));
  }

  next();
};

/**
 * Explicit permission guard middleware
 */
const requirePermission = (...permissionKeys) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'Authentication required'));
  if (req.user.role === 'SUPER_ADMIN') return next();

  const hasAny = permissionKeys.some((p) => userHasPermission(req.user, p));
  if (!hasAny) {
    return next(new ApiError(403, `Permission denied: ${permissionKeys.join(' or ')} required`));
  }
  next();
};

const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role, tv: user.tokenVersion }, env.jwtSecret, { expiresIn: env.jwtExpires });

module.exports = { authenticate, authorize, requirePermission, signToken, userHasPermission };
