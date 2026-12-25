import { useCallback, useEffect, useRef, useState } from 'react';
import type { AccountEntry, AppData, AppList, BackupInfo, Item, Lang, ListType, MonthList, SimpleItem } from './types';
import * as db from './db';
import { newList } from './lists';
import { copyMonth, emptyMonth, MonthExistsError } from './months';
import { seedItems } from './seed';

/** `fromId` is a month of the same list. */
export type MonthSource = { kind: 'empty' } | { kind: 'seed' } | { kind: 'copy'; fromId: string };

const LANG_KEY = 'sauda.lang';

function initialLang(): Lang {
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (v === 'ur' || v === 'en') return v;
  } catch {
    /* ignore */
  }
  return 'ur';
}

const sameMonth = (a: MonthList, b: MonthList) => a.listId === b.listId && a.id === b.id;

export function useStore() {
  const [data, setData] = useState<AppData>({ lists: [], months: [] });
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [backupInfo, setBackupInfoState] = useState<BackupInfo>({ lastAt: null, snoozedAt: null });
  const ref = useRef<AppData>(data);

  const commit = useCallback((patch: Partial<AppData>) => {
    ref.current = { ...ref.current, ...patch };
    setData(ref.current);
  }, []);

  useEffect(() => {
    let alive = true;
    const onBlocked = () => setBlocked(true);
    db.dbEvents.addEventListener('blocked', onBlocked);
    (async () => {
      try {
        const [all, savedLang, info] = await Promise.all([db.loadAll(), db.getLang(), db.getBackupInfo()]);
        if (!alive) return;
        commit(all);
        setBackupInfoState(info);
        if (savedLang) setLangState(savedLang);
        setLoaded(true);
        if (navigator.storage?.persist) navigator.storage.persist().catch(() => undefined);
      } catch (e) {
        if (alive) setLoadError(String(e));
      }
    })();
    return () => {
      alive = false;
      db.dbEvents.removeEventListener('blocked', onBlocked);
    };
  }, [commit]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* ignore */
    }
    void db.setLang(l);
  }, []);

  /** Only affects the reminder, so a failed write is not worth an error message. */
  const setBackupInfo = useCallback((info: BackupInfo) => {
    setBackupInfoState(info);
    db.setBackupInfo(info).catch(() => undefined);
  }, []);
  const markBackedUp = useCallback(() => setBackupInfo({ lastAt: new Date().toISOString(), snoozedAt: null }), [setBackupInfo]);
  const snoozeBackup = useCallback(
    () => setBackupInfo({ ...backupInfo, snoozedAt: new Date().toISOString() }),
    [setBackupInfo, backupInfo],
  );

  // ---- Lists ----

  /** Updates the UI immediately, then persists; on storage failure the change is rolled back and the error rethrown. */
  const updateList = useCallback(
    async (listId: string, fn: (list: AppList) => AppList) => {
      const before = ref.current.lists.find((l) => l.id === listId);
      if (!before) throw new Error('list missing');
      const next = { ...fn(before), updatedAt: new Date().toISOString() };
      const swap = (to: AppList) => commit({ lists: ref.current.lists.map((l) => (l.id === listId ? to : l)) });
      swap(next);
      try {
        await db.saveList(next);
      } catch (e) {
        swap(before);
        throw e;
      }
    },
    [commit],
  );

  const createList = useCallback(
    async (type: ListType, name: string) => {
      const list = newList(type, name);
      await db.saveList(list);
      commit({ lists: [...ref.current.lists, list] });
      return list;
    },
    [commit],
  );

  const renameList = useCallback((listId: string, name: string) => updateList(listId, (l) => ({ ...l, name: name.trim() })), [updateList]);

  /** Deletes a list with all its months; the returned snapshot can be passed to `restoreList`. */
  const deleteList = useCallback(
    async (listId: string): Promise<AppData> => {
      const { lists, months } = ref.current;
      const removed = { lists: lists.filter((l) => l.id === listId), months: months.filter((m) => m.listId === listId) };
      await db.deleteList(listId);
      commit({ lists: ref.current.lists.filter((l) => l.id !== listId), months: ref.current.months.filter((m) => m.listId !== listId) });
      return removed;
    },
    [commit],
  );

  const restoreList = useCallback(
    async (removed: AppData) => {
      await db.putAll(removed);
      commit({ lists: [...ref.current.lists, ...removed.lists], months: [...ref.current.months, ...removed.months] });
    },
    [commit],
  );

  const updateSimpleItems = useCallback(
    (listId: string, fn: (items: SimpleItem[]) => SimpleItem[]) =>
      updateList(listId, (l) => (l.type === 'simple' ? { ...l, items: fn(l.items) } : l)),
    [updateList],
  );

  const updateEntries = useCallback(
    (listId: string, fn: (entries: AccountEntry[]) => AccountEntry[]) =>
      updateList(listId, (l) => (l.type === 'accounts' ? { ...l, entries: fn(l.entries) } : l)),
    [updateList],
  );

  // ---- Months of grocery lists ----

  const findMonth = useCallback((listId: string, id: string) => ref.current.months.find((m) => m.listId === listId && m.id === id), []);

  const writeMonth = useCallback(
    async (month: MonthList) => {
      const next = { ...month, updatedAt: new Date().toISOString() };
      const before = ref.current.months.find((m) => sameMonth(m, next));
      const others = () => ref.current.months.filter((m) => !sameMonth(m, next));
      commit({ months: [...others(), next] });
      try {
        await db.saveMonth(next);
      } catch (e) {
        commit({ months: before ? [...others(), before] : others() });
        throw e;
      }
    },
    [commit],
  );

  const createMonth = useCallback(
    async (listId: string, id: string, source: MonthSource) => {
      if (findMonth(listId, id)) throw new MonthExistsError(id);
      let month: MonthList;
      if (source.kind === 'copy') {
        const from = findMonth(listId, source.fromId);
        if (!from) throw new Error('source month missing');
        month = copyMonth(from, id);
      } else {
        month = emptyMonth(listId, id);
        if (source.kind === 'seed') month.items = seedItems();
      }
      await db.createMonth(month);
      commit({ months: [...ref.current.months, month] });
      return month;
    },
    [commit, findMonth],
  );

  const mutateItems = useCallback(
    async (listId: string, monthId: string, fn: (items: Item[]) => Item[]) => {
      const m = findMonth(listId, monthId);
      if (!m) throw new Error('month missing');
      await writeMonth({ ...m, items: fn(m.items) });
    },
    [writeMonth, findMonth],
  );

  const upsertItem = useCallback(
    (listId: string, monthId: string, item: Item) =>
      mutateItems(listId, monthId, (items) =>
        items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item],
      ),
    [mutateItems],
  );

  const deleteItem = useCallback(
    async (listId: string, monthId: string, itemId: string): Promise<{ item: Item; index: number } | null> => {
      const m = findMonth(listId, monthId);
      const index = m ? m.items.findIndex((i) => i.id === itemId) : -1;
      if (!m || index < 0) return null;
      const item = m.items[index];
      await mutateItems(listId, monthId, (items) => items.filter((i) => i.id !== itemId));
      return { item, index };
    },
    [mutateItems, findMonth],
  );

  const restoreItem = useCallback(
    (listId: string, monthId: string, item: Item, index: number) => mutateItems(listId, monthId, (items) => insertAt(items, item, index)),
    [mutateItems],
  );

  const replaceAll = useCallback(
    async (next: AppData) => {
      await db.replaceAll(next);
      commit(next);
    },
    [commit],
  );

  return {
    lists: data.lists,
    months: data.months,
    loaded,
    loadError,
    blocked,
    lang,
    setLang,
    createList,
    renameList,
    deleteList,
    restoreList,
    updateSimpleItems,
    updateEntries,
    backupInfo,
    markBackedUp,
    snoozeBackup,
    createMonth,
    upsertItem,
    deleteItem,
    restoreItem,
    replaceAll,
  };
}

/** Puts a deleted item back at its old position (undo). */
export function insertAt<T extends { id: string }>(items: T[], item: T, index: number): T[] {
  if (items.some((i) => i.id === item.id)) return items;
  const next = [...items];
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}

export type Store = ReturnType<typeof useStore>;
