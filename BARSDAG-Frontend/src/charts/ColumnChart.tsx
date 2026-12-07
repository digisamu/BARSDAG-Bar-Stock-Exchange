import { useState } from 'react';
import { useSize } from '../shared/hooks';
import { linear, niceTicks } from './scale';

export interface Column {
  key: string;
  label: string;
  value: number;
  detail?: string;
}

interface ColumnChartProps {
  columns: Column[];
  height: number;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  label: string;
}

const LEFT = 52;
const BOTTOM = 26;
const TOP = 22;

/** Vertical columns from a zero baseline; the tallest is labeled, every column shows its value on hover. */
export function ColumnChart({ columns, height, format, formatTick = format, label }: ColumnChartProps) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const max = Math.max(...columns.map((c) => c.value), 0);
  const ticks = niceTicks(0, max > 0 ? max * 1.1 : 1, 4);
  const top = ticks[ticks.length - 1];
  const y = linear([0, top], [height - BOTTOM, TOP]);
  const band = columns.length ? (width - LEFT) / columns.length : 0;
  const barWidth = Math.min(24, band * 0.6);
  const peak = columns.reduce((best, c, i) => (c.value > columns[best].value ? i : best), 0);
  const labelEvery = Math.max(1, Math.ceil(44 / Math.max(band, 1)));

  return (
    <div className="column-chart" ref={ref} style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line className={tick === 0 ? 'baseline' : 'grid'} x1={LEFT} x2={width} y1={y(tick)} y2={y(tick)} />
              <text className="tick" x={LEFT - 8} y={y(tick)} dy="0.35em" textAnchor="end">{formatTick(tick)}</text>
            </g>
          ))}
          {columns.map((column, i) => {
            const cx = LEFT + band * i + band / 2;
            const barTop = y(column.value);
            const barHeight = y(0) - barTop;
            const r = Math.min(4, barHeight);
            const left = cx - barWidth / 2;
            const path = barHeight > 0
              ? `M${left},${y(0)}V${barTop + r}Q${left},${barTop} ${left + r},${barTop}H${left + barWidth - r}` +
                `Q${left + barWidth},${barTop} ${left + barWidth},${barTop + r}V${y(0)}Z`
              : '';
            return (
              <g
                key={column.key}
                className={active === i ? 'column active' : 'column'}
                tabIndex={0}
                aria-label={`${column.label}: ${format(column.value)}`}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <rect x={LEFT + band * i} y={TOP} width={band} height={height - TOP - BOTTOM} fill="transparent" />
                {path && <path d={path} />}
                {i === peak && column.value > 0 && (
                  <text className="value-label" x={cx} y={barTop - 6} textAnchor="middle">{format(column.value)}</text>
                )}
                {i % labelEvery === 0 && (
                  <text className="tick" x={cx} y={height - 8} textAnchor="middle">{column.label}</text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {active !== null && columns[active] && (
        <div
          className="chart-tooltip"
          style={{ left: Math.min(Math.max(LEFT + band * active + band / 2, 70), width - 70), top: 0 }}
        >
          <strong>{format(columns[active].value)}</strong>
          <span>{columns[active].label}{columns[active].detail ? ` · ${columns[active].detail}` : ''}</span>
        </div>
      )}
    </div>
  );
}
