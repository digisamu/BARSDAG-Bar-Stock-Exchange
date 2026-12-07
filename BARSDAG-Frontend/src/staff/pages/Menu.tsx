import { useCallback, useEffect, useState } from 'react';
import { Archive, ArchiveRestore, Moon, Pencil, Plus, Wine } from 'lucide-react';
import { api } from '../../shared/api';
import { ARROWS, direction, percent, price } from '../../shared/format';
import type { Drink } from '../../shared/types';
import { useApp } from '../context';
import { Badge, Button, Card, Confirm, Dialog, Empty, Field, PageHeader } from '../components/ui';

interface Draft {
  id: number | null;
  name: string;
  description: string;
  basePrice: string;
}

const EMPTY: Draft = { id: null, name: '', description: '', basePrice: '' };

export function MenuPage() {
  const { money, notify, fail } = useApp();
  const [menu, setMenu] = useState<Drink[] | null>(null);
  const [archived, setArchived] = useState<Drink[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toArchive, setToArchive] = useState<Drink | null>(null);
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    Promise.all([api.get<Drink[]>('/api/drinks'), api.get<Drink[]>('/api/drinks/archived')])
      .then(([active, old]) => {
        setMenu(active);
        setArchived(old);
      })
      .catch(fail);
  }, [fail]);
  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      notify(message);
      load();
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  }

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
        subtitle="Base prices are what you charge normally; the market keeps prices between the low and high shown."
        actions={
          <>
            <Button icon={<Moon size={18} />} onClick={() => setClosing(true)}>Close the day</Button>
            <Button variant="primary" icon={<Plus size={18} />} onClick={() => setDraft(EMPTY)}>Add drink</Button>
          </>
        }
      />
      <Card>
        {menu === null ? (
          <div className="loading">Loading the menu…</div>
        ) : menu.length === 0 ? (
          <Empty icon={<Wine size={28} />} title="The menu is empty">
            Add your first drink. It shows up on the price board and the till straight away.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Drink</th>
                  <th className="num">Base</th>
                  <th className="num">Now</th>
                  <th className="num">vs base</th>
                  <th className="num">Allowed range</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {menu.map((drink) => {
                  const dir = direction(drink.changePercent);
                  return (
                    <tr key={drink.id}>
                      <td>
                        <div className="strong">{drink.name}</div>
                        {drink.description && <div className="muted small">{drink.description}</div>}
                      </td>
                      <td className="num">{money(drink.basePrice)}</td>
                      <td className="num strong">{money(drink.currentPrice)}</td>
                      <td className="num"><span className={`trend ${dir}`}><span aria-hidden="true">{ARROWS[dir]}</span> {percent(drink.changePercent)}</span></td>
                      <td className="num muted">{price(drink.minPrice)} – {price(drink.maxPrice)}</td>
                      <td className="actions">
                        <Button variant="ghost" size="sm" icon={<Pencil size={16} />} onClick={() => setDraft({
                          id: drink.id, name: drink.name, description: drink.description ?? '', basePrice: drink.basePrice.toFixed(2),
                        })}>Edit</Button>
                        <Button variant="ghost" size="sm" icon={<Archive size={16} />} onClick={() => setToArchive(drink)}>Archive</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {archived.length > 0 && (
        <Card title="Archived" className="archived">
          <ul className="archived-list">
            {archived.map((drink) => (
              <li key={drink.id}>
                <span><strong>{drink.name}</strong> <span className="muted">· base {money(drink.basePrice)}</span></span>
                <Button variant="ghost" size="sm" icon={<ArchiveRestore size={16} />} disabled={busy} onClick={() =>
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
        message="It leaves the menu, the till and the price board. Its sales stay in the reports and you can restore it at any time."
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
        message={
          <>
            Every drink keeps today’s last price as its closing price and goes back to its base price. The price
            board starts a new chart and a database backup is made. <Badge tone="blue">Happens by itself at the start of the next day</Badge>
          </>
        }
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
