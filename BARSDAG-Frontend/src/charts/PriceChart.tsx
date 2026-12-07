import { useId, useMemo, useState } from 'react';
import type { PointerEvent } from 'react';
import type { Direction } from '../shared/format';
import { clock } from '../shared/format';
import { useSize } from '../shared/hooks';
import { linear, niceTicks, stepPath, timeTicks, valueAt } from './scale';
import type { Point } from './scale';

interface PriceChartProps {
  /** Price changes, oldest first. The first point is the opening price at `from`. */
  points: Point[];
  from: number;
  to: number;
  /** The line stops here (now); the axis may run further. Defaults to `to`. */
  until?: number;
  open: number;
  direction: Direction;
  height: number;
  format: (value: number) => string;
  label: string;
}

const AXIS_WIDTH = 64;
const X_AXIS_HEIGHT = 28;
const TOP = 12;

/**
 * One drink's price over the session: a step line (prices jump when something sells) over a soft wash, the opening
 * price as a reference line, today's price as a tag on the axis, and a crosshair that reads any moment.
 */
export function PriceChart({ points, from, to, until = to, open, direction, height, format, label }: PriceChartProps) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<Point | null>(null);
  const gradientId = useId();

  const plot = { left: 4, right: Math.max(width - AXIS_WIDTH, 40), top: TOP, bottom: height - X_AXIS_HEIGHT };
  const series = useMemo(() => {
    const last = points[points.length - 1];
    const end = Math.min(until, to);
    return last && last.t < end ? [...points, { t: end, v: last.v }] : points;
  }, [points, until, to]);

  const values = series.map((p) => p.v).concat(open);
  let low = Math.min(...values);
  let high = Math.max(...values);
  const padding = Math.max((high - low) * 0.18, open * 0.02);
  low -= padding;
  high += padding;

  const x = linear([from, to], [plot.left, plot.right]);
  const y = linear([low, high], [plot.bottom, plot.top]);
  const yTicks = niceTicks(low, high, height > 220 ? 5 : 3).filter((v) => y(v) >= plot.top && y(v) <= plot.bottom);
  const xTicks = timeTicks(from, to, Math.max(2, Math.floor((plot.right - plot.left) / 110)));

  const line = stepPath(series, x, y);
  const area = series.length ? `${line}V${plot.bottom}H${x(series[0].t).toFixed(1)}Z` : '';
  const current = series[series.length - 1];
  const color = `var(--${direction})`;

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const time = Math.min(from + ((event.clientX - box.left) / box.width) * (to - from), Math.min(until, to));
    setHover({ t: time, v: valueAt(series, time).v });
  }

  return (
    <div className="price-chart" ref={ref} style={{ height }}>
      {width > 0 && current && (
        <svg width={width} height={height} role="img" aria-label={label}>
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.24" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>

          {yTicks.map((value) => (
            <g key={value}>
              <line className="grid" x1={plot.left} x2={plot.right} y1={y(value)} y2={y(value)} />
              <text className="tick" x={plot.right + 10} y={y(value)} dy="0.35em">{format(value)}</text>
            </g>
          ))}
          {xTicks.map((time) => (
            <text key={time} className="tick" x={x(time)} y={height - 8} textAnchor="middle">{clock(time)}</text>
          ))}

          <line className="reference" x1={plot.left} x2={plot.right} y1={y(open)} y2={y(open)} />
          <text className="reference-label" x={plot.left + 6} y={y(open) - 6}>Open {format(open)}</text>

          <path d={area} fill={`url(#${gradientId})`} />
          <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <circle className="end-dot" cx={x(current.t)} cy={y(current.v)} r={4.5} fill={color} />

          <g transform={`translate(${plot.right + 4}, ${y(current.v)})`}>
            <rect x={0} y={-12} width={AXIS_WIDTH - 6} height={24} rx={6} fill={color} />
            <text className="price-tag" x={(AXIS_WIDTH - 6) / 2} dy="0.35em" textAnchor="middle">{format(current.v)}</text>
          </g>

          {hover && (
            <g className="crosshair" pointerEvents="none">
              <line x1={x(hover.t)} x2={x(hover.t)} y1={plot.top} y2={plot.bottom} />
              <circle cx={x(hover.t)} cy={y(hover.v)} r={4.5} fill={color} className="end-dot" />
            </g>
          )}
          <rect
            x={plot.left}
            y={plot.top}
            width={plot.right - plot.left}
            height={plot.bottom - plot.top}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}
      {hover && (
        <div
          className="chart-tooltip"
          style={{ left: Math.min(Math.max(x(hover.t), 70), plot.right - 70), top: plot.top }}
        >
          <strong>{format(hover.v)}</strong>
          <span>{clock(hover.t)}</span>
        </div>
      )}
    </div>
  );
}
