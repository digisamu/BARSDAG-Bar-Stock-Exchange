import { useCallback, useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import {
  Archive, BarChart3, ClipboardList, DatabaseBackup, ExternalLink, LogOut, MonitorPlay, ShoppingCart, UserRound, Users,
} from 'lucide-react';
import { api, currentSession, logout, rememberUser } from '../shared/api';
import type { Settings, User } from '../shared/types';
import { AppProvider, useApp } from './context';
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
  icon: ComponentType<{ size?: number }>;
  page: ComponentType;
  adminOnly?: boolean;
}

const ROUTES: Route[] = [
  { path: 'till', label: 'Till', icon: ShoppingCart, page: Till },
  { path: 'orders', label: 'Orders', icon: ClipboardList, page: Orders },
  { path: 'menu', label: 'Menu', icon: Archive, page: MenuPage, adminOnly: true },
  { path: 'report', label: 'Report', icon: BarChart3, page: Report, adminOnly: true },
  { path: 'team', label: 'Staff', icon: Users, page: Team, adminOnly: true },
  { path: 'backups', label: 'Backups', icon: DatabaseBackup, page: Backups, adminOnly: true },
  { path: 'account', label: 'My account', icon: UserRound, page: Account },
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
        <div className="sidebar-brand">
          <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" /><path d="M6 22l6-7 5 4 9-10" /></svg>
          <div>
            <strong>{settings.barName}</strong>
            <span>Staff</span>
          </div>
        </div>
        <ul className="nav">
          {routes.map(({ path: p, label, icon: Icon }) => (
            <li key={p}>
              <a href={`#/${p}`} className={p === route.path ? 'active' : ''} aria-current={p === route.path ? 'page' : undefined}>
                <Icon size={20} />
                <span>{label}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="sidebar-foot">
          <a className="board-link" href="/" target="_blank" rel="noreferrer">
            <MonitorPlay size={18} />
            <span>Price board</span>
            <ExternalLink size={14} />
          </a>
          <div className="who">
            <div className="avatar" aria-hidden="true">{user.username.slice(0, 1).toUpperCase()}</div>
            <div className="who-text">
              <strong>{user.username}</strong>
              <span>{user.role === 'ADMIN' ? 'Admin' : 'Staff'}</span>
            </div>
            <button type="button" className="icon-btn" aria-label="Log out" title="Log out" onClick={() => signOut()}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </nav>
      <main className="content">
        <Page key={route.path} />
      </main>
    </div>
  );
}
