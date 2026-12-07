import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Trash2, UserPlus } from 'lucide-react';
import { api } from '../../shared/api';
import type { Role, User } from '../../shared/types';
import { useApp } from '../context';
import { Badge, Button, Card, Confirm, Dialog, Field, PageHeader, Switch } from '../components/ui';

export function Team() {
  const { user: me, notify, fail } = useApp();
  const [users, setUsers] = useState<User[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', role: 'STAFF' as Role });
  const [passwordFor, setPasswordFor] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [toDelete, setToDelete] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get<User[]>('/api/users').then(setUsers).catch(fail);
  }, [fail]);
  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      notify(message);
      load();
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Staff"
        subtitle="Everyone who works the till gets their own account. Admins can also change the menu and see reports."
        actions={<Button variant="primary" icon={<UserPlus size={18} />} onClick={() => {
          setForm({ username: '', password: '', role: 'STAFF' });
          setAdding(true);
        }}>Add account</Button>}
      />
      <Card>
        {users === null ? (
          <div className="loading">Loading accounts…</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Can log in</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const self = user.id === me.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        <span className="strong">{user.username}</span> {self && <Badge tone="blue">You</Badge>}
                      </td>
                      <td>
                        <select
                          value={user.role}
                          disabled={self || busy}
                          aria-label={`Role of ${user.username}`}
                          onChange={(e) => run(() => api.put(`/api/users/${user.id}`, { role: e.target.value }),
                            `${user.username} is now ${e.target.value === 'ADMIN' ? 'an admin' : 'staff'}`)}
                        >
                          <option value="STAFF">Staff</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                      </td>
                      <td>
                        <Switch
                          checked={user.enabled}
                          disabled={self || busy}
                          label={`${user.username} can log in`}
                          onChange={(enabled) => run(() => api.put(`/api/users/${user.id}`, { enabled }),
                            enabled ? `${user.username} can log in again` : `${user.username} is locked out`)}
                        />
                      </td>
                      <td className="actions">
                        <Button variant="ghost" size="sm" icon={<KeyRound size={16} />} onClick={() => {
                          setNewPassword('');
                          setPasswordFor(user);
                        }}>Set password</Button>
                        {!self && <Button variant="ghost" size="sm" icon={<Trash2 size={16} />} onClick={() => setToDelete(user)}>Delete</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog
        title="Add an account"
        open={adding}
        onClose={() => setAdding(false)}
        onSubmit={async () => {
          if (await run(() => api.post('/api/users', form), `Account ${form.username} created`)) setAdding(false);
        }}
        footer={<><Button onClick={() => setAdding(false)}>Cancel</Button><Button type="submit" variant="primary" busy={busy}>Create account</Button></>}
      >
        <div className="form-grid">
          <Field label="Username">
            <input value={form.username} maxLength={50} required autoFocus autoComplete="off" onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </Field>
          <Field label="Password" hint="At least 6 characters. They can change it themselves under My account.">
            <input type="password" value={form.password} minLength={6} maxLength={72} required autoComplete="new-password"
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field label="Role">
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="STAFF">Staff: till and orders</option>
              <option value="ADMIN">Admin: everything</option>
            </select>
          </Field>
        </div>
      </Dialog>

      <Dialog
        title={`New password for ${passwordFor?.username ?? ''}`}
        open={passwordFor !== null}
        onClose={() => setPasswordFor(null)}
        onSubmit={async () => {
          if (passwordFor && await run(() => api.put(`/api/users/${passwordFor.id}`, { password: newPassword }),
            `Password of ${passwordFor.username} changed`)) setPasswordFor(null);
        }}
        footer={<><Button onClick={() => setPasswordFor(null)}>Cancel</Button><Button type="submit" variant="primary" busy={busy}>Set password</Button></>}
      >
        <Field label="New password" hint="At least 6 characters.">
          <input type="password" value={newPassword} minLength={6} maxLength={72} required autoFocus autoComplete="new-password"
            onChange={(e) => setNewPassword(e.target.value)} />
        </Field>
      </Dialog>

      <Confirm
        open={toDelete !== null}
        title={`Delete ${toDelete?.username ?? ''}?`}
        message="The account is removed. Orders they took stay in the history. To keep the account but stop them logging in, switch off “Can log in” instead."
        confirmLabel="Delete account"
        danger
        busy={busy}
        onConfirm={async () => {
          if (toDelete && await run(() => api.del(`/api/users/${toDelete.id}`), `Account ${toDelete.username} deleted`)) setToDelete(null);
        }}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
