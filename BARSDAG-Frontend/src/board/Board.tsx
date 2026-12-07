import { useEffect, useMemo, useState } from 'react';
import { PriceChart } from '../charts/PriceChart';
import { Sparkline } from '../charts/Sparkline';
import { ARROWS, clock, count, direction, money, percent, price } from '../shared/format';
import { useInterval, useNow, useSize } from '../shared/hooks';
import { useMarket } from './useMarket';
import type { BoardDrink } from './useMarket';

const FEATURE_MS = 10_000;
const PAGE_MS = 15_000;
/** A price tile is designed at this size (in rem) and grows to fill the screen when there are few drinks. */
const TILE_WIDTH = 17;
const TILE_HEIGHT = 12.5;
const MAX_TILE_SCALE = 1.6;

/**
 * The grid that shows the most drinks at once at the largest size: as few, as big tiles as fit, without leaving
 * half the screen empty. With more drinks than fit at the base size, the board pages through them at that size.
 */
function tileGrid(count: number, width: number, height: number, gap: number, rem: number) {
  const minWidth = TILE_WIDTH * rem;
  const minHeight = TILE_HEIGHT * rem;
  const maxColumns = Math.max(1, Math.floor((width + gap) / (minWidth + gap)));
  const maxRows = Math.max(1, Math.floor((height + gap) / (minHeight + gap)));
  if (count > maxColumns * maxRows) return { columns: maxColumns, rows: maxRows, scale: 1 };

  let best = { columns: maxColumns, rows: maxRows, scale: 1, score: -1 };
  for (let columns = 1; columns <= maxColumns; columns++) {
    const rows = Math.ceil(count / columns);
    if (rows > maxRows) continue;
    const tileWidth = (width - gap * (columns - 1)) / columns;
    const tileHeight = (height - gap * (rows - 1)) / rows;
    const scale = Math.min(tileWidth / minWidth, tileHeight / minHeight);
    // Bigger tiles win, but a grid with many empty cells counts for less.
    const score = scale * Math.sqrt(count / (columns * rows));
    if (score > best.score) best = { columns, rows, scale, score };
  }
  return { columns: best.columns, rows: best.rows, scale: Math.min(Math.max(best.scale, 1), MAX_TILE_SCALE) };
}

export function Board() {
  const market = useMarket();
  const now = useNow(1000);

  useEffect(() => {
    document.title = `${market.barName} · Drinks exchange`;
  }, [market.barName]);

  if (!market.loaded) {
    return <div className="board-message">{market.online ? 'Opening the market…' : 'Waiting for the server…'}</div>;
  }

  return (
    <div className="board">
      <Header barName={market.barName} sessionStart={market.sessionStart} now={now} online={market.online} />
      {market.drinks.length === 0 ? (
        <div className="board-message">The market opens as soon as drinks are on the menu.</div>
      ) : (
        <>
          <main className="board-main">
            <Tiles drinks={market.drinks} currency={market.currency} chartStart={market.chartStart} now={now} />
            <aside className="board-side">
              <Featured drinks={market.drinks} currency={market.currency} chartStart={market.chartStart} now={now} />
              <Movers drinks={market.drinks} currency={market.currency} />
            </aside>
          </main>
          <Ticker drinks={market.drinks} currency={market.currency} />
        </>
      )}
    </div>
  );
}

function Header({ barName, sessionStart, now, online }: { barName: string; sessionStart: number; now: number; online: boolean }) {
  return (
    <header className="board-header">
      <div className="brand">
        <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="8" />
          <path d="M6 22l6-7 5 4 9-10" />
        </svg>
        <div>
          <h1>{barName}</h1>
          <p>Drinks exchange · prices move with every order</p>
        </div>
      </div>
      <div className="session">
        <span className={online ? 'status live' : 'status offline'}>
          <span className="status-dot" aria-hidden="true" />
          {online ? 'Live' : 'Reconnecting'}
        </span>
        <span className="session-open">Market open since {clock(sessionStart)}</span>
      </div>
      <time className="board-clock" dateTime={new Date(now).toISOString()}>{clock(now, true)}</time>
    </header>
  );
}

function Delta({ change, large = false }: { change: number; large?: boolean }) {
  const dir = direction(change);
  return (
    <span className={`delta ${dir}${large ? ' large' : ''}`}>
      <span aria-hidden="true">{ARROWS[dir]}</span> {percent(change)}
    </span>
  );
}

function Tiles({ drinks, currency, chartStart, now }: { drinks: BoardDrink[]; currency: string; chartStart: number; now: number }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [page, setPage] = useState(0);

  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const gap = rem;
  // On a TV everything fits one screen (paged); on a small screen the page scrolls instead.
  const compact = window.matchMedia('(max-width: 1100px)').matches;
  const grid = compact
    ? { columns: Math.max(1, Math.floor((width + gap) / (TILE_WIDTH * rem + gap))), rows: 0, scale: 1 }
    : tileGrid(drinks.length, width, height, gap, rem);
  const { columns, scale } = grid;
  const rows = compact ? Math.ceil(drinks.length / columns) : grid.rows;
  const perPage = columns * rows;
  const pages = Math.max(1, Math.ceil(drinks.length / perPage));
  const current = page % pages;

  useInterval(() => setPage((p) => (p + 1) % pages), pages > 1 ? PAGE_MS : null);

  const visible = drinks.slice(current * perPage, current * perPage + perPage);
  return (
    <section className="tiles-area" aria-label="Prices">
      <div
        className="tiles"
        ref={ref}
        style={{
          fontSize: `${scale}rem`,
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
          gridTemplateRows: compact ? 'none' : `repeat(${rows}, 1fr)`,
          gridAutoRows: compact ? '12.5rem' : undefined,
        }}
      >
        {width > 0 && visible.map((drink) => (
          <Tile key={drink.id} drink={drink} currency={currency} chartStart={chartStart} now={now} />
        ))}
      </div>
      {pages > 1 && (
        <div className="pager" aria-label={`Page ${current + 1} of ${pages}`}>
          {Array.from({ length: pages }, (_, i) => <span key={i} className={i === current ? 'on' : ''} />)}
        </div>
      )}
    </section>
  );
}

function Tile({ drink, currency, chartStart, now }: { drink: BoardDrink; currency: string; chartStart: number; now: number }) {
  const dir = direction(drink.changePercent);
  return (
    <article className={`tile${drink.flash ? ` flash-${drink.flash}` : ''}`}>
      <div className="tile-head">
        <div className="tile-name">
          <h2>{drink.name}</h2>
          {drink.description && <p>{drink.description}</p>}
        </div>
        <Delta change={drink.changePercent} />
      </div>
      <div className="tile-price">{money(drink.currentPrice, currency)}</div>
      <Sparkline points={drink.points} from={chartStart} to={now} open={drink.openPrice} direction={dir} />
      <dl className="tile-stats">
        <div><dt>Low</dt><dd>{price(drink.dayLow)}</dd></div>
        <div><dt>High</dt><dd>{price(drink.dayHigh)}</dd></div>
        <div><dt>Sold</dt><dd>{count(drink.unitsToday)}</dd></div>
      </dl>
    </article>
  );
}

function Featured({ drinks, currency, chartStart, now }: { drinks: BoardDrink[]; currency: string; chartStart: number; now: number }) {
  const [index, setIndex] = useState(0);
  const [ref, { height }] = useSize<HTMLDivElement>();
  useInterval(() => setIndex((i) => i + 1), FEATURE_MS);

  const drink = drinks[index % drinks.length];
  const to = Math.max(now, chartStart + 30 * 60_000);
  const dir = direction(drink.changePercent);
  return (
    <section className="card featured" aria-live="polite">
      <div className="featured-head">
        <div>
          <span className="eyebrow">In focus</span>
          <h2>{drink.name}</h2>
        </div>
        <div className="featured-price">
          <span>{money(drink.currentPrice, currency)}</span>
          <Delta change={drink.changePercent} large />
        </div>
      </div>
      <div className="featured-chart" ref={ref}>
        {height > 0 && (
          <PriceChart
            points={drink.points}
            from={chartStart}
            to={to}
            until={now}
            open={drink.openPrice}
            direction={dir}
            height={height}
            format={price}
            label={`${drink.name} today: opened at ${price(drink.openPrice)}, now ${price(drink.currentPrice)}`}
          />
        )}
      </div>
      <dl className="featured-stats">
        <div><dt>Open</dt><dd>{price(drink.openPrice)}</dd></div>
        <div><dt>Day low</dt><dd>{price(drink.dayLow)}</dd></div>
        <div><dt>Day high</dt><dd>{price(drink.dayHigh)}</dd></div>
        <div><dt>Sold today</dt><dd>{count(drink.unitsToday)}</dd></div>
      </dl>
      <div className="featured-progress" aria-hidden="true">
        {drinks.length <= 24 && drinks.map((d, i) => <span key={d.id} className={i === index % drinks.length ? 'on' : ''} />)}
      </div>
    </section>
  );
}

function Movers({ drinks, currency }: { drinks: BoardDrink[]; currency: string }) {
  const { rising, falling } = useMemo(() => ({
    rising: drinks.filter((d) => d.changePercent > 0).sort((a, b) => b.changePercent - a.changePercent).slice(0, 3),
    falling: drinks.filter((d) => d.changePercent < 0).sort((a, b) => a.changePercent - b.changePercent).slice(0, 3),
  }), [drinks]);

  return (
    <section className="card movers">
      <MoverList title="Rising" drinks={rising} currency={currency} empty="Nothing above its opening price yet" />
      <MoverList title="Bargains" drinks={falling} currency={currency} empty="Nothing below its opening price yet" />
    </section>
  );
}

function MoverList({ title, drinks, currency, empty }: { title: string; drinks: BoardDrink[]; currency: string; empty: string }) {
  return (
    <div className="mover-list">
      <h3>{title}</h3>
      {drinks.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ol>
          {drinks.map((drink) => (
            <li key={drink.id}>
              <span className="mover-name">{drink.name}</span>
              <span className="mover-price">{money(drink.currentPrice, currency)}</span>
              <Delta change={drink.changePercent} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Ticker({ drinks, currency }: { drinks: BoardDrink[]; currency: string }) {
  const items = drinks.map((drink) => {
    const dir = direction(drink.changePercent);
    return (
      <span className="ticker-item" key={drink.id}>
        <span className="ticker-name">{drink.name}</span>
        <span className="ticker-price">{money(drink.currentPrice, currency)}</span>
        <span className={`delta ${dir}`}>{ARROWS[dir]} {percent(drink.changePercent)}</span>
      </span>
    );
  });
  const duration = Math.max(30, drinks.length * 5);
  return (
    <footer className="ticker" aria-hidden="true">
      <div className="ticker-track" style={{ animationDuration: `${duration}s` }}>
        <div className="ticker-group">{items}</div>
        <div className="ticker-group">{items}</div>
      </div>
    </footer>
  );
}
