import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import * as db from '../../src/lib/db';
import { item, month } from './helpers';

beforeEach(async () => {
  await db.closeDb();
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(db.DB_NAME);
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
});

describe('IndexedDB storage', () => {
  it('saves and reloads months (survives a new connection)', async () => {
    await db.saveMonth(month('2026-12', [item({ id: 'x', required: 2 })]));
    await db.closeDb();
    const all = await db.loadMonths();
    expect(all).toHaveLength(1);
    expect(all[0].items[0].id).toBe('x');
  });
  it('createMonth never overwrites an existing list', async () => {
    await db.createMonth(month('2026-12', [item({ id: 'keep' })]));
    await expect(db.createMonth(month('2026-12', []))).rejects.toThrow(/already has a list/);
    const all = await db.loadMonths();
    expect(all[0].items[0].id).toBe('keep');
  });
  it('stores the language preference', async () => {
    expect(await db.getLang()).toBeUndefined();
    await db.setLang('en');
    expect(await db.getLang()).toBe('en');
  });
  it('replaceAllMonths swaps data atomically', async () => {
    await db.saveMonth(month('2026-10', []));
    await db.replaceAllMonths([month('2026-12', [])]);
    expect((await db.loadMonths()).map((m) => m.id)).toEqual(['2026-12']);
  });
});
