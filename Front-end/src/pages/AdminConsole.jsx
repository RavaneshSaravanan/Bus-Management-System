import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Bus, 
  Route as RouteIcon, 
  Clock, 
  ArrowLeftRight, 
  Users, 
  Shield, 
  ScrollText, 
  Settings as SettingsIcon 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Buses from './Buses';
import Routes_ from './RoutesPage';
import Shifts from './Shifts';
import Transactions from './Transactions';
import UsersPage from './Users';
import Roles from './Roles';
import Logs from './Logs';
import Settings from './Settings';

const TABS = [
  { id: 'buses', label: 'Buses', icon: Bus, component: Buses, permission: 'buses.view' },
  { id: 'routes', label: 'Routes', icon: RouteIcon, component: Routes_, permission: 'routes.view' },
  { id: 'shifts', label: 'Shifts', icon: Clock, component: Shifts, permission: 'shifts.view' },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight, component: Transactions, permission: 'transactions.view' },
  { id: 'users', label: 'Users', icon: Users, component: UsersPage, permission: 'users.view' },
  { id: 'roles', label: 'Roles', icon: Shield, component: Roles, permission: 'roles.view', superOnly: true },
  { id: 'logs', label: 'Activity Logs', icon: ScrollText, component: Logs, permission: 'logs.view' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, component: Settings, permission: 'settings.view', superOnly: true },
];

export default function AdminConsole() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isSuper = user?.role === 'SUPER_ADMIN';

  // Filter accessible tabs
  const accessibleTabs = TABS.filter((t) => {
    if (isSuper) return true;
    if (t.superOnly) return false;
    if (!t.permission) return true;
    const perms = Array.isArray(user?.permissions) ? user.permissions : [];
    return perms.includes('*') || perms.includes(t.permission);
  });

  const rawTab = searchParams.get('tab') || 'buses';
  const activeTabId = accessibleTabs.some((t) => t.id === rawTab)
    ? rawTab
    : accessibleTabs[0]?.id || 'buses';

  const selectTab = (id) => {
    setSearchParams({ tab: id });
  };

  const activeTabObj = accessibleTabs.find((t) => t.id === activeTabId) || accessibleTabs[0];
  const ActiveComponent = activeTabObj ? activeTabObj.component : null;

  return (
    <div className="admin-console-layout">
      {/* HORIZONTAL TOP NAVIGATION BAR */}
      <div 
        className="admin-top-nav-wrap"
        style={{
          background: 'var(--bg-card)',
          borderRadius: 'var(--radius-lg)',
          padding: '8px 10px',
          border: '1px solid var(--border)',
          marginBottom: 20,
          boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
        }}
      >
        <nav 
          style={{
            display: 'flex',
            gap: 6,
            overflowX: 'auto',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            WebkitOverflowScrolling: 'touch',
            paddingBottom: 2
          }}
        >
          {accessibleTabs.map((t) => {
            const Icon = t.icon;
            const isActive = t.id === activeTabId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 16px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 13.5,
                  fontWeight: isActive ? 700 : 500,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  border: 'none',
                  outline: 'none',
                  transition: 'all 0.18s ease',
                  background: isActive ? 'var(--primary)' : 'transparent',
                  color: isActive ? '#ffffff' : 'var(--text-muted)',
                  boxShadow: isActive ? '0 2px 8px rgba(124, 58, 237, 0.25)' : 'none',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'var(--bg-subtle)';
                    e.currentTarget.style.color = 'var(--text-dark)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--text-muted)';
                  }
                }}
              >
                <Icon size={16} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ACTIVE MODULE VIEW */}
      <div className="admin-module-content">
        {ActiveComponent && <ActiveComponent />}
      </div>
    </div>
  );
}
