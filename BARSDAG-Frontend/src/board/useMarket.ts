import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../shared/api';
import type { Point } from '../charts/scale';
import type { Market, MarketDrink, Tick } from '../shared/types';
import { useInterval } from '../shared/hooks';

const POLL_MS = 3000;
/** The charts start this long before the first price change of the session... */
const LEAD_IN_MS = 20 * 60_000;
/** ...or show the last hour while nothing has sold yet, instead of a flat line since the morning. */
const QUIET_WINDOW_MS = 60 * 60_000;

export interface BoardDrink extends MarketDrink {
  points: Point[];
  /** Set for a moment after the price changed, to flash the tile. */
  flash: 'up' | 'down' | null;
}

export interface MarketState {
  barName: string;
  currency: string;
  sessionStart: number;
  /** Where the charts begin: shortly before the first price change, not at the start of the business day. */
  chartStart: number;
  drinks: BoardDrink[];
  online: boolean;
  loaded: boolean;
}

/**
 * Keeps the board's copy of the market up to date: the whole session's price history once, then only the new price
 * changes every few seconds. A closed day (new session) starts the charts over.
 */
export function useMarket(): MarketState {
  const ticksByDrink = useRef(new Map<number, Tick[]>());
  const cursor = useRef(0);
  const session = useRef<number | null>(null);
  const previousPrices = useRef(new Map<number, number>());
  const flashes = useRef(new Map<number, { direction: 'up' | 'down'; until: number }>());
  const [market, setMarket] = useState<Market | null>(null);
  const [online, setOnline] = useState(true);

  const refresh = useCallback(async () => {
    try {
      let data = await api.get<Market>(`/api/market?after=${cursor.current}`);
      if (session.current !== null && data.sessionStart !== session.current) {
        // The day was closed: start the history over.
        ticksByDrink.current.clear();
        data = await api.get<Market>('/api/market?after=0');
      }
      session.current = data.sessionStart;
      cursor.current = data.lastTickId;
      for (const tick of data.ticks) {
        const list = ticksByDrink.current.get(tick.drinkId) ?? [];
        if (!list.length || list[list.length - 1].id < tick.id) list.push(tick);
        ticksByDrink.current.set(tick.drinkId, list);
      }
      const now = Date.now();
      for (const drink of data.drinks) {
        const before = previousPrices.current.get(drink.id);
        if (before !== undefined && before !== drink.currentPrice) {
          flashes.current.set(drink.id, { direction: drink.currentPrice > before ? 'up' : 'down', until: now + 1600 });
        }
        previousPrices.current.set(drink.id, drink.currentPrice);
      }
      setMarket(data);
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);
  useInterval(() => void refresh(), POLL_MS);

  const now = Date.now();
  const sessionStart = market?.sessionStart ?? now;
  let firstChange = Infinity;
  for (const ticks of ticksByDrink.current.values()) {
    const first = ticks.find((tick) => tick.at > sessionStart);
    if (first) firstChange = Math.min(firstChange, first.at);
  }
  const chartStart = Number.isFinite(firstChange)
    ? Math.max(sessionStart, firstChange - LEAD_IN_MS)
    : Math.max(sessionStart, now - QUIET_WINDOW_MS);

  const drinks: BoardDrink[] = (market?.drinks ?? []).map((drink) => {
    const ticks = ticksByDrink.current.get(drink.id) ?? [];
    // The price when the chart begins, then every change after that.
    let startPrice = drink.openPrice;
    for (const tick of ticks) if (tick.at <= chartStart) startPrice = tick.price;
    const points: Point[] = [{ t: chartStart, v: startPrice }];
    for (const tick of ticks) if (tick.at > chartStart) points.push({ t: tick.at, v: tick.price });
    const flash = flashes.current.get(drink.id);
    return { ...drink, points, flash: flash && flash.until > now ? flash.direction : null };
  });

  return {
    barName: market?.barName ?? 'BARSDAG',
    currency: market?.currency ?? '',
    sessionStart,
    chartStart,
    drinks,
    online,
    loaded: market !== null,
  };
}
