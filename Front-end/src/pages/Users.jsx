import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Pencil, Plus, Trash2, UserPlus, Shield, UserCheck, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/Confirm';
import Modal from '../components/Modal';
import { ActiveBadge, Empty, Field, PageHeader, RoleBadge, TableSkeleton } from '../components/ui';
import { ROLE_LABEL, fmtDateTime } from '../utils/format';
import { useSettings } from '../context/SettingsContext';

function UserForm({ item, rolesList, isSuper, onClose, onSaved }) {
  const [f, setF] = useState({ 
    name: item?.name || '', 
    username: item?.username || '', 
    email: item?.email || '', 
    role: item?.role || 'SECURITY', 
    password: '', 
    isActive: item?.isActive ?? true 
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (item) {
        await api.put(`/users/${item._id}`, { name: f.name, email: f.email, role: f.role, isActive: f.isActive });
      } else {
        await api.post('/users', f);
      }
      toast.success(item ? 'User updated successfully' : 'New user created successfully');
      onSaved();
    } catch (err) { 
      toast.error(errMsg(err)); 
    } finally { 
      setBusy(false); 
    }
  };

  return (
    <Modal title={item ? 'Edit User' : 'Add User'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Full Name" required>
          <input 
            value={f.name} 
            onChange={(e) => setF({ ...f, name: e.target.value })} 
            required 
            maxLength={100} 
            placeholder="Official full name"
          />
        </Field>
        <div className="grid2">
          <Field label="Username" required>
            <input 
              value={f.username} 
              onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase() })} 
              required 
              minLength={3} 
              disabled={!!item} 
              autoCapitalize="none" 
              placeholder="e.g. security_01"
            />
          </Field>
          <Field label="Role" required>
            <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              {rolesList && rolesList.length > 0 ? (
                rolesList
                  .filter((r) => isSuper || r.slug !== 'SUPER_ADMIN')
                  .map((r) => (
                    <option key={r.slug} value={r.slug}>
                      {r.name}
                    </option>
                  ))
              ) : (
                <>
                  <option value="SECURITY">Gate Security</option>
                  <option value="ADMIN">Operations Admin</option>
                  {isSuper && <option value="SUPER_ADMIN">Super Admin</option>}
                </>
              )}
            </select>
          </Field>
        </div>
        <Field label="Email Address">
          <input 
            type="email" 
            value={f.email} 
            onChange={(e) => setF({ ...f, email: e.target.value })} 
            placeholder="user@company.com"
          />
        </Field>
        {!item && (
          <Field label="Password" required>
            <input 
              type="password" 
              autoComplete="new-password" 
              value={f.password} 
              onChange={(e) => setF({ ...f, password: e.target.value })} 
              required 
              placeholder="Set password"
            />
          </Field>
        )}
        <label className="check" style={{ marginTop: 8 }}>
          <input 
            type="checkbox" 
            checked={f.isActive} 
            onChange={(e) => setF({ ...f, isActive: e.target.checked })} 
          /> 
          <span>Active Account</span>
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : item ? 'Save Changes' : 'Create User'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ResetModal({ item, onClose }) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { 
      const r = await api.post(`/users/${item._id}/reset-password`, { newPassword: pw }); 
      toast.success(r.data.message || 'Password reset successfully'); 
      onClose(); 
    } catch (err) { 
      toast.error(errMsg(err)); 
    } finally { 
      setBusy(false); 
    }
  };

  return (
    <Modal title={`Reset Password – ${item.name}`} onClose={onClose} small>
      <form onSubmit={submit}>
        <Field label="New Secure Password" hint="Passwords are encrypted using bcrypt. User will be logged out everywhere." required>
          <input 
            type="password" 
            autoComplete="new-password" 
            value={pw} 
            onChange={(e) => setPw(e.target.value)} 
            required 
            placeholder="Min 8 chars, 1 uppercase, 1 number"
          />
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Resetting…' : 'Update Password'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Users() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const tz = settings?.timezone || 'Asia/Kolkata';
  const isSuper = user.role === 'SUPER_ADMIN';
  const confirm = useConfirm();
  const [items, setItems] = useState(null);
  const [rolesList, setRolesList] = useState([]);
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [reset, setReset] = useState(null);

  useEffect(() => {
    api.get('/roles')
      .then((r) => setRolesList(r.data.items || []))
      .catch(() => {});
  }, []);

  const load = useCallback(() => {
    api.get('/users', { params: { q: q || undefined } })
      .then((r) => setItems(r.data.items))
      .catch((e) => toast.error(errMsg(e)));
  }, [q]);

  useEffect(() => { 
    const t = setTimeout(load, 250); 
    return () => clearTimeout(t); 
  }, [load]);

  const remove = async (u) => {
    if (!(await confirm({ 
      title: 'Delete User Account?', 
      message: `Permanently delete ${u.name}? Users who have stamped gate entries cannot be deleted (deactivate them instead).`, 
      danger: true, 
      confirmText: 'Delete User' 
    }))) return;

    try { 
      await api.delete(`/users/${u._id}`); 
      toast.success('User deleted'); 
      load(); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    }
  };

  const toggle = async (u) => { 
    try { 
      await api.put(`/users/${u._id}`, { isActive: !u.isActive }); 
      toast.success(`Account ${u.isActive ? 'deactivated' : 'activated'}`);
      load(); 
    } catch (e) { 
      toast.error(errMsg(e)); 
    } 
  };

  return (
    <>
      <PageHeader 
        title="Users" 
        subtitle="Manage user accounts and role assignments"
      >
        {isSuper && (
          <button className="btn btn-primary" onClick={() => setForm({})}>
            <Plus size={15} /> Add User
          </button>
        )}
      </PageHeader>

      <div className="card">
        <div className="toolbar">
          <div className="input-with-icon" style={{ flex: '1 1 260px' }}>
            <input 
              placeholder="Search by full name or username…" 
              value={q} 
              onChange={(e) => setQ(e.target.value)} 
            />
          </div>
        </div>

        {!items ? (
          <TableSkeleton rows={4} cols={6} />
        ) : items.length === 0 ? (
          <Empty 
            text="No user accounts found" 
            subtext="Click 'Add User Account' to create staff access credentials." 
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User Profile</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Account Status</th>
                  <th>Last Authentication</th>
                  {isSuper && <th className="right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="avatar" style={{ width: 32, height: 32, fontSize: 13 }}>
                          {u.name ? u.name.slice(0, 1).toUpperCase() : 'U'}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700 }}>{u.name}</div>
                          {u.email && <div className="hint">{u.email}</div>}
                        </div>
                      </div>
                    </td>
                    <td><code>@{u.username}</code></td>
                    <td><RoleBadge role={u.role} /></td>
                    <td><ActiveBadge active={u.isActive} /></td>
                    <td className="nowrap">{u.lastLoginAt ? fmtDateTime(u.lastLoginAt, tz) : <span className="muted">Never signed in</span>}</td>
                    {isSuper && (
                      <td>
                        <div className="actions">
                          {u._id !== user._id && (
                            <button 
                              className="btn btn-sm" 
                              onClick={() => toggle(u)}
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                          <button 
                            className="icon-btn" 
                            title="Reset User Password" 
                            onClick={() => setReset(u)}
                          >
                            <KeyRound size={17} />
                          </button>
                          <button 
                            className="icon-btn" 
                            title="Edit User Details" 
                            onClick={() => setForm(u)}
                          >
                            <Pencil size={17} />
                          </button>
                          {u._id !== user._id && (
                            <button 
                              className="icon-btn" 
                              title="Delete User" 
                              onClick={() => remove(u)}
                              style={{ color: 'var(--red)' }}
                            >
                              <Trash2 size={17} />
                            </button>
                          )}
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
        <UserForm 
          item={form._id ? form : null} 
          rolesList={rolesList}
          isSuper={isSuper}
          onClose={() => setForm(null)} 
          onSaved={() => { setForm(null); load(); }} 
        />
      )}

      {reset && (
        <ResetModal 
          item={reset} 
          onClose={() => setReset(null)} 
        />
      )}
    </>
  );
}
