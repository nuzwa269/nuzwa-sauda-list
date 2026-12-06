import type { Category, Item, Unit } from './types';
import { newId } from './id';

/** Optional starter items. No quantity or price is filled in. */
const SEED: ReadonlyArray<[string, string, Category, Unit]> = [
  ['آٹا', 'Flour (Atta)', 'ration', 'kg'],
  ['چاول', 'Rice', 'ration', 'kg'],
  ['دال', 'Lentils (Daal)', 'ration', 'kg'],
  ['چینی', 'Sugar', 'ration', 'kg'],
  ['کوکنگ آئل', 'Cooking oil', 'ration', 'litre'],
  ['چائے کی پتی', 'Tea leaves', 'ration', 'packet'],
  ['نمک', 'Salt', 'ration', 'packet'],
  ['صابن', 'Soap', 'cleaning', 'piece'],
  ['سرف', 'Detergent (Surf)', 'cleaning', 'packet'],
  ['برتن دھونے کا مائع', 'Dishwashing liquid', 'cleaning', 'litre'],
  ['ٹوتھ پیسٹ', 'Toothpaste', 'personal', 'piece'],
  ['شیمپو', 'Shampoo', 'personal', 'piece'],
];

export function seedItems(): Item[] {
  return SEED.map(([nameUr, nameEn, category, unit]) => ({
    id: newId(),
    nameUr,
    nameEn,
    category,
    unit,
    required: 0,
    atHome: 0,
    price: null,
    purchased: false,
  }));
}
