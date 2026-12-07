import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/api';
import type { Role, User } from '../../shared/types';
import { useAction, useApp } from '../context';
import { Button, Card, Confirm, Dialog, Field, PageHeader } from '../components/ui';

const NEW_ACCOUNT = { username: '', password: '', role: 'STAFF' as Role };

export function Team() {
  const { user: me, fail } = useApp();
  const [users, setUsers] = useState<User[] | null>(null);
  const [form, setForm] = useState<typeof NEW_ACCOUNT | null>(null);
  const [passwordFor, setPasswordFor] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [toDelete, setToDelete] = useState<User | null>(null);

  const load = useCallback(() => {
    api.get<User[]>('/api/users').then(setUsers).catch(fail);
  }, [fail]);
  useEffect(load, [load]);
  const { busy, run } = useAction(load);

  return (
    <>
      <PageHeader title="Staff" actions={<Button variant="primary" onClick={() => setForm(NEW_ACCOUNT)}>Add account</Button>} />
      <Card>
        {users === null ? (
          <p className="muted">Loading accounts…</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Can log in</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const self = user.id === me.id;
                  return (
                    <tr key={user.id}>
                      <td>{user.username} {self && <span className="muted">(you)</span>}</td>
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
                        <input
                          type="checkbox"
                          checked={user.enabled}
                          disabled={self || busy}
                          aria-label={`${user.username} can log in`}
                          onChange={(e) => {
                            const enabled = e.target.checked;
                            void run(() => api.put(`/api/users/${user.id}`, { enabled }),
                              enabled ? `${user.username} can log in again` : `${user.username} is locked out`);
                          }}
                        />
                      </td>
                      <td className="actions">
                        <Button variant="link" onClick={() => {
                          setNewPassword('');
                          setPasswordFor(user);
                        }}>Set password</Button>
                        {!self && <Button variant="link" onClick={() => setToDelete(user)}>Delete</Button>}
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
        open={form !== null}
        onClose={() => setForm(null)}
        onSubmit={async () => {
          if (form && await run(() => api.post('/api/users', form), `Account ${form.username} created`)) setForm(null);
        }}
        footer={<><Button onClick={() => setForm(null)}>Cancel</Button><Button type="submit" variant="primary" busy={busy}>Create account</Button></>}
      >
        {form && (
          <div className="form-grid">
            <Field label="Username">
              <input value={form.username} maxLength={50} required autoFocus autoComplete="off" onChange={(e) => setForm({ ...form, username: e.target.value })} />
            </Field>
            <Field label="Password" hint="At least 6 characters. They can change it themselves under Account.">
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
        )}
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
        message="The account is removed; the orders they took stay in the history. To keep the account but stop them logging in, untick “Can log in” instead."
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
