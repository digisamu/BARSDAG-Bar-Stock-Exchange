/* The public price board: meant for a TV or projector at the bar. */
(() => {
  const { api, el, money, percent, trend } = Barsdag;
  const REFRESH_MS = 4000;

  const board = document.getElementById('board');
  const ticker = document.getElementById('ticker');
  const status = document.getElementById('status');
  const clock = document.getElementById('clock');
  const cards = new Map(); // drink id -> { card, price, lastPrice }

  function card(drink) {
    const parts = {
      name: el('div', { class: 'quote-name' }),
      description: el('div', { class: 'quote-description' }),
      price: el('div', { class: 'quote-price' }),
      change: el('div', { class: 'quote-change' }),
    };
    const node = el('article', { class: 'quote' }, parts.name, parts.description, parts.price, parts.change);
    return { node, parts, lastPrice: null };
  }

  function update(entry, drink) {
    const { node, parts } = entry;
    const direction = trend(drink);
    parts.name.textContent = drink.name;
    parts.description.textContent = drink.description || '';
    parts.price.textContent = money(drink.currentPrice);
    parts.change.textContent =
      (direction === 'up' ? '▲ ' : direction === 'down' ? '▼ ' : '● ') + percent(drink.changePercent);
    node.className = 'quote ' + direction;

    const price = Number(drink.currentPrice);
    if (entry.lastPrice !== null && price !== entry.lastPrice) {
      const flash = price > entry.lastPrice ? 'flash-up' : 'flash-down';
      node.classList.remove('flash-up', 'flash-down');
      void node.offsetWidth; // restart the animation
      node.classList.add(flash);
    }
    entry.lastPrice = price;
  }

  function render(drinks) {
    if (!drinks.length) {
      cards.clear();
      board.replaceChildren(el('p', { class: 'board-empty' },
        'No drinks on the menu yet. Add them on the staff page.'));
      ticker.replaceChildren();
      return;
    }

    const seen = new Set();
    const nodes = drinks.map((drink) => {
      seen.add(drink.id);
      let entry = cards.get(drink.id);
      if (!entry) {
        entry = card(drink);
        cards.set(drink.id, entry);
      }
      update(entry, drink);
      return entry.node;
    });
    for (const id of [...cards.keys()]) if (!seen.has(id)) cards.delete(id);
    board.replaceChildren(...nodes);

    // Two copies of the tape so it can loop without a gap.
    const tape = () => drinks.map((d) => el('span', { class: 'tick ' + trend(d) },
      el('b', {}, d.name.toUpperCase()), ' ', money(d.currentPrice), ' ',
      trend(d) === 'up' ? '▲' : trend(d) === 'down' ? '▼' : '●', ' ', percent(d.changePercent)));
    ticker.replaceChildren(...tape(), ...tape());
    ticker.style.animationDuration = Math.max(20, drinks.length * 5) + 's';
  }

  async function refresh() {
    try {
      render(await api.get('/api/drinks'));
      status.textContent = '';
      status.classList.remove('offline');
    } catch {
      status.textContent = 'Connection lost, retrying…';
      status.classList.add('offline');
    }
  }

  function tick() {
    clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  Barsdag.loadSettings().then((settings) => {
    document.getElementById('bar-name').textContent = settings.barName;
  });
  tick();
  setInterval(tick, 1000);
  refresh();
  setInterval(refresh, REFRESH_MS);
})();
