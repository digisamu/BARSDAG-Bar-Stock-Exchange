import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { login } from '../../shared/api';
import type { User } from '../../shared/types';
import { Button, Field } from '../components/ui';

export function Login({ barName, message, onLogin }: { barName: string; message: string | null; onLogin: (user: User) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      onLogin(await login(username.trim(), password));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not log in.');
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form
        className="login-card"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="login-brand">
          <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" /><path d="M6 22l6-7 5 4 9-10" /></svg>
          <h1>{barName}</h1>
          <p>Staff login</p>
        </div>
        {message && <p className="notice">{message}</p>}
        <Field label="Username">
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
        </Field>
        <Field label="Password">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary" size="lg" icon={<LogIn size={18} />} busy={busy}>Log in</Button>
        <a className="login-board" href="/">Open the price board</a>
      </form>
    </div>
  );
}
