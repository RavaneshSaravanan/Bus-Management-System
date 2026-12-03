/**
 * Enterprise Role-Based Permission Definitions
 * Organized by operational modules.
 */

const PERMISSION_GROUPS = [
  {
    module: 'Dashboard',
    label: 'Dashboard',
    permissions: [
      { key: 'dashboard.view', label: 'View Dashboard', desc: 'Access the operational dashboard and analytics' },
    ],
  },
  {
    module: 'QR Scanner',
    label: 'QR Scanner',
    permissions: [
      { key: 'scanner.access', label: 'Access Scanner', desc: 'Open gate scanner console and camera' },
      { key: 'scanner.record_in', label: 'Record Bus IN', desc: 'Authorize and record bus gate entry' },
      { key: 'scanner.record_out', label: 'Record Bus OUT', desc: 'Authorize and record bus gate departure' },
      { key: 'scanner.correct_status', label: 'Correct Bus Status', desc: 'Perform manual status correction' },
    ],
  },
  {
    module: 'Buses',
    label: 'Buses',
    permissions: [
      { key: 'buses.view', label: 'View Buses', desc: 'View bus registry and vehicle statuses' },
      { key: 'buses.add', label: 'Add Bus', desc: 'Register new transport bus' },
      { key: 'buses.edit', label: 'Edit Bus', desc: 'Update bus details, capacity and route' },
      { key: 'buses.delete', label: 'Delete Bus', desc: 'Permanently remove bus record' },
      { key: 'buses.generate_qr', label: 'Generate QR', desc: 'Generate and print QR gate passes' },
    ],
  },
  {
    module: 'Routes',
    label: 'Routes',
    permissions: [
      { key: 'routes.view', label: 'View Routes', desc: 'View transport corridors and stops' },
      { key: 'routes.add', label: 'Add Route', desc: 'Create new transport route' },
      { key: 'routes.edit', label: 'Edit Route', desc: 'Update route distance and stops' },
      { key: 'routes.delete', label: 'Delete Route', desc: 'Delete route record' },
    ],
  },
  {
    module: 'Shifts',
    label: 'Shifts',
    permissions: [
      { key: 'shifts.view', label: 'View Shifts', desc: 'View shift operating hours' },
      { key: 'shifts.add', label: 'Add Shift', desc: 'Create new operational shift' },
      { key: 'shifts.edit', label: 'Edit Shift', desc: 'Update shift windows and grace periods' },
      { key: 'shifts.delete', label: 'Delete Shift', desc: 'Delete shift schedule' },
    ],
  },
  {
    module: 'Transactions',
    label: 'Transactions',
    permissions: [
      { key: 'transactions.view', label: 'View Transactions', desc: 'View complete gate movement ledger' },
      { key: 'transactions.edit', label: 'Edit Transactions', desc: 'Modify transaction details' },
      { key: 'transactions.correct', label: 'Correct Transactions', desc: 'Apply audit status corrections' },
    ],
  },
  {
    module: 'Reports',
    label: 'Reports',
    permissions: [
      { key: 'reports.view', label: 'View Reports', desc: 'Generate and view movement reports' },
      { key: 'reports.download_excel', label: 'Download Excel', desc: 'Export verified report spreadsheets' },
      { key: 'reports.download_pdf', label: 'Download PDF', desc: 'Export printable PDF documents' },
    ],
  },
  {
    module: 'Users',
    label: 'Users',
    permissions: [
      { key: 'users.view', label: 'View Users', desc: 'View staff user accounts' },
      { key: 'users.add', label: 'Add User', desc: 'Create new user account' },
      { key: 'users.edit', label: 'Edit User', desc: 'Update user profile and reset password' },
      { key: 'users.deactivate', label: 'Deactivate User', desc: 'Toggle user active state' },
      { key: 'users.assign_roles', label: 'Assign Roles', desc: 'Assign roles to staff members' },
    ],
  },
  {
    module: 'Roles',
    label: 'Role Management',
    permissions: [
      { key: 'roles.view', label: 'View Roles', desc: 'View custom roles and permission configurations' },
      { key: 'roles.add', label: 'Add Role', desc: 'Create custom operational role' },
      { key: 'roles.edit', label: 'Edit Role', desc: 'Update role permissions and details' },
      { key: 'roles.delete', label: 'Delete Role', desc: 'Delete unused custom role' },
    ],
  },
  {
    module: 'Activity Logs',
    label: 'Activity Logs',
    permissions: [
      { key: 'logs.view', label: 'View Activity Logs', desc: 'Inspect security audit logs' },
    ],
  },
  {
    module: 'Settings',
    label: 'Settings',
    permissions: [
      { key: 'settings.view', label: 'View Settings', desc: 'View application configuration' },
      { key: 'settings.edit', label: 'Edit Settings', desc: 'Update system rules and parameters' },
      { key: 'settings.theme', label: 'Change Theme', desc: 'Customize company visual theme' },
      { key: 'settings.logo', label: 'Change Logo', desc: 'Upload company branding and logo' },
    ],
  },
];

// All permission keys as a flat list
const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.key));

// Default permissions for standard built-in roles
const DEFAULT_ROLE_PERMISSIONS = {
  SUPER_ADMIN: ['*'], // Wildcard - Super Admin has complete access
  ADMIN: [
    'dashboard.view',
    'buses.view', 'buses.add', 'buses.edit', 'buses.generate_qr',
    'routes.view', 'routes.add', 'routes.edit',
    'shifts.view', 'shifts.add', 'shifts.edit',
    'transactions.view', 'transactions.correct',
    'reports.view', 'reports.download_excel', 'reports.download_pdf',
    'users.view', 'users.add', 'users.edit', 'users.assign_roles',
    'roles.view',
    'logs.view',
  ],
  SECURITY: [
    'dashboard.view',
    'scanner.access',
    'scanner.record_in',
    'scanner.record_out',
    'scanner.correct_status',
  ],
};

module.exports = {
  PERMISSION_GROUPS,
  ALL_PERMISSION_KEYS,
  DEFAULT_ROLE_PERMISSIONS,
};
