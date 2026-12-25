import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppData, AppList, BackupInfo, Lang, MonthList } from './types';
import { MonthExistsError } from './months';
import { mainSaudaList, MAIN_LIST_ID } from './lists';

/**
 * IndexedDB layout, versioned. Bump DB_VERSION and add a step in `upgrade`
 * for future schema changes; existing data is migrated, never dropped.
 *
 * v1: `months` (key "YYYY-MM"), `settings`
 * v2: `lists`, `listMonths` (key [listId, "YYYY-MM"]), `settings`.
 *     All v1 months move into the main grocery list.
 */
export const DB_NAME = 'nuzwa-sauda-list';
export const DB_VERSION = 2;

type MonthV1 = Omit<MonthList, 'listId'>;

interface SaudaDB extends DBSchema {
  /** v1 only; removed by the v2 upgrade. */
  months: { key: string; value: MonthV1 };
  lists: { key: string; value: AppList };
  listMonths: { key: [string, string]; value: MonthList };
  settings: { key: string; value: unknown };
}

/** Fires "blocked" when another open tab still holds the old database version. */
export const dbEvents = new EventTarget();

let dbPromise: Promise<IDBPDatabase<SaudaDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<SaudaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SaudaDB>(DB_NAME, DB_VERSION, {
      // Everything here runs in one version-change transaction: if any step
      // fails, the browser keeps the old version with its data intact.
      async upgrade(db, oldVersion, _newVersion, tx) {
        if (oldVersion < 1) {
          db.createObjectStore('settings');
        }
        if (oldVersion < 2) {
          const lists = db.createObjectStore('lists', { keyPath: 'id' });
          const listMonths = db.createObjectStore('listMonths', { keyPath: ['listId', 'id'] });
          await lists.put(mainSaudaList());
          if (oldVersion === 1) {
            for (const m of await tx.objectStore('months').getAll()) {
              await listMonths.put({ ...m, listId: MAIN_LIST_ID });
            }
            db.deleteObjectStore('months');
          }
        }
      },
      blocked() {
        dbEvents.dispatchEvent(new Event('blocked'));
      },
      blocking(_current, _blocked, event) {
        // A newer version of the app wants to upgrade: let go of the old connection.
        (event.target as IDBDatabase).close();
        dbPromise = null;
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

export async function loadAll(): Promise<AppData> {
  const db = await getDb();
  const tx = db.transaction(['lists', 'listMonths']);
  const [lists, months] = await Promise.all([tx.objectStore('lists').getAll(), tx.objectStore('listMonths').getAll()]);
  await tx.done;
  return { lists, months };
}

export async function saveList(list: AppList): Promise<void> {
  const db = await getDb();
  await db.put('lists', list);
}

/** Deletes a list together with all of its months. */
export async function deleteList(listId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['lists', 'listMonths'], 'readwrite');
  await tx.objectStore('lists').delete(listId);
  const store = tx.objectStore('listMonths');
  for (const key of await store.getAllKeys()) if (key[0] === listId) await store.delete(key);
  await tx.done;
}

/** Writes lists and months in one transaction (undo of a deleted list). */
export async function putAll({ lists, months }: AppData): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['lists', 'listMonths'], 'readwrite');
  for (const l of lists) await tx.objectStore('lists').put(l);
  for (const m of months) await tx.objectStore('listMonths').put(m);
  await tx.done;
}

export async function saveMonth(month: MonthList): Promise<void> {
  const db = await getDb();
  await db.put('listMonths', month);
}

/** Adds a month; refuses to overwrite an existing one. */
export async function createMonth(month: MonthList): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('listMonths', 'readwrite');
  const existing = await tx.store.get([month.listId, month.id]);
  if (existing) {
    tx.abort();
    await tx.done.catch(() => undefined);
    throw new MonthExistsError(month.id);
  }
  await tx.store.add(month);
  await tx.done;
}

/** Replaces all lists and months atomically (used only after a validated, confirmed restore). */
export async function replaceAll({ lists, months }: AppData): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['lists', 'listMonths'], 'readwrite');
  await tx.objectStore('lists').clear();
  await tx.objectStore('listMonths').clear();
  for (const l of lists) await tx.objectStore('lists').put(l);
  for (const m of months) await tx.objectStore('listMonths').put(m);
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

export async function getBackupInfo(): Promise<BackupInfo> {
  const db = await getDb();
  const v = (await db.get('settings', 'backup')) as Partial<Record<keyof BackupInfo, unknown>> | undefined;
  const text = (x: unknown) => (typeof x === 'string' ? x : null);
  return { lastAt: text(v?.lastAt), snoozedAt: text(v?.snoozedAt) };
}

export async function setBackupInfo(info: BackupInfo): Promise<void> {
  const db = await getDb();
  await db.put('settings', info, 'backup');
}
