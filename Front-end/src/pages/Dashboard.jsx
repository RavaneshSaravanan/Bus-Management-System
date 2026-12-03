import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Bar, 
  BarChart, 
  CartesianGrid, 
  Legend, 
  Line, 
  LineChart, 
  Pie, 
  PieChart, 
  Cell, 
  ResponsiveContainer, 
  Tooltip, 
  XAxis, 
  YAxis 
} from 'recharts';
import { 
  Bus, 
  DoorOpen, 
  LogIn, 
  LogOut, 
  Map as MapIcon, 
  RefreshCw, 
  Users, 
  ScanLine, 
  Clock, 
  Search, 
  ShieldCheck, 
  TrendingUp, 
  CheckCircle2, 
  ArrowRight,
  Presentation,
  AlertTriangle,
  Gauge
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { downloadDashboardPptx } from '../utils/dashboardPptx';
import { 
  Empty, 
  PageHeader, 
  Spinner, 
  StatusBadge, 
  CardSkeleton, 
  TableSkeleton 
} from '../components/ui';
import { fmtDate, fmtDateTime, fmtTime, num } from '../utils/format';

const GREEN = '#10B981';
const RED = '#EF4444';
const BLUE = '#2563EB';
const VIOLET = '#7C3AED';
const INDIGO = '#6366F1';
const AMBER = '#F59E0B';
const SHIFT_COLORS = ['#7C3AED', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#6366F1'];

/* ==========================================================================
   REUSABLE CHART CONTAINER
   ========================================================================== */
function ChartCard({ title, children, empty, subtitle }) {
  return (
    <div className="card" style={{ padding: '20px 22px', borderRadius: 'var(--radius-lg)' }}>
      <div style={{ marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-dark)' }}>{title}</h3>
        {subtitle && <p className="muted" style={{ margin: '2px 0 0', fontSize: 12 }}>{subtitle}</p>}
      </div>
      {empty ? (
        <div style={{ minHeight: 240, display: 'grid', placeItems: 'center', color: 'var(--text-light)', fontSize: 13 }}>
          No activity recorded yet
        </div>
      ) : (
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   8 KPI CARDS COMPONENT
   ========================================================================== */
function KpiCards({ sum }) {
  if (!sum) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 20 }}>
        {Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} />)}
      </div>
    );
  }

  const cap = sum.capacity || {};
  const busesOut = sum.busesOut ?? Math.max(0, (sum.activeBuses || sum.totalBuses) - (sum.inside || 0));

  const items = [
    {
      title: 'Total Buses',
      value: num(sum.totalBuses),
      icon: Bus,
      color: 'violet',
      sub: `${sum.activeBuses || sum.totalBuses} Active`,
    },
    {
      title: 'Buses Inside',
      value: num(sum.inside),
      icon: DoorOpen,
      color: 'green',
      sub: 'Inside premises',
    },
    {
      title: 'Buses OUT',
      value: num(busesOut),
      icon: LogOut,
      color: 'blue',
      sub: 'Outside premises',
    },
    {
      title: 'Total Headcount',
      value: num(sum.headcountToday),
      icon: Users,
      color: 'amber',
      sub: 'Passengers today',
    },
    {
      title: 'Total Capacity',
      value: num(cap.totalCapacity || 0),
      icon: Users,
      color: 'violet',
      sub: `${cap.configuredBusesCount || 0} buses set`,
    },
    {
      title: 'Available Capacity',
      value: num(cap.availableCapacity || 0),
      icon: ShieldCheck,
      color: 'green',
      sub: `${cap.availableCapacityPct || 0}% available`,
    },
    {
      title: 'Capacity Used %',
      value: `${cap.capacityUsedPct || 0}%`,
      icon: TrendingUp,
      color: cap.isOverCapacity ? 'red' : 'violet',
      sub: cap.isOverCapacity ? 'Over capacity' : 'Optimal load',
    },
    {
      title: 'Route KM Today',
      value: `${num(sum.kmToday || 0)} km`,
      icon: MapIcon,
      color: 'blue',
      sub: `${sum.tripsToday || 0} completed trips`,
    },
  ];

  const colorStyles = {
    violet: { bg: 'var(--primary-soft)', border: 'var(--purple-200)', text: 'var(--primary)' },
    green: { bg: 'var(--green-soft)', border: 'var(--green-border)', text: 'var(--green-dark)' },
    blue: { bg: 'var(--blue-soft)', border: '#BFDBFE', text: 'var(--blue)' },
    amber: { bg: 'var(--amber-soft)', border: 'var(--amber-border)', text: 'var(--amber-dark)' },
    red: { bg: 'var(--red-soft)', border: 'var(--red-border)', text: 'var(--red-dark)' },
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 20 }}>
      {items.map((kpi) => {
        const Icon = kpi.icon;
        const theme = colorStyles[kpi.color] || colorStyles.violet;
        return (
          <div
            key={kpi.title}
            className="card"
            style={{
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border)',
              background: 'var(--bg-card)',
              boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)' }}>{kpi.title}</span>
              <div style={{ width: 34, height: 34, borderRadius: 8, background: theme.bg, color: theme.text, display: 'grid', placeItems: 'center' }}>
                <Icon size={17} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-dark)', lineHeight: 1.1 }}>
                {kpi.value}
              </div>
              {kpi.sub && (
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  {kpi.sub}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   7 DASHBOARD CHARTS COMPONENT
   ========================================================================== */
function DashboardCharts({ an, capacity }) {
  if (!an) {
    return (
      <div style={{ marginTop: 20 }}>
        <Spinner label="Loading charts…" />
      </div>
    );
  }

  const cap = capacity || {};
  const routeUsageTop = (an.routeUsage || []).slice(0, 6);
  const shiftUsage = an.shiftUsage || [];
  const dailyData = (an.daily || []).slice(-7).map((d) => ({
    ...d,
    dayLabel: d.date.length >= 10 ? d.date.slice(5) : d.date,
  }));
  const movementTrendData = (an.movementTrend || an.daily || []).map((d) => ({
    ...d,
    dayLabel: d.date.length >= 10 ? d.date.slice(5) : d.date,
    movements: d.movements !== undefined ? d.movements : (d.IN || 0) + (d.OUT || 0),
  }));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18, marginTop: 4, marginBottom: 22 }}>
      {/* 1. Daily Bus IN/OUT – Bar Chart */}
      <ChartCard title="Daily Bus IN / OUT" subtitle="Last 7 days gate movements" empty={!dailyData.some((d) => d.IN || d.OUT)}>
        <BarChart data={dailyData}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis dataKey="dayLabel" stroke="#64748B" fontSize={11.5} />
          <YAxis allowDecimals={false} stroke="#64748B" fontSize={11.5} />
          <Tooltip />
          <Legend />
          <Bar dataKey="IN" name="IN" fill={GREEN} radius={[4, 4, 0, 0]} />
          <Bar dataKey="OUT" name="OUT" fill={RED} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>

      {/* 2. Bus Movement Trend – Line Chart */}
      <ChartCard title="Bus Movement Trend" subtitle="Daily total gate traffic" empty={!movementTrendData.some((d) => d.movements > 0)}>
        <LineChart data={movementTrendData}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis dataKey="dayLabel" stroke="#64748B" fontSize={11.5} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} stroke="#64748B" fontSize={11.5} />
          <Tooltip />
          <Line 
            type="monotone" 
            dataKey="movements" 
            name="Movements" 
            stroke={VIOLET} 
            strokeWidth={3} 
            dot={{ r: 3, fill: VIOLET }} 
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ChartCard>

      {/* 3. Route-wise Bus Usage – Horizontal Bar Chart */}
      <ChartCard title="Route-wise Bus Usage" subtitle="Most active transit corridors" empty={!routeUsageTop.length}>
        <BarChart layout="vertical" data={routeUsageTop} margin={{ left: 10, right: 10 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
          <XAxis type="number" allowDecimals={false} stroke="#64748B" fontSize={11} />
          <YAxis type="category" dataKey="route" width={110} stroke="#64748B" fontSize={11} />
          <Tooltip />
          <Bar dataKey="movements" name="Movements" fill={INDIGO} radius={[0, 4, 4, 0]} />
        </BarChart>
      </ChartCard>

      {/* 4. Shift-wise Bus Movement – Donut Chart */}
      <ChartCard title="Shift-wise Bus Movement" subtitle="Movement share across shifts" empty={!shiftUsage.length}>
        <PieChart>
          <Pie
            data={shiftUsage}
            dataKey="movements"
            nameKey="shift"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={4}
            cx="50%"
            cy="50%"
          >
            {shiftUsage.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={SHIFT_COLORS[index % SHIFT_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
        </PieChart>
      </ChartCard>

      {/* 5. Headcount by Shift – Bar Chart */}
      <ChartCard title="Headcount by Shift" subtitle="Passengers transported per shift" empty={!shiftUsage.some((s) => s.headcount > 0)}>
        <BarChart data={shiftUsage}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis dataKey="shift" stroke="#64748B" fontSize={11.5} />
          <YAxis allowDecimals={false} stroke="#64748B" fontSize={11.5} />
          <Tooltip />
          <Bar dataKey="headcount" name="Passengers" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>

      {/* 6. Bus Capacity Usage – Progress / Gauge Card */}
      <div className="card" style={{ padding: '20px 22px', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-dark)' }}>Bus Capacity Usage</h3>
            {cap.isOverCapacity ? (
              <span className="badge badge-out">Over Capacity</span>
            ) : (
              <span className="badge badge-in">Normal</span>
            )}
          </div>
          <p className="muted" style={{ margin: '0 0 16px', fontSize: 12 }}>Fleet passenger load vs total capacity</p>
        </div>

        {/* Circular Progress Gauge Representation */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px 0' }}>
          <div style={{ position: 'relative', width: 140, height: 140, display: 'grid', placeItems: 'center' }}>
            <svg width="140" height="140" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" fill="transparent" stroke="#E2E8F0" strokeWidth="10" />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke={cap.isOverCapacity ? RED : VIOLET}
                strokeWidth="10"
                strokeDasharray={`${2 * Math.PI * 40}`}
                strokeDashoffset={`${2 * Math.PI * 40 * (1 - Math.min(100, cap.capacityUsedPct || 0) / 100)}`}
                strokeLinecap="round"
                transform="rotate(-90 50 50)"
                style={{ transition: 'stroke-dashoffset 0.5s ease' }}
              />
            </svg>
            <div style={{ position: 'absolute', textAlign: 'center' }}>
              <div style={{ fontSize: 24, fontWeight: 900, color: 'var(--text-dark)' }}>
                {cap.capacityUsedPct || 0}%
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Utilized</div>
            </div>
          </div>
        </div>

        {/* Gauge Breakdown Metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-light)' }}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Capacity Used</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-dark)' }}>{cap.capacityUsed || 0}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Available Buffer</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: GREEN }}>{cap.availableCapacity || 0}</div>
          </div>
        </div>
      </div>

      {/* 7. Route Kilometres – Bar Chart */}
      <ChartCard title="Route Kilometres" subtitle="Distance covered across corridors" empty={!an.routeUsage || !an.routeUsage.some((r) => r.km > 0)}>
        <BarChart data={(an.routeUsage || []).slice(0, 8)}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis dataKey="route" stroke="#64748B" fontSize={11} />
          <YAxis allowDecimals={false} stroke="#64748B" fontSize={11} />
          <Tooltip />
          <Bar dataKey="km" name="Kilometres" fill={BLUE} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>
    </div>
  );
}

/* ==========================================================================
   1. SUPER ADMIN DASHBOARD
   ========================================================================== */
function SuperAdminDashboard({ sum, live, an, updated, tz, q, setQ, status, setStatus, refreshAll, handleDownloadPpt }) {
  return (
    <>
      <PageHeader 
        title="Dashboard" 
        subtitle="Gate movements, transport capacity, and live activity"
      >
        <button className="btn" onClick={handleDownloadPpt} title="Download Dashboard PPT">
          <Presentation size={15} style={{ color: '#D97706' }} /> Export PPT
        </button>
        <button className="btn btn-primary" onClick={refreshAll}>
          <RefreshCw size={15} /> Refresh
        </button>
      </PageHeader>

      {/* 8 KPI CARDS */}
      <KpiCards sum={sum} />

      {/* 7 CHARTS */}
      <DashboardCharts an={an} capacity={sum?.capacity} />

      {/* LIVE GATE STATUS TABLE */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Live Gate Status</h3>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              Current position and last movement of all registered buses
            </p>
          </div>
          <span className="hint" style={{ fontWeight: 500 }}>
            {updated ? `Auto-refreshes every 15s • Updated ${fmtTime(updated, tz)}` : ''}
          </span>
        </div>

        <div className="toolbar">
          <div className="input-with-icon" style={{ flex: '1 1 240px' }}>
            <input 
              placeholder="Search bus number…" 
              value={q} 
              onChange={(e) => setQ(e.target.value)} 
            />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ flex: '0 1 180px' }}>
            <option value="">All Statuses</option>
            <option value="IN">Inside (IN)</option>
            <option value="OUT">Outside (OUT)</option>
          </select>
        </div>

        {!live ? (
          <TableSkeleton rows={4} cols={6} />
        ) : live.length === 0 ? (
          <Empty text="No buses match the query" />
        ) : (
          <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Bus Reg</th>
                  <th>Route</th>
                  <th>Shift</th>
                  <th>Status</th>
                  <th>Time</th>
                  <th className="right">Headcount</th>
                </tr>
              </thead>
              <tbody>
                {live.map((b) => (
                  <tr key={b.id}>
                    <td><b>{b.regNo}</b></td>
                    <td>{b.route}</td>
                    <td>{b.shift}</td>
                    <td>
                      <StatusBadge status={b.status} />
                      {b.corrected && <span className="badge badge-warn" style={{ marginLeft: 6 }}>Corrected</span>}
                    </td>
                    <td className="nowrap">{b.lastAt ? fmtDateTime(b.lastAt, tz) : 'No activity'}</td>
                    <td className="right">{b.headcount ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* ==========================================================================
   2. ADMIN DASHBOARD
   ========================================================================== */
function AdminDashboard({ sum, live, an, updated, tz, q, setQ, status, setStatus, refreshAll, handleDownloadPpt }) {
  return (
    <>
      <PageHeader 
        title="Dashboard" 
        subtitle="Gate movements, transport capacity, and live activity"
      >
        <button className="btn" onClick={handleDownloadPpt} title="Download Dashboard PPT">
          <Presentation size={15} style={{ color: '#D97706' }} /> Export PPT
        </button>
        <button className="btn btn-primary" onClick={refreshAll}>
          <RefreshCw size={15} /> Refresh
        </button>
      </PageHeader>

      {/* 8 KPI CARDS */}
      <KpiCards sum={sum} />

      {/* 7 CHARTS */}
      <DashboardCharts an={an} capacity={sum?.capacity} />

      {/* LIVE MOVEMENTS TABLE */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Recent Bus Movements</h3>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              Current position and last movement of all registered buses
            </p>
          </div>
          <span className="hint">
            {updated ? `Updated ${fmtTime(updated, tz)}` : ''}
          </span>
        </div>

        <div className="toolbar">
          <input 
            placeholder="Search bus number…" 
            value={q} 
            onChange={(e) => setQ(e.target.value)} 
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="IN">Inside (IN)</option>
            <option value="OUT">Outside (OUT)</option>
          </select>
        </div>

        {!live ? (
          <TableSkeleton rows={4} cols={6} />
        ) : live.length === 0 ? (
          <Empty text="No movement records found" />
        ) : (
          <div className="table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Bus Reg</th>
                  <th>Route</th>
                  <th>Shift</th>
                  <th>Status</th>
                  <th>Time</th>
                  <th className="right">Headcount</th>
                </tr>
              </thead>
              <tbody>
                {live.map((b) => (
                  <tr key={b.id}>
                    <td><b>{b.regNo}</b></td>
                    <td>{b.route}</td>
                    <td>{b.shift}</td>
                    <td><StatusBadge status={b.status} /></td>
                    <td className="nowrap">{b.lastAt ? fmtDateTime(b.lastAt, tz) : 'No activity'}</td>
                    <td className="right">{b.headcount ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* ==========================================================================
   3. SECURITY DASHBOARD
   ========================================================================== */
function SecurityDashboard({ sum, tz, refreshAll }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Debounced search
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const r = await api.get('/gate/search', { params: { q: searchQuery.trim() } });
        setSearchResults(r.data.items || []);
      } catch {
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  return (
    <>
      <PageHeader 
        title="Gate Security Console" 
        subtitle="Real-time gate tracking and scanner launcher"
      >
        <button className="btn btn-primary" onClick={refreshAll}>
          <RefreshCw size={15} /> Refresh
        </button>
      </PageHeader>

      {/* LIVE CLOCK & SCANNER HERO CARD */}
      <div 
        className="card" 
        style={{ 
          background: 'linear-gradient(135deg, #4C1D95 0%, #6D28D9 60%, #7C3AED 100%)', 
          color: '#ffffff',
          borderRadius: 20,
          padding: 28,
          boxShadow: '0 8px 24px rgba(109, 40, 217, 0.2)',
          marginBottom: 20
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24, alignItems: 'center' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.18)', padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 12 }}>
              <span className="live-clock-dot" /> Gate Station #1 Active
            </div>
            <div style={{ fontSize: 44, fontWeight: 900, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
              {fmtTime(now, tz)}
            </div>
            <div style={{ fontSize: 16, opacity: 0.9, marginTop: 4 }}>
              {fmtDate(now, tz)}
            </div>
            <p style={{ opacity: 0.85, fontSize: 13.5, marginTop: 8, maxWidth: 360 }}>
              Use the camera scanner to record bus entry and exit.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
            <button 
              className="btn btn-lg" 
              onClick={() => navigate('/scanner')}
              style={{ 
                background: '#ffffff', 
                color: 'var(--primary-dark)', 
                border: 'none',
                boxShadow: '0 6px 20px rgba(0,0,0,0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                fontSize: 18,
                fontWeight: 800,
                padding: '16px 28px',
                borderRadius: 14,
                cursor: 'pointer',
                width: '100%'
              }}
            >
              <ScanLine size={24} style={{ color: 'var(--primary)' }} />
              <span>Launch Camera Scanner</span>
            </button>
          </div>
        </div>
      </div>

      {/* 8 KPI CARDS FOR SECURITY */}
      <KpiCards sum={sum} />

      {/* QUICK BUS LOOKUP */}
      <div className="card">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 6px', fontSize: 15 }}>
          <Search size={18} style={{ color: 'var(--primary)' }} />
          Quick Bus Lookup
        </h3>
        <p className="muted" style={{ marginBottom: 12, fontSize: 13 }}>
          Type bus registration number to verify current status.
        </p>
        <input 
          placeholder="Type registration number, e.g. TN 45 AB 1234…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ minHeight: 48, fontSize: 15 }}
        />

        {searchResults && (
          <div className="search-results" style={{ marginTop: 12 }}>
            {searchResults.length === 0 ? (
              <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-muted)' }}>
                No active bus matches found
              </div>
            ) : (
              searchResults.map((b) => (
                <button 
                  key={b.id} 
                  onClick={() => navigate('/scanner')}
                  title="Click to open scanner"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '12px 14px' }}
                >
                  <span style={{ fontWeight: 800, fontSize: 15 }}>{b.regNo}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{b.name || 'Bus'}</span>
                    <StatusBadge status={b.currentStatus} />
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </>
  );
}

/* ==========================================================================
   MAIN DASHBOARD CONTROLLER
   ========================================================================== */
export default function Dashboard() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const tz = settings?.timezone || 'Asia/Kolkata';

  const [sum, setSum] = useState(null);
  const [live, setLive] = useState(null);
  const [an, setAn] = useState(null);
  const [updated, setUpdated] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [downloadingPpt, setDownloadingPpt] = useState(false);

  const isSuper = user?.role === 'SUPER_ADMIN';
  const isAdmin = user?.role === 'ADMIN';
  const isSecurity = user?.role === 'SECURITY';

  const loadSummary = useCallback(async () => {
    try {
      const r = await api.get('/dashboard/summary');
      setSum(r.data);
    } catch {
      // quiet fail
    }
  }, []);

  const loadLive = useCallback(async () => {
    try {
      const r = await api.get('/dashboard/live', { params: { q: q || undefined, status: status || undefined } });
      setLive(r.data.items);
      setUpdated(new Date());
    } catch {
      // quiet fail
    }
  }, [q, status]);

  const loadAnalytics = useCallback(async () => {
    if (isSecurity) return;
    try {
      const r = await api.get('/dashboard/analytics');
      setAn(r.data);
    } catch {
      // quiet fail
    }
  }, [isSecurity]);

  const refreshAll = useCallback(() => {
    loadSummary();
    loadLive();
    loadAnalytics();
  }, [loadSummary, loadLive, loadAnalytics]);

  useEffect(() => {
    loadSummary();
    loadAnalytics();
    const interval = setInterval(loadSummary, 30000);
    return () => clearInterval(interval);
  }, [loadSummary, loadAnalytics]);

  useEffect(() => {
    loadLive();
    const interval = setInterval(loadLive, 15000);
    return () => clearInterval(interval);
  }, [loadLive]);

  const handleDownloadPpt = async () => {
    if (!sum || !an) return toast.error('Dashboard data still loading…');
    setDownloadingPpt(true);
    toast.loading('Generating PowerPoint presentation…', { id: 'ppt-toast' });
    try {
      await downloadDashboardPptx({
        summary: sum,
        analytics: an,
        liveBuses: live || [],
        settings,
        userName: user?.name || user?.username,
      });
      toast.success('Dashboard PowerPoint downloaded successfully', { id: 'ppt-toast' });
    } catch (err) {
      toast.error('Failed to export presentation', { id: 'ppt-toast' });
    } finally {
      setDownloadingPpt(false);
    }
  };

  if (isSecurity) {
    return <SecurityDashboard sum={sum} tz={tz} refreshAll={refreshAll} />;
  }

  if (isAdmin) {
    return (
      <AdminDashboard
        sum={sum}
        live={live}
        an={an}
        updated={updated}
        tz={tz}
        q={q}
        setQ={setQ}
        status={status}
        setStatus={setStatus}
        refreshAll={refreshAll}
        handleDownloadPpt={handleDownloadPpt}
      />
    );
  }

  return (
    <SuperAdminDashboard
      sum={sum}
      live={live}
      an={an}
      updated={updated}
      tz={tz}
      q={q}
      setQ={setQ}
      status={status}
      setStatus={setStatus}
      refreshAll={refreshAll}
      handleDownloadPpt={handleDownloadPpt}
    />
  );
}
