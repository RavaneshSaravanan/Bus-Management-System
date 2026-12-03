const Role = require('../models/Role');
const { DEFAULT_ROLE_PERMISSIONS, ALL_PERMISSION_KEYS } = require('../config/permissions');

/**
 * Ensure default system roles exist in the database with their base permissions.
 */
async function initDefaultRoles() {
  const defaultRoles = [
    {
      name: 'Super Admin',
      slug: 'SUPER_ADMIN',
      description: 'Unrestricted system-wide administrative control and configuration',
      permissions: ['*'],
      isBuiltIn: true,
      isActive: true,
    },
    {
      name: 'Operations Admin',
      slug: 'ADMIN',
      description: 'Management of transport buses, routes, shifts, reports and operational audits',
      permissions: DEFAULT_ROLE_PERMISSIONS.ADMIN,
      isBuiltIn: true,
      isActive: true,
    },
    {
      name: 'Gate Security',
      slug: 'SECURITY',
      description: 'Gate camera QR scanning, bus entry and exit movement verification',
      permissions: DEFAULT_ROLE_PERMISSIONS.SECURITY,
      isBuiltIn: true,
      isActive: true,
    },
  ];

  for (const r of defaultRoles) {
    const existing = await Role.findOne({ slug: r.slug });
    if (!existing) {
      await Role.create(r);
    }
  }
}

/**
 * Get permissions array for a given role slug
 */
async function getRolePermissions(roleSlug) {
  if (!roleSlug) return [];
  const upper = String(roleSlug).toUpperCase();
  if (upper === 'SUPER_ADMIN') return ['*'];

  const role = await Role.findOne({ slug: upper, isActive: true }).lean();
  if (role && Array.isArray(role.permissions)) {
    return role.permissions;
  }

  // Fallback to built-in constants if not found in DB
  return DEFAULT_ROLE_PERMISSIONS[upper] || [];
}

/**
 * Check if a user possesses a specific permission key
 */
function userHasPermission(user, permissionKey) {
  if (!user || user.isActive === false) return false;
  if (user.role === 'SUPER_ADMIN') return true;

  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  if (perms.includes('*')) return true;
  return perms.includes(permissionKey);
}

module.exports = {
  initDefaultRoles,
  getRolePermissions,
  userHasPermission,
};
