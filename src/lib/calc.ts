import type { Item } from './types';
import { toMilli, fromMilli } from './quantity';

/** Amount to buy = max(required − atHome, 0), exact to 0.001 of a unit. */
export function toBuy(item: Pick<Item, 'required' | 'atHome'>): number {
  return fromMilli(Math.max(toMilli(item.required) - toMilli(item.atHome), 0));
}

/** Price -> integer paisa. */
export function toPaisa(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Line estimate in paisa, or null if the item has no price.
 * Rounding rule (applied everywhere): each line is rounded half-up to the
 * nearest paisa (0.01 Rs); totals are the sum of the rounded lines.
 */
export function lineEstimatePaisa(item: Pick<Item, 'required' | 'atHome' | 'price'>): number | null {
  if (item.price === null || item.price === undefined) return null;
  const qtyMilli = toMilli(toBuy(item));
  const paisa = toPaisa(item.price);
  // qtyMilli * paisa / 1000, half-up. Both are non-negative integers.
  return Math.floor((qtyMilli * paisa + 500) / 1000);
}

export interface Estimate {
  /** Sum (paisa) of priced lines with a positive quantity to buy. */
  totalPaisa: number;
  /** Lines with a positive quantity to buy and a price. */
  pricedCount: number;
  /** Lines with a positive quantity to buy and no price. */
  missingCount: number;
  /** 'none' = nothing to buy, 'noPrices' = nothing priced, 'partial', 'complete' */
  status: 'none' | 'noPrices' | 'partial' | 'complete';
}

/** Monthly estimate. Purchased flags are deliberately ignored. */
export function estimate(items: readonly Item[]): Estimate {
  let totalPaisa = 0;
  let pricedCount = 0;
  let missingCount = 0;
  for (const it of items) {
    if (toMilli(toBuy(it)) <= 0) continue;
    const line = lineEstimatePaisa(it);
    if (line === null) missingCount++;
    else {
      pricedCount++;
      totalPaisa += line;
    }
  }
  const status =
    pricedCount + missingCount === 0
      ? 'none'
      : pricedCount === 0
        ? 'noPrices'
        : missingCount > 0
          ? 'partial'
          : 'complete';
  return { totalPaisa, pricedCount, missingCount, status };
}

/** "1,480.00" — always two decimals, ASCII digits, comma grouping. */
export function formatPaisa(paisa: number): string {
  const neg = paisa < 0;
  const abs = Math.abs(paisa);
  const rupees = Math.floor(abs / 100);
  const p = abs % 100;
  const grouped = String(rupees).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}${grouped}.${String(p).padStart(2, '0')}`;
}

export function formatPrice(rupees: number): string {
  return formatPaisa(toPaisa(rupees));
}

export type View = 'all' | 'toBuy' | 'bought';

export function inView(item: Item, view: View): boolean {
  if (view === 'all') return true;
  if (view === 'bought') return item.purchased;
  return !item.purchased && toMilli(toBuy(item)) > 0;
}
