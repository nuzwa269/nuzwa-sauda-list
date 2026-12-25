import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import * as db from '../../src/lib/db';
import { MAIN_LIST_ID, newList } from '../../src/lib/lists';
import { appData, item, month, simpleList } from './helpers';

beforeEach(async () => {
  await db.closeDb();
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(db.DB_NAME);
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
});

describe('IndexedDB storage', () => {
  it('a new install starts with one empty grocery list', async () => {
    const all = await db.loadAll();
    expect(all.lists.map((l) => [l.id, l.type])).toEqual([[MAIN_LIST_ID, 'sauda']]);
    expect(all.months).toEqual([]);
  });
  it('upgrades a version 1 database without losing anything', async () => {
    const items = [item({ id: 'x', required: 2, atHome: 0.5, price: 320, purchased: true }), item({ id: 'y', unit: 'packet', packSize: 'large', required: 3 })];
    const months = [month('2026-11', items), month('2026-12', [item({ id: 'z' })])];
    const old = await openDB(db.DB_NAME, 1, {
      upgrade(d) {
        d.createObjectStore('months', { keyPath: 'id' });
        d.createObjectStore('settings');
      },
    });
    for (const m of months) await old.put('months', { id: m.id, items: m.items, createdAt: m.createdAt, updatedAt: m.updatedAt });
    await old.put('settings', 'en', 'lang');
    old.close();

    const all = await db.loadAll();
    expect(all.lists.map((l) => l.id)).toEqual([MAIN_LIST_ID]);
    expect(all.months).toEqual(months);
    expect(await db.getLang()).toBe('en');
  });
  it('saves and reloads months (survives a new connection)', async () => {
    await db.saveMonth(month('2026-12', [item({ id: 'x', required: 2 })]));
    await db.closeDb();
    const { months } = await db.loadAll();
    expect(months).toHaveLength(1);
    expect(months[0].items[0].id).toBe('x');
  });
  it('createMonth never overwrites, but another list can have the same month', async () => {
    await db.createMonth(month('2026-12', [item({ id: 'keep' })]));
    await expect(db.createMonth(month('2026-12', []))).rejects.toThrow(/already has a list/);
    await db.createMonth(month('2026-12', [], 'other'));
    const { months } = await db.loadAll();
    expect(months).toHaveLength(2);
    expect(months.find((m) => m.listId === MAIN_LIST_ID)?.items[0].id).toBe('keep');
  });
  it('deleting a list removes only its own months, and undo brings them back', async () => {
    const other = newList('sauda', 'شادی کا سودا');
    const own = month('2026-12', [item({ id: 'o' })], other.id);
    await db.saveList(other);
    await db.saveMonth(own);
    await db.saveMonth(month('2026-12', [item({ id: 'm' })]));
    await db.deleteList(other.id);
    let all = await db.loadAll();
    expect(all.lists.map((l) => l.id)).toEqual([MAIN_LIST_ID]);
    expect(all.months.map((m) => m.listId)).toEqual([MAIN_LIST_ID]);
    await db.putAll({ lists: [other], months: [own] });
    all = await db.loadAll();
    expect(all.lists).toHaveLength(2);
    expect(all.months.find((m) => m.listId === other.id)).toEqual(own);
  });
  it('stores the language preference', async () => {
    expect(await db.getLang()).toBeUndefined();
    await db.setLang('en');
    expect(await db.getLang()).toBe('en');
  });
  it('remembers the last backup', async () => {
    expect(await db.getBackupInfo()).toEqual({ lastAt: null, snoozedAt: null });
    const info = { lastAt: '2026-12-25T00:00:00.000Z', snoozedAt: null };
    await db.setBackupInfo(info);
    expect(await db.getBackupInfo()).toEqual(info);
  });
  it('replaceAll swaps everything atomically', async () => {
    await db.saveMonth(month('2026-10', []));
    const next = appData([month('2026-12', [])], [simpleList()]);
    await db.replaceAll(next);
    const all = await db.loadAll();
    expect(all.months).toEqual(next.months);
    expect(all.lists.map((l) => l.id).sort()).toEqual(['main', 'tasks']);
  });
});
