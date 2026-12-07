export type Scale = (value: number) => number;

export function linear(domain: [number, number], range: [number, number]): Scale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  return (value) => r0 + ((value - d0) / span) * (r1 - r0);
}

/** Round tick values covering [min, max], about `count` of them (steps of 1, 2, 2.5 or 5 × 10ⁿ). */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!(max > min)) return [min];
  const raw = (max - min) / count;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power;
  const ticks: number[] = [];
  for (let value = Math.ceil(min / step - 1e-9) * step; value <= max + step * 1e-9; value += step) {
    ticks.push(Math.round(value / step) * step || 0); // "|| 0" turns -0 into 0, which would print as "-0"
  }
  return ticks;
}

const MINUTE = 60_000;
const TIME_STEPS = [5, 10, 15, 30, 60, 120, 180, 360].map((m) => m * MINUTE);

/** Clock-aligned times between `from` and `to` (e.g. every 30 minutes), at most `maxTicks` of them. */
export function timeTicks(from: number, to: number, maxTicks: number): number[] {
  const span = Math.max(to - from, MINUTE);
  const step = TIME_STEPS.find((s) => span / s <= maxTicks) ?? TIME_STEPS[TIME_STEPS.length - 1];
  const offset = new Date(from).getTimezoneOffset() * MINUTE;
  const ticks: number[] = [];
  for (let t = Math.ceil((from - offset) / step) * step + offset; t <= to; t += step) ticks.push(t);
  return ticks;
}

export interface Point {
  t: number;
  v: number;
}

/** The price at a moment in a step series (the last change at or before it). */
export function valueAt(points: Point[], time: number): Point {
  let found = points[0];
  for (const point of points) {
    if (point.t > time) break;
    found = point;
  }
  return found;
}

/** SVG path of a step series: each value holds until the next change. */
export function stepPath(points: Point[], x: Scale, y: Scale): string {
  if (points.length === 0) return '';
  let d = `M${x(points[0].t).toFixed(1)},${y(points[0].v).toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const px = x(points[i].t).toFixed(1);
    d += `H${px}V${y(points[i].v).toFixed(1)}`;
  }
  return d;
}
