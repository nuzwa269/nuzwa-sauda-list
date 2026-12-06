import { describe, expect, it } from 'vitest';
import { copyMonth, monthLabel, previousMonth, shiftMonth } from '../../src/lib/months';
import { seedItems } from '../../src/lib/seed';
import { item, month } from './helpers';

describe('new month copy', () => {
  it('copies names and required quantities, resets at-home, price and purchased, leaves the old list untouched', () => {
    const old = month('2026-11', [
      item({ id: 'a', required: 2, atHome: 0.5, price: 320, purchased: true }),
      item({ id: 'b', nameUr: 'صابن', nameEn: 'Soap', unit: 'piece', category: 'cleaning', required: 3, atHome: 1, price: 90 }),
    ]);
    const snapshot = structuredClone(old);
    const next = copyMonth(old, '2026-12');
    expect(old).toEqual(snapshot);
    expect(next.id).toBe('2026-12');
    expect(next.items).toHaveLength(2);
    for (const [i, it] of next.items.entries()) {
      expect(it.id).not.toBe(old.items[i].id);
      expect(it.nameUr).toBe(old.items[i].nameUr);
      expect(it.required).toBe(old.items[i].required);
      expect(it.unit).toBe(old.items[i].unit);
      expect(it.atHome).toBe(0);
      expect(it.price).toBeNull();
      expect(it.purchased).toBe(false);
    }
    next.items[0].required = 99;
    expect(old.items[0].required).toBe(2);
  });
  it('previousMonth picks the newest earlier list', () => {
    const ms = [month('2026-09', []), month('2026-11', []), month('2027-01', [])];
    expect(previousMonth(ms, '2026-12')?.id).toBe('2026-11');
    expect(previousMonth(ms, '2026-09')).toBeUndefined();
  });
  it('month helpers', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthLabel('2026-12', 'ur')).toBe('دسمبر 2026');
    expect(monthLabel('2026-12', 'en')).toBe('December 2026');
  });
});

describe('seed items', () => {
  it('are bilingual and have no quantity or price filled in', () => {
    const s = seedItems();
    expect(s.length).toBeGreaterThan(5);
    for (const it of s) {
      expect(it.nameUr).not.toBe('');
      expect(it.nameEn).not.toBe('');
      expect(it.required).toBe(0);
      expect(it.atHome).toBe(0);
      expect(it.price).toBeNull();
    }
    const names = s.map((i) => i.nameUr);
    for (const n of ['دال', 'چاول', 'آٹا', 'صابن', 'سرف']) expect(names).toContain(n);
  });
});
