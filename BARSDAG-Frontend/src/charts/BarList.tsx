export interface Bar {
  key: string | number;
  label: string;
  value: number;
  detail?: string;
}

interface BarListProps {
  bars: Bar[];
  format: (value: number) => string;
  label: string;
}

/** Ranked horizontal bars: name, a thin bar from a shared baseline, and the value at its tip. */
export function BarList({ bars, format, label }: BarListProps) {
  const max = Math.max(...bars.map((b) => b.value), 0) || 1;
  return (
    <ul className="bar-list" aria-label={label}>
      {bars.map((bar) => (
        <li key={bar.key} title={bar.detail ? `${bar.label}: ${format(bar.value)} · ${bar.detail}` : undefined}>
          <span className="bar-name">{bar.label}</span>
          <span className="bar-track">
            {/* Leaves room for the value label at the tip of the longest bar. */}
            <span className="bar-fill" style={{ width: `calc((100% - 88px) * ${bar.value / max})` }} />
            <span className="bar-value">{format(bar.value)}</span>
          </span>
          {bar.detail && <span className="bar-detail">{bar.detail}</span>}
        </li>
      ))}
    </ul>
  );
}
