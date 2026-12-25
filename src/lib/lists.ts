import type { AppList, ListType, MonthList, SimpleItem, SimpleList } from './types';
import type { Strings } from './i18n';
import { newId } from './id';

/** The grocery list every install starts with; v1 data is migrated into it. */
export const MAIN_LIST_ID = 'main';

export const MAX_LIST_NAME = 40;
export const MAX_SIMPLE_TEXT = 100;
export const MAX_SIMPLE_NOTE = 300;

export function mainSaudaList(now = new Date()): AppList {
  const ts = now.toISOString();
  return { id: MAIN_LIST_ID, type: 'sauda', name: '', createdAt: ts, updatedAt: ts };
}

export function newList(type: ListType, name: string, now = new Date()): AppList {
  const ts = now.toISOString();
  const base = { id: newId(), name: name.trim(), createdAt: ts, updatedAt: ts };
  if (type === 'simple') return { ...base, type, items: [] };
  if (type === 'accounts') return { ...base, type, entries: [] };
  return { ...base, type };
}

export function newSimpleItem(text: string): SimpleItem {
  return { id: newId(), text: text.trim(), note: '', done: false };
}

/** An unnamed list shows the name of its type in the current language. */
export function listName(list: Pick<AppList, 'name' | 'type'>, s: Strings): string {
  return list.name.trim() || s.listTypes[list.type];
}

/** How many things the user has entered in a list (for grocery lists: over all months). */
export function itemCount(list: AppList, months: readonly MonthList[]): number {
  if (list.type === 'simple') return list.items.length;
  if (list.type === 'accounts') return list.entries.length;
  return months.reduce((n, m) => (m.listId === list.id ? n + m.items.length : n), 0);
}

export function pendingItems(list: SimpleList): SimpleItem[] {
  return list.items.filter((i) => !i.done);
}

/** Oldest first, so a new list is added at the end and undo restores the position. */
export function sortLists(lists: readonly AppList[]): AppList[] {
  return [...lists].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
