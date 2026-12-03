import { useCallback, useEffect, useState } from 'react';
import { Wrench, Filter, RotateCcw, Clock, ArrowLeftRight } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import Modal from '../components/Modal';
import { Empty, Field, PageHeader, Pagination, StatusBadge, TableSkeleton } from '../components/ui';
import { daysAgoStr, fmtDateTime, todayStr } from '../utils/format';

function CorrectModal({ buses, onClose, onDone }) {
  const [busId, setBusId] = useState('');
  const [newStatus, setNewStatus] = useState('IN');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const bus = buses.find((b) => b._id === busId);

  useEffect(() => { 
    if (bus) setNewStatus(bus.currentStatus === 'IN' ? 'OUT' : 'IN'); 
  }, [busId, bus]);

  const submit = async (e) => {
    e.preventDefault();
    if (!busId) return toast.error('Please select a bus');
    if (reason.trim().length < 5) return toast.error('Enter a valid reason (min 5 characters)');
    setBusy(true);
    try { 
      await api.post('/gate/correct', { busId, newStatus, reason: reason.trim() }); 
      toast.success('Correction recorded in audit ledger'); 
      onDone(); 
    } catch (err) { 
      toast.error(errMsg(err)); 
    } finally { 
      setBusy(false); 
    }
  };

  return (
    <Modal title="Manual Status Correction" onClose={onClose} small>
      <form onSubmit={submit}>
        <Field label="Target Bus" required>
          <select value={busId} onChange={(e) => setBusId(e.target.value)} required>
            <option value="">— Select Bus to Correct —</option>
            {buses.map((b) => (
              <option key={b._id} value={b._id}>
                {b.regNo} (Current: {b.currentStatus})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Set New Status to" required>
          <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
            <option value="IN">INSIDE (IN)</option>
            <option value="OUT">OUTSIDE (OUT)</option>
          </select>
        </Field>
        <Field label="Reason for Correction" hint="Required for enterprise audit trail" required>
          <textarea 
            rows={3} 
            value={reason} 
            onChange={(e) => setReason(e.target.value)} 
            required 
            minLength={5} 
            maxLength={300} 
            placeholder="Explain why this status correction is being applied…"
          />
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Recording…' : 'Save Correction'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Transactions() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const tz = settings?.timezone || 'Asia/Kolkata';

  const defaultFilters = { 
    from: daysAgoStr(6, tz), 
    to: todayStr(tz), 
    busId: '', 
    routeId: '', 
    shiftId: '', 
    userId: '', 
    status: '' 
  };

  const [filters, setFilters] = useState(defaultFilters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState({ buses: [], routes: [], shifts: [], users: [] });
  const [correct, setCorrect] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/buses'), 
      api.get('/routes'), 
      api.get('/shifts'), 
      api.get('/users')
    ]).then(([b, r, s, u]) => {
      setMeta({ 
        buses: b.data.items || [], 
        routes: r.data.items || [], 
        shifts: s.data.items || [], 
        users: u.data.items || [] 
      });
    }).catch(() => {});
  }, []);

  const load = useCallback(() => {
    setData(null);
    api.get('/transactions', { params: { ...filters, page } })
      .then((r) => setData(r.data))
      .catch((e) => { 
        toast.error(errMsg(e)); 
        setData({ items: [], total: 0, page: 1, pages: 1 }); 
      });
  }, [filters, page]);

  useEffect(() => { load(); }, [load]);

  const setFilterVal = (k) => (e) => { 
    setPage(1); 
    setFilters({ ...filters, [k]: e.target.value }); 
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
    setPage(1);
  };

  return (
    <>
      <PageHeader 
        title="Transactions" 
        subtitle="Gate movement records and audit trail"
      >
        <button className="btn" onClick={resetFilters} title="Reset filters">
          <RotateCcw size={15} /> Reset
        </button>
        {user.role === 'SUPER_ADMIN' && (
          <button className="btn btn-primary" onClick={() => setCorrect(true)}>
            <Wrench size={15} /> Correct Status
          </button>
        )}
      </PageHeader>

      <div className="card">
        {/* FILTER TOOLBAR */}
        <div className="toolbar" style={{ alignItems: 'flex-end', marginBottom: 18 }}>
          <Field label="From Date">
            <input type="date" value={filters.from} onChange={setFilterVal('from')} />
          </Field>
          <Field label="To Date">
            <input type="date" value={filters.to} onChange={setFilterVal('to')} />
          </Field>
          <Field label="Bus">
            <select value={filters.busId} onChange={setFilterVal('busId')}>
              <option value="">All Buses</option>
              {meta.buses.map((b) => (
                <option key={b._id} value={b._id}>{b.regNo}</option>
              ))}
            </select>
          </Field>
          <Field label="Route">
            <select value={filters.routeId} onChange={setFilterVal('routeId')}>
              <option value="">All Routes</option>
              {meta.routes.map((r) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Shift">
            <select value={filters.shiftId} onChange={setFilterVal('shiftId')}>
              <option value="">All Shifts</option>
              {meta.shifts.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Movement">
            <select value={filters.status} onChange={setFilterVal('status')}>
              <option value="">All Movements</option>
              <option value="IN">IN</option>
              <option value="OUT">OUT</option>
            </select>
          </Field>
        </div>

        {/* LEDGER TABLE */}
        {!data ? (
          <TableSkeleton rows={6} cols={7} />
        ) : data.items.length === 0 ? (
          <Empty 
            text="No transactions match the selected filters" 
            subtext="Try widening your date range or removing filter restrictions." 
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Bus Reg</th>
                    <th>Movement</th>
                    <th>Route</th>
                    <th>Shift</th>
                    <th className="right">Headcount</th>
                    <th>Audit Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((t) => (
                    <tr key={t._id}>
                      <td className="nowrap" style={{ fontWeight: 600 }}>{fmtDateTime(t.timestamp, tz)}</td>
                      <td><b>{t.busRegNo}</b></td>
                      <td><StatusBadge status={t.type} /></td>
                      <td>{t.routeName || '-'}</td>
                      <td>{t.shiftName || '-'}</td>
                      <td className="right" style={{ fontWeight: 700 }}>
                        {t.isCorrection ? '-' : t.headcount}
                      </td>
                      <td className="diff">
                        {t.isCorrection ? (
                          <span style={{ color: '#B45309' }}>
                            Was <b>{t.originalStatus}</b>: {t.correctionReason}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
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

      {correct && (
        <CorrectModal 
          buses={meta.buses.filter((b) => b.isActive)} 
          onClose={() => setCorrect(false)} 
          onDone={() => { 
            setCorrect(false); 
            load(); 
            api.get('/buses').then((r) => setMeta((m) => ({ ...m, buses: r.data.items || [] }))); 
          }} 
        />
      )}
    </>
  );
}
