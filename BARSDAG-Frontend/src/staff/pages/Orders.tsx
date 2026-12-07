import { useCallback, useEffect, useState } from 'react';
import { Ban, ClipboardList, RefreshCw } from 'lucide-react';
import { api } from '../../shared/api';
import { localDateTime, localTime } from '../../shared/format';
import { useInterval } from '../../shared/hooks';
import type { Order } from '../../shared/types';
import { useApp } from '../context';
import { Badge, Button, Card, Confirm, Empty, PageHeader } from '../components/ui';

export function Orders() {
  const { money, isAdmin, notify, fail } = useApp();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [toVoid, setToVoid] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get<Order[]>('/api/orders?limit=100').then(setOrders).catch(fail);
  }, [fail]);
  useEffect(load, [load]);
  useInterval(load, 10_000);

  async function voidOrder(order: Order) {
    setBusy(true);
    try {
      await api.del<Order>(`/api/orders/${order.id}`);
      notify(`Order ${order.number} voided`);
      setToVoid(null);
      load();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Orders"
        subtitle="The latest 100 orders. Order numbers start again at 001 every business day."
        actions={<Button icon={<RefreshCw size={18} />} onClick={load}>Refresh</Button>}
      />
      <Card>
        {orders === null ? (
          <div className="loading">Loading orders…</div>
        ) : orders.length === 0 ? (
          <Empty icon={<ClipboardList size={28} />} title="No orders yet">Orders placed on the till show up here.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Time</th>
                  <th>Drinks</th>
                  <th>Note</th>
                  <th>By</th>
                  <th className="num">Total</th>
                  <th aria-label="Status" />
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className={order.voided ? 'voided' : undefined}>
                    <td className="strong">{order.number}</td>
                    <td title={localDateTime(order.createdAt)}>{localTime(order.createdAt)}</td>
                    <td>{order.items.map((i) => `${i.quantity}× ${i.drinkName}`).join(', ')}</td>
                    <td className="muted">{order.note ?? ''}</td>
                    <td>{order.createdBy}</td>
                    <td className="num strong">{money(order.total)}</td>
                    <td className="actions">
                      {order.voided ? (
                        <Badge tone="red">
                          <span title={order.voidedAt ? `${order.voidedBy} · ${localDateTime(order.voidedAt)}` : undefined}>Voided</span>
                        </Badge>
                      ) : isAdmin ? (
                        <Button variant="ghost" size="sm" icon={<Ban size={16} />} onClick={() => setToVoid(order)}>Void</Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Confirm
        open={toVoid !== null}
        title={`Void order ${toVoid?.number ?? ''}?`}
        message={
          <>
            {toVoid && `${toVoid.items.map((i) => `${i.quantity}× ${i.drinkName}`).join(', ')} · ${money(toVoid.total)}. `}
            The order stays on record but no longer counts as a sale. Prices are not rolled back.
          </>
        }
        confirmLabel="Void order"
        danger
        busy={busy}
        onConfirm={() => toVoid && voidOrder(toVoid)}
        onClose={() => setToVoid(null)}
      />
    </>
  );
}
