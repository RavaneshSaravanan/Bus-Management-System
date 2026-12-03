import { useCallback, useEffect, useState } from 'react';
import { 
  Shield, 
  ShieldCheck, 
  Plus, 
  Pencil, 
  Trash2, 
  Check, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Users,
  Lock,
  Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { Empty, Field, PageHeader, TableSkeleton } from '../components/ui';

function RoleModal({ role, groups, onClose, onSaved }) {
  const isEditing = Boolean(role?._id);
  const isSuper = role?.slug === 'SUPER_ADMIN';

  const [name, setName] = useState(role?.name || '');
  const [description, setDescription] = useState(role?.description || '');
  const [isActive, setIsActive] = useState(role ? role.isActive : true);
  const [selectedPerms, setSelectedPerms] = useState(role?.permissions || []);
  const [busy, setBusy] = useState(false);

  const togglePerm = (key) => {
    if (isSuper) return;
    setSelectedPerms((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const selectGroup = (groupPerms) => {
    if (isSuper) return;
    const keys = groupPerms.map((p) => p.key);
    setSelectedPerms((prev) => Array.from(new Set([...prev, ...keys])));
  };

  const clearGroup = (groupPerms) => {
    if (isSuper) return;
    const keys = new Set(groupPerms.map((p) => p.key));
    setSelectedPerms((prev) => prev.filter((p) => !keys.has(p)));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Role name is required');
    setBusy(true);

    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        isActive,
        permissions: isSuper ? ['*'] : selectedPerms,
      };

      if (isEditing) {
        await api.put(`/roles/${role._id}`, payload);
        toast.success('Role updated successfully');
      } else {
        await api.post('/roles', payload);
        toast.success('New role created');
      }
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={isEditing ? `Edit Role – ${role.name}` : 'Create Custom Role'}
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
          <Field label="Role Name" required>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Gate Supervisor, Transport Auditor"
              required
              disabled={isSuper}
            />
          </Field>

          <Field label="Description">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of duties and responsibilities"
            />
          </Field>
        </div>

        {!isSuper && !role?.isBuiltIn && (
          <label className="check" style={{ marginTop: 8, marginBottom: 14 }}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>Active Role (can be assigned to user accounts)</span>
          </label>
        )}

        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--text-dark)' }}>
              Permissions Matrix {isSuper && '(Full Access)'}
            </h4>
            {!isSuper && (
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--primary)' }}>
                {selectedPerms.length} permissions selected
              </span>
            )}
          </div>

          {isSuper ? (
            <div style={{ padding: '16px', background: 'var(--primary-soft)', borderRadius: 10, border: '1px solid var(--purple-200)', fontSize: 13, color: 'var(--primary-dark)' }}>
              Super Admin possesses full system-wide permissions by design.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}>
              {groups.map((g) => {
                const groupKeys = g.permissions.map((p) => p.key);
                const selectedInGroup = groupKeys.filter((k) => selectedPerms.includes(k)).length;
                const allSelected = selectedInGroup === groupKeys.length;

                return (
                  <div
                    key={g.module}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '12px 14px',
                      background: 'var(--bg-card)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-dark)' }}>
                          {g.label}
                        </span>
                        <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}>
                          {selectedInGroup} / {groupKeys.length}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-xs"
                          onClick={() => selectGroup(g.permissions)}
                          style={{ fontSize: 11, padding: '2px 8px' }}
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs"
                          onClick={() => clearGroup(g.permissions)}
                          style={{ fontSize: 11, padding: '2px 8px' }}
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                      {g.permissions.map((p) => {
                        const checked = selectedPerms.includes(p.key);
                        return (
                          <label
                            key={p.key}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 8,
                              padding: '6px 8px',
                              borderRadius: 6,
                              cursor: 'pointer',
                              background: checked ? 'var(--primary-soft)' : 'transparent',
                              border: checked ? '1px solid var(--purple-200)' : '1px solid transparent',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePerm(p.key)}
                              style={{ marginTop: 2 }}
                            />
                            <div>
                              <div style={{ fontSize: 12.5, fontWeight: checked ? 700 : 500, color: checked ? 'var(--primary-dark)' : 'var(--text-dark)' }}>
                                {p.label}
                              </div>
                              {p.desc && (
                                <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.2 }}>
                                  {p.desc}
                                </div>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="modal-actions" style={{ marginTop: 20 }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : isEditing ? 'Save Role & Permissions' : 'Create Role'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Roles() {
  const { user } = useAuth();
  const [roles, setRoles] = useState(null);
  const [groups, setGroups] = useState([]);
  const [modalRole, setModalRole] = useState(null);
  const [loading, setLoading] = useState(true);

  const isSuper = user?.role === 'SUPER_ADMIN';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, pRes] = await Promise.all([
        api.get('/roles'),
        api.get('/roles/permissions'),
      ]);
      setRoles(rRes.data.items || []);
      setGroups(pRes.data.groups || []);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleStatus = async (role) => {
    if (role.slug === 'SUPER_ADMIN') return;
    try {
      await api.patch(`/roles/${role._id}/status`);
      toast.success(`Role ${role.isActive ? 'deactivated' : 'activated'}`);
      loadData();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const deleteRole = async (role) => {
    if (role.isBuiltIn) return toast.error('Built-in system roles cannot be deleted');
    if (role.userCount > 0) {
      return toast.error(`Cannot delete role "${role.name}" because it is currently assigned to ${role.userCount} user(s).`);
    }
    if (!window.confirm(`Permanently delete custom role "${role.name}"?`)) return;

    try {
      await api.delete(`/roles/${role._id}`);
      toast.success(`Role "${role.name}" deleted`);
      loadData();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <>
      <PageHeader
        title="Role Management"
        subtitle="Define roles and configure granular permissions across all operational modules"
      >
        {isSuper && (
          <button className="btn btn-primary" onClick={() => setModalRole({})}>
            <Plus size={16} /> Create Role
          </button>
        )}
      </PageHeader>

      <div className="card">
        {loading || !roles ? (
          <TableSkeleton rows={4} cols={6} />
        ) : roles.length === 0 ? (
          <Empty text="No roles found" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Role Name</th>
                  <th>Role Code</th>
                  <th>Description</th>
                  <th>Assigned Users</th>
                  <th>Permissions</th>
                  <th>Type & Status</th>
                  {isSuper && <th className="right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => {
                  const isWildcard = r.permissions?.includes('*') || r.slug === 'SUPER_ADMIN';
                  return (
                    <tr key={r._id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Shield size={16} style={{ color: r.isBuiltIn ? 'var(--primary)' : 'var(--blue)' }} />
                          <b style={{ fontSize: 14 }}>{r.name}</b>
                        </div>
                      </td>
                      <td>
                        <code style={{ fontSize: 12, padding: '2px 6px', background: 'var(--bg-subtle)', borderRadius: 4 }}>
                          {r.slug}
                        </code>
                      </td>
                      <td style={{ maxWidth: 260, fontSize: 13, color: 'var(--text-muted)' }}>
                        {r.description || '—'}
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                          <Users size={14} style={{ color: 'var(--text-muted)' }} />
                          {r.userCount}
                        </span>
                      </td>
                      <td>
                        {isWildcard ? (
                          <span className="badge badge-in" style={{ fontWeight: 700 }}>
                            Full Access (*)
                          </span>
                        ) : (
                          <span className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                            {r.permissions?.length || 0} Permissions
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <span className="badge" style={{ background: r.isBuiltIn ? 'var(--bg-subtle)' : 'var(--blue-soft)', color: r.isBuiltIn ? 'var(--text-muted)' : 'var(--blue)' }}>
                            {r.isBuiltIn ? 'System' : 'Custom'}
                          </span>
                          <span className={`badge ${r.isActive ? 'badge-in' : 'badge-muted'}`}>
                            {r.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </td>
                      {isSuper && (
                        <td className="right">
                          <div className="actions" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Edit Role & Permissions"
                              onClick={() => setModalRole(r)}
                            >
                              <Pencil size={16} />
                            </button>
                            {!r.isBuiltIn && (
                              <button
                                type="button"
                                className="icon-btn"
                                title="Delete Custom Role"
                                onClick={() => deleteRole(r)}
                                style={{ color: 'var(--red)' }}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalRole && (
        <RoleModal
          role={modalRole._id ? modalRole : null}
          groups={groups}
          onClose={() => setModalRole(null)}
          onSaved={() => {
            setModalRole(null);
            loadData();
          }}
        />
      )}
    </>
  );
}
