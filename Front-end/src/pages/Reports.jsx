import { useCallback, useEffect, useState } from 'react';
import { 
  FileSpreadsheet, 
  FileText, 
  Printer, 
  CheckCircle2, 
  AlertCircle, 
  Users, 
  Bus, 
  ArrowLeftRight,
  ShieldAlert
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { downloadFile, errMsg } from '../api';
import { useSettings } from '../context/SettingsContext';
import { Empty, Field, PageHeader, TableSkeleton } from '../components/ui';
import { daysAgoStr, todayStr } from '../utils/format';

const REPORT_TYPES = [
  ['shift-wise-movement', 'Shift-wise Bus Movement'],
  ['capacity', 'Bus Capacity Report'],
  ['daily', 'Daily Bus Movement'],
  ['monthly', 'Monthly Bus Movement'],
  ['bus-history', 'Bus-Wise History'],
  ['route-wise', 'Route-Wise Usage'],
  ['shift-wise', 'Shift-Wise Distribution'],
  ['headcount', 'Headcount Report'],
  ['kilometres', 'Total Route Kilometres'],
  ['inside', 'Currently Inside Buses'],
];

export default function Reports() {
  const { settings } = useSettings();
  const tz = settings?.timezone || 'Asia/Kolkata';

  const [type, setType] = useState('shift-wise-movement');
  const [f, setF] = useState({ 
    date: todayStr(tz),
    from: daysAgoStr(6, tz), 
    to: todayStr(tz), 
    busId: '', 
    routeId: '', 
    shiftId: '', 
    status: '', 
    capacityStatus: ''
  });
  const [selectedShifts, setSelectedShifts] = useState([]);
  const [meta, setMeta] = useState({ buses: [], routes: [], shifts: [] });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/buses'), 
      api.get('/routes'), 
      api.get('/shifts')
    ]).then(([b, r, s]) => {
      const buses = b.data.items || [];
      const routes = r.data.items || [];
      const shifts = s.data.items || [];
      setMeta({ buses, routes, shifts });
      // Pre-select all shifts for shift-wise-movement
      setSelectedShifts(shifts.map((x) => x._id));
    }).catch(() => {});
  }, []);

  const params = useCallback(() => {
    const p = { ...f };
    if (type === 'shift-wise-movement') {
      p.shiftIds = selectedShifts.join(',');
    }
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v));
  }, [f, type, selectedShifts]);

  const run = useCallback(async () => {
    setLoading(true);
    try { 
      const r = await api.get(`/reports/${type}`, { params: params() }); 
      setReport(r.data); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    } finally { 
      setLoading(false); 
    }
  }, [type, params]);

  useEffect(() => { 
    run(); 
  }, [type, run]);

  const getExportFilename = (format) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const todayFormatted = `${dd}-${mm}-${yyyy}`;

    if (type === 'shift-wise-movement') {
      const d = f.date ? f.date.split('-').reverse().join('-') : todayFormatted;
      return `Shift_Wise_Bus_Report_${d}.${format}`;
    }
    if (type === 'capacity') {
      return `Bus_Capacity_Report_${todayFormatted}.${format}`;
    }
    return `Bus_Movement_Report_${todayFormatted}.${format}`;
  };

  const exportAs = async (format) => {
    try { 
      const filename = getExportFilename(format);
      await downloadFile(`/reports/${type}`, { ...params(), format }, filename); 
      toast.success(`${format.toUpperCase()} report generated & downloaded`); 
    } catch (e) { 
      toast.error('Export failed'); 
    }
  };

  const downloadExcelReport = async () => {
    try {
      toast.loading('Compiling verified database records into Excel…', { id: 'xl-dl' });
      const filename = getExportFilename('xlsx');
      
      let downloadUrl = `/reports/${type}`;
      let queryParams = { ...params(), format: 'xlsx' };

      if (type === 'daily' || type === 'bus-history') {
        downloadUrl = '/reports/export/movement-excel';
        queryParams = params();
      }

      await downloadFile(downloadUrl, queryParams, filename);
      toast.success('Excel report downloaded successfully', { id: 'xl-dl' });
    } catch (e) {
      toast.error('Failed to download Excel report', { id: 'xl-dl' });
    }
  };

  const setFilterVal = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const isShiftWiseMovement = type === 'shift-wise-movement';
  const isCapacity = type === 'capacity';
  const isDateless = type === 'inside' || isCapacity;

  return (
    <>
      <PageHeader 
        title="Reports" 
        subtitle="Transport operations and audit reports"
      >
        <button className="btn btn-primary" onClick={downloadExcelReport} title="Download Excel Spreadsheet">
          <FileSpreadsheet size={16} /> Download Excel
        </button>
        <button className="btn" onClick={() => exportAs('pdf')} title="Download PDF Document">
          <FileText size={16} style={{ color: '#EF4444' }} /> Export PDF
        </button>
        <button className="btn" onClick={() => window.print()} title="Print Report">
          <Printer size={16} /> Print
        </button>
      </PageHeader>

      {/* REPORT TYPE SELECTOR TABS */}
      <div className="tabs" style={{ overflowX: 'auto', whiteSpace: 'nowrap', paddingBottom: 4 }}>
        {REPORT_TYPES.map(([k, label]) => (
          <button 
            key={k} 
            className={`tab ${type === k ? 'active' : ''}`} 
            onClick={() => setType(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* FILTER TOOLBAR */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="toolbar" style={{ alignItems: 'flex-end', margin: 0 }}>
          {/* Shift-Wise Bus Movement Single Date Filter */}
          {isShiftWiseMovement && (
            <Field label="Movement Date (DD-MM-YYYY)">
              <input 
                type="date" 
                value={f.date} 
                onChange={setFilterVal('date')} 
              />
            </Field>
          )}

          {/* Standard Date Range Filters */}
          {!isDateless && !isShiftWiseMovement && (
            <>
              <Field label="From Date">
                <input type="date" value={f.from} onChange={setFilterVal('from')} />
              </Field>
              <Field label="To Date">
                <input type="date" value={f.to} onChange={setFilterVal('to')} />
              </Field>
            </>
          )}

          {/* Bus Number Filter */}
          <Field label="Bus Number">
            <select value={f.busId} onChange={setFilterVal('busId')}>
              <option value="">All Transport Buses</option>
              {meta.buses.map((b) => (
                <option key={b._id} value={b._id}>{b.regNo}</option>
              ))}
            </select>
          </Field>

          {/* Route Filter */}
          <Field label="Route">
            <select value={f.routeId} onChange={setFilterVal('routeId')}>
              <option value="">All Routes</option>
              {meta.routes.map((r) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </select>
          </Field>

          {/* Shift Filter for standard reports */}
          {!isShiftWiseMovement && !isCapacity && (
            <Field label="Shift">
              <select value={f.shiftId} onChange={setFilterVal('shiftId')}>
                <option value="">All Shifts</option>
                {meta.shifts.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </Field>
          )}

          {/* IN/OUT State Filter */}
          {!isDateless && !isShiftWiseMovement && (
            <Field label="Movement (IN / OUT)">
              <select value={f.status} onChange={setFilterVal('status')}>
                <option value="">All Movements</option>
                <option value="IN">IN Only</option>
                <option value="OUT">OUT Only</option>
              </select>
            </Field>
          )}

          {/* Capacity Status Filter for Bus Capacity Report */}
          {isCapacity && (
            <Field label="Capacity Status">
              <select value={f.capacityStatus} onChange={setFilterVal('capacityStatus')}>
                <option value="">All Statuses</option>
                <option value="Within Capacity">Within Capacity</option>
                <option value="Full">Full</option>
                <option value="Over Capacity">Over Capacity</option>
                <option value="Capacity Not Set">Capacity Not Set</option>
              </select>
            </Field>
          )}

          <button 
            type="button" 
            className="btn btn-primary" 
            onClick={run} 
            disabled={loading}
            style={{ marginBottom: 14 }}
          >
            {loading ? 'Compiling…' : 'Compile Report'}
          </button>
        </div>

        {/* Multi-Shift Selection for Shift-Wise Bus Movement Report */}
        {isShiftWiseMovement && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-dark)' }}>
                Filter by Shifts ({selectedShifts.length} selected):
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button 
                  type="button" 
                  className="btn btn-sm" 
                  onClick={() => setSelectedShifts(meta.shifts.map((s) => s._id))}
                  style={{ fontSize: 12, padding: '4px 10px' }}
                >
                  Select All
                </button>
                <button 
                  type="button" 
                  className="btn btn-sm" 
                  onClick={() => setSelectedShifts([])}
                  style={{ fontSize: 12, padding: '4px 10px' }}
                >
                  Clear All
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {meta.shifts.map((s) => {
                const isSel = selectedShifts.includes(s._id);
                return (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => {
                      setSelectedShifts((prev) => 
                        prev.includes(s._id) ? prev.filter((x) => x !== s._id) : [...prev, s._id]
                      );
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 14px',
                      borderRadius: 20,
                      fontSize: 13,
                      fontWeight: isSel ? 700 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      background: isSel ? 'var(--primary)' : 'var(--bg-subtle)',
                      color: isSel ? '#ffffff' : 'var(--text-muted)',
                      border: isSel ? '1px solid var(--primary)' : '1px solid var(--border)',
                    }}
                  >
                    {isSel ? (
                      <CheckCircle2 size={15} />
                    ) : (
                      <span style={{ width: 14, height: 14, borderRadius: '50%', border: '1.5px solid var(--border)' }} />
                    )}
                    {s.name}
                  </button>
                );
              })}
            </div>

            {selectedShifts.length === 0 && (
              <div style={{
                marginTop: 12,
                padding: '10px 14px',
                background: 'var(--amber-soft)',
                border: '1px solid var(--amber-border)',
                borderRadius: 8,
                fontSize: 13,
                color: 'var(--amber-dark)',
                display: 'flex',
                alignItems: 'center',
                gap: 8
              }}>
                <AlertCircle size={16} />
                <span>Please select at least one shift to view movement records.</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SUMMARY STATS TILES (FOR CAPACITY AND KEY REPORTS) */}
      {report?.summary?.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 14,
          marginBottom: 20
        }}>
          {report.summary.map((s) => {
            const isWarn = s.label.includes('Over Capacity') && Number(s.value) > 0;
            const isUnconf = s.label.includes('Capacity Not Set');
            return (
              <div 
                key={s.label} 
                style={{
                  padding: '16px 18px',
                  background: isWarn ? 'var(--red-soft)' : isUnconf ? 'var(--amber-soft)' : 'var(--bg-card)',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${isWarn ? 'var(--red-border)' : isUnconf ? 'var(--amber-border)' : 'var(--border)'}`,
                  boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, color: isWarn ? 'var(--red-dark)' : 'var(--text-muted)' }}>
                  {s.label}
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, color: isWarn ? 'var(--red-dark)' : 'var(--text-dark)', marginTop: 4 }}>
                  {String(s.value)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* REPORT CONTENT DISPLAY */}
      <div className="card">
        {loading || !report ? (
          <TableSkeleton rows={6} cols={6} />
        ) : (
          <>
            <div className="print-head" style={{ marginBottom: 18, borderBottom: '1px solid var(--border)', paddingBottom: 14 }}>
              {settings?.logoUrl && (
                <img src={settings.logoUrl} alt="logo" style={{ height: 42, marginBottom: 8, display: 'block' }} />
              )}
              <h2 style={{ margin: 0, fontSize: 20 }}>{report.title}</h2>
              <div className="hint" style={{ marginTop: 4 }}>
                Parameters: <b>{report.filters || 'All records'}</b>
              </div>
              <div className="hint">Generated: {report.generatedAt}</div>
            </div>

            {report.rows.length === 0 ? (
              <Empty 
                text={isShiftWiseMovement && selectedShifts.length === 0 ? 'No shifts selected' : 'No records found for the selected criteria'} 
                subtext={isShiftWiseMovement && selectedShifts.length === 0 ? 'Select at least one shift in the filter toolbar above.' : 'Try adjusting the date or filter parameters.'} 
              />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {report.columns.map((c) => (
                        <th key={c.key} className={c.align === 'right' ? 'right' : ''}>
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((r, i) => (
                      <tr key={i}>
                        {report.columns.map((c) => {
                          const val = r[c.key];
                          if (c.key === 'status') {
                            if (val === 'INSIDE') {
                              return <td key={c.key}><span className="badge badge-in">INSIDE (IN)</span></td>;
                            }
                            if (val === 'COMPLETED') {
                              return <td key={c.key}><span className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>COMPLETED</span></td>;
                            }
                            if (val === 'Over Capacity') {
                              return <td key={c.key}><span className="badge badge-out" style={{ fontWeight: 700 }}>Over Capacity</span></td>;
                            }
                            if (val === 'Capacity Not Set') {
                              return <td key={c.key}><span className="badge badge-warn">Capacity Not Set</span></td>;
                            }
                            if (val === 'Full') {
                              return <td key={c.key}><span className="badge" style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}>Full</span></td>;
                            }
                            if (val === 'Within Capacity') {
                              return <td key={c.key}><span className="badge badge-in">Within Capacity</span></td>;
                            }
                          }
                          return (
                            <td key={c.key} className={c.align === 'right' ? 'right' : ''}>
                              {val ?? '-'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.notes?.length > 0 && (
              <p className="hint" style={{ marginTop: 14, fontStyle: 'italic' }}>
                {report.notes.map((n) => `${n.label} = ${n.value}`).join('  ·  ')}
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
