import { describe, expect, it } from 'vitest';
import { makeBackup, parseBackup } from '../../src/lib/backup';
import { item, month } from './helpers';

describe('backup', () => {
  const months = [month('2026-11', [item({ id: 'a', required: 2, atHome: 0.5, price: 320 })]), month('2026-12', [])];
  it('round-trips', () => {
    const text = JSON.stringify(makeBackup(months));
    const res = parseBackup(text);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.months).toEqual(months);
  });
  it('rejects invalid files entirely', () => {
    const good = makeBackup(months);
    const bad = (mut: (b: Record<string, unknown>) => void) => {
      const b = structuredClone(good) as unknown as Record<string, unknown>;
      mut(b);
      return parseBackup(JSON.stringify(b)).ok;
    };
    expect(parseBackup('not json').ok).toBe(false);
    expect(parseBackup('[]').ok).toBe(false);
    expect(bad((b) => (b.app = 'other'))).toBe(false);
    expect(bad((b) => (b.schemaVersion = 99))).toBe(false);
    expect(bad((b) => ((b.months as { id: string }[])[0].id = '2026-13'))).toBe(false);
    expect(bad((b) => ((b.months as { items: { required: number }[] }[])[0].items[0].required = -1))).toBe(false);
    expect(bad((b) => ((b.months as { items: { unit: string; required: number }[] }[])[0].items[0].unit = 'packet'))).toBe(false); // 2 ok but atHome 0.5 not integer
    expect(bad((b) => ((b.months as { items: { price: unknown }[] }[])[0].items[0].price = '320'))).toBe(false);
    expect(bad((b) => ((b.months as unknown[]).push(structuredClone((b.months as unknown[])[0]))))).toBe(false); // duplicate month
  });
});
