import { useCallback, useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { api, currentSession, logout, rememberUser } from '../shared/api';
import type { Settings, User } from '../shared/types';
import { AppProvider, useApp } from './context';
import { Button } from './components/ui';
import { Login } from './pages/Login';
import { Till } from './pages/Till';
import { Orders } from './pages/Orders';
import { MenuPage } from './pages/Menu';
import { Team } from './pages/Team';
import { Report } from './pages/Report';
import { Backups } from './pages/Backups';
import { Account } from './pages/Account';

interface Route {
  path: string;
  label: string;
  page: ComponentType;
  adminOnly?: boolean;
}

const ROUTES: Route[] = [
  { path: 'till', label: 'Till', page: Till },
  { path: 'orders', label: 'Orders', page: Orders },
  { path: 'menu', label: 'Menu', page: MenuPage, adminOnly: true },
  { path: 'report', label: 'Report', page: Report, adminOnly: true },
  { path: 'team', label: 'Staff', page: Team, adminOnly: true },
  { path: 'backups', label: 'Backups', page: Backups, adminOnly: true },
  { path: 'account', label: 'Account', page: Account },
];

function useHashRoute(): string {
  const read = () => window.location.hash.replace(/^#\/?/, '') || 'till';
  const [path, setPath] = useState(read);
  useEffect(() => {
    const onChange = () => setPath(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return path;
}

export function App() {
  const [user, setUserState] = useState<User | null>(() => currentSession()?.user ?? null);
  const [settings, setSettings] = useState<Settings>({ barName: 'BARSDAG', currency: '' });
  const [loginMessage, setLoginMessage] = useState<string | null>(null);

  useEffect(() => {
    api.get<Settings>('/api/settings').then(setSettings).catch(() => undefined);
  }, []);
  useEffect(() => {
    document.title = `${settings.barName} · Staff`;
  }, [settings.barName]);

  const setUser = useCallback((next: User) => {
    rememberUser(next);
    setUserState(next);
  }, []);

  const signOut = useCallback((reason?: string) => {
    logout();
    setUserState(null);
    setLoginMessage(reason ?? null);
  }, []);

  // Pick up role changes or a disabled account when the page is opened again.
  useEffect(() => {
    if (!user) return;
    api.get<User>('/api/auth/me').then(setUser).catch((error) => {
      if (error?.status === 401) signOut('Your session has ended. Please log in again.');
    });
  }, []);

  if (!user) {
    return (
      <Login
        barName={settings.barName}
        message={loginMessage}
        onLogin={(next) => {
          setLoginMessage(null);
          setUserState(next);
        }}
      />
    );
  }

  return (
    <AppProvider user={user} settings={settings} setUser={setUser} signOut={signOut}>
      <Shell />
    </AppProvider>
  );
}

function Shell() {
  const { user, settings, isAdmin, signOut } = useApp();
  const path = useHashRoute();
  const routes = ROUTES.filter((route) => isAdmin || !route.adminOnly);
  const route = routes.find((r) => r.path === path) ?? routes[0];
  const Page = route.page;

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Main">
        <strong className="venue">{settings.barName}</strong>
        <ul className="nav">
          {routes.map(({ path: p, label }) => (
            <li key={p}>
              <a href={`#/${p}`} aria-current={p === route.path ? 'page' : undefined}>{label}</a>
            </li>
          ))}
        </ul>
        <div className="sidebar-foot">
          <a href="/" target="_blank" rel="noreferrer">Price board ↗</a>
          <span className="muted">Logged in as {user.username}</span>
          <Button variant="link" onClick={() => signOut()}>Log out</Button>
        </div>
      </nav>
      <main className="content">
        <Page key={route.path} />
      </main>
    </div>
  );
}
