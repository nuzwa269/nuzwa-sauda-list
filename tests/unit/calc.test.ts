import { describe, expect, it } from 'vitest';
import { estimate, formatPaisa, inView, lineEstimatePaisa, toBuy } from '../../src/lib/calc';
import { parsePrice, parseQuantity } from '../../src/lib/quantity';
import { item } from './helpers';

describe('to buy = max(required − at home, 0)', () => {
  it('2 kg − 0.5 kg = 1.5 kg', () => {
    expect(toBuy(item({ unit: 'kg', required: 2, atHome: 0.5 }))).toBe(1.5);
  });
  it('3 packets − 1 packet = 2 packets', () => {
    expect(toBuy(item({ unit: 'packet', required: 3, atHome: 1 }))).toBe(2);
  });
  it('2 pieces − 3 pieces = 0 (never negative)', () => {
    expect(toBuy(item({ unit: 'piece', required: 2, atHome: 3 }))).toBe(0);
  });
  it('is exact for awkward decimals', () => {
    expect(toBuy(item({ required: 0.3, atHome: 0.1 }))).toBe(0.2);
    expect(toBuy(item({ required: 1.1, atHome: 0.2 }))).toBe(0.9);
  });
});

describe('quantity validation', () => {
  it('rejects 1.5 for packet', () => {
    expect(parseQuantity('1.5', 'packet')).toEqual({ ok: false, error: 'notInteger' });
    expect(parseQuantity('1.5', 'piece')).toEqual({ ok: false, error: 'notInteger' });
  });
  it('accepts decimals for kg and litre', () => {
    expect(parseQuantity('0.5', 'kg')).toEqual({ ok: true, value: 0.5 });
    expect(parseQuantity('.25', 'litre')).toEqual({ ok: true, value: 0.25 });
    expect(parseQuantity('2.0', 'packet')).toEqual({ ok: true, value: 2 });
  });
  it('rejects negative, junk, too many decimals and too large', () => {
    expect(parseQuantity('-1', 'kg')).toEqual({ ok: false, error: 'negative' });
    expect(parseQuantity('abc', 'kg')).toEqual({ ok: false, error: 'invalid' });
    expect(parseQuantity('1e3', 'kg')).toEqual({ ok: false, error: 'invalid' });
    expect(parseQuantity('1.2.3', 'kg')).toEqual({ ok: false, error: 'invalid' });
    expect(parseQuantity('0.0001', 'kg')).toEqual({ ok: false, error: 'tooManyDecimals' });
    expect(parseQuantity('10000', 'kg')).toEqual({ ok: false, error: 'tooLarge' });
    expect(parseQuantity('', 'kg')).toEqual({ ok: false, error: 'empty' });
    expect(parseQuantity('NaN', 'kg')).toEqual({ ok: false, error: 'invalid' });
    expect(parseQuantity('Infinity', 'kg')).toEqual({ ok: false, error: 'invalid' });
  });
  it('accepts Urdu digits', () => {
    expect(parseQuantity('۲٫۵', 'kg')).toEqual({ ok: true, value: 2.5 });
    expect(parseQuantity('۳', 'packet')).toEqual({ ok: true, value: 3 });
  });
  it('price: empty is null (not zero), negatives and 3 decimals rejected', () => {
    expect(parsePrice('')).toEqual({ ok: true, value: null });
    expect(parsePrice('  ')).toEqual({ ok: true, value: null });
    expect(parsePrice('0')).toEqual({ ok: true, value: 0 });
    expect(parsePrice('320')).toEqual({ ok: true, value: 320 });
    expect(parsePrice('1,250.50')).toEqual({ ok: true, value: 1250.5 });
    expect(parsePrice('-5')).toEqual({ ok: false, error: 'negative' });
    expect(parsePrice('1.234')).toEqual({ ok: false, error: 'tooManyDecimals' });
  });
});

describe('money', () => {
  it('1.5 kg at Rs 320 per kg = Rs 480', () => {
    const it1 = item({ unit: 'kg', required: 2, atHome: 0.5, price: 320 });
    expect(lineEstimatePaisa(it1)).toBe(48000);
    expect(formatPaisa(48000)).toBe('480.00');
  });
  it('rounds each line half-up to the paisa', () => {
    // 0.333 kg × 10.01 = 3.33333 -> 3.33
    expect(lineEstimatePaisa(item({ required: 0.333, price: 10.01 }))).toBe(333);
    // 0.5 × 0.01 = 0.005 -> 0.01 (half-up)
    expect(lineEstimatePaisa(item({ required: 0.5, price: 0.01 }))).toBe(1);
    // classic float trap: 0.1 + 0.2 style
    expect(lineEstimatePaisa(item({ required: 0.3, atHome: 0.1, price: 0.1 }))).toBe(2);
  });
  it('formats with grouping and two decimals', () => {
    expect(formatPaisa(123456789)).toBe('1,234,567.89');
    expect(formatPaisa(5)).toBe('0.05');
  });
  it('no price => null line, never 0', () => {
    expect(lineEstimatePaisa(item({ required: 2, price: null }))).toBeNull();
  });
});

describe('monthly estimate', () => {
  it('empty price shows partial estimate with missing count', () => {
    const e = estimate([
      item({ required: 2, atHome: 0.5, price: 320 }),
      item({ required: 1, price: null }),
      item({ required: 1, price: null, unit: 'packet' }),
    ]);
    expect(e).toEqual({ totalPaisa: 48000, pricedCount: 1, missingCount: 2, status: 'partial' });
  });
  it('no prices at all => noPrices status (not Rs 0)', () => {
    expect(estimate([item({ required: 1 })]).status).toBe('noPrices');
  });
  it('ignores lines with nothing to buy, even if priced or unpriced', () => {
    const e = estimate([item({ required: 2, atHome: 3, price: 100 }), item({ required: 0, price: null }), item({ required: 1, price: 50 })]);
    expect(e).toEqual({ totalPaisa: 5000, pricedCount: 1, missingCount: 0, status: 'complete' });
  });
  it('marking purchased does not change the estimate', () => {
    const a = item({ required: 2, atHome: 0.5, price: 320 });
    expect(estimate([a]).totalPaisa).toBe(estimate([{ ...a, purchased: true }]).totalPaisa);
  });
  it('nothing to buy => none', () => {
    expect(estimate([]).status).toBe('none');
  });
});

describe('views', () => {
  const zero = item({ required: 2, atHome: 3 });
  const need = item({ required: 2 });
  const bought = item({ required: 2, purchased: true });
  it('zero-quantity items stay in All but not in To buy', () => {
    expect(inView(zero, 'all')).toBe(true);
    expect(inView(zero, 'toBuy')).toBe(false);
  });
  it('to buy / bought split', () => {
    expect(inView(need, 'toBuy')).toBe(true);
    expect(inView(bought, 'toBuy')).toBe(false);
    expect(inView(bought, 'bought')).toBe(true);
    expect(inView(need, 'bought')).toBe(false);
  });
});
