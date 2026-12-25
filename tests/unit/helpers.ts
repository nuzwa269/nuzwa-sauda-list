import type { AccountEntry, AccountsList, AppData, AppList, Item, MonthList, SimpleList } from '../../src/lib/types';
import { MAIN_LIST_ID, mainSaudaList } from '../../src/lib/lists';

export function item(p: Partial<Item> = {}): Item {
  return {
    id: p.id ?? Math.random().toString(36).slice(2),
    nameUr: 'دال',
    nameEn: 'Lentils',
    category: 'ration',
    unit: 'kg',
    required: 0,
    atHome: 0,
    price: null,
    purchased: false,
    ...p,
  };
}

export function month(id: string, items: Item[], listId = MAIN_LIST_ID): MonthList {
  return { listId, id, items, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' };
}

export function simpleList(p: Partial<SimpleList> = {}): SimpleList {
  return { id: 'tasks', type: 'simple', name: 'آج کے کام', items: [], createdAt: '2026-12-02T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z', ...p };
}

export function entry(date: string, kind: AccountEntry['kind'], rupees: number, text = '', id = `${date}-${kind}-${rupees}-${text}`): AccountEntry {
  return { id, date, kind, paisa: Math.round(rupees * 100), text };
}

export function accountsList(p: Partial<AccountsList> = {}): AccountsList {
  return { id: 'acc', type: 'accounts', name: 'گھر کا خرچ', entries: [], createdAt: '2026-12-03T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z', ...p };
}

/** The main grocery list with the given months, plus any other lists. */
export function appData(months: MonthList[], lists: AppList[] = []): AppData {
  return { lists: [mainSaudaList(new Date('2026-11-01T00:00:00.000Z')), ...lists], months };
}
