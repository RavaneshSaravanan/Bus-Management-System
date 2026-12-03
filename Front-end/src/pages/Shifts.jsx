import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Clock, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/Confirm';
import Modal from '../components/Modal';
import { ActiveBadge, Empty, Field, PageHeader, TableSkeleton } from '../components/ui';

function ShiftForm({ item, onClose, onSaved }) {
  const [f, setF] = useState({ 
    name: item?.name || '', 
    startTime: item?.startTime || '', 
    endTime: item?.endTime || '', 
    isActive: item?.isActive ?? true 
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (item) {
        await api.put(`/shifts/${item._id}`, f);
      } else {
        await api.post('/shifts', f);
      }
      toast.success(item ? 'Shift details updated' : 'New operational shift added');
      onSaved();
    } catch (err) { 
      toast.error(errMsg(err)); 
    } finally { 
      setBusy(false); 
    }
  };

  return (
    <Modal title={item ? 'Edit Shift Schedule' : 'Add New Operational Shift'} onClose={onClose} small>
      <form onSubmit={submit}>
        <Field label="Shift Name" hint="e.g. Morning Shift (A), General Day Shift" required>
          <input 
            value={f.name} 
            onChange={(e) => setF({ ...f, name: e.target.value })} 
            required 
            maxLength={60} 
            placeholder="e.g. Morning Shift (A)" 
          />
        </Field>
        <div className="grid2">
          <Field label="Start Time (24h)">
            <input 
              type="time" 
              value={f.startTime} 
              onChange={(e) => setF({ ...f, startTime: e.target.value })} 
            />
          </Field>
          <Field label="End Time (24h)">
            <input 
              type="time" 
              value={f.endTime} 
              onChange={(e) => setF({ ...f, endTime: e.target.value })} 
            />
          </Field>
        </div>
        <label className="check" style={{ marginTop: 6 }}>
          <input 
            type="checkbox" 
            checked={f.isActive} 
            onChange={(e) => setF({ ...f, isActive: e.target.checked })} 
          /> 
          <span>Active (available for selection at security gates)</span>
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : item ? 'Save Changes' : 'Create Shift'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Shifts() {
  const { user } = useAuth();
  const canEdit = user.role === 'SUPER_ADMIN';
  const confirm = useConfirm();
  const [items, setItems] = useState(null);
  const [form, setForm] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(() => {
    api.get('/shifts')
      .then((r) => setItems(r.data.items))
      .catch((e) => toast.error(errMsg(e)));
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (s) => {
    if (!(await confirm({ 
      title: 'Delete Shift?', 
      message: `Delete shift "${s.name}"? Shifts associated with gate entries cannot be deleted to preserve audit integrity (deactivate instead).`, 
      danger: true, 
      confirmText: 'Delete Shift' 
    }))) return;

    try { 
      await api.delete(`/shifts/${s._id}`); 
      toast.success('Shift deleted successfully'); 
      load(); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    }
  };

  const toggleActive = async (s) => { 
    try { 
      await api.put(`/shifts/${s._id}`, { isActive: !s.isActive }); 
      toast.success(`Shift ${s.isActive ? 'deactivated' : 'activated'}`);
      load(); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    } 
  };

  const filtered = items?.filter((s) => 
    !search.trim() || 
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <PageHeader 
        title="Shifts" 
        subtitle="Configure operational shifts and timings"
      >
        {canEdit && (
          <button className="btn btn-primary" onClick={() => setForm({})}>
            <Plus size={15} /> Add Shift
          </button>
        )}
      </PageHeader>

      <div className="card">
        <div className="toolbar">
          <div className="input-with-icon" style={{ flex: '1 1 240px' }}>
            <input 
              placeholder="Filter shifts by name…" 
              value={search} 
              onChange={(e) => setSearch(e.target.value)} 
            />
          </div>
        </div>

        {!items ? (
          <TableSkeleton rows={4} cols={4} />
        ) : filtered.length === 0 ? (
          <Empty 
            text="No shifts registered yet" 
            subtext="Click 'Add New Shift' above to configure facility shift intervals." 
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Shift Name</th>
                  <th>Operating Timings</th>
                  <th>Shift Status</th>
                  {canEdit && <th className="right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s._id}>
                    <td><b>{s.name}</b></td>
                    <td>
                      <span className="badge badge-muted">
                        <Clock size={13} style={{ verticalAlign: -1, marginRight: 4 }} />
                        {s.startTime ? `${s.startTime} – ${s.endTime || 'Open'}` : 'All-Day Unscheduled'}
                      </span>
                    </td>
                    <td><ActiveBadge active={s.isActive} /></td>
                    {canEdit && (
                      <td>
                        <div className="actions">
                          <button 
                            className="btn btn-sm" 
                            onClick={() => toggleActive(s)}
                          >
                            {s.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button 
                            className="icon-btn" 
                            onClick={() => setForm(s)} 
                            title="Edit Shift"
                          >
                            <Pencil size={18} />
                          </button>
                          <button 
                            className="icon-btn" 
                            onClick={() => remove(s)} 
                            title="Delete Shift"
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
        <ShiftForm 
          item={form._id ? form : null} 
          onClose={() => setForm(null)} 
          onSaved={() => { setForm(null); load(); }} 
        />
      )}
    </>
  );
}
