import type { AccountEntry, AccountsList, EntryKind, Lang } from './types';
import { STRINGS, type Strings } from './i18n';
import { formatPaisa, toPaisa } from './calc';
import { MONTH_NAMES, monthLabel } from './months';
import { dateStamp, safeFileName, type ExportDoc } from './exportModel';
import { listName } from './lists';
import { parsePrice, type PriceError } from './quantity';

export const MAX_ENTRY_TEXT = 100;
/** Rupees. */
export const MAX_AMOUNT = 999_999_999;
export const MIN_DATE = '2000-01-01';
export const MAX_DATE = '2100-12-31';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar day "YYYY-MM-DD" between MIN_DATE and MAX_DATE. */
export function isDateId(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const m = DATE_RE.exec(v);
  if (!m || v < MIN_DATE || v > MAX_DATE) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

export function isValidAmountPaisa(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= MAX_AMOUNT * 100;
}

export type AmountError = 'required' | PriceError;

/** Digit groups split by a Latin, Urdu or Arabic comma: 1,500 or 1،50،000. */
const GROUPED_RE = /^\d{1,3}([,،٬]\d{2,3})*[,،٬]\d{3}([.٫]\d*)?$/;

/**
 * Parses an amount into paisa. A comma is accepted only between digit groups;
 * anything else is an error, so 1،500 can never be saved as 1.5.
 */
export function parseAmount(raw: string): { ok: true; paisa: number } | { ok: false; error: AmountError } {
  let s = raw.replace(/\s+/g, '');
  if (/[,،٬]/.test(s)) {
    if (!GROUPED_RE.test(s)) return { ok: false, error: s.startsWith('-') ? 'negative' : 'invalid' };
    s = s.replace(/[,،٬]/g, '');
  }
  const res = parsePrice(s, MAX_AMOUNT);
  if (!res.ok) return res;
  if (!res.value) return { ok: false, error: 'required' };
  return { ok: true, paisa: toPaisa(res.value) };
}

export function monthOfDate(date: string): string {
  return date.slice(0, 7);
}

/** "25 دسمبر" / "25 December" */
export function dayLabel(date: string, lang: Lang): string {
  return `${Number(date.slice(8))} ${MONTH_NAMES[lang][Number(date.slice(5, 7)) - 1]}`;
}

export interface MonthSummary {
  income: number;
  expense: number;
  /** income − expense of this month. */
  net: number;
  /** Balance of everything before this month. */
  opening: number;
  /** opening + net */
  closing: number;
  hasEarlier: boolean;
}

/** All amounts are whole paisa, so the sums are exact. */
export function monthSummary(entries: readonly AccountEntry[], monthId: string): MonthSummary {
  let income = 0;
  let expense = 0;
  let opening = 0;
  let hasEarlier = false;
  for (const e of entries) {
    const m = monthOfDate(e.date);
    if (m === monthId) {
      if (e.kind === 'in') income += e.paisa;
      else expense += e.paisa;
    } else if (m < monthId) {
      hasEarlier = true;
      opening += e.kind === 'in' ? e.paisa : -e.paisa;
    }
  }
  const net = income - expense;
  return { income, expense, net, opening, closing: opening + net, hasEarlier };
}

export interface Day {
  date: string;
  entries: AccountEntry[];
}

/** The month's entries grouped by day, oldest first, in the order they were added. */
export function daysOfMonth(entries: readonly AccountEntry[], monthId: string): Day[] {
  const days = new Map<string, AccountEntry[]>();
  for (const e of entries) {
    if (monthOfDate(e.date) !== monthId) continue;
    const day = days.get(e.date);
    if (day) day.push(e);
    else days.set(e.date, [e]);
  }
  return [...days].map(([date, list]) => ({ date, entries: list })).sort((a, b) => a.date.localeCompare(b.date));
}

/** The last month the user can move forward to: the current one, or later if entries exist there. */
export function lastMonth(entries: readonly AccountEntry[], currentId: string): string {
  return entries.reduce((last, e) => (monthOfDate(e.date) > last ? monthOfDate(e.date) : last), currentId);
}

export function entryText(e: Pick<AccountEntry, 'text' | 'kind'>, s: Strings): string {
  return e.text.trim() || s.entryKinds[e.kind];
}

/** Isolated left-to-right, so a minus sign stays in front of the number inside Urdu text. */
export function isolated(text: string): string {
  return `\u2066${text}\u2069`;
}

export function moneyText(paisa: number, s: Strings): string {
  return s.money(isolated(formatPaisa(paisa)));
}

export function signedAmount(kind: EntryKind, paisa: number): string {
  return `${kind === 'in' ? '+' : '−'}${formatPaisa(paisa)}`;
}

/** Label and paisa of each line of the month's summary; shared by screen, text, PDF and print. */
export function summaryLines(sum: MonthSummary, s: Strings): { key: string; label: string; paisa: number; strong: boolean }[] {
  const lines = [
    { key: 'income', label: s.totalIncome, paisa: sum.income, strong: false },
    { key: 'expense', label: s.totalExpense, paisa: sum.expense, strong: false },
    { key: 'net', label: s.monthBalance, paisa: sum.net, strong: !sum.hasEarlier },
  ];
  if (sum.hasEarlier) {
    lines.push(
      { key: 'opening', label: s.openingBalance, paisa: sum.opening, strong: false },
      { key: 'closing', label: s.closingBalance, paisa: sum.closing, strong: true },
    );
  }
  return lines;
}

/** Plain text of one month, suitable for WhatsApp/SMS. */
export function accountsShareText(list: AccountsList, monthId: string, lang: Lang): string {
  const s = STRINGS[lang];
  const lines = [`📒 ${listName(list, s)} — ${monthLabel(monthId, lang)}`];
  for (const day of daysOfMonth(list.entries, monthId)) {
    lines.push('', `*${dayLabel(day.date, lang)}*`);
    for (const e of day.entries) lines.push(`${entryText(e, s)}: ${isolated(signedAmount(e.kind, e.paisa))}`);
  }
  lines.push('');
  for (const l of summaryLines(monthSummary(list.entries, monthId), s)) lines.push(`${l.label}: ${moneyText(l.paisa, s)}`);
  return lines.join('\n');
}

/** Same document shape as the other lists, so PDF and print share one renderer. */
export function buildAccountsExport(list: AccountsList, monthId: string, lang: Lang, now = new Date()): ExportDoc {
  const s = STRINGS[lang];
  const name = listName(list, s);
  const rows = daysOfMonth(list.entries, monthId).flatMap((day) =>
    day.entries.map((e) => ({
      id: e.id,
      name: entryText(e, s),
      secondary: '',
      cells: { date: dayLabel(e.date, lang), [e.kind]: formatPaisa(e.paisa) },
    })),
  );
  const dateText = dateStamp(now);
  return {
    lang,
    dir: lang === 'ur' ? 'rtl' : 'ltr',
    title: `${name} — ${monthLabel(monthId, lang)}`,
    subtitle: `${s.printedOn}: ${isolated(dateText)}`,
    columns: [
      { key: 'date', label: s.entryDate, weight: 1.3, numeric: false },
      { key: 'item', label: s.entryText, weight: 3, numeric: false },
      { key: 'in', label: s.entryKinds.in, weight: 1.5, numeric: true },
      { key: 'out', label: s.entryKinds.out, weight: 1.5, numeric: true },
    ],
    sections: rows.length ? [{ key: 'entries', title: '', rows }] : [],
    rowCount: rows.length,
    wrap: true,
    summary: summaryLines(monthSummary(list.entries, monthId), s).map((l) => ({ label: l.label, text: moneyText(l.paisa, s), strong: l.strong })),
    dateText,
    fileName: `${safeFileName(name)}-${monthId}.pdf`,
  };
}
