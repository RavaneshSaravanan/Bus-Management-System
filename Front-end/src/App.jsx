import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Scanner from './pages/Scanner';
import AdminConsole from './pages/AdminConsole';
import Buses from './pages/Buses';
import Routes_ from './pages/RoutesPage';
import Shifts from './pages/Shifts';
import Transactions from './pages/Transactions';
import Reports from './pages/Reports';
import Users from './pages/Users';
import Logs from './pages/Logs';
import Settings from './pages/Settings';

const SA = 'SUPER_ADMIN', AD = 'ADMIN', SE = 'SECURITY';
export const home = (role) => '/dashboard';

function Guard({ roles, permission, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === SA) return children;
  if (roles && roles.includes(user.role)) return children;
  if (permission) {
    const perms = Array.isArray(user.permissions) ? user.permissions : [];
    if (perms.includes('*') || perms.includes(permission)) return children;
  }
  // Custom roles with permissions can access Admin Console
  if (roles && roles.includes(AD) && user.permissions && user.permissions.length > 0) {
    return children;
  }
  return <Navigate to={home(user.role)} replace />;
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg)' }}>
        <Spinner label="Loading application…" />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Main 4 Navigation Modules */}
        <Route path="/dashboard" element={<Guard roles={[SA, AD, SE]} permission="dashboard.view"><Dashboard /></Guard>} />
        <Route path="/scanner" element={<Guard roles={[SA, SE]} permission="scanner.access"><Scanner /></Guard>} />
        <Route path="/reports" element={<Guard roles={[SA, AD]} permission="reports.view"><Reports /></Guard>} />
        <Route path="/admin" element={<Guard roles={[SA, AD]}><AdminConsole /></Guard>} />

        {/* Shortcuts redirecting into Admin Console top tabs */}
        <Route path="/buses" element={<Navigate to="/admin?tab=buses" replace />} />
        <Route path="/routes" element={<Navigate to="/admin?tab=routes" replace />} />
        <Route path="/shifts" element={<Navigate to="/admin?tab=shifts" replace />} />
        <Route path="/transactions" element={<Navigate to="/admin?tab=transactions" replace />} />
        <Route path="/users" element={<Navigate to="/admin?tab=users" replace />} />
        <Route path="/roles" element={<Navigate to="/admin?tab=roles" replace />} />
        <Route path="/logs" element={<Navigate to="/admin?tab=logs" replace />} />
        <Route path="/settings" element={<Navigate to="/admin?tab=settings" replace />} />

        <Route path="*" element={<Navigate to={home(user.role)} replace />} />
      </Route>
    </Routes>
  );
}
