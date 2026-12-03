import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Route as RouteIcon, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/Confirm';
import Modal from '../components/Modal';
import { ActiveBadge, Empty, Field, PageHeader, TableSkeleton } from '../components/ui';

function RouteForm({ item, onClose, onSaved }) {
  const [f, setF] = useState({ 
    name: item?.name || '', 
    code: item?.code || '', 
    distanceKm: item?.distanceKm ?? '', 
    isActive: item?.isActive ?? true 
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (item) {
        await api.put(`/routes/${item._id}`, f);
      } else {
        await api.post('/routes', f);
      }
      toast.success(item ? 'Route details updated' : 'New route added successfully');
      onSaved();
    } catch (err) { 
      toast.error(errMsg(err)); 
    } finally { 
      setBusy(false); 
    }
  };

  return (
    <Modal title={item ? 'Edit Route' : 'Add New Route'} onClose={onClose} small>
      <form onSubmit={submit}>
        <Field label="Route Name" hint="e.g. North Campus Express, City Centre Shuttle" required>
          <input 
            value={f.name} 
            onChange={(e) => setF({ ...f, name: e.target.value })} 
            required 
            maxLength={80} 
            placeholder="e.g. Main Plant - North Campus" 
          />
        </Field>
        <Field label="Route Code (Unique)" hint="Short code used in reports" required>
          <input 
            value={f.code} 
            onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} 
            required 
            maxLength={20} 
            placeholder="e.g. R-01" 
            style={{ textTransform: 'uppercase', fontWeight: 700 }} 
          />
        </Field>
        <Field label="One-Way Distance (Kilometres)" hint="Used to calculate daily mileage & completed trips" required>
          <input 
            type="number" 
            min="0" 
            step="0.1" 
            inputMode="decimal" 
            value={f.distanceKm} 
            onChange={(e) => setF({ ...f, distanceKm: e.target.value })} 
            placeholder="e.g. 18.5"
            required 
          />
        </Field>
        <label className="check" style={{ marginTop: 6 }}>
          <input 
            type="checkbox" 
            checked={f.isActive} 
            onChange={(e) => setF({ ...f, isActive: e.target.checked })} 
          /> 
          <span>Active Route (available for gate selection)</span>
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : item ? 'Save Changes' : 'Create Route'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function RoutesPage() {
  const { user } = useAuth();
  const canEdit = user.role === 'SUPER_ADMIN';
  const confirm = useConfirm();
  const [items, setItems] = useState(null);
  const [form, setForm] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(() => {
    api.get('/routes')
      .then((r) => setItems(r.data.items))
      .catch((e) => toast.error(errMsg(e)));
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (r) => {
    if (!(await confirm({ 
      title: 'Delete Route?', 
      message: `Delete route "${r.name}" (${r.code})? Routes associated with past transactions cannot be deleted to preserve history (deactivate instead).`, 
      danger: true, 
      confirmText: 'Delete Route' 
    }))) return;

    try { 
      await api.delete(`/routes/${r._id}`); 
      toast.success('Route deleted successfully'); 
      load(); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    }
  };

  const toggleActive = async (r) => {
    try { 
      await api.put(`/routes/${r._id}`, { isActive: !r.isActive }); 
      toast.success(`Route ${r.isActive ? 'deactivated' : 'activated'}`);
      load(); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    }
  };

  const filtered = items?.filter((r) => 
    !search.trim() || 
    r.name.toLowerCase().includes(search.toLowerCase()) || 
    r.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <PageHeader 
        title="Routes" 
        subtitle="Manage routes and distance metrics"
      >
        {canEdit && (
          <button className="btn btn-primary" onClick={() => setForm({})}>
            <Plus size={15} /> Add Route
          </button>
        )}
      </PageHeader>

      <div className="card">
        <div className="toolbar">
          <div className="input-with-icon" style={{ flex: '1 1 240px' }}>
            <input 
              placeholder="Filter routes by name or code…" 
              value={search} 
              onChange={(e) => setSearch(e.target.value)} 
            />
          </div>
        </div>

        {!items ? (
          <TableSkeleton rows={4} cols={5} />
        ) : filtered.length === 0 ? (
          <Empty 
            text="No routes found" 
            subtext="Click 'Add New Route' above to register the first bus transport corridor." 
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Route Name</th>
                  <th>Route Code</th>
                  <th className="right">Distance</th>
                  <th>Status</th>
                  {canEdit && <th className="right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r._id}>
                    <td><b>{r.name}</b></td>
                    <td><span className="badge badge-violet">{r.code}</span></td>
                    <td className="right" style={{ fontWeight: 700 }}>{r.distanceKm} km</td>
                    <td><ActiveBadge active={r.isActive} /></td>
                    {canEdit && (
                      <td>
                        <div className="actions">
                          <button 
                            className="btn btn-sm" 
                            onClick={() => toggleActive(r)}
                          >
                            {r.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button 
                            className="icon-btn" 
                            title="Edit Route" 
                            onClick={() => setForm(r)}
                          >
                            <Pencil size={18} />
                          </button>
                          <button 
                            className="icon-btn" 
                            title="Delete Route" 
                            onClick={() => remove(r)}
                            style={{ color: 'var(--red)' }}
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {form && (
        <RouteForm 
          item={form._id ? form : null} 
          onClose={() => setForm(null)} 
          onSaved={() => { setForm(null); load(); }} 
        />
      )}
    </>
  );
}
