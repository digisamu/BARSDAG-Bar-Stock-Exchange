import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { price } from '../../shared/format';
import type { Drink } from '../../shared/types';
import { useAction, useApp } from '../context';
import { Button, Card, Confirm, Dialog, Field, PageHeader, Trend } from '../components/ui';

interface Draft {
  id: number | null;
  name: string;
  description: string;
  basePrice: string;
}

const EMPTY: Draft = { id: null, name: '', description: '', basePrice: '' };

export function MenuPage() {
  const { money, fail } = useApp();
  const [menu, setMenu] = useState<Drink[] | null>(null);
  const [archived, setArchived] = useState<Drink[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toArchive, setToArchive] = useState<Drink | null>(null);
  const [closing, setClosing] = useState(false);

  const load = useCallback(() => {
    Promise.all([api.get<Drink[]>('/api/drinks'), api.get<Drink[]>('/api/drinks/archived')])
      .then(([active, old]) => {
        setMenu(active);
        setArchived(old);
      })
      .catch(fail);
  }, [fail]);
  useEffect(load, [load]);
  const { busy, run } = useAction(load);

  async function save() {
    if (!draft) return;
    const body = { name: draft.name.trim(), description: draft.description.trim() || null, basePrice: Number(draft.basePrice) };
    const ok = draft.id === null
      ? await run(() => api.post('/api/drinks', body), `${body.name} added to the menu`)
      : await run(() => api.put(`/api/drinks/${draft.id}`, body), `${body.name} saved`);
    if (ok) setDraft(null);
  }

  return (
    <>
      <PageHeader
        title="Menu"
        actions={
          <>
            <Button onClick={() => setClosing(true)}>Close the day</Button>
            <Button variant="primary" onClick={() => setDraft(EMPTY)}>Add drink</Button>
          </>
        }
      />
      <Card>
        {menu === null ? (
          <p className="muted">Loading the menu…</p>
        ) : menu.length === 0 ? (
          <p className="muted">The menu is empty. Drinks you add show up on the till and the price board straight away.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Drink</th>
                  <th className="num">Base</th>
                  <th className="num">Now</th>
                  <th className="num">Change</th>
                  <th className="num">Lowest – highest</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {menu.map((drink) => (
                  <tr key={drink.id}>
                    <td>
                      {drink.name}
                      {drink.description && <div className="muted small">{drink.description}</div>}
                    </td>
                    <td className="num">{money(drink.basePrice)}</td>
                    <td className="num">{money(drink.currentPrice)}</td>
                    <td className="num"><Trend change={drink.changePercent} /></td>
                    <td className="num muted">{price(drink.minPrice)} – {price(drink.maxPrice)}</td>
                    <td className="actions">
                      <Button variant="link" onClick={() => setDraft({
                        id: drink.id, name: drink.name, description: drink.description ?? '', basePrice: drink.basePrice.toFixed(2),
                      })}>Edit</Button>
                      <Button variant="link" onClick={() => setToArchive(drink)}>Archive</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {archived.length > 0 && (
        <Card title="Archived">
          <ul className="archived">
            {archived.map((drink) => (
              <li key={drink.id}>
                <span>{drink.name} <span className="muted">base {money(drink.basePrice)}</span></span>
                <Button variant="link" disabled={busy} onClick={() =>
                  run(() => api.put(`/api/drinks/${drink.id}`, {
                    name: drink.name, description: drink.description, basePrice: drink.basePrice, active: true,
                  }), `${drink.name} is back on the menu`)}
                >Restore</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Dialog
        title={draft?.id ? `Edit ${draft.name}` : 'Add a drink'}
        open={draft !== null}
        onClose={() => setDraft(null)}
        onSubmit={save}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancel</Button>
            <Button type="submit" variant="primary" busy={busy}>{draft?.id ? 'Save' : 'Add drink'}</Button>
          </>
        }
      >
        {draft && (
          <div className="form-grid">
            <Field label="Name">
              <input value={draft.name} maxLength={60} required autoFocus onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Description" hint="Optional, e.g. “0.5 l draught”">
              <input value={draft.description} maxLength={255} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Field>
            <Field label="Base price" hint={draft.id ? 'Changing it resets the current price to the new base price.' : undefined}>
              <input type="number" inputMode="decimal" min="0.01" step="0.01" required value={draft.basePrice}
                onChange={(e) => setDraft({ ...draft, basePrice: e.target.value })} />
            </Field>
          </div>
        )}
      </Dialog>

      <Confirm
        open={toArchive !== null}
        title={`Archive ${toArchive?.name ?? ''}?`}
        message="It leaves the menu, the till and the price board. Its sales stay in the reports, and you can restore it at any time."
        confirmLabel="Archive"
        busy={busy}
        onConfirm={async () => {
          if (toArchive && await run(() => api.del(`/api/drinks/${toArchive.id}`), `${toArchive.name} archived`)) setToArchive(null);
        }}
        onClose={() => setToArchive(null)}
      />

      <Confirm
        open={closing}
        title="Close the business day?"
        message="Every drink keeps today’s last price as its closing price and goes back to its base price, the price board starts a new chart, and a backup is made. This also happens by itself when the next business day starts."
        confirmLabel="Close the day"
        busy={busy}
        onConfirm={async () => {
          if (await run(() => api.post('/api/drinks/close-day'), 'Day closed. Prices are back at base.')) setClosing(false);
        }}
        onClose={() => setClosing(false)}
      />
    </>
  );
}
