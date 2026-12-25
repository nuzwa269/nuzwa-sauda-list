import { useMemo, useState } from 'react';
import type { AccountEntry, AccountsList, Lang } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { insertAt, type Store } from '../lib/store';
import { accountsShareText, buildAccountsExport, dayLabel, daysOfMonth, entryText, lastMonth, MIN_DATE, monthOfDate, monthSummary, signedAmount, summaryLines } from '../lib/accounts';
import { formatPaisa } from '../lib/calc';
import { dateStamp } from '../lib/exportModel';
import { monthIdOf, monthLabel, shiftMonth } from '../lib/months';
import { EntryForm } from './EntryForm';
import { ExportPanel } from './ExportPanel';
import { PrintSheet } from './PrintSheet';
import { SharePanel } from './SharePanel';
import { Num, type ToastState } from './ui';

/** One month of income and expenses. */
export function AccountsPage({
  store,
  list,
  monthId,
  currentId,
  s,
  lang,
  showToast,
  onMonth,
}: {
  store: Store;
  list: AccountsList;
  monthId: string;
  currentId: string;
  s: Strings;
  lang: Lang;
  showToast: (t: Omit<ToastState, 'id'>) => void;
  onMonth: (monthId: string) => void;
}) {
  const [form, setForm] = useState<{ entry: AccountEntry | null } | null>(null);
  const { entries } = list;
  const days = useMemo(() => daysOfMonth(entries, monthId), [entries, monthId]);
  const doc = useMemo(() => buildAccountsExport(list, monthId, lang), [list, monthId, lang]);
  const notify = (t: string) => showToast({ text: t });

  const today = new Date();
  const defaultDate = monthIdOf(today) === monthId ? dateStamp(today) : `${monthId}-01`;

  /** Returns false when saving failed; the store has then already rolled back. */
  const change = async (fn: (entries: AccountEntry[]) => AccountEntry[]): Promise<boolean> => {
    try {
      await store.updateEntries(list.id, fn);
      return true;
    } catch {
      notify(s.storageError);
      return false;
    }
  };

  const save = async (entry: AccountEntry) => {
    const saved = await change((all) => (all.some((e) => e.id === entry.id) ? all.map((e) => (e.id === entry.id ? entry : e)) : [...all, entry]));
    if (!saved) return;
    setForm(null);
    notify(s.saved);
    // Show the entry even when its date is in another month.
    if (monthOfDate(entry.date) !== monthId) onMonth(monthOfDate(entry.date));
  };

  const remove = async (entry: AccountEntry) => {
    setForm(null);
    const index = entries.findIndex((e) => e.id === entry.id);
    if (index < 0) return;
    if (await change((all) => all.filter((e) => e.id !== entry.id))) {
      showToast({ text: s.deleted(entryText(entry, s)), actionText: s.undo, onAction: () => void change((all) => insertAt(all, entry, index)) });
    }
  };

  return (
    <>
      <div className="month-nav">
        <button type="button" className="btn btn-small" onClick={() => onMonth(shiftMonth(monthId, -1))} disabled={monthId <= monthOfDate(MIN_DATE)} aria-label={s.prevMonth} data-testid="prev-month">
          <span aria-hidden="true">{lang === 'ur' ? '→' : '←'}</span>
        </button>
        <h2 className="month-title" data-testid="accounts-month">
          {monthLabel(monthId, lang)}
        </h2>
        <button type="button" className="btn btn-small" onClick={() => onMonth(shiftMonth(monthId, 1))} disabled={monthId >= lastMonth(entries, currentId)} aria-label={s.nextMonth} data-testid="next-month">
          <span aria-hidden="true">{lang === 'ur' ? '←' : '→'}</span>
        </button>
      </div>

      <section className="card" aria-label={s.entrySummary} data-testid="accounts-summary">
        <ul className="sum-lines">
          {summaryLines(monthSummary(entries, monthId), s).map((l) => (
            <li key={l.key} className={l.strong ? 'is-strong' : undefined} data-testid={`sum-${l.key}`}>
              <span>{l.label}</span>
              <span className={l.paisa < 0 ? 'is-negative' : undefined}>
                <Num>{formatPaisa(l.paisa)}</Num>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {days.length === 0 && (
        <p className="empty" data-testid="empty">
          {s.accountsEmpty}
        </p>
      )}
      {/* Newest first on screen; the PDF and the shared text run from the 1st onwards. */}
      {[...days].reverse().map((day) => (
        <section key={day.date} aria-label={dayLabel(day.date, lang)}>
          <h3 className="group-title">{dayLabel(day.date, lang)}</h3>
          <ul className="items">
            {[...day.entries].reverse().map((e) => (
              <li key={e.id} className="item" data-testid="entry-row">
                <button type="button" className="entry-main" onClick={() => setForm({ entry: e })}>
                  <span className="item-name" dir="auto">
                    {entryText(e, s)}
                  </span>
                  <span className={`entry-amount is-${e.kind}`}>
                    <span className="sr-only">{s.entryKinds[e.kind]} </span>
                    <Num>{signedAmount(e.kind, e.paisa)}</Num>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {days.length > 0 && (
        <>
          <SharePanel s={s} title={s.accountsShareTitle} emptyText={s.accountsShareEmpty} text={accountsShareText(list, monthId, lang)} notify={notify} />
          <ExportPanel s={s} doc={doc} notify={notify} />
          <PrintSheet doc={doc} s={s} />
        </>
      )}

      <button type="button" className="fab" onClick={() => setForm({ entry: null })} data-testid="add-entry">
        <span aria-hidden="true">＋</span> {s.addEntry}
      </button>
      {form && <EntryForm s={s} entry={form.entry} defaultDate={defaultDate} onSave={save} onDelete={remove} onClose={() => setForm(null)} />}
    </>
  );
}
