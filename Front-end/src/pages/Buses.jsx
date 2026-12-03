import { useCallback, useEffect, useState } from 'react';
import { Download, Pencil, Plus, Printer, QrCode, RefreshCw, Trash2, Bus as BusIcon, Search, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { downloadFile, errMsg, saveBlob } from '../api';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/Confirm';
import Modal from '../components/Modal';
import { ActiveBadge, Empty, Field, PageHeader, Spinner, StatusBadge, TableSkeleton } from '../components/ui';

function BusForm({ bus, routes, onClose, onSaved }) {
  const [f, setF] = useState({ 
    regNo: bus?.regNo || '', 
    name: bus?.name || '', 
    routeId: bus?.route?._id || bus?.route?.id || '', 
    capacity: bus?.capacity !== undefined && bus?.capacity !== null ? bus.capacity : '',
    isActive: bus?.isActive ?? true 
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const payload = {
      ...f,
      capacity: f.capacity !== '' && f.capacity !== null ? parseInt(f.capacity, 10) : null,
    };
    try {
      if (bus) {
        await api.put(`/buses/${bus._id}`, payload);
      } else {
        await api.post('/buses', payload);
      }
      toast.success(bus ? 'Bus details updated successfully' : 'New bus created with unique QR code');
      onSaved();
    } catch (err) { 
      toast.error(errMsg(err)); 
    } finally { 
      setBusy(false); 
    }
  };

  return (
    <Modal title={bus ? 'Edit Transport Bus' : 'Register New Bus'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Registration Number" hint="e.g. TN 45 AB 1234 (normalized uppercase)" required>
          <input 
            value={f.regNo} 
            onChange={(e) => setF({ ...f, regNo: e.target.value.toUpperCase() })} 
            required 
            minLength={4} 
            maxLength={30} 
            placeholder="e.g. TN45AB1234"
            style={{ textTransform: 'uppercase', fontWeight: 700 }} 
          />
        </Field>
        <Field label="Bus Label / Model (Optional)" hint="e.g. 50-Seater AC Shuttle, Staff Route #4">
          <input 
            value={f.name} 
            onChange={(e) => setF({ ...f, name: e.target.value })} 
            maxLength={120} 
            placeholder="e.g. Primary Staff Shuttle"
          />
        </Field>
        <Field label="Bus Capacity" hint="Total passenger capacity of this bus (e.g. 50)">
          <input 
            type="number"
            min="1"
            max="500"
            value={f.capacity} 
            onChange={(e) => setF({ ...f, capacity: e.target.value })} 
            placeholder="e.g. 50"
          />
        </Field>
        <Field label="Assigned Default Route (Optional)">
          <select value={f.routeId} onChange={(e) => setF({ ...f, routeId: e.target.value })}>
            <option value="">— None Assigned —</option>
            {routes.map((r) => (
              <option key={r._id} value={r._id}>
                {r.name} ({r.distanceKm} km){r.isActive ? '' : ' (inactive)'}
              </option>
            ))}
          </select>
        </Field>
        <label className="check" style={{ marginTop: 6 }}>
          <input 
            type="checkbox" 
            checked={f.isActive} 
            onChange={(e) => setF({ ...f, isActive: e.target.checked })} 
          /> 
          <span>Active</span>
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : bus ? 'Save Changes' : 'Register Bus'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function dataUrlToBlob(u) {
  const [h, b] = u.split(',');
  const bin = atob(b);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: h.match(/:(.*?);/)[1] });
}

function QrModal({ bus, isSuper, onClose, onChanged }) {
  const [qr, setQr] = useState(null);
  const confirm = useConfirm();

  const load = useCallback(() => {
    api.get(`/buses/${bus._id}/qr`)
      .then((r) => setQr(r.data))
      .catch((e) => toast.error(errMsg(e)));
  }, [bus._id]);

  useEffect(() => { load(); }, [load]);

  const regenerate = async () => {
    if (!(await confirm({ 
      title: 'Regenerate QR Code?', 
      message: `The existing QR sticker on bus ${bus.regNo} will IMMEDIATELY stop functioning. A new sticker must be printed and pasted.`, 
      danger: true, 
      confirmText: 'Regenerate Code' 
    }))) return;

    try { 
      const r = await api.post(`/buses/${bus._id}/regenerate-qr`); 
      setQr(r.data); 
      toast.success('New QR code generated successfully'); 
      onChanged(); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    }
  };

  const print = () => {
    document.body.classList.add('printing-qr');
    setTimeout(() => { 
      window.print(); 
      document.body.classList.remove('printing-qr'); 
    }, 150);
  };

  return (
    <Modal title={`Gate QR Sticker – ${bus.regNo}`} onClose={onClose} small>
      {!qr ? (
        <Spinner label="Rendering high-res QR code…" />
      ) : (
        <div className="qr-print-area" style={{ textAlign: 'center', padding: '10px 0' }}>
          <div className="qr-card" style={{ border: '2px dashed var(--primary-tint)', background: '#ffffff', borderRadius: 16, padding: 20 }}>
            <img src={qr.dataUrl} alt={`QR ${bus.regNo}`} style={{ maxWidth: 240, width: '100%', height: 'auto' }} />
            <div className="bus-plate-badge" style={{ marginTop: 12 }}>
              {bus.regNo}
            </div>
            {bus.name && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>{bus.name}</div>}
            <div style={{ fontSize: 11, color: 'var(--text-light)', marginTop: 8, letterSpacing: '0.04em' }}>
              OFFICIAL GATE ACCESS PASS
            </div>
          </div>
          <div className="modal-actions no-print" style={{ justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
            <button className="btn" onClick={() => saveBlob(dataUrlToBlob(qr.dataUrl), `QR_${bus.regNo.replace(/[^A-Z0-9]+/g, '_')}.png`)}>
              <Download size={15} /> Save PNG
            </button>
            <button className="btn btn-primary" onClick={print}>
              <Printer size={15} /> Print Pass
            </button>
            {isSuper && (
              <button className="btn btn-danger" onClick={regenerate}>
                <RefreshCw size={15} /> Regenerate
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function PrintSheet({ ids, onClose }) {
  const [items, setItems] = useState(null);

  useEffect(() => { 
    api.post('/buses/qr/batch', { ids: ids.length ? ids : null })
      .then((r) => setItems(r.data.items))
      .catch((e) => toast.error(errMsg(e))); 
  }, [ids]);

  const print = () => { 
    document.body.classList.add('printing-qr'); 
    setTimeout(() => { 
      window.print(); 
      document.body.classList.remove('printing-qr'); 
    }, 150); 
  };

  return (
    <Modal title="Print Batch QR Labels" onClose={onClose} wide>
      {!items ? (
        <Spinner label="Preparing batch label sheet…" />
      ) : (
        <>
          <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <span style={{ fontWeight: 600 }}>Ready to print {items.length} label(s)</span>
            <button className="btn btn-primary" onClick={print}>
              <Printer size={16} /> Print Sheet ({items.length} stickers)
            </button>
          </div>
          <div className="qr-print-area qr-grid">
            {items.map((i) => (
              <div className="qr-card" key={i.id} style={{ background: '#ffffff', borderRadius: 12, padding: 14 }}>
                <img src={i.dataUrl} alt={i.regNo} style={{ maxWidth: 170 }} />
                <div style={{ fontWeight: 800, fontSize: 16, marginTop: 6 }}>{i.regNo}</div>
                {i.name && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{i.name}</div>}
              </div>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}

export default function Buses() {
  const { user } = useAuth();
  const isSuper = user.role === 'SUPER_ADMIN';
  const confirm = useConfirm();
  const [items, setItems] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [q, setQ] = useState('');
  const [active, setActive] = useState('');
  const [selected, setSelected] = useState([]);
  const [form, setForm] = useState(null);
  const [qrBus, setQrBus] = useState(null);
  const [sheet, setSheet] = useState(null);

  const load = useCallback(() => {
    api.get('/buses', { params: { q: q || undefined, active: active || undefined } })
      .then((r) => setItems(r.data.items))
      .catch((e) => toast.error(errMsg(e)));
  }, [q, active]);

  useEffect(() => { 
    const t = setTimeout(load, 250); 
    return () => clearTimeout(t); 
  }, [load]);

  useEffect(() => { 
    api.get('/routes').then((r) => setRoutes(r.data.items)).catch(() => {}); 
  }, []);

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const remove = async (b) => {
    if (!(await confirm({ 
      title: 'Delete Transport Bus?', 
      message: `Permanently remove ${b.regNo}? If this bus has existing gate scan records, the system will prevent deletion to preserve audit history.`, 
      danger: true, 
      confirmText: 'Delete Bus' 
    }))) return;

    try { 
      await api.delete(`/buses/${b._id}`); 
      toast.success('Bus removed from transport service'); 
      load(); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    }
  };

  const bulk = async () => {
    try { 
      await downloadFile('/buses/qr/zip', undefined, 'bus-qr-codes.zip', 'post', { ids: selected }); 
      toast.success('ZIP download completed'); 
    } catch (e) { 
      toast.error('Download failed'); 
    }
  };

  return (
    <>
      <PageHeader 
        title="Buses" 
        subtitle="Manage buses, capacities and QR passes"
      >
        <button className="btn" onClick={bulk} title="Export QR labels as a ZIP file">
          <Download size={15} /> {selected.length ? `Export (${selected.length})` : 'Export ZIP'}
        </button>
        <button className="btn" onClick={() => setSheet(selected)} title="Print printable sheet of QR stickers">
          <Printer size={15} /> Print Labels
        </button>
        <button className="btn btn-primary" onClick={() => setForm({})}>
          <Plus size={15} /> Add Bus
        </button>
      </PageHeader>

      <div className="card">
        <div className="toolbar">
          <div className="input-with-icon" style={{ flex: '1 1 240px' }}>
            <input 
              placeholder="Search bus number…" 
              value={q} 
              onChange={(e) => setQ(e.target.value)} 
            />
          </div>
          <select value={active} onChange={(e) => setActive(e.target.value)} style={{ flex: '0 1 180px' }}>
            <option value="">All Statuses</option>
            <option value="1">Active Only</option>
            <option value="0">Inactive Only</option>
          </select>
        </div>

        {!items ? (
          <TableSkeleton rows={5} cols={9} />
        ) : items.length === 0 ? (
          <Empty 
            text="No transport buses found" 
            subtext="Click 'Register Bus' above to create your first vehicle and generate its QR code." 
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 40 }}>
                    <input 
                      type="checkbox" 
                      checked={selected.length === items.length && items.length > 0} 
                      onChange={(e) => setSelected(e.target.checked ? items.map((i) => i._id) : [])} 
                    />
                  </th>
                  <th>Registration</th>
                  <th>Vehicle Name</th>
                  <th>Capacity</th>
                  <th>Assigned Route</th>
                  <th>Gate Position</th>
                  <th>Service Status</th>
                  <th>Registered</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((b) => (
                  <tr key={b._id}>
                    <td>
                      <input 
                        type="checkbox" 
                        checked={selected.includes(b._id)} 
                        onChange={() => toggle(b._id)} 
                      />
                    </td>
                    <td>
                      <span style={{ fontWeight: 800, fontSize: 14 }}>{b.regNo}</span>
                    </td>
                    <td>{b.name || '-'}</td>
                    <td>
                      {b.capacity ? (
                        <span style={{ fontWeight: 600 }}>{b.capacity}</span>
                      ) : (
                        <span className="badge badge-warn" style={{ fontSize: 11, padding: '2px 6px' }}>Capacity Not Set</span>
                      )}
                    </td>
                    <td>{b.route ? `${b.route.name} (${b.route.distanceKm} km)` : <span className="muted">None</span>}</td>
                    <td><StatusBadge status={b.currentStatus} /></td>
                    <td><ActiveBadge active={b.isActive} /></td>
                    <td className="nowrap">{new Date(b.createdAt).toLocaleDateString('en-GB')}</td>
                    <td>
                      <div className="actions">
                        <button 
                          className="icon-btn" 
                          title="View / Print QR Code" 
                          onClick={() => setQrBus(b)}
                        >
                          <QrCode size={18} style={{ color: 'var(--primary)' }} />
                        </button>
                        <button 
                          className="icon-btn" 
                          title="Edit Bus" 
                          onClick={() => setForm(b)}
                        >
                          <Pencil size={18} />
                        </button>
                        {isSuper && (
                          <button 
                            className="icon-btn" 
                            title="Delete Bus" 
                            onClick={() => remove(b)}
                            style={{ color: 'var(--red)' }}
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {form && (
        <BusForm 
          bus={form._id ? form : null} 
          routes={routes} 
          onClose={() => setForm(null)} 
          onSaved={() => { setForm(null); load(); }} 
        />
      )}

      {qrBus && (
        <QrModal 
          bus={qrBus} 
          isSuper={isSuper} 
          onClose={() => setQrBus(null)} 
          onChanged={load} 
        />
      )}

      {sheet && (
        <PrintSheet 
          ids={sheet} 
          onClose={() => setSheet(null)} 
        />
      )}
    </>
  );
}
