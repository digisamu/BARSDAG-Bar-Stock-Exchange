import { useState } from 'react';
import { api, ApiError } from '../../shared/api';
import { localDateTime } from '../../shared/format';
import { useApp } from '../context';
import { Button, Card, Field, PageHeader } from '../components/ui';

const EMPTY = { current: '', next: '', repeat: '' };

export function Account() {
  const { user, notify, fail, signOut } = useApp();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (form.next !== form.repeat) {
      setError('The new passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/api/auth/password', { currentPassword: form.current, newPassword: form.next });
      setForm(EMPTY);
      notify('Password changed');
    } catch (e) {
      // A wrong current password or a too-short new one: show it by the form, not as a passing message.
      if (e instanceof ApiError && e.status === 400) setError(e.message);
      else fail(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Account" />
      <div className="account">
        <Card>
          <dl className="details">
            <dt>Username</dt><dd>{user.username}</dd>
            <dt>Role</dt><dd>{user.role === 'ADMIN' ? 'Admin' : 'Staff'}</dd>
            <dt>Account since</dt><dd>{localDateTime(user.createdAt)}</dd>
          </dl>
          <Button onClick={() => signOut()}>Log out</Button>
        </Card>
        <Card title="Change password">
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <Field label="Current password">
              <input type="password" required autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
            </Field>
            <Field label="New password" hint="At least 6 characters.">
              <input type="password" required minLength={6} maxLength={72} autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
            </Field>
            <Field label="New password again">
              <input type="password" required autoComplete="new-password" value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value })} />
            </Field>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div>
              <Button type="submit" variant="primary" busy={busy}>Change password</Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
