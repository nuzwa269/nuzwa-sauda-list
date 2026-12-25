import type { Unit } from './types';

/** Units that allow fractional quantities. */
export const DECIMAL_UNITS: readonly Unit[] = ['kg', 'litre'];
export const MAX_QTY = 9999;
export const MAX_QTY_DECIMALS = 3;
export const MAX_PRICE = 1_000_000;
export const MAX_PRICE_DECIMALS = 2;

export function isDecimalUnit(unit: Unit): boolean {
  return DECIMAL_UNITS.includes(unit);
}

export type QtyError = 'empty' | 'invalid' | 'negative' | 'notInteger' | 'tooManyDecimals' | 'tooLarge';

export type ParseResult<E> = { ok: true; value: number } | { ok: false; error: E };

/** Converts Urdu/Arabic-Indic digits and the Arabic decimal separator to ASCII. */
export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٫،]/g, '.')
    .replace(/\s+/g, '');
}

const NUMBER_RE = /^(\d+(\.\d*)?|\.\d+)$/;

function decimalsOf(s: string): number {
  const i = s.indexOf('.');
  return i === -1 ? 0 : s.length - i - 1;
}

/** Parses a quantity typed by the user for a given unit. Empty input is an error. */
export function parseQuantity(raw: string, unit: Unit): ParseResult<QtyError> {
  const s = normalizeDigits(raw);
  if (s === '') return { ok: false, error: 'empty' };
  if (s.startsWith('-')) return { ok: false, error: 'negative' };
  if (!NUMBER_RE.test(s)) return { ok: false, error: 'invalid' };
  const value = Number(s);
  if (!Number.isFinite(value)) return { ok: false, error: 'invalid' };
  const dec = decimalsOf(s.replace(/0+$/, '').replace(/\.$/, ''));
  if (!isDecimalUnit(unit) && dec > 0) return { ok: false, error: 'notInteger' };
  if (dec > MAX_QTY_DECIMALS) return { ok: false, error: 'tooManyDecimals' };
  if (value > MAX_QTY) return { ok: false, error: 'tooLarge' };
  return { ok: true, value: roundTo(value, MAX_QTY_DECIMALS) };
}

export type PriceError = 'invalid' | 'negative' | 'tooManyDecimals' | 'tooLarge';

/** Parses an optional price. Empty input means "no price" (null), never 0. */
export function parsePrice(raw: string, max = MAX_PRICE): { ok: true; value: number | null } | { ok: false; error: PriceError } {
  const s = normalizeDigits(raw).replace(/,/g, '');
  if (s === '') return { ok: true, value: null };
  if (s.startsWith('-')) return { ok: false, error: 'negative' };
  if (!NUMBER_RE.test(s)) return { ok: false, error: 'invalid' };
  const value = Number(s);
  if (!Number.isFinite(value)) return { ok: false, error: 'invalid' };
  if (decimalsOf(s.replace(/0+$/, '').replace(/\.$/, '')) > MAX_PRICE_DECIMALS) {
    return { ok: false, error: 'tooManyDecimals' };
  }
  if (value > max) return { ok: false, error: 'tooLarge' };
  return { ok: true, value: roundTo(value, MAX_PRICE_DECIMALS) };
}

/** Checks a stored quantity (e.g. from a backup file). */
export function isValidQuantity(value: unknown, unit: Unit): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_QTY) return false;
  const milli = value * 1000;
  if (Math.abs(milli - Math.round(milli)) > 1e-6) return false;
  if (!isDecimalUnit(unit) && !Number.isInteger(value)) return false;
  return true;
}

export function isValidPrice(value: unknown): value is number | null {
  if (value === null) return true;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_PRICE) return false;
  const p = value * 100;
  return Math.abs(p - Math.round(p)) < 1e-6;
}

export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/** Quantity -> integer thousandths, so arithmetic is exact. */
export function toMilli(q: number): number {
  return Math.round(q * 1000);
}

export function fromMilli(m: number): number {
  return m / 1000;
}

/** Formats a quantity with ASCII digits, trimming trailing zeros: 1.5, 2, 0.25 */
export function formatQty(q: number): string {
  return String(fromMilli(toMilli(q)));
}
