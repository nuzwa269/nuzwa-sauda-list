import type { Item, Lang, MonthList } from './types';
import { newId } from './id';

export const MONTH_NAMES: Record<Lang, readonly string[]> = {
  ur: ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

const MONTH_ID_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonthId(id: unknown): id is string {
  return typeof id === 'string' && MONTH_ID_RE.test(id);
}

export function monthIdOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(id: string, lang: Lang): string {
  const m = MONTH_ID_RE.exec(id);
  if (!m) return id;
  return `${MONTH_NAMES[lang][Number(m[2]) - 1]} ${m[1]}`;
}

export function shiftMonth(id: string, delta: number): string {
  const m = MONTH_ID_RE.exec(id);
  if (!m) throw new Error('bad month id');
  const d = new Date(Number(m[1]), Number(m[2]) - 1 + delta, 1);
  return monthIdOf(d);
}

/** Newest month strictly before `id` that has a list, or undefined. */
export function previousMonth(months: readonly MonthList[], id: string): MonthList | undefined {
  return [...months].filter((m) => m.id < id).sort((a, b) => (a.id < b.id ? 1 : -1))[0];
}

export function emptyMonth(listId: string, id: string, now = new Date()): MonthList {
  const ts = now.toISOString();
  return { listId, id, items: [], createdAt: ts, updatedAt: ts };
}

/**
 * Creates a new month by copying item names, categories, units and required
 * quantities. At-home quantity, price and purchased flag are reset. The
 * source list is not modified (fresh objects are created).
 */
export function copyMonth(source: MonthList, id: string, now = new Date()): MonthList {
  const items: Item[] = source.items.map((it) => ({
    id: newId(),
    nameUr: it.nameUr,
    nameEn: it.nameEn,
    category: it.category,
    unit: it.unit,
    ...(it.packSize ? { packSize: it.packSize } : {}),
    required: it.required,
    atHome: 0,
    price: null,
    purchased: false,
  }));
  const ts = now.toISOString();
  return { listId: source.listId, id, items, createdAt: ts, updatedAt: ts };
}

export class MonthExistsError extends Error {
  constructor(id: string) {
    super(`Month ${id} already has a list`);
    this.name = 'MonthExistsError';
  }
}
