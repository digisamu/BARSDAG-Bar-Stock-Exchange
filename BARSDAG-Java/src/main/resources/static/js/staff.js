/* The staff app: a till for bartenders, plus menu, staff and reports for admins. */
(() => {
  const { api, el, money, percent, trend } = Barsdag;
  const root = document.getElementById('root');
  const toastBox = document.getElementById('toast');

  const state = { me: null, drinks: [], ticket: new Map(), timer: null };

  const VIEWS = [
    { id: 'sell', label: 'Sell', render: renderSell },
    { id: 'orders', label: 'Orders', render: renderOrders },
    { id: 'menu', label: 'Menu', render: renderMenu, adminOnly: true },
    { id: 'staff', label: 'Staff', render: renderStaff, adminOnly: true },
    { id: 'report', label: 'Report', render: renderReport, adminOnly: true },
    { id: 'account', label: 'Account', render: renderAccount },
  ];

  // ---------------------------------------------------------------- helpers

  const isAdmin = () => state.me && state.me.role === 'ADMIN';

  let toastTimer;
  function toast(message, kind = 'info') {
    toastBox.textContent = message;
    toastBox.className = 'toast show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastBox.className = 'toast'; }, 3500);
  }

  function fail(error) {
    if (error.status === 401) {
      Barsdag.logout();
      showLogin('Your session has ended. Please log in again.');
    } else {
      toast(error.message, 'error');
    }
  }

  function startTimer(fn, ms) {
    stopTimer();
    state.timer = setInterval(fn, ms);
  }

  function stopTimer() {
    clearInterval(state.timer);
    state.timer = null;
  }

  function when(iso) {
    return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function field(label, input) {
    return el('label', { class: 'field' }, el('span', {}, label), input);
  }

  function button(label, onclick, kind = '') {
    return el('button', { type: 'button', class: kind, onclick }, label);
  }

  /** @param numeric indexes of the right-aligned (number) columns */
  function table(headers, body, numeric = []) {
    const head = headers.map((h, i) => el('th', { class: numeric.includes(i) ? 'num' : null }, h));
    return el('div', { class: 'table-wrap' },
      el('table', { class: 'table' }, el('thead', {}, el('tr', {}, head)), body));
  }

  function emptyRow(columns, text) {
    return el('tr', {}, el('td', { colSpan: columns, class: 'muted' }, text));
  }

  /** Runs an action with its button disabled, reporting errors. */
  async function busy(btn, action) {
    btn.disabled = true;
    try {
      await action();
    } catch (error) {
      fail(error);
    } finally {
      btn.disabled = false;
    }
  }

  // ---------------------------------------------------------------- login and shell

  function showLogin(message = '') {
    stopTimer();
    state.me = null;
    const username = el('input', { name: 'username', autocomplete: 'username', required: true, autofocus: true });
    const password = el('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
    const error = el('p', { class: 'form-error', role: 'alert' }, message);
    const submit = el('button', { type: 'submit', class: 'primary' }, 'Log in');

    const form = el('form', {
      class: 'panel login-card',
      onsubmit: async (event) => {
        event.preventDefault();
        error.textContent = '';
        submit.disabled = true;
        try {
          state.me = (await Barsdag.login(username.value.trim(), password.value)).user;
          showApp();
        } catch (e) {
          error.textContent = e.message;
          password.select();
        } finally {
          submit.disabled = false;
        }
      },
    },
      el('h1', { class: 'bar-name' }, Barsdag.settings().barName),
      el('p', { class: 'muted' }, 'Staff login'),
      field('Username', username), field('Password', password), error, submit);

    root.replaceChildren(el('div', { class: 'login-wrap' }, form,
      el('a', { href: 'index.html', class: 'muted' }, 'Open the price board')));
    username.focus();
  }

  function logout() {
    Barsdag.logout();
    state.ticket.clear();
    showLogin();
  }

  function showApp() {
    const nav = el('nav', { class: 'tabs' }, VIEWS.filter((v) => !v.adminOnly || isAdmin()).map((v) =>
      el('button', { type: 'button', class: 'tab', 'data-view': v.id, onclick: () => switchView(v.id) }, v.label)));

    const header = el('header', { class: 'app-header' },
      el('div', { class: 'brand' }, Barsdag.settings().barName),
      nav,
      el('div', { class: 'whoami' },
        el('span', {}, state.me.username),
        el('span', { class: 'badge' }, state.me.role),
        el('a', { href: 'index.html', target: '_blank', rel: 'noopener' }, 'Board'),
        button('Log out', logout, 'ghost')));

    root.replaceChildren(header, el('main', { id: 'view', class: 'view' }));
    switchView('sell');
  }

  function switchView(id) {
    stopTimer();
    for (const tab of root.querySelectorAll('.tab')) tab.classList.toggle('active', tab.dataset.view === id);
    const main = document.getElementById('view');
    main.replaceChildren();
    VIEWS.find((v) => v.id === id).render(main);
  }

  // ---------------------------------------------------------------- sell

  function renderSell(main) {
    const grid = el('div', { class: 'drink-buttons' });
    const lines = el('ul', { class: 'ticket-lines' });
    const total = el('div', { class: 'ticket-total' });
    const note = el('input', { placeholder: 'Note: table, name… (optional)', maxLength: 200 });
    const placeButton = el('button', { type: 'button', class: 'primary big', onclick: place }, 'Place order');
    const lastOrder = el('div', { class: 'last-order' });

    main.append(el('div', { class: 'sell-layout' },
      el('section', { class: 'panel' }, el('h2', {}, 'Tap a drink to add it'), grid),
      el('aside', { class: 'panel ticket' },
        el('h2', {}, 'Order'), lines, total, note,
        el('div', { class: 'row' }, button('Clear', () => { state.ticket.clear(); drawTicket(); }, 'ghost'), placeButton),
        lastOrder)));

    // Tiles are updated in place: rebuilding them on every refresh could swallow a tap mid-press.
    const tiles = new Map();
    let tileOrder = '';

    function drawDrinks() {
      if (!state.drinks.length) {
        tiles.clear();
        tileOrder = '';
        grid.replaceChildren(el('p', { class: 'muted' }, isAdmin()
          ? 'The menu is empty. Add drinks under Menu.'
          : 'The menu is empty. Ask an admin to add drinks.'));
        return;
      }
      for (const drink of state.drinks) {
        let tile = tiles.get(drink.id);
        if (!tile) {
          tile = {
            name: el('span', { class: 'name' }),
            price: el('span', { class: 'price' }),
            change: el('span', { class: 'change' }),
          };
          tile.node = el('button', { type: 'button', onclick: () => change(drink.id, 1) },
            tile.name, tile.price, tile.change);
          tiles.set(drink.id, tile);
        }
        tile.node.className = 'drink-button ' + trend(drink);
        tile.name.textContent = drink.name;
        tile.price.textContent = money(drink.currentPrice);
        tile.change.textContent = percent(drink.changePercent);
      }
      const order = state.drinks.map((d) => d.id).join(',');
      if (order !== tileOrder) {
        const current = new Set(state.drinks.map((d) => d.id));
        for (const id of [...tiles.keys()]) if (!current.has(id)) tiles.delete(id);
        grid.replaceChildren(...state.drinks.map((d) => tiles.get(d.id).node));
        tileOrder = order;
      }
    }

    function drawTicket() {
      const menu = new Map(state.drinks.map((d) => [d.id, d]));
      for (const id of state.ticket.keys()) if (!menu.has(id)) state.ticket.delete(id);

      let estimate = 0;
      const items = [...state.ticket].map(([id, quantity]) => {
        const drink = menu.get(id);
        estimate += quantity * Number(drink.currentPrice);
        return el('li', {},
          el('span', { class: 'name' }, drink.name),
          el('span', { class: 'qty' },
            el('button', { type: 'button', class: 'small', 'aria-label': 'One less', onclick: () => change(id, -1) }, '−'),
            el('b', {}, quantity),
            el('button', { type: 'button', class: 'small', 'aria-label': 'One more', onclick: () => change(id, 1) }, '+')),
          el('span', { class: 'amount' }, money(quantity * Number(drink.currentPrice))));
      });
      lines.replaceChildren(...(items.length ? items : [el('li', { class: 'muted' }, 'Nothing yet')]));
      total.textContent = items.length ? 'About ' + money(estimate) : '';
      placeButton.disabled = !items.length;
    }

    function change(id, delta) {
      const quantity = Math.min((state.ticket.get(id) || 0) + delta, 99);
      if (quantity <= 0) state.ticket.delete(id); else state.ticket.set(id, quantity);
      drawTicket();
    }

    async function place() {
      const items = [...state.ticket].map(([drinkId, quantity]) => ({ drinkId, quantity }));
      placeButton.disabled = true; // re-enabled by drawTicket() if there is still something to sell
      try {
        const order = await api.post('/api/orders', { note: note.value, items });
        state.ticket.clear();
        note.value = '';
        lastOrder.replaceChildren(
          el('div', { class: 'order-number' }, 'Order #' + order.number),
          el('div', { class: 'order-total' }, 'Total ' + money(order.total)),
          el('ul', { class: 'small' }, order.items.map((line) =>
            el('li', {}, `${line.quantity} × ${line.drinkName} at ${money(line.unitPrice)}`))));
      } catch (error) {
        fail(error);
      } finally {
        await refresh();
        drawTicket();
      }
    }

    async function refresh() {
      try {
        state.drinks = await api.get('/api/drinks');
        drawDrinks();
        drawTicket();
      } catch (error) {
        fail(error);
      }
    }

    drawTicket();
    refresh();
    startTimer(refresh, 5000);
  }

  // ---------------------------------------------------------------- orders

  function renderOrders(main) {
    const body = el('tbody');
    const headers = ['#', 'Time', 'By', 'Items', 'Note', 'Total', ''];

    main.append(el('section', { class: 'panel' },
      el('div', { class: 'panel-head' }, el('h2', {}, 'Latest orders'), button('Refresh', load, 'ghost')),
      table(headers, body, [5])));

    function row(order) {
      const voidButton = isAdmin() && el('button', {
        type: 'button', class: 'small danger',
        onclick: () => {
          if (!confirm(`Void order #${order.number}? It stays on record but no longer counts as a sale. Prices are not changed back.`)) return;
          busy(voidButton, async () => {
            await api.del('/api/orders/' + order.id);
            toast(`Order #${order.number} voided`);
            await load();
          });
        },
      }, 'Void');
      const voidedLabel = order.voided && el('span', { class: 'muted small', title: `Voided by ${order.voidedBy}` }, 'Voided');
      return el('tr', { class: order.voided ? 'voided' : null },
        el('td', {}, el('b', {}, order.number)),
        el('td', {}, when(order.createdAt)),
        el('td', {}, order.createdBy),
        el('td', {}, order.items.map((line) => `${line.quantity}× ${line.drinkName}`).join(', ')),
        el('td', { class: 'muted' }, order.note || ''),
        el('td', { class: 'num' }, money(order.total)),
        el('td', {}, voidedLabel || voidButton));
    }

    async function load() {
      try {
        const orders = await api.get('/api/orders?limit=100');
        body.replaceChildren(...(orders.length ? orders.map(row) : [emptyRow(headers.length, 'No orders yet.')]));
      } catch (error) {
        fail(error);
      }
    }

    load();
    startTimer(load, 10000);
  }

  // ---------------------------------------------------------------- menu (admin)

  function renderMenu(main) {
    const activeBody = el('tbody');
    const archivedBody = el('tbody');

    const name = el('input', { placeholder: 'Name', maxLength: 60, required: true });
    const description = el('input', { placeholder: 'Description (optional)', maxLength: 255 });
    const basePrice = el('input', { type: 'number', step: '0.01', min: '0.01', placeholder: 'Base price', required: true });
    const addButton = el('button', { type: 'submit', class: 'primary' }, 'Add drink');
    const addForm = el('form', {
      class: 'inline-form',
      onsubmit: (event) => {
        event.preventDefault();
        busy(addButton, async () => {
          const drink = await api.post('/api/drinks', {
            name: name.value, description: description.value, basePrice: Number(basePrice.value),
          });
          toast(`${drink.name} is on the menu`);
          addForm.reset();
          name.focus();
          await load();
        });
      },
    }, name, description, basePrice, addButton);

    const closeDayButton = el('button', {
      type: 'button', class: 'ghost',
      onclick: () => {
        if (!confirm('Close the day? Every price goes back to its base price; the current prices are kept as closing prices.')) return;
        busy(closeDayButton, async () => {
          await api.post('/api/drinks/close-day');
          toast('Day closed, prices reset');
          await load();
        });
      },
    }, 'Close the day…');

    main.append(
      el('section', { class: 'panel' }, el('h2', {}, 'Add a drink'), addForm,
        el('p', { class: 'muted small' },
          'The base price is your normal price. The market moves it up and down within the configured range.')),
      el('section', { class: 'panel' },
        el('div', { class: 'panel-head' }, el('h2', {}, 'On the menu'), closeDayButton),
        table(['Name', 'Description', 'Base', 'Now', 'Range', ''], activeBody, [2, 3, 4])),
      el('section', { class: 'panel' }, el('h2', {}, 'Archived'),
        table(['Name', 'Description', 'Base', ''], archivedBody, [2])));

    function save(drink, changes) {
      return api.put('/api/drinks/' + drink.id, {
        name: drink.name, description: drink.description, basePrice: drink.basePrice, active: drink.active, ...changes,
      });
    }

    function activeRow(drink) {
      const archiveButton = el('button', {
        type: 'button', class: 'small danger',
        onclick: () => {
          if (!confirm(`Take ${drink.name} off the menu? Its sales history is kept and you can restore it later.`)) return;
          busy(archiveButton, async () => {
            await api.del('/api/drinks/' + drink.id);
            toast(`${drink.name} archived`);
            await load();
          });
        },
      }, 'Archive');
      const row = el('tr', {},
        el('td', {}, el('b', {}, drink.name)),
        el('td', { class: 'muted' }, drink.description || ''),
        el('td', { class: 'num' }, money(drink.basePrice)),
        el('td', { class: 'num ' + trend(drink) }, money(drink.currentPrice)),
        el('td', { class: 'num muted' }, `${money(drink.minPrice)} – ${money(drink.maxPrice)}`),
        el('td', { class: 'actions' }, button('Edit', () => row.replaceWith(editRow(drink)), 'small'), archiveButton));
      return row;
    }

    function editRow(drink) {
      const editName = el('input', { value: drink.name, maxLength: 60, 'aria-label': 'Name' });
      const editDescription = el('input', { value: drink.description || '', maxLength: 255, 'aria-label': 'Description' });
      const editBase = el('input', { type: 'number', step: '0.01', min: '0.01', value: drink.basePrice, 'aria-label': 'Base price' });
      const saveButton = el('button', {
        type: 'button', class: 'small primary',
        onclick: () => busy(saveButton, async () => {
          await save(drink, { name: editName.value, description: editDescription.value, basePrice: Number(editBase.value) });
          toast('Saved');
          await load();
        }),
      }, 'Save');
      const row = el('tr', { class: 'editing' },
        el('td', {}, editName), el('td', {}, editDescription), el('td', {}, editBase),
        el('td', { colSpan: 2, class: 'muted small' }, 'A new base price also resets the current price.'),
        el('td', { class: 'actions' }, saveButton, button('Cancel', () => row.replaceWith(activeRow(drink)), 'small ghost')));
      return row;
    }

    function archivedRow(drink) {
      const restoreButton = el('button', {
        type: 'button', class: 'small',
        onclick: () => busy(restoreButton, async () => {
          await save(drink, { active: true });
          toast(`${drink.name} is back on the menu`);
          await load();
        }),
      }, 'Restore');
      return el('tr', {},
        el('td', {}, drink.name),
        el('td', { class: 'muted' }, drink.description || ''),
        el('td', { class: 'num' }, money(drink.basePrice)),
        el('td', { class: 'actions' }, restoreButton));
    }

    async function load() {
      try {
        const [active, archived] = await Promise.all([api.get('/api/drinks'), api.get('/api/drinks/archived')]);
        activeBody.replaceChildren(...(active.length ? active.map(activeRow) : [emptyRow(6, 'No drinks yet. Add one above.')]));
        archivedBody.replaceChildren(...(archived.length ? archived.map(archivedRow) : [emptyRow(4, 'Nothing archived.')]));
      } catch (error) {
        fail(error);
      }
    }

    load();
  }

  // ---------------------------------------------------------------- staff accounts (admin)

  function renderStaff(main) {
    const body = el('tbody');

    const username = el('input', { placeholder: 'Username', required: true, pattern: '[A-Za-z0-9._\\-]{3,50}',
      title: '3-50 letters, digits, dots, dashes or underscores', autocomplete: 'off' });
    const password = el('input', { type: 'password', placeholder: 'Password (6+ characters)', required: true,
      minLength: 6, maxLength: 72, autocomplete: 'new-password' });
    const role = el('select', {}, el('option', { value: 'STAFF' }, 'Staff'), el('option', { value: 'ADMIN' }, 'Admin'));
    const addButton = el('button', { type: 'submit', class: 'primary' }, 'Add account');
    const addForm = el('form', {
      class: 'inline-form',
      onsubmit: (event) => {
        event.preventDefault();
        busy(addButton, async () => {
          const user = await api.post('/api/users', { username: username.value.trim(), password: password.value, role: role.value });
          toast(`Account ${user.username} created`);
          addForm.reset();
          await load();
        });
      },
    }, username, password, role, addButton);

    main.append(
      el('section', { class: 'panel' }, el('h2', {}, 'Add a staff account'), addForm,
        el('p', { class: 'muted small' }, 'Staff can sell and see orders. Admins can also edit the menu, accounts and reports.')),
      el('section', { class: 'panel' }, el('h2', {}, 'Accounts'),
        table(['Username', 'Role', 'Active', 'Created', ''], body)));

    function row(user) {
      const self = user.username.toLowerCase() === state.me.username.toLowerCase();
      const update = (changes, message) => api.put('/api/users/' + user.id, changes)
        .then(() => { toast(message); return load(); })
        .catch((error) => { fail(error); return load(); });

      const roleSelect = el('select', { disabled: self, 'aria-label': 'Role', onchange: () => update({ role: roleSelect.value }, 'Role changed') },
        el('option', { value: 'STAFF' }, 'Staff'),
        el('option', { value: 'ADMIN' }, 'Admin'));
      roleSelect.value = user.role;
      const enabled = el('input', { type: 'checkbox', checked: user.enabled, disabled: self, 'aria-label': 'Active',
        onchange: () => update({ enabled: enabled.checked }, enabled.checked ? 'Account enabled' : 'Account disabled') });

      const actions = el('td', { class: 'actions' });
      const showActions = () => actions.replaceChildren(
        button('Set password', showPasswordForm, 'small'),
        ...(self ? [] : [deleteButton]));
      const deleteButton = el('button', {
        type: 'button', class: 'small danger',
        onclick: () => {
          if (!confirm(`Delete the account ${user.username}? Their past orders stay in the history.`)) return;
          busy(deleteButton, async () => {
            await api.del('/api/users/' + user.id);
            toast(`Account ${user.username} deleted`);
            await load();
          });
        },
      }, 'Delete');
      function showPasswordForm() {
        const input = el('input', { type: 'password', placeholder: 'New password', minLength: 6, maxLength: 72,
          autocomplete: 'new-password', 'aria-label': 'New password' });
        const saveButton = el('button', {
          type: 'button', class: 'small primary',
          onclick: () => busy(saveButton, async () => {
            await api.put('/api/users/' + user.id, { password: input.value });
            toast(`Password of ${user.username} changed`);
            showActions();
          }),
        }, 'Save');
        actions.replaceChildren(input, saveButton, button('Cancel', showActions, 'small ghost'));
        input.focus();
      }
      showActions();

      return el('tr', {},
        el('td', {}, el('b', {}, user.username), self ? el('span', { class: 'muted' }, ' (you)') : null),
        el('td', {}, roleSelect),
        el('td', {}, enabled),
        el('td', { class: 'muted' }, when(user.createdAt)),
        actions);
    }

    async function load() {
      try {
        body.replaceChildren(...(await api.get('/api/users')).map(row));
      } catch (error) {
        fail(error);
      }
    }

    load();
  }

  // ---------------------------------------------------------------- report (admin)

  function renderReport(main) {
    const day = el('input', { type: 'date', 'aria-label': 'Business day', onchange: () => load() });
    const content = el('div');

    main.append(el('section', { class: 'panel' },
      el('div', { class: 'panel-head' }, el('h2', {}, 'Sales report'), field('Business day', day)),
      content));

    async function load() {
      try {
        const summary = await api.get('/api/sales/summary' + (day.value ? '?day=' + day.value : ''));
        day.value = summary.day;
        const rows = summary.drinks.map((d) => el('tr', {},
          el('td', {}, d.name), el('td', { class: 'num' }, d.unitsSold), el('td', { class: 'num' }, money(d.revenue))));
        content.replaceChildren(
          el('p', { class: 'muted small' }, `From ${when(summary.from)} to ${when(summary.to)}`),
          el('div', { class: 'stats' },
            el('div', { class: 'stat' }, el('span', {}, 'Revenue'), el('b', {}, money(summary.revenue))),
            el('div', { class: 'stat' }, el('span', {}, 'Orders'), el('b', {}, summary.orders)),
            el('div', { class: 'stat' }, el('span', {}, 'Drinks sold'), el('b', {}, summary.unitsSold))),
          table(['Drink', 'Sold', 'Revenue'],
            el('tbody', {}, rows.length ? rows : emptyRow(3, 'No sales on this day.')), [1, 2]));
      } catch (error) {
        fail(error);
      }
    }

    load();
  }

  // ---------------------------------------------------------------- account

  function renderAccount(main) {
    const current = el('input', { type: 'password', required: true, autocomplete: 'current-password' });
    const next = el('input', { type: 'password', required: true, minLength: 6, maxLength: 72, autocomplete: 'new-password' });
    const repeat = el('input', { type: 'password', required: true, autocomplete: 'new-password' });
    const submit = el('button', { type: 'submit', class: 'primary' }, 'Change password');
    const form = el('form', {
      class: 'stack',
      onsubmit: (event) => {
        event.preventDefault();
        if (next.value !== repeat.value) {
          toast('The new passwords do not match.', 'error');
          return;
        }
        busy(submit, async () => {
          await api.post('/api/auth/password', { currentPassword: current.value, newPassword: next.value });
          form.reset();
          toast('Password changed');
        });
      },
    }, field('Current password', current), field('New password (6+ characters)', next),
      field('New password again', repeat), submit);

    main.append(el('section', { class: 'panel narrow' },
      el('h2', {}, 'Your account'),
      el('p', {}, 'Logged in as ', el('b', {}, state.me.username), ` (${state.me.role.toLowerCase()})`),
      form));
  }

  // ---------------------------------------------------------------- start

  (async () => {
    await Barsdag.loadSettings();
    if (!Barsdag.hasToken()) {
      showLogin();
      return;
    }
    try {
      state.me = await api.get('/api/auth/me');
      showApp();
    } catch {
      Barsdag.logout();
      showLogin();
    }
  })();
})();
