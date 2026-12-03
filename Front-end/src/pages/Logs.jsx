import { useCallback, useEffect, useState } from 'react';
import { ScrollText, Filter, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useSettings } from '../context/SettingsContext';
import { Empty, Field, PageHeader, Pagination, RoleBadge, TableSkeleton } from '../components/ui';
import { ROLE_LABEL, daysAgoStr, fmtDateTime, todayStr } from '../utils/format';

const formatVal = (v) => {
  if (v === undefined || v === null) return '-';
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 200 ? `${s.slice(0, 200)}…` : s;
};

export default function Logs() {
  const { settings } = useSettings();
  const tz = settings?.timezone || 'Asia/Kolkata';

  const defaultFilters = { 
    from: daysAgoStr(6, tz), 
    to: todayStr(tz), 
    action: '', 
    role: '' 
  };

  const [f, setF] = useState(defaultFilters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    setData(null);
    api.get('/logs', { params: { ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page } })
      .then((r) => setData(r.data))
      .catch((e) => { 
        toast.error(errMsg(e)); 
        setData({ items: [], total: 0, page: 1, pages: 1, actions: [] }); 
      });
  }, [f, page]);

  useEffect(() => { load(); }, [load]);

  const setFilterVal = (k) => (e) => { 
    setPage(1); 
    setF({ ...f, [k]: e.target.value }); 
  };

  const reset = () => {
    setF(defaultFilters);
    setPage(1);
  };

  return (
    <>
      <PageHeader 
        title="Activity Logs" 
        subtitle="Audit trail of logins, updates, and gate actions"
      >
        <button className="btn" onClick={reset}>
          <RotateCcw size={15} /> Reset
        </button>
      </PageHeader>

      <div className="card">
        <div className="toolbar" style={{ alignItems: 'flex-end', marginBottom: 18 }}>
          <Field label="From Date">
            <input type="date" value={f.from} onChange={setFilterVal('from')} />
          </Field>
          <Field label="To Date">
            <input type="date" value={f.to} onChange={setFilterVal('to')} />
          </Field>
          <Field label="Logged Action">
            <select value={f.action} onChange={setFilterVal('action')}>
              <option value="">All Logged Actions</option>
              {(data?.actions || []).map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </Field>
          <Field label="User Role">
            <select value={f.role} onChange={setFilterVal('role')}>
              <option value="">All Roles</option>
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="ADMIN">Operations Admin</option>
              <option value="SECURITY">Gate Security</option>
            </select>
          </Field>
        </div>

        {!data ? (
          <TableSkeleton rows={6} cols={6} />
        ) : data.items.length === 0 ? (
          <Empty 
            text="No audit events found" 
            subtext="Activity logs will be generated automatically as users interact with the system." 
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>User Identity</th>
                    <th>Role</th>
                    <th>System Action</th>
                    <th>Prior State</th>
                    <th>Updated State / Metadata</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((l) => (
                    <tr key={l._id}>
                      <td className="nowrap" style={{ fontWeight: 600 }}>{fmtDateTime(l.timestamp, tz)}</td>
                      <td><b>{l.userName || 'System'}</b></td>
                      <td><RoleBadge role={l.userRole} /></td>
                      <td>
                        <span className="badge badge-violet" style={{ fontFamily: 'monospace' }}>
                          {l.action}
                        </span>
                      </td>
                      <td className="diff">{formatVal(l.previousValue)}</td>
                      <td className="diff">{formatVal(l.updatedValue || l.meta)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination 
              page={data.page} 
              pages={data.pages} 
              total={data.total} 
              onChange={setPage} 
            />
          </>
        )}
      </div>
    </>
  );
}
