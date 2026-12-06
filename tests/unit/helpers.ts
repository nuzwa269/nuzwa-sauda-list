import type { Item, MonthList } from '../../src/lib/types';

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

export function month(id: string, items: Item[]): MonthList {
  return { id, items, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' };
}
