import { describe, expect, it } from 'vitest';
import { STRINGS, unitLabel } from '../../src/lib/i18n';
import { makeBackup, parseBackup } from '../../src/lib/backup';
import { copyMonth } from '../../src/lib/months';
import { shareText } from '../../src/lib/share';
import { buildExport } from '../../src/lib/exportModel';
import { appData, item, month } from './helpers';

const surf = item({ id: 's', nameUr: 'سرف', nameEn: 'Surf', category: 'cleaning', unit: 'packet', required: 3, atHome: 1, packSize: 'large' });

describe('packet size', () => {
  it('labels the unit with the size in both languages', () => {
    expect(unitLabel(STRINGS.ur, surf)).toBe('پیکٹ (بڑا)');
    expect(unitLabel(STRINGS.en, { unit: 'packet', packSize: 'small' })).toBe('packet (small)');
    expect(unitLabel(STRINGS.ur, { unit: 'packet' })).toBe('پیکٹ');
    expect(unitLabel(STRINGS.ur, { unit: 'kg', packSize: 'large' })).toBe('کلو');
  });
  it('is kept by month copy, share text and export', () => {
    const m = month('2026-11', [surf]);
    expect(copyMonth(m, '2026-12').items[0].packSize).toBe('large');
    expect(shareText(m, 'ur')).toContain('2 پیکٹ (بڑا)');
    const doc = buildExport(m, { scope: 'toBuy', includePrices: false }, 'en');
    expect(doc.sections[0].rows[0].cells.unit).toBe('packet (large)');
  });
  it('round-trips in backups and rejects bad sizes', () => {
    const months = [month('2026-11', [surf, item({ id: 'k', required: 1 })])];
    const res = parseBackup(JSON.stringify(makeBackup(appData(months))));
    expect(res.ok && res.data.months).toEqual(months);
    const bad = structuredClone(makeBackup(appData(months))) as unknown as { months: { items: Record<string, unknown>[] }[] };
    bad.months[0].items[0].packSize = 'huge';
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
    bad.months[0].items[0].packSize = 'small';
    bad.months[0].items[1].packSize = 'small'; // kg item may not have a pack size
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
  });
});
