import { useState } from 'react';
import type { AppList, Lang, ListType } from '../lib/types';
import type { Strings } from '../lib/i18n';
import type { Store } from '../lib/store';
import { isolated, monthSummary } from '../lib/accounts';
import { formatPaisa, inView } from '../lib/calc';
import { listName, pendingItems, sortLists } from '../lib/lists';
import { monthLabel } from '../lib/months';
import { BackupReminder } from './BackupReminder';
import { ListForm } from './ListForm';

const ICONS: Record<ListType, string> = { sauda: '🛒', simple: '📝', accounts: '📒' };

export function HomePage({
  store,
  s,
  lang,
  currentId,
  onOpen,
  notify,
}: {
  store: Store;
  s: Strings;
  lang: Lang;
  currentId: string;
  onOpen: (listId: string) => void;
  notify: (t: string) => void;
}) {
  const [creating, setCreating] = useState(false);

  const summary = (list: AppList): string => {
    if (list.type === 'simple') return s.simpleSummary(pendingItems(list).length, list.items.length);
    const label = monthLabel(currentId, lang);
    if (list.type === 'accounts') {
      if (list.entries.length === 0) return s.accountsNoEntries(label);
      const sum = monthSummary(list.entries, currentId);
      return s.accountsSummary(label, isolated(formatPaisa(sum.expense)), isolated(formatPaisa(sum.closing)));
    }
    const month = store.months.find((m) => m.listId === list.id && m.id === currentId);
    return month ? s.saudaSummary(label, month.items.filter((i) => inView(i, 'toBuy')).length) : s.saudaNoMonth(label);
  };

  const create = async (type: ListType, name: string) => {
    try {
      const list = await store.createList(type, name);
      onOpen(list.id);
    } catch {
      notify(s.storageError);
    }
  };

  return (
    <>
      <h1 className="page-title">{s.listsTitle}</h1>
      <BackupReminder store={store} s={s} />
      {store.lists.length === 0 ? (
        <p className="empty">{s.listsEmpty}</p>
      ) : (
        <ul className="list-cards">
          {sortLists(store.lists).map((l) => (
            <li key={l.id}>
              <button type="button" className="list-card" onClick={() => onOpen(l.id)} data-testid="list-card" data-list-id={l.id}>
                <span className="list-icon" aria-hidden="true">
                  {ICONS[l.type]}
                </span>
                <span className="list-text">
                  <span className="list-name">{listName(l, s)}</span>
                  <span className="muted small">{summary(l)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="fab" onClick={() => setCreating(true)} data-testid="new-list">
        <span aria-hidden="true">＋</span> {s.newList}
      </button>
      {creating && <ListForm s={s} list={null} onSave={create} onClose={() => setCreating(false)} />}
    </>
  );
}
