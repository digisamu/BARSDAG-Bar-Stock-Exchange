/* Shared helpers for the board and the staff pages. */
const Barsdag = (() => {
  const TOKEN_KEY = 'barsdag.token';
  let settings = { barName: 'BARSDAG', currency: '' };

  /** Calls the API. Resolves with the JSON body, rejects with an Error carrying `status` and the server's message. */
  async function request(method, path, body) {
    const headers = {};
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
      response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw Object.assign(new Error('Cannot reach the BARSDAG server.'), { status: 0 });
    }
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    if (!response.ok) {
      const message = (data && (data.detail || data.title)) || `Request failed (${response.status})`;
      throw Object.assign(new Error(message), { status: response.status });
    }
    return data;
  }

  const api = {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body ?? {}),
    put: (path, body) => request('PUT', path, body),
    del: (path) => request('DELETE', path),
  };

  async function login(username, password) {
    localStorage.removeItem(TOKEN_KEY);
    const result = await api.post('/api/auth/login', { username, password });
    localStorage.setItem(TOKEN_KEY, result.token);
    return result;
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
  }

  function hasToken() {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  }

  async function loadSettings() {
    try {
      settings = await api.get('/api/settings');
    } catch { /* keep defaults */ }
    document.title = settings.barName + (document.body.dataset.titleSuffix || '');
    return settings;
  }

  /** "$4.50" for a one-character symbol, "4.50 AZN" for a code, "4.50" without a currency. */
  function money(value) {
    const amount = Number(value).toFixed(2);
    const currency = settings.currency;
    if (!currency) return amount;
    return [...currency].length === 1 ? currency + amount : amount + ' ' + currency;
  }

  function percent(value) {
    const n = Number(value);
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }

  function trend(drink) {
    const n = Number(drink.changePercent);
    return n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
  }

  /** Builds an element. Text children are always inserted as text, never as HTML. */
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
      else if (key in node && !key.includes('-')) node[key] = value;
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : String(child));
    }
    return node;
  }

  return { api, login, logout, hasToken, loadSettings, settings: () => settings, money, percent, trend, el };
})();
