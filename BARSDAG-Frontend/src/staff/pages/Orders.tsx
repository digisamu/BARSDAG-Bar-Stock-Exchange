import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { localDateTime, localTime } from '../../shared/format';
import { useInterval } from '../../shared/hooks';
import type { Order } from '../../shared/types';
import { useAction, useApp } from '../context';
import { Button, Card, Confirm, PageHeader } from '../components/ui';

const itemsText = (order: Order) => order.items.map((i) => `${i.quantity}× ${i.drinkName}`).join(', ');

export function Orders() {
  const { money, isAdmin, fail } = useApp();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [toVoid, setToVoid] = useState<Order | null>(null);

  const load = useCallback(() => {
    api.get<Order[]>('/api/orders?limit=100').then(setOrders).catch(fail);
  }, [fail]);
  useEffect(load, [load]);
  useInterval(load, 10_000);
  const { busy, run } = useAction(load);

  return (
    <>
      <PageHeader title="Orders" />
      <Card>
        {orders === null ? (
          <p className="muted">Loading orders…</p>
        ) : orders.length === 0 ? (
          <p className="muted">No orders yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Time</th>
                  <th>Drinks</th>
                  <th>Note</th>
                  <th>By</th>
                  <th className="num">Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className={order.voided ? 'voided' : undefined}>
                    <td>{order.number}</td>
                    <td title={localDateTime(order.createdAt)}>{localTime(order.createdAt)}</td>
                    <td>{itemsText(order)}</td>
                    <td className="muted">{order.note}</td>
                    <td>{order.createdBy}</td>
                    <td className="num">{money(order.total)}</td>
                    <td className="actions">
                      {order.voided ? (
                        <span title={order.voidedAt ? `${order.voidedBy}, ${localDateTime(order.voidedAt)}` : undefined}>Voided</span>
                      ) : isAdmin && (
                        <Button variant="link" onClick={() => setToVoid(order)}>Void</Button>
                      )}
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
            {toVoid && `${itemsText(toVoid)}, ${money(toVoid.total)}. `}
            The order stays on record but no longer counts as a sale. Prices are not rolled back.
          </>
        }
        confirmLabel="Void order"
        danger
        busy={busy}
        onConfirm={async () => {
          if (toVoid && await run(() => api.del(`/api/orders/${toVoid.id}`), `Order ${toVoid.number} voided`)) setToVoid(null);
        }}
        onClose={() => setToVoid(null)}
      />
    </>
  );
}
