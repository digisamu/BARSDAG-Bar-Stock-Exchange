import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { BarChart3, ChevronLeft, ChevronRight, Table2 } from 'lucide-react';
import { api } from '../../shared/api';
import { count, localTime, longDay, shiftDay, todayIso } from '../../shared/format';
import type { SalesSummary } from '../../shared/types';
import { ColumnChart } from '../../charts/ColumnChart';
import { BarList } from '../../charts/BarList';
import { useApp } from '../context';
import { Button, Card, Empty, PageHeader } from '../components/ui';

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

  const hasSales = summary !== null && summary.orders > 0;
  const average = summary && summary.orders > 0 ? summary.revenue / summary.orders : 0;

  return (
    <>
      <PageHeader
        title="Report"
        subtitle={summary ? `${longDay(summary.day)} · ${localTime(summary.from)} until ${localTime(summary.to)} the next morning` : 'Sales per business day'}
        actions={
          <div className="day-picker">
            <Button variant="ghost" icon={<ChevronLeft size={18} />} aria-label="Previous day" disabled={!day} onClick={() => day && load(shiftDay(day, -1))} />
            <input type="date" value={day ?? ''} max={todayIso()} aria-label="Business day" onChange={(e) => e.target.value && load(e.target.value)} />
            <Button variant="ghost" icon={<ChevronRight size={18} />} aria-label="Next day" disabled={!day || day >= todayIso()} onClick={() => day && load(shiftDay(day, 1))} />
            <Button onClick={() => load(null)}>Today</Button>
          </div>
        }
      />
      {summary === null ? (
        <div className="loading">Loading the report…</div>
      ) : (
        <div className={loading ? 'report refreshing' : 'report'}>
          <div className="stats">
            <div className="stat hero">
              <span className="stat-label">Revenue</span>
              <span className="stat-value">{money(summary.revenue)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Orders</span>
              <span className="stat-value">{count(summary.orders)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Drinks sold</span>
              <span className="stat-value">{count(summary.unitsSold)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Average order</span>
              <span className="stat-value">{money(average)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Voided</span>
              <span className="stat-value">{count(summary.voidedOrders)}</span>
              <span className="stat-note">{money(summary.voidedTotal)} not counted</span>
            </div>
          </div>

          {!hasSales ? (
            <Card>
              <Empty icon={<BarChart3 size={28} />} title="No sales on this day">Pick another day, or come back once orders are in.</Empty>
            </Card>
          ) : (
            <div className="report-grid">
              <ChartCard title="Revenue by hour" table={
                <table className="table compact">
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
                <table className="table compact">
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
        <div className="segmented" role="group" aria-label={`${title} view`}>
          <button type="button" aria-pressed={!asTable} onClick={() => setAsTable(false)}><BarChart3 size={16} /> Chart</button>
          <button type="button" aria-pressed={asTable} onClick={() => setAsTable(true)}><Table2 size={16} /> Table</button>
        </div>
      }
    >
      {asTable ? <div className="table-wrap">{table}</div> : children}
    </Card>
  );
}
