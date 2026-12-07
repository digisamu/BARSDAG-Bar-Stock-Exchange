import { useId } from 'react';
import type { Direction } from '../shared/format';
import { useSize } from '../shared/hooks';
import { linear, stepPath } from './scale';
import type { Point } from './scale';

interface SparklineProps {
  points: Point[];
  from: number;
  to: number;
  open: number;
  direction: Direction;
  /** Fixed height in pixels; without it the sparkline fills the height its container gives it. */
  height?: number;
}

/** A small, axis-free view of today's price: the shape matters here, the numbers are printed next to it. */
export function Sparkline({ points, from, to, open, direction, height: fixedHeight }: SparklineProps) {
  const [ref, size] = useSize<HTMLDivElement>();
  const { width } = size;
  const height = fixedHeight ?? size.height;
  const gradientId = useId();
  const last = points[points.length - 1];
  const series = last && last.t < to ? [...points, { t: to, v: last.v }] : points;

  const values = series.map((p) => p.v).concat(open);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const padding = Math.max((high - low) * 0.15, open * 0.01);
  const x = linear([from, to], [2, Math.max(width - 7, 3)]);
  const y = linear([low - padding, high + padding], [height - 3, 6]);

  const line = stepPath(series, x, y);
  const color = `var(--${direction})`;
  const end = series[series.length - 1];

  return (
    <div className="sparkline" ref={ref} style={fixedHeight ? { height: fixedHeight } : undefined} aria-hidden="true">
      {width > 0 && height > 0 && end && (
        <svg width={width} height={height}>
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <line className="reference" x1={2} x2={width - 7} y1={y(open)} y2={y(open)} />
          <path d={`${line}V${height}H${x(series[0].t).toFixed(1)}Z`} fill={`url(#${gradientId})`} />
          <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <circle className="end-dot" cx={x(end.t)} cy={y(end.v)} r={4} fill={color} />
        </svg>
      )}
    </div>
  );
}
