import type { Item, Lang, MonthList } from './types';
import { CATEGORIES } from './types';
import { STRINGS, itemName, secondaryName, unitLabel } from './i18n';
import { formatPaisa, formatPrice, inView, lineEstimatePaisa, toBuy } from './calc';
import { formatQty, toMilli } from './quantity';
import { monthLabel } from './months';

export type ExportScope = 'toBuy' | 'all';

export interface ExportOptions {
  scope: ExportScope;
  includePrices: boolean;
}

export type ColumnKey = 'tick' | 'item' | 'buy' | 'unit' | 'required' | 'atHome' | 'price' | 'amount' | 'date' | 'in' | 'out';

export interface ExportColumn {
  key: ColumnKey;
  label: string;
  /** Relative width. */
  weight: number;
  numeric: boolean;
}

export interface ExportRow {
  id: string;
  name: string;
  secondary: string;
  cells: Partial<Record<ColumnKey, string>>;
}

export interface ExportSection {
  key: string;
  /** Empty = no section heading. */
  title: string;
  rows: ExportRow[];
}

export interface ExportDoc {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  title: string;
  subtitle: string;
  columns: ExportColumn[];
  sections: ExportSection[];
  rowCount: number;
  /** Wrap long names and notes over several lines instead of shortening them. */
  wrap?: boolean;
  /** Present only when prices are included. */
  total?: { text: string; partial: boolean; note: string };
  /** Closing lines (label and amount), e.g. the totals of an accounts month. */
  summary?: { label: string; text: string; strong: boolean }[];
  dateText: string;
  fileName: string;
}

export function dateStamp(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Keeps letters of any script, but drops characters that are not allowed in file names. */
export function safeFileName(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|.\s]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'list';
}

/** Builds the data shared by the PDF and the print layout. */
export function buildExport(month: MonthList, opts: ExportOptions, lang: Lang, name = '', now = new Date()): ExportDoc {
  const s = STRINGS[lang];
  const columns: ExportColumn[] = [
    { key: 'tick', label: s.colTick, weight: 0.55, numeric: false },
    { key: 'item', label: s.colItem, weight: 3.4, numeric: false },
  ];
  if (opts.scope === 'all') {
    columns.push(
      { key: 'required', label: s.colRequired, weight: 1, numeric: true },
      { key: 'atHome', label: s.colAtHome, weight: 1, numeric: true },
    );
  }
  columns.push(
    { key: 'buy', label: s.colBuy, weight: 1, numeric: true },
    { key: 'unit', label: s.colUnit, weight: 1.2, numeric: false },
  );
  if (opts.includePrices) {
    columns.push(
      { key: 'price', label: s.colPrice, weight: 1.25, numeric: true },
      { key: 'amount', label: s.colAmount, weight: 1.35, numeric: true },
    );
  }

  const items: Item[] = month.items.filter((it) => (opts.scope === 'all' ? true : inView(it, 'toBuy')));
  let totalPaisa = 0;
  let missing = 0;
  let priced = 0;
  const sections: ExportSection[] = [];
  for (const cat of CATEGORIES) {
    const group = items.filter((it) => it.category === cat);
    if (group.length === 0) continue;
    sections.push({
      key: cat,
      title: s.categories[cat],
      rows: group.map((it) => {
        const buy = toBuy(it);
        const line = lineEstimatePaisa(it);
        if (toMilli(buy) > 0) {
          if (line === null) missing++;
          else {
            priced++;
            totalPaisa += line;
          }
        }
        const cells: ExportRow['cells'] = {
          tick: it.purchased ? '✓' : '',
          buy: formatQty(buy),
          unit: unitLabel(s, it),
          required: formatQty(it.required),
          atHome: formatQty(it.atHome),
        };
        if (opts.includePrices) {
          cells.price = it.price === null ? '—' : formatPrice(it.price);
          cells.amount = line === null ? '—' : formatPaisa(line);
        }
        return { id: it.id, name: itemName(it, lang), secondary: secondaryName(it, lang), cells };
      }),
    });
  }

  let total: ExportDoc['total'];
  if (opts.includePrices) {
    const partial = missing > 0;
    const noneAtAll = missing > 0 && priced === 0;
    total = {
      text: noneAtAll ? s.noPrices : s.money(formatPaisa(totalPaisa)),
      partial,
      note: partial ? `${noneAtAll ? s.noPrices : s.estimatePartial} — ${s.estimateMissing(missing)}` : '',
    };
  }

  const monthText = monthLabel(month.id, lang);
  const dateText = dateStamp(now);
  const scopeText = opts.scope === 'all' ? s.exportAll : s.exportOnlyToBuy;
  return {
    lang,
    dir: lang === 'ur' ? 'rtl' : 'ltr',
    title: s.listTitle(monthText, name),
    // LRI…PDI keeps the ISO date in left-to-right order inside Urdu text.
    subtitle: `${scopeText} · ${s.printedOn}: ⁦${dateText}⁩`,
    columns,
    sections,
    rowCount: items.length,
    total,
    dateText,
    fileName: `${name ? safeFileName(name) : 'sauda-list'}-${month.id}-${opts.scope === 'all' ? 'full' : 'to-buy'}-${lang}.pdf`,
  };
}
