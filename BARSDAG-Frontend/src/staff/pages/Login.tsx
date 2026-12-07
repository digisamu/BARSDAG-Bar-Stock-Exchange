import { useState } from 'react';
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
    <main className="login">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h1>{barName}</h1>
        <p className="muted">Staff login</p>
        {message && <p className="notice">{message}</p>}
        <Field label="Username">
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
        </Field>
        <Field label="Password">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary" busy={busy}>Log in</Button>
        <a href="/">Price board</a>
      </form>
    </main>
  );
}
