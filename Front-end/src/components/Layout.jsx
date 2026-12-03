import { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  ScanLine, 
  Bus, 
  Route as RouteIcon, 
  Clock, 
  ArrowLeftRight, 
  FileText, 
  Users, 
  ScrollText, 
  Settings, 
  LogOut, 
  Menu, 
  KeyRound,
  ChevronLeft,
  ChevronRight,
  Shield,
  PanelLeftClose,
  PanelLeft
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { ROLE_LABEL, fmtDate, fmtTime } from '../utils/format';
import Modal from './Modal';
import { Field, RoleBadge } from './ui';
import api, { errMsg } from '../api';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'ADMIN', 'SECURITY'], permission: 'dashboard.view' },
  { to: '/scanner', label: 'QR Scanner', icon: ScanLine, roles: ['SUPER_ADMIN', 'SECURITY'], permission: 'scanner.access' },
  { to: '/reports', label: 'Reports', icon: FileText, roles: ['SUPER_ADMIN', 'ADMIN'], permission: 'reports.view' },
  { to: '/admin', label: 'Admin Console', icon: Shield, roles: ['SUPER_ADMIN', 'ADMIN'] },
];

const ADMIN_SUBROUTES = ['/buses', '/routes', '/shifts', '/transactions', '/users', '/logs', '/settings'];

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard Overview',
  '/scanner': 'Gate QR Scanner',
  '/reports': 'Reports & Analytics',
  '/admin': 'Admin Console',
  '/buses': 'Transport Buses',
  '/routes': 'Routes',
  '/shifts': 'Operational Shifts',
  '/transactions': 'Gate Movements',
  '/users': 'User Accounts',
  '/logs': 'Audit Logs',
  '/settings': 'System Settings',
};

function ChangePasswordModal({ onClose }) {
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (f.newPassword !== f.confirm) return toast.error('New passwords do not match');
    setBusy(true);
    try {
      const r = await api.post('/auth/change-password', { currentPassword: f.currentPassword, newPassword: f.newPassword });
      localStorage.setItem('token', r.data.token);
      toast.success('Password changed successfully');
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Change Account Password" onClose={onClose} small>
      <form onSubmit={submit}>
        <Field label="Current password" required>
          <input
            type="password"
            autoComplete="current-password"
            value={f.currentPassword}
            onChange={(e) => setF({ ...f, currentPassword: e.target.value })}
            required
          />
        </Field>
        <Field label="New password" hint="Min 8 characters with upper-case, lower-case and a number" required>
          <input
            type="password"
            autoComplete="new-password"
            value={f.newPassword}
            onChange={(e) => setF({ ...f, newPassword: e.target.value })}
            required
          />
        </Field>
        <Field label="Confirm new password" required>
          <input
            type="password"
            autoComplete="new-password"
            value={f.confirm}
            onChange={(e) => setF({ ...f, confirm: e.target.value })}
            required
          />
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [now, setNow] = useState(new Date());

  const location = useLocation();
  const navigate = useNavigate();

  // Real-time live digital clock
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const tz = settings?.timezone || 'Asia/Kolkata';
  const currentTimeStr = fmtTime(now, tz);
  const currentDateStr = fmtDate(now, tz);

  const filteredNav = NAV_ITEMS.filter((item) => {
    if (user.role === 'SUPER_ADMIN') return true;
    if (item.roles && item.roles.includes(user.role)) return true;
    if (item.permission) {
      const perms = Array.isArray(user.permissions) ? user.permissions : [];
      if (perms.includes('*') || perms.includes(item.permission)) return true;
    }
    if (item.to === '/admin' && user.permissions && user.permissions.length > 0) {
      return true;
    }
    return false;
  });

  const currentPageTitle = ROUTE_TITLES[location.pathname] || 'Bus Management';

  return (
    <div className="app">
      {/* SIDEBAR */}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Bus size={22} />
          </div>
          {!collapsed && (
            <div className="brand-text-wrap">
              <span className="brand-title">BUS MANAGEMENT</span>
              <span className="brand-subtitle">Smart Gate Tracker</span>
            </div>
          )}
        </div>

        <nav className="nav" onClick={() => setMobileOpen(false)}>
          {!collapsed && <div className="nav-section-title">Navigation</div>}
          {filteredNav.map(({ to, label, icon: Icon }) => {
            const isItemActive = location.pathname === to || (to === '/admin' && ADMIN_SUBROUTES.includes(location.pathname));
            return (
              <NavLink
                key={to}
                to={to}
                className={isItemActive ? 'active' : ''}
                title={collapsed ? label : undefined}
              >
                <Icon size={19} style={{ flexShrink: 0 }} />
                {!collapsed && <span>{label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar width"
          >
            {collapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
          </button>
          {!collapsed && (
            <span style={{ fontSize: 11, color: 'var(--text-light)', fontWeight: 600 }}>
              v2.0 • Secured
            </span>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      <div
        className={`overlay ${mobileOpen ? 'show' : ''}`}
        onClick={() => setMobileOpen(false)}
        role="button"
        tabIndex={-1}
        aria-label="Close drawer"
      />

      {/* MAIN CONTAINER */}
      <div className={`main ${collapsed ? 'sidebar-collapsed' : ''}`}>
        {/* TOPBAR */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation drawer"
            >
              <Menu size={22} />
            </button>

            <div className="breadcrumbs">
              <span className="breadcrumb-root">Home</span>
              <span className="breadcrumb-sep">/</span>
              {ADMIN_SUBROUTES.includes(location.pathname) && (
                <>
                  <NavLink to="/admin" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>
                    Admin Console
                  </NavLink>
                  <span className="breadcrumb-sep">/</span>
                </>
              )}
              <span className="breadcrumb-curr">{currentPageTitle}</span>
            </div>
          </div>

          <div className="topbar-right">
            {/* Live digital clock pill */}
            <div className="live-clock-pill">
              <span className="live-clock-dot" />
              <span>{currentDateStr}</span>
              <span style={{ opacity: 0.5 }}>|</span>
              <span style={{ fontWeight: 700 }}>{currentTimeStr}</span>
            </div>

            {/* Role Badge */}
            <RoleBadge role={user.role} />

            {/* User Profile Chip */}
            <div className="user-chip">
              <div className="avatar">
                {user.name ? user.name.slice(0, 1).toUpperCase() : 'U'}
              </div>
              <div className="user-meta">
                <div className="user-name">{user.name}</div>
                <small>@{user.username}</small>
              </div>
            </div>

            {/* Change Password Button */}
            <button
              type="button"
              className="icon-btn"
              title="Change Account Password"
              onClick={() => setShowPasswordModal(true)}
              aria-label="Change password"
            >
              <KeyRound size={18} />
            </button>

            {/* Logout Button */}
            <button
              type="button"
              className="icon-btn"
              title="Sign Out"
              onClick={logout}
              aria-label="Sign out"
              style={{ color: 'var(--red)' }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="content">
          <Outlet />
        </main>
      </div>

      {showPasswordModal && <ChangePasswordModal onClose={() => setShowPasswordModal(false)} />}
    </div>
  );
}
