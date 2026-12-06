import { describe, expect, it } from 'vitest';
import { STRINGS, itemName, secondaryName } from '../../src/lib/i18n';
import { shareText } from '../../src/lib/share';
import { item, month } from './helpers';

function keysDeep(o: object, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v) ? keysDeep(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('i18n', () => {
  it('Urdu and English have the same keys', () => {
    expect(keysDeep(STRINGS.en).sort()).toEqual(keysDeep(STRINGS.ur).sort());
  });
  it('falls back to the other name when a translation is missing', () => {
    const onlyUr = item({ nameUr: 'پان', nameEn: '' });
    const onlyEn = item({ nameUr: '', nameEn: 'Cornflakes' });
    expect(itemName(onlyUr, 'en')).toBe('پان');
    expect(itemName(onlyEn, 'ur')).toBe('Cornflakes');
    expect(secondaryName(onlyUr, 'en')).toBe('');
    expect(secondaryName(item(), 'ur')).toBe('Lentils');
  });
  it('switching language does not change data', () => {
    const m = month('2026-12', [item({ required: 2, atHome: 0.5, price: 320 })]);
    const snap = structuredClone(m);
    shareText(m, 'ur');
    shareText(m, 'en');
    expect(m).toEqual(snap);
  });
});

describe('share text', () => {
  it('lists only items to buy, grouped by category, in plain text', () => {
    const m = month('2026-12', [
      item({ required: 2, atHome: 0.5 }),
      item({ nameUr: 'صابن', nameEn: 'Soap', unit: 'piece', category: 'cleaning', required: 2, atHome: 3 }),
      item({ nameUr: 'سرف', nameEn: 'Surf', unit: 'packet', category: 'cleaning', required: 3, atHome: 1 }),
      item({ nameUr: 'چاول', nameEn: 'Rice', required: 5, purchased: true }),
    ]);
    const ur = shareText(m, 'ur');
    expect(ur).toContain('دسمبر 2026');
    expect(ur).toContain('☐ دال — 1.5 کلو');
    expect(ur).toContain('☐ سرف — 2 پیکٹ');
    expect(ur).not.toContain('صابن');
    expect(ur).not.toContain('چاول');
    const en = shareText(m, 'en');
    expect(en).toContain('☐ Lentils — 1.5 kg');
    expect(en).toContain('*Cleaning*');
  });
});
