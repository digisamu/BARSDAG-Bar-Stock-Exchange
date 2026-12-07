import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../shared/api';
import { useInterval } from '../../shared/hooks';
import type { Drink, Order } from '../../shared/types';
import { useApp } from '../context';
import { Button, PageHeader, Trend } from '../components/ui';

const drinksLabel = (units: number) => `${units} ${units === 1 ? 'drink' : 'drinks'}`;
const itemsText = (order: Order) => order.items.map((i) => `${i.quantity}× ${i.drinkName}`).join(', ');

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

  // On a narrow screen the order sits below the drinks. While its buttons are out of sight, a bar at the bottom of
  // the screen shows the total and jumps to it.
  const cartRef = useRef<HTMLElement>(null);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const [buttonsVisible, setButtonsVisible] = useState(true);
  useEffect(() => {
    const buttons = buttonsRef.current;
    if (!buttons) return;
    const observer = new IntersectionObserver(([entry]) => setButtonsVisible(entry.isIntersecting));
    observer.observe(buttons);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="till">
      <div>
        <PageHeader
          title="Till"
          actions={
            <input type="search" className="search" placeholder="Find a drink" aria-label="Find a drink"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          }
        />
        {drinks === null ? (
          <p className="muted">Loading the menu…</p>
        ) : drinks.length === 0 ? (
          <p className="muted">No drinks on the menu yet. An admin can add them under Menu.</p>
        ) : (
          <div className="drink-grid">
            {visible.map((drink) => {
              const inCart = cart.get(drink.id);
              return (
                <button key={drink.id} type="button" className={inCart ? 'drink selected' : 'drink'} onClick={() => change(drink.id, 1)}>
                  <span className="drink-name">{drink.name}</span>
                  {inCart && <span className="drink-qty">×{inCart}</span>}
                  {drink.description && <span className="drink-desc">{drink.description}</span>}
                  <span className="drink-price">{money(drink.currentPrice)}</span>
                  <Trend change={drink.changePercent} />
                </button>
              );
            })}
            {visible.length === 0 && <p className="muted">No drink matches “{query}”.</p>}
          </div>
        )}
      </div>

      <aside className="cart" aria-label="Current order" ref={cartRef}>
        {lastOrder && (
          <p className="placed" role="status">
            Order {lastOrder.number} placed: {itemsText(lastOrder)}, {money(lastOrder.total)}
          </p>
        )}
        <h2>New order</h2>
        {lines.length === 0 ? (
          <p className="muted">Tap a drink to add it.</p>
        ) : (
          <ul className="cart-lines">
            {lines.map(({ drink, quantity }) => (
              <li key={drink.id}>
                <span className="line-name">
                  {drink.name}
                  <span className="muted">{money(drink.currentPrice)} each</span>
                </span>
                <span className="stepper">
                  <button type="button" aria-label={`One less ${drink.name}`} onClick={() => change(drink.id, -1)}>−</button>
                  <span aria-live="polite">{quantity}</span>
                  <button type="button" aria-label={`One more ${drink.name}`} onClick={() => change(drink.id, 1)}>+</button>
                </span>
                <span className="num">{money(drink.currentPrice * quantity)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="cart-foot">
          <input placeholder="Note (table, name…)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" />
          <p className="cart-total">
            <span>Estimated total</span>
            <strong>{money(estimate)}</strong>
          </p>
          <div className="cart-buttons" ref={buttonsRef}>
            <Button disabled={lines.length === 0 || busy} onClick={() => setCart(new Map())}>Clear</Button>
            <Button variant="primary" className="place" disabled={lines.length === 0} busy={busy} onClick={place}>Place order</Button>
          </div>
        </div>
      </aside>

      {units > 0 && !buttonsVisible && (
        <div className="order-bar">
          <span>{drinksLabel(units)}, about {money(estimate)}</span>
          <Button variant="primary" onClick={() => cartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            Review order
          </Button>
        </div>
      )}
    </div>
  );
}
