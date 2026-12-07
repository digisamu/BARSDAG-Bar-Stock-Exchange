import type { LoginResult, User } from './types';

const SESSION_KEY = 'barsdag.session';

/** An error the server explained (RFC 9457 problem detail), or a network failure (status 0). */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

interface Session {
  token: string;
  expiresAt: string;
  user: User;
}

export function currentSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    if (Date.parse(session.expiresAt) <= Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function rememberUser(user: User) {
  const session = currentSession();
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, user }));
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const session = currentSession();
  if (session) headers.Authorization = `Bearer ${session.token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('Cannot reach the BARSDAG server. Check the network connection.', 0);
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // not JSON
  }
  if (!response.ok) {
    const problem = data as { detail?: string; title?: string } | null;
    throw new ApiError(problem?.detail || problem?.title || `Request failed (${response.status})`, response.status);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown = {}) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};

export async function login(username: string, password: string): Promise<User> {
  logout();
  const result = await api.post<LoginResult>('/api/auth/login', { username, password });
  const session: Session = { token: result.token, expiresAt: result.expiresAt, user: result.user };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return result.user;
}

/** Downloads a protected file (the token has to go in a header, so a plain link cannot do it). */
export async function download(path: string, filename: string) {
  const session = currentSession();
  const response = await fetch(path, { headers: session ? { Authorization: `Bearer ${session.token}` } : {} });
  if (!response.ok) throw new ApiError(`Download failed (${response.status})`, response.status);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
