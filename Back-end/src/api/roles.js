const express = require('express');
const Role = require('../models/Role');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validate');
const { ROLES } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { PERMISSION_GROUPS, ALL_PERMISSION_KEYS } = require('../config/permissions');
const { logActivity } = require('../utils/activity');

const router = express.Router();
router.use(authenticate);

// Get available permissions catalog
router.get(
  '/permissions',
  authorize(ROLES.SUPER_ADMIN, 'roles.view'),
  (req, res) => {
    res.json({
      groups: PERMISSION_GROUPS,
      allKeys: ALL_PERMISSION_KEYS,
    });
  }
);

// List all roles with user assignment counts
router.get(
  '/',
  authorize(ROLES.SUPER_ADMIN, 'roles.view'),
  asyncHandler(async (req, res) => {
    const roles = await Role.find().sort({ isBuiltIn: -1, createdAt: 1 }).lean();

    // Aggregate user counts per role
    const userCounts = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(userCounts.map((u) => [String(u._id).toUpperCase(), u.count]));

    const items = roles.map((r) => ({
      ...r,
      userCount: countMap.get(r.slug) || 0,
    }));

    res.json({ items });
  })
);

// Get single role
router.get(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, 'roles.view'),
  asyncHandler(async (req, res) => {
    const role = await Role.findById(req.params.id).lean();
    if (!role) throw new ApiError(404, 'Role not found');
    res.json(role);
  })
);

// Create custom role (Super Admin only)
router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN, 'roles.add'),
  asyncHandler(async (req, res) => {
    const name = v.str(req.body.name, 'Role Name', { min: 2, max: 60 });
    const description = typeof req.body.description === 'string' ? req.body.description.trim().slice(0, 250) : '';

    // Generate clean slug
    let slug = (req.body.slug || name).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (!slug) slug = 'CUSTOM_ROLE';

    // Prevent duplicating built-in slugs or existing roles
    if (slug === 'SUPER_ADMIN') {
      throw new ApiError(400, 'Cannot create another Super Admin role');
    }

    const existing = await Role.findOne({ $or: [{ slug }, { name }] });
    if (existing) {
      throw new ApiError(409, `A role with name "${name}" or code "${slug}" already exists`);
    }

    // Filter permissions to valid permission keys only (no wildcard * allowed for custom roles)
    let permissions = [];
    if (Array.isArray(req.body.permissions)) {
      permissions = req.body.permissions.filter((p) => p !== '*' && ALL_PERMISSION_KEYS.includes(p));
    }

    const role = await Role.create({
      name,
      slug,
      description,
      permissions,
      isBuiltIn: false,
      isActive: req.body.isActive !== false,
      createdBy: req.user._id,
    });

    await logActivity(req, 'ROLE_CREATE', { entity: 'Role', entityId: role._id, meta: { slug, name, permissionsCount: permissions.length } });
    res.status(201).json(role);
  })
);

// Update role (Super Admin only)
router.put(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, 'roles.edit'),
  asyncHandler(async (req, res) => {
    const role = await Role.findById(req.params.id);
    if (!role) throw new ApiError(404, 'Role not found');

    if (role.isBuiltIn && role.slug === 'SUPER_ADMIN') {
      throw new ApiError(400, 'Super Admin role permissions are immutable');
    }

    const name = req.body.name ? v.str(req.body.name, 'Role Name', { min: 2, max: 60 }) : role.name;
    const description = typeof req.body.description === 'string' ? req.body.description.trim().slice(0, 250) : role.description;

    // Check duplicate name
    if (name !== role.name) {
      const duplicate = await Role.findOne({ name, _id: { $ne: role._id } });
      if (duplicate) throw new ApiError(409, `A role with name "${name}" already exists`);
    }

    // Sanitize permissions
    if (Array.isArray(req.body.permissions)) {
      role.permissions = req.body.permissions.filter((p) => p !== '*' && ALL_PERMISSION_KEYS.includes(p));
    }

    if (!role.isBuiltIn) {
      role.name = name;
      if (req.body.isActive !== undefined) role.isActive = !!req.body.isActive;
    }
    role.description = description;

    await role.save();
    await logActivity(req, 'ROLE_UPDATE', { entity: 'Role', entityId: role._id, meta: { slug: role.slug, name: role.name } });
    res.json(role);
  })
);

// Delete custom role (Super Admin only)
router.delete(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, 'roles.delete'),
  asyncHandler(async (req, res) => {
    const role = await Role.findById(req.params.id);
    if (!role) throw new ApiError(404, 'Role not found');

    if (role.isBuiltIn) {
      throw new ApiError(400, 'Built-in system roles cannot be deleted');
    }

    // Check if any users currently have this role
    const assignedUsers = await User.countDocuments({ role: role.slug });
    if (assignedUsers > 0) {
      throw new ApiError(400, `Cannot delete role "${role.name}" because it is currently assigned to ${assignedUsers} user(s). Reassign these users first.`);
    }

    await role.deleteOne();
    await logActivity(req, 'ROLE_DELETE', { entity: 'Role', entityId: role._id, meta: { slug: role.slug, name: role.name } });
    res.json({ message: `Role "${role.name}" removed successfully` });
  })
);

// Toggle active status
router.patch(
  '/:id/status',
  authorize(ROLES.SUPER_ADMIN, 'roles.edit'),
  asyncHandler(async (req, res) => {
    const role = await Role.findById(req.params.id);
    if (!role) throw new ApiError(404, 'Role not found');

    if (role.isBuiltIn && role.slug === 'SUPER_ADMIN') {
      throw new ApiError(400, 'Super Admin role cannot be deactivated');
    }

    role.isActive = !role.isActive;
    await role.save();
    await logActivity(req, 'ROLE_TOGGLE_STATUS', { entity: 'Role', entityId: role._id, meta: { slug: role.slug, isActive: role.isActive } });
    res.json(role);
  })
);

module.exports = router;
