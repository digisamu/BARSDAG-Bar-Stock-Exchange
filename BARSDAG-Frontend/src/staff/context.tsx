import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError } from '../shared/api';
import { money as formatMoney } from '../shared/format';
import type { Settings, User } from '../shared/types';

interface Toast {
  id: number;
  message: string;
  error: boolean;
}

interface AppContextValue {
  user: User;
  settings: Settings;
  isAdmin: boolean;
  money: (value: number) => string;
  notify: (message: string, error?: boolean) => void;
  /** Shows the server's explanation, or sends the user back to the login page if the session ended. */
  fail: (error: unknown) => void;
  setUser: (user: User) => void;
  signOut: (reason?: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp outside AppProvider');
  return value;
}

/**
 * Runs changes against the server one at a time: `run` reports success with `message` (or the error), then calls
 * `reload`, and resolves to whether it worked.
 */
export function useAction(reload: () => void) {
  const { notify, fail } = useApp();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      notify(message);
      reload();
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  }, [notify, fail, reload]);
  return { busy, run };
}

interface ProviderProps {
  user: User;
  settings: Settings;
  setUser: (user: User) => void;
  signOut: (reason?: string) => void;
  children: ReactNode;
}

export function AppProvider({ user, settings, setUser, signOut, children }: ProviderProps) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const notify = useCallback((message: string, error = false) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-2), { id, message, error }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), error ? 6000 : 3500);
  }, []);

  const fail = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      signOut('Your session has ended. Please log in again.');
      return;
    }
    notify(error instanceof Error ? error.message : 'Something went wrong.', true);
  }, [notify, signOut]);

  const value = useMemo<AppContextValue>(() => ({
    user,
    settings,
    isAdmin: user.role === 'ADMIN',
    money: (amount: number) => formatMoney(amount, settings.currency),
    notify,
    fail,
    setUser,
    signOut,
  }), [user, settings, notify, fail, setUser, signOut]);

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <p key={toast.id} className={toast.error ? 'toast error' : 'toast'}>{toast.message}</p>
        ))}
      </div>
    </AppContext.Provider>
  );
}
