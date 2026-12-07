import { useState } from 'react';
import { KeyRound, LogOut } from 'lucide-react';
import { api } from '../../shared/api';
import { localDateTime } from '../../shared/format';
import { useApp } from '../context';
import { Badge, Button, Card, Field, PageHeader } from '../components/ui';

export function Account() {
  const { user, notify, fail, signOut } = useApp();
  const [form, setForm] = useState({ current: '', next: '', repeat: '' });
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
      setForm({ current: '', next: '', repeat: '' });
      notify('Password changed');
    } catch (e) {
      if (e instanceof Error && 'status' in e && (e as { status: number }).status === 400) setError(e.message);
      else fail(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="My account" />
      <div className="account-grid">
        <Card title="Signed in">
          <dl className="details">
            <div><dt>Username</dt><dd>{user.username}</dd></div>
            <div><dt>Role</dt><dd><Badge tone={user.role === 'ADMIN' ? 'blue' : 'neutral'}>{user.role === 'ADMIN' ? 'Admin' : 'Staff'}</Badge></dd></div>
            <div><dt>Account since</dt><dd>{localDateTime(user.createdAt)}</dd></div>
          </dl>
          <Button icon={<LogOut size={18} />} onClick={() => signOut()}>Log out</Button>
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
              <Button type="submit" variant="primary" icon={<KeyRound size={18} />} busy={busy}>Change password</Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
