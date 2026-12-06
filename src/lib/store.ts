import { useCallback, useEffect, useRef, useState } from 'react';
import type { Item, Lang, MonthList } from './types';
import * as db from './db';
import { copyMonth, emptyMonth, MonthExistsError } from './months';
import { seedItems } from './seed';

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

export function useStore() {
  const [months, setMonths] = useState<MonthList[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lang, setLangState] = useState<Lang>(initialLang);
  const ref = useRef<MonthList[]>([]);

  const commit = useCallback((next: MonthList[]) => {
    ref.current = next;
    setMonths(next);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [all, savedLang] = await Promise.all([db.loadMonths(), db.getLang()]);
        if (!alive) return;
        commit(all);
        if (savedLang) setLangState(savedLang);
        setLoaded(true);
        if (navigator.storage?.persist) navigator.storage.persist().catch(() => undefined);
      } catch (e) {
        if (alive) setLoadError(String(e));
      }
    })();
    return () => {
      alive = false;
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

  const getMonth = useCallback((id: string) => ref.current.find((m) => m.id === id), []);

  /** Updates the UI immediately, then persists; on storage failure the change is rolled back and the error rethrown. */
  const writeMonth = useCallback(
    async (month: MonthList) => {
      const next = { ...month, updatedAt: new Date().toISOString() };
      const before = ref.current.find((m) => m.id === next.id);
      commit([...ref.current.filter((m) => m.id !== next.id), next]);
      try {
        await db.saveMonth(next);
      } catch (e) {
        const current = ref.current.filter((m) => m.id !== next.id);
        commit(before ? [...current, before] : current);
        throw e;
      }
    },
    [commit],
  );

  const createMonth = useCallback(
    async (id: string, source: MonthSource) => {
      if (ref.current.some((m) => m.id === id)) throw new MonthExistsError(id);
      let month: MonthList;
      if (source.kind === 'copy') {
        const from = ref.current.find((m) => m.id === source.fromId);
        if (!from) throw new Error('source month missing');
        month = copyMonth(from, id);
      } else {
        month = emptyMonth(id);
        if (source.kind === 'seed') month.items = seedItems();
      }
      await db.createMonth(month);
      commit([...ref.current, month]);
      return month;
    },
    [commit],
  );

  const mutateItems = useCallback(
    async (monthId: string, fn: (items: Item[]) => Item[]) => {
      const m = ref.current.find((x) => x.id === monthId);
      if (!m) throw new Error('month missing');
      await writeMonth({ ...m, items: fn(m.items) });
    },
    [writeMonth],
  );

  const upsertItem = useCallback(
    (monthId: string, item: Item) =>
      mutateItems(monthId, (items) =>
        items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item],
      ),
    [mutateItems],
  );

  const deleteItem = useCallback(
    async (monthId: string, itemId: string): Promise<{ item: Item; index: number } | null> => {
      const m = ref.current.find((x) => x.id === monthId);
      const index = m ? m.items.findIndex((i) => i.id === itemId) : -1;
      if (!m || index < 0) return null;
      const item = m.items[index];
      await mutateItems(monthId, (items) => items.filter((i) => i.id !== itemId));
      return { item, index };
    },
    [mutateItems],
  );

  const restoreItem = useCallback(
    (monthId: string, item: Item, index: number) =>
      mutateItems(monthId, (items) => {
        if (items.some((i) => i.id === item.id)) return items;
        const next = [...items];
        next.splice(Math.min(index, next.length), 0, item);
        return next;
      }),
    [mutateItems],
  );

  const replaceAll = useCallback(
    async (next: MonthList[]) => {
      await db.replaceAllMonths(next);
      commit(next);
    },
    [commit],
  );

  return { months, loaded, loadError, lang, setLang, getMonth, createMonth, upsertItem, deleteItem, restoreItem, replaceAll };
}

export type Store = ReturnType<typeof useStore>;
