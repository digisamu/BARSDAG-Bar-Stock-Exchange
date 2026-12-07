import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { ApiError } from '../shared/api';
import { money as formatMoney } from '../shared/format';
import type { Settings, User } from '../shared/types';

interface Toast {
  id: number;
  message: string;
  kind: 'success' | 'error';
}

interface AppContextValue {
  user: User;
  settings: Settings;
  isAdmin: boolean;
  money: (value: number) => string;
  notify: (message: string, kind?: Toast['kind']) => void;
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

  const notify = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-2), { id, message, kind }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);

  const fail = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      signOut('Your session has ended. Please log in again.');
      return;
    }
    notify(error instanceof Error ? error.message : 'Something went wrong.', 'error');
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
          <div key={toast.id} className={`toast toast-${toast.kind}`}>
            {toast.kind === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}
