import { Loader2, Inbox, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="spinner-wrap" style={{ minHeight: 180 }}>
    <Loader2 className="spin" size={24} style={{ color: 'var(--primary)' }} />
    <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>{label}</span>
  </div>
);

export const Empty = ({ text = 'No records found', subtext = 'There are no database records to display right now.' }) => (
  <div className="empty" style={{ padding: '48px 24px' }}>
    <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--primary-soft)', color: 'var(--primary)', display: 'grid', placeItems: 'center', marginBottom: 6 }}>
      <Inbox size={28} />
    </div>
    <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-dark)' }}>{text}</div>
    {subtext && <div style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 360 }}>{subtext}</div>}
  </div>
);

export const StatusBadge = ({ status }) => {
  const isIN = status === 'IN';
  return (
    <span className={`badge ${isIN ? 'badge-in' : 'badge-out'}`}>
      <span className="dot" />
      {status === 'IN' ? 'INSIDE (IN)' : 'OUTSIDE (OUT)'}
    </span>
  );
};

export const ActiveBadge = ({ active }) => (
  <span className={`badge ${active ? 'badge-in' : 'badge-muted'}`}>
    <span className="dot" />
    {active ? 'Active' : 'Inactive'}
  </span>
);

export const RoleBadge = ({ role }) => {
  let cls = 'role-pill-security';
  let label = 'Gate Security';
  if (role === 'SUPER_ADMIN') {
    cls = 'role-pill-super';
    label = 'Super Admin';
  } else if (role === 'ADMIN') {
    cls = 'role-pill-admin';
    label = 'Operations Admin';
  } else if (role) {
    cls = 'role-pill-admin';
    label = role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return <span className={`role-pill ${cls}`}>{label}</span>;
};

export const PageHeader = ({ title, subtitle, breadcrumb, children }) => (
  <div className="page-header">
    <div>
      {breadcrumb && <div className="breadcrumbs" style={{ marginBottom: 6 }}>{breadcrumb}</div>}
      <h1>{title}</h1>
      {subtitle && <p className="muted" style={{ marginTop: 4 }}>{subtitle}</p>}
    </div>
    <div className="page-actions">{children}</div>
  </div>
);

export const Field = ({ label, hint, children, required }) => (
  <label className="field">
    <span className="field-label">
      {label}
      {required && <span style={{ color: 'var(--red)', marginLeft: 2 }}>*</span>}
    </span>
    {children}
    {hint && <span className="hint">{hint}</span>}
  </label>
);

export const StatCard = ({ icon: Icon, label, value, sub, color = 'purple', trend }) => (
  <div className={`stat-card stat-${color}`}>
    <div className="ico"><Icon size={24} /></div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="val">{value}</div>
      <div className="lbl">{label}</div>
      {sub && <div className="sub">{sub}</div>}
    </div>
    {trend && (
      <div style={{ alignSelf: 'flex-start', fontSize: 12, fontWeight: 700, color: trend > 0 ? 'var(--green-dark)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 2 }}>
        {trend > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
      </div>
    )}
  </div>
);

export const CardSkeleton = () => (
  <div className="stat-card skeleton-card skeleton" style={{ minHeight: 92 }}>
    <div style={{ width: 50, height: 50, borderRadius: 12, background: 'rgba(0,0,0,0.05)' }} />
    <div style={{ flex: 1 }}>
      <div className="skeleton skeleton-text" style={{ width: '40%', height: 20 }} />
      <div className="skeleton skeleton-text" style={{ width: '70%', height: 12, marginTop: 8 }} />
    </div>
  </div>
);

export const TableSkeleton = ({ rows = 5, cols = 5 }) => (
  <div className="table-wrap">
    <table>
      <thead>
        <tr>
          {Array.from({ length: cols }).map((_, i) => (
            <th key={i}><div className="skeleton skeleton-text" style={{ width: 60, height: 12 }} /></th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }).map((_, r) => (
          <tr key={r}>
            {Array.from({ length: cols }).map((_, c) => (
              <td key={c}><div className="skeleton skeleton-text" style={{ width: c === 0 ? '70%' : '50%' }} /></td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const Pagination = ({ page, pages, total, onChange }) => (
  <div className="pagination">
    <span className="muted" style={{ fontWeight: 500, fontSize: 13 }}>
      Showing total <b>{total}</b> record{total === 1 ? '' : 's'}
    </span>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button className="btn btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span className="page-num">
        Page {page} of {Math.max(1, pages)}
      </span>
      <button className="btn btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  </div>
);
