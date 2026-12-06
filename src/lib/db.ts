import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Lang, MonthList } from './types';
import { MonthExistsError } from './months';

/**
 * IndexedDB layout, versioned. Bump DB_VERSION and add a step in `upgrade`
 * for future schema changes; existing data is migrated, never dropped.
 */
export const DB_NAME = 'nuzwa-sauda-list';
export const DB_VERSION = 1;

interface SaudaDB extends DBSchema {
  months: { key: string; value: MonthList };
  settings: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<SaudaDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<SaudaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SaudaDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore('months', { keyPath: 'id' });
          db.createObjectStore('settings');
        }
      },
      blocked() {
        /* another tab holds an old version; it will reload on update */
      },
    });
  }
  return dbPromise;
}

/** Closes the connection (tests, or before deleting the database). */
export async function closeDb(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
}

export async function loadMonths(): Promise<MonthList[]> {
  const db = await getDb();
  return db.getAll('months');
}

export async function saveMonth(month: MonthList): Promise<void> {
  const db = await getDb();
  await db.put('months', month);
}

/** Adds a month; refuses to overwrite an existing list. */
export async function createMonth(month: MonthList): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('months', 'readwrite');
  const existing = await tx.store.get(month.id);
  if (existing) {
    tx.abort();
    await tx.done.catch(() => undefined);
    throw new MonthExistsError(month.id);
  }
  await tx.store.add(month);
  await tx.done;
}

/** Replaces all months atomically (used only after a validated, confirmed restore). */
export async function replaceAllMonths(months: MonthList[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('months', 'readwrite');
  await tx.store.clear();
  for (const m of months) await tx.store.put(m);
  await tx.done;
}

export async function getLang(): Promise<Lang | undefined> {
  const db = await getDb();
  const v = await db.get('settings', 'lang');
  return v === 'ur' || v === 'en' ? v : undefined;
}

export async function setLang(lang: Lang): Promise<void> {
  const db = await getDb();
  await db.put('settings', lang, 'lang');
}
