import { useEffect, useState } from 'react';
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
    document.title = `${market.barName} · Prices`;
  }, [market.barName]);

  if (!market.loaded) {
    return <p className="board-message">{market.online ? 'Loading prices…' : 'Waiting for the server…'}</p>;
  }

  return (
    <div className="board">
      <header className="board-header">
        <h1>{market.barName}</h1>
        {!market.online && <span className="offline">Reconnecting…</span>}
        <time dateTime={new Date(now).toISOString()}>{clock(now)}</time>
      </header>
      {market.drinks.length === 0 ? (
        <p className="board-message">Prices appear here as soon as drinks are on the menu.</p>
      ) : (
        <>
          <main className="board-main">
            <Tiles drinks={market.drinks} currency={market.currency} chartStart={market.chartStart} now={now} />
            <Featured drinks={market.drinks} currency={market.currency} chartStart={market.chartStart} now={now} />
          </main>
          <Ticker drinks={market.drinks} currency={market.currency} />
        </>
      )}
    </div>
  );
}

function Change({ value }: { value: number }) {
  const dir = direction(value);
  return (
    <span className={`change ${dir}`}>
      {dir !== 'flat' && <span aria-hidden="true">{ARROWS[dir]} </span>}
      {percent(value)}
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
      {pages > 1 && <p className="pager">Page {current + 1} of {pages}</p>}
    </section>
  );
}

function Tile({ drink, currency, chartStart, now }: { drink: BoardDrink; currency: string; chartStart: number; now: number }) {
  return (
    <article className={drink.flash ? `tile flash-${drink.flash}` : 'tile'}>
      <div className="tile-head">
        <h2>{drink.name}</h2>
        <Change value={drink.changePercent} />
      </div>
      {drink.description && <p className="tile-desc">{drink.description}</p>}
      <p className="tile-price">{money(drink.currentPrice, currency)}</p>
      <Sparkline points={drink.points} from={chartStart} to={now} open={drink.openPrice} direction={direction(drink.changePercent)} />
      <dl className="tile-stats">
        <div><dt>Low</dt><dd>{price(drink.dayLow)}</dd></div>
        <div><dt>High</dt><dd>{price(drink.dayHigh)}</dd></div>
        <div><dt>Sold</dt><dd>{count(drink.unitsToday)}</dd></div>
      </dl>
    </article>
  );
}

/** One drink at a time with today's full chart, taking turns every few seconds. */
function Featured({ drinks, currency, chartStart, now }: { drinks: BoardDrink[]; currency: string; chartStart: number; now: number }) {
  const [index, setIndex] = useState(0);
  const [ref, { height }] = useSize<HTMLDivElement>();
  useInterval(() => setIndex((i) => i + 1), FEATURE_MS);

  const drink = drinks[index % drinks.length];
  // The time axis covers at least half an hour, so a market that just opened doesn't stretch a few minutes wide.
  const to = Math.max(now, chartStart + 30 * 60_000);
  return (
    <section className="featured" aria-live="polite">
      <div className="featured-head">
        <h2>{drink.name}</h2>
        <p className="featured-price">{money(drink.currentPrice, currency)}</p>
        <Change value={drink.changePercent} />
      </div>
      <div className="featured-chart" ref={ref}>
        {height > 0 && (
          <PriceChart
            points={drink.points}
            from={chartStart}
            to={to}
            until={now}
            open={drink.openPrice}
            direction={direction(drink.changePercent)}
            height={height}
            format={price}
            label={`${drink.name} today: opened at ${price(drink.openPrice)}, now ${price(drink.currentPrice)}`}
          />
        )}
      </div>
      <dl className="featured-stats">
        <div><dt>Open</dt><dd>{price(drink.openPrice)}</dd></div>
        <div><dt>Low</dt><dd>{price(drink.dayLow)}</dd></div>
        <div><dt>High</dt><dd>{price(drink.dayHigh)}</dd></div>
        <div><dt>Sold today</dt><dd>{count(drink.unitsToday)}</dd></div>
      </dl>
    </section>
  );
}

function Ticker({ drinks, currency }: { drinks: BoardDrink[]; currency: string }) {
  const items = drinks.map((drink) => (
    <span className="ticker-item" key={drink.id}>
      <strong>{drink.name}</strong> {money(drink.currentPrice, currency)} <Change value={drink.changePercent} />
    </span>
  ));
  const duration = Math.max(30, drinks.length * 5);
  return (
    <footer className="ticker" aria-hidden="true">
      <div className="ticker-track" style={{ animationDuration: `${duration}s` }}>
        <div>{items}</div>
        <div>{items}</div>
      </div>
    </footer>
  );
}
