import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../../shared/api';
import { count, localTime, longDay, shiftDay, todayIso } from '../../shared/format';
import type { SalesSummary } from '../../shared/types';
import { ColumnChart } from '../../charts/ColumnChart';
import { BarList } from '../../charts/BarList';
import { useApp } from '../context';
import { Button, Card, PageHeader } from '../components/ui';

export function Report() {
  const { money, fail } = useApp();
  const [day, setDay] = useState<string | null>(null);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback((target: string | null) => {
    setLoading(true);
    api.get<SalesSummary>(`/api/sales/summary${target ? `?day=${target}` : ''}`)
      .then((data) => {
        setSummary(data);
        setDay(data.day);
      })
      .catch(fail)
      .finally(() => setLoading(false));
  }, [fail]);
  useEffect(() => load(null), [load]);

  const average = summary && summary.orders > 0 ? summary.revenue / summary.orders : 0;

  return (
    <>
      <PageHeader
        title="Report"
        subtitle={summary && `${longDay(summary.day)}, ${localTime(summary.from)} until ${localTime(summary.to)} the next morning`}
        actions={
          <div className="day-picker">
            <Button aria-label="Previous day" disabled={!day} onClick={() => day && load(shiftDay(day, -1))}>‹</Button>
            <input type="date" value={day ?? ''} max={todayIso()} aria-label="Business day" onChange={(e) => e.target.value && load(e.target.value)} />
            <Button aria-label="Next day" disabled={!day || day >= todayIso()} onClick={() => day && load(shiftDay(day, 1))}>›</Button>
            <Button onClick={() => load(null)}>Today</Button>
          </div>
        }
      />
      {summary === null ? (
        <p className="muted">Loading the report…</p>
      ) : (
        <div className={loading ? 'refreshing' : undefined}>
          <dl className="stats">
            <div><dt>Revenue</dt><dd>{money(summary.revenue)}</dd></div>
            <div><dt>Orders</dt><dd>{count(summary.orders)}</dd></div>
            <div><dt>Drinks sold</dt><dd>{count(summary.unitsSold)}</dd></div>
            <div><dt>Average order</dt><dd>{money(average)}</dd></div>
            <div>
              <dt>Voided</dt>
              <dd>{count(summary.voidedOrders)} <span className="muted small">({money(summary.voidedTotal)}, not counted)</span></dd>
            </div>
          </dl>

          {summary.orders === 0 ? (
            <Card><p className="muted">No sales on this day.</p></Card>
          ) : (
            <div className="report-charts">
              <ChartCard title="Revenue by hour" table={
                <table>
                  <thead><tr><th>Hour</th><th className="num">Orders</th><th className="num">Revenue</th></tr></thead>
                  <tbody>
                    {summary.hours.map((h) => (
                      <tr key={h.hour}><td>{localTime(h.hour)}</td><td className="num">{count(h.orders)}</td><td className="num">{money(h.revenue)}</td></tr>
                    ))}
                  </tbody>
                </table>
              }>
                <ColumnChart
                  height={260}
                  label="Revenue by hour"
                  format={money}
                  formatTick={(v) => v.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  columns={summary.hours.map((h) => ({
                    key: h.hour,
                    label: localTime(h.hour),
                    value: h.revenue,
                    detail: `${h.orders} ${h.orders === 1 ? 'order' : 'orders'}`,
                  }))}
                />
              </ChartCard>
              <ChartCard title="Revenue by drink" table={
                <table>
                  <thead><tr><th>Drink</th><th className="num">Sold</th><th className="num">Revenue</th></tr></thead>
                  <tbody>
                    {summary.drinks.map((d) => (
                      <tr key={d.drinkId}><td>{d.name}</td><td className="num">{count(d.unitsSold)}</td><td className="num">{money(d.revenue)}</td></tr>
                    ))}
                  </tbody>
                </table>
              }>
                <BarList
                  label="Revenue by drink"
                  format={money}
                  bars={summary.drinks.map((d) => ({ key: d.drinkId, label: d.name, value: d.revenue, detail: `${count(d.unitsSold)} sold` }))}
                />
              </ChartCard>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function ChartCard({ title, children, table }: { title: string; children: ReactNode; table: ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card
      title={title}
      actions={
        <div className="view-switch" role="group" aria-label={`Show ${title.toLowerCase()} as`}>
          <button type="button" aria-pressed={!asTable} onClick={() => setAsTable(false)}>Chart</button>
          <button type="button" aria-pressed={asTable} onClick={() => setAsTable(true)}>Table</button>
        </div>
      }
    >
      {asTable ? <div className="table-wrap">{table}</div> : children}
    </Card>
  );
}
