import type { Lang, SimpleList } from './types';
import { STRINGS } from './i18n';
import { listName, pendingItems } from './lists';
import { dateStamp, safeFileName, type ExportDoc } from './exportModel';

export type SimpleScope = 'pending' | 'all';

/** Plain-text list of the remaining items, suitable for WhatsApp/SMS. */
export function simpleShareText(list: SimpleList, lang: Lang): string {
  const lines = [`📝 ${listName(list, STRINGS[lang])}`, ''];
  for (const it of pendingItems(list)) lines.push(it.note ? `☐ ${it.text} — ${it.note}` : `☐ ${it.text}`);
  return lines.join('\n');
}

/** Same document shape as the grocery export, so PDF and print share one renderer. */
export function buildSimpleExport(list: SimpleList, scope: SimpleScope, lang: Lang, now = new Date()): ExportDoc {
  const s = STRINGS[lang];
  const items = scope === 'all' ? [...pendingItems(list), ...list.items.filter((i) => i.done)] : pendingItems(list);
  const title = listName(list, s);
  const dateText = dateStamp(now);
  return {
    lang,
    dir: lang === 'ur' ? 'rtl' : 'ltr',
    title,
    subtitle: `${scope === 'all' ? s.simpleExportAll : s.simpleExportPending} · ${s.printedOn}: \u2066${dateText}\u2069`,
    columns: [
      { key: 'tick', label: s.colTick, weight: 0.4, numeric: false },
      { key: 'item', label: s.colItem, weight: 5, numeric: false },
    ],
    sections: items.length
      ? [{ key: 'items', title: '', rows: items.map((it) => ({ id: it.id, name: it.text, secondary: it.note, cells: { tick: it.done ? '✓' : '' } })) }]
      : [],
    rowCount: items.length,
    wrap: true,
    dateText,
    fileName: `${safeFileName(title)}-${dateText}.pdf`,
  };
}
