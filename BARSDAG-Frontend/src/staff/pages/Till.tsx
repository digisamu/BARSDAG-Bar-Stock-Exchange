import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, Search, ShoppingCart, Trash2, CheckCircle2 } from 'lucide-react';
import { api } from '../../shared/api';
import { ARROWS, direction, percent } from '../../shared/format';
import { useInterval } from '../../shared/hooks';
import type { Drink, Order } from '../../shared/types';
import { useApp } from '../context';
import { Button, Empty, PageHeader } from '../components/ui';

export function Till() {
  const { money, fail } = useApp();
  const [drinks, setDrinks] = useState<Drink[] | null>(null);
  const [cart, setCart] = useState<Map<number, number>>(new Map());
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  const load = useCallback(() => {
    api.get<Drink[]>('/api/drinks').then(setDrinks).catch(fail);
  }, [fail]);
  useEffect(load, [load]);
  useInterval(load, 5000);
  useInterval(() => setLastOrder(null), lastOrder ? 12_000 : null);

  const byId = useMemo(() => new Map((drinks ?? []).map((d) => [d.id, d])), [drinks]);
  const lines = [...cart.entries()].filter(([id]) => byId.has(id)).map(([id, quantity]) => ({ drink: byId.get(id)!, quantity }));
  const units = lines.reduce((sum, line) => sum + line.quantity, 0);
  const estimate = lines.reduce((sum, line) => sum + line.drink.currentPrice * line.quantity, 0);
  const visible = (drinks ?? []).filter((d) => d.name.toLowerCase().includes(query.trim().toLowerCase()));

  function change(id: number, delta: number) {
    setCart((current) => {
      const next = new Map(current);
      const quantity = Math.min(99, (next.get(id) ?? 0) + delta);
      if (quantity <= 0) next.delete(id);
      else next.set(id, quantity);
      return next;
    });
  }

  async function place() {
    setBusy(true);
    try {
      const order = await api.post<Order>('/api/orders', {
        note: note.trim() || null,
        items: lines.map((line) => ({ drinkId: line.drink.id, quantity: line.quantity })),
      });
      setLastOrder(order);
      setCart(new Map());
      setNote('');
      load();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  // On a narrow screen the order sits below the drinks: while its buttons are out of sight, a bar at the bottom of
  // the screen shows the total and jumps to it.
  const cartRef = useRef<HTMLElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const [footVisible, setFootVisible] = useState(true);
  useEffect(() => {
    const foot = footRef.current;
    if (!foot) return;
    const observer = new IntersectionObserver(([entry]) => setFootVisible(entry.isIntersecting));
    observer.observe(foot);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="till">
      <div className="till-drinks">
        <PageHeader
          title="Till"
          subtitle="Tap a drink to add it. Prices are live."
          actions={
            <label className="search">
              <Search size={18} aria-hidden="true" />
              <input type="search" placeholder="Find a drink" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Find a drink" />
            </label>
          }
        />
        {drinks === null ? (
          <div className="loading">Loading the menu…</div>
        ) : drinks.length === 0 ? (
          <Empty title="No drinks on the menu yet">An admin can add drinks on the Menu page.</Empty>
        ) : (
          <div className="drink-grid">
            {visible.map((drink) => {
              const dir = direction(drink.changePercent);
              const inCart = cart.get(drink.id);
              return (
                <button key={drink.id} type="button" className={`drink-btn${inCart ? ' selected' : ''}`} onClick={() => change(drink.id, 1)}>
                  {inCart && <span className="qty-badge">{inCart}</span>}
                  <span className="drink-name">{drink.name}</span>
                  {drink.description && <span className="drink-desc">{drink.description}</span>}
                  <span className="drink-foot">
                    <span className="drink-price">{money(drink.currentPrice)}</span>
                    <span className={`trend ${dir}`} title="Compared with the base price">
                      <span aria-hidden="true">{ARROWS[dir]}</span> {percent(drink.changePercent)}
                    </span>
                  </span>
                </button>
              );
            })}
            {visible.length === 0 && <p className="muted">No drink matches “{query}”.</p>}
          </div>
        )}
      </div>

      <aside className="cart" aria-label="Current order" ref={cartRef}>
        {lastOrder && (
          <div className="placed" role="status">
            <CheckCircle2 size={22} />
            <div>
              <strong>Order {lastOrder.number} placed</strong>
              <span>{lastOrder.items.map((i) => `${i.quantity}× ${i.drinkName}`).join(', ')}</span>
            </div>
            <span className="placed-total">{money(lastOrder.total)}</span>
          </div>
        )}
        <div className="cart-head">
          <h2>New order</h2>
          {units > 0 && <span className="muted">{units} {units === 1 ? 'drink' : 'drinks'}</span>}
        </div>
        {lines.length === 0 ? (
          <Empty icon={<ShoppingCart size={28} />} title="Nothing here yet">Tap a drink to start an order.</Empty>
        ) : (
          <ul className="cart-lines">
            {lines.map(({ drink, quantity }) => (
              <li key={drink.id}>
                <div className="line-info">
                  <strong>{drink.name}</strong>
                  <span>{money(drink.currentPrice)} each</span>
                </div>
                <div className="stepper">
                  <button type="button" aria-label={`One less ${drink.name}`} onClick={() => change(drink.id, -1)}><Minus size={16} /></button>
                  <span aria-live="polite">{quantity}</span>
                  <button type="button" aria-label={`One more ${drink.name}`} onClick={() => change(drink.id, 1)}><Plus size={16} /></button>
                </div>
                <span className="line-total">{money(drink.currentPrice * quantity)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="cart-foot" ref={footRef}>
          <input
            className="note"
            placeholder="Note (table, name…)"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            aria-label="Note"
          />
          <div className="cart-total">
            <span>Total</span>
            <strong>≈ {money(estimate)}</strong>
          </div>
          <p className="cart-hint">Each drink in the order moves the market, so the final total can differ slightly.</p>
          <div className="cart-buttons">
            <Button variant="ghost" icon={<Trash2 size={18} />} disabled={lines.length === 0 || busy} onClick={() => setCart(new Map())}>Clear</Button>
            <Button variant="primary" size="lg" className="place" disabled={lines.length === 0} busy={busy} onClick={place}>
              Place order
            </Button>
          </div>
        </div>
      </aside>

      {units > 0 && !footVisible && (
        <div className="order-bar">
          <span>
            <strong>{units} {units === 1 ? 'drink' : 'drinks'}</strong> · ≈ {money(estimate)}
          </span>
          <Button variant="primary" onClick={() => cartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            Review order
          </Button>
        </div>
      )}
    </div>
  );
}
