import { useState } from 'react';
import type { Lang } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { isMonthId, monthLabel, shiftMonth } from '../lib/months';
import type { MonthSource, Store } from '../lib/store';
import { Num } from './ui';

export function MonthsPage({
  store,
  listId,
  s,
  lang,
  currentId,
  onOpen,
  notify,
}: {
  store: Store;
  listId: string;
  s: Strings;
  lang: Lang;
  currentId: string;
  onOpen: (id: string) => void;
  notify: (t: string) => void;
}) {
  const months = store.months.filter((m) => m.listId === listId);
  const sorted = [...months].sort((a, b) => (a.id < b.id ? 1 : -1));
  const [newId, setNewId] = useState(() => {
    let id = currentId;
    while (months.some((m) => m.id === id)) id = shiftMonth(id, 1);
    return id;
  });
  const [source, setSource] = useState<string>(sorted[0] ? `copy:${sorted[0].id}` : 'empty');
  const exists = months.some((m) => m.id === newId);

  const create = async () => {
    if (!isMonthId(newId)) return;
    if (exists) {
      notify(s.monthExists);
      return;
    }
    const src: MonthSource = source.startsWith('copy:') ? { kind: 'copy', fromId: source.slice(5) } : source === 'seed' ? { kind: 'seed' } : { kind: 'empty' };
    try {
      await store.createMonth(listId, newId, src);
      onOpen(newId);
    } catch (e) {
      notify((e as Error).name === 'MonthExistsError' ? s.monthExists : s.storageError);
    }
  };

  return (
    <>
      <h2 className="sub-title">{s.monthsTitle}</h2>
      <ul className="month-list">
        {!months.some((m) => m.id === currentId) && (
          <li>
            <span>
              {monthLabel(currentId, lang)} <span className="badge">{s.current}</span>
            </span>
            <button type="button" className="btn btn-small btn-primary" onClick={() => onOpen(currentId)}>
              {s.open}
            </button>
          </li>
        )}
        {sorted.map((m) => (
          <li key={m.id}>
            <span>
              {monthLabel(m.id, lang)} {m.id === currentId && <span className="badge">{s.current}</span>}
              <span className="muted small"> · {s.itemsCount(m.items.length)}</span>
            </span>
            <button type="button" className="btn btn-small" onClick={() => onOpen(m.id)} data-testid={`open-${m.id}`}>
              {s.open}
            </button>
          </li>
        ))}
      </ul>

      <section className="card" aria-labelledby="new-month-title">
        <h2 id="new-month-title">{s.newMonthTitle}</h2>
        <div className="field">
          <label htmlFor="nm-month">{s.month}</label>
          <input id="nm-month" type="month" dir="ltr" value={newId} onChange={(e) => setNewId(e.target.value)} />
          {isMonthId(newId) && (
            <small className={exists ? 'error' : 'hint'}>
              {exists ? s.monthExists : <Num>{monthLabel(newId, lang)}</Num>}
            </small>
          )}
        </div>
        <div className="field">
          <label htmlFor="nm-src">{s.copyFrom}</label>
          <select id="nm-src" value={source} onChange={(e) => setSource(e.target.value)}>
            {sorted.map((m) => (
              <option key={m.id} value={`copy:${m.id}`}>
                {s.fromMonth(monthLabel(m.id, lang))}
              </option>
            ))}
            <option value="seed">{s.fromSeed}</option>
            <option value="empty">{s.fromEmpty}</option>
          </select>
        </div>
        {source.startsWith('copy:') && <p className="muted small">{s.copyNote}</p>}
        <button type="button" className="btn btn-primary" onClick={create} disabled={!isMonthId(newId) || exists}>
          {s.create}
        </button>
      </section>
    </>
  );
}
