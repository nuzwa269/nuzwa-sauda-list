import { useCallback, useMemo, useState } from 'react';
import type { Item, Lang, SaudaList } from '../lib/types';
import { CATEGORIES } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { itemName } from '../lib/i18n';
import { inView, type View } from '../lib/calc';
import { monthLabel, previousMonth } from '../lib/months';
import type { MonthSource, Store } from '../lib/store';
import { buildExport, type ExportOptions } from '../lib/exportModel';
import { shareText } from '../lib/share';
import { ItemRow } from './ItemRow';
import { ItemForm } from './ItemForm';
import { EstimateCard } from './EstimateCard';
import { SharePanel } from './SharePanel';
import { ExportPanel } from './ExportPanel';
import { PrintSheet } from './PrintSheet';
import { StartMonth } from './StartMonth';
import type { ToastState } from './ui';

/** One month of a grocery list. */
export function ListPage({
  store,
  list,
  monthId,
  isCurrent,
  s,
  lang,
  showToast,
  onOpenMonths,
}: {
  store: Store;
  list: SaudaList;
  monthId: string;
  isCurrent: boolean;
  s: Strings;
  lang: Lang;
  showToast: (t: Omit<ToastState, 'id'>) => void;
  onOpenMonths: () => void;
}) {
  const month = store.months.find((m) => m.listId === list.id && m.id === monthId);
  const [view, setView] = useState<View>('toBuy');
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const [exportOpts, setExportOpts] = useState<ExportOptions>({ scope: 'toBuy', includePrices: false });
  const notify = useCallback((text: string) => showToast({ text }), [showToast]);

  const exportDoc = useMemo(() => (month ? buildExport(month, exportOpts, lang, list.name) : null), [month, exportOpts, lang, list.name]);

  const fail = () => notify(s.storageError);

  const create = async (src: MonthSource) => {
    try {
      await store.createMonth(list.id, monthId, src);
    } catch (e) {
      notify((e as Error).name === 'MonthExistsError' ? s.monthExists : s.storageError);
    }
  };

  if (!month) {
    return (
      <>
        <MonthHeader s={s} lang={lang} monthId={monthId} isCurrent={isCurrent} onOpenMonths={onOpenMonths} />
        <StartMonth monthId={monthId} previous={previousMonth(store.months.filter((m) => m.listId === list.id), monthId)} s={s} lang={lang} onCreate={create} />
      </>
    );
  }

  const counts: Record<View, number> = {
    all: month.items.length,
    toBuy: month.items.filter((i) => inView(i, 'toBuy')).length,
    bought: month.items.filter((i) => inView(i, 'bought')).length,
  };
  const visible = month.items.filter((i) => inView(i, view));

  const onSave = async (item: Item) => {
    try {
      await store.upsertItem(list.id, month.id, item);
      setEditing(null);
      notify(s.saved);
    } catch {
      fail();
    }
  };

  const onDelete = async (item: Item) => {
    setEditing(null);
    try {
      const removed = await store.deleteItem(list.id, month.id, item.id);
      if (!removed) return;
      showToast({
        text: s.deleted(itemName(item, lang)),
        actionText: s.undo,
        onAction: () => {
          store.restoreItem(list.id, month.id, removed.item, removed.index).catch(fail);
        },
      });
    } catch {
      fail();
    }
  };

  const toggle = (item: Item) => store.upsertItem(list.id, month.id, { ...item, purchased: !item.purchased }).catch(fail);

  const views: [View, string][] = [
    ['all', s.viewAll],
    ['toBuy', s.viewToBuy],
    ['bought', s.viewBought],
  ];
  const emptyText = view === 'all' ? s.emptyAll : view === 'toBuy' ? s.emptyToBuy : s.emptyBought;

  return (
    <>
      <MonthHeader s={s} lang={lang} monthId={monthId} isCurrent={isCurrent} onOpenMonths={onOpenMonths} />
      <div className="tabs" role="tablist" aria-label={monthLabel(monthId, lang)}>
        {views.map(([v, label]) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'tab active' : 'tab'} onClick={() => setView(v)} data-testid={`view-${v}`}>
            {label} <span className="count">{counts[v]}</span>
          </button>
        ))}
      </div>

      <EstimateCard items={month.items} s={s} lang={lang} />

      {visible.length === 0 ? (
        <p className="empty" data-testid="empty">
          {emptyText}
        </p>
      ) : (
        CATEGORIES.map((cat) => {
          const group = visible.filter((i) => i.category === cat);
          if (group.length === 0) return null;
          return (
            <section key={cat} className="group" aria-label={s.categories[cat]}>
              <h3 className="group-title">{s.categories[cat]}</h3>
              <ul className="items">
                {group.map((it) => (
                  <ItemRow key={it.id} item={it} s={s} lang={lang} onToggle={() => toggle(it)} onEdit={() => setEditing(it)} />
                ))}
              </ul>
            </section>
          );
        })
      )}

      <button type="button" className="fab" onClick={() => setEditing('new')} data-testid="add-item">
        <span aria-hidden="true">＋</span> {s.addItem}
      </button>

      <SharePanel s={s} title={s.shareTitle} emptyText={s.shareEmpty} text={counts.toBuy > 0 ? shareText(month, lang, list.name) : null} notify={notify} />
      {exportDoc && (
        <ExportPanel
          s={s}
          scopes={[
            ['toBuy', s.exportOnlyToBuy],
            ['all', s.exportAll],
          ]}
          scope={exportOpts.scope}
          onScope={(scope) => setExportOpts((o) => ({ ...o, scope }))}
          extra={
            <label className="check-line">
              <input type="checkbox" checked={exportOpts.includePrices} onChange={(e) => setExportOpts((o) => ({ ...o, includePrices: e.target.checked }))} />
              <span>{s.includePrices}</span>
            </label>
          }
          doc={exportDoc}
          notify={notify}
        />
      )}
      {exportDoc && <PrintSheet doc={exportDoc} s={s} />}

      {editing && (
        <ItemForm
          key={editing === 'new' ? 'new' : editing.id}
          s={s}
          item={editing === 'new' ? null : editing}
          onSave={onSave}
          onDelete={onDelete}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function MonthHeader({ s, lang, monthId, isCurrent, onOpenMonths }: { s: Strings; lang: Lang; monthId: string; isCurrent: boolean; onOpenMonths: () => void }) {
  return (
    <div className="month-head">
      <h2 className="month-title" data-testid="month-title">
        {monthLabel(monthId, lang)}
        {isCurrent && <span className="badge">{s.current}</span>}
      </h2>
      <button type="button" className="btn btn-small" onClick={onOpenMonths} data-testid="open-months">
        {s.navMonths}
      </button>
    </div>
  );
}

