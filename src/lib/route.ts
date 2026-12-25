import { useCallback, useEffect, useState } from 'react';
import { isMonthId } from './months';

/**
 * Small hash router. It makes the phone's Back button go from a list to the
 * home page instead of closing the app, and a reload stays on the same page.
 */
export type Route =
  | { page: 'home' }
  | { page: 'settings' }
  /** `month` absent = the current month (grocery lists and accounts). */
  | { page: 'list'; listId: string; month?: string }
  | { page: 'months'; listId: string };

export function parseRoute(hash: string): Route {
  const [kind, rawId, sub] = hash.replace(/^#\/?/, '').split('/');
  if (kind === 'settings') return { page: 'settings' };
  if (kind === 'list' && rawId) {
    let listId: string;
    try {
      listId = decodeURIComponent(rawId);
    } catch {
      return { page: 'home' };
    }
    if (sub === 'months') return { page: 'months', listId };
    return isMonthId(sub) ? { page: 'list', listId, month: sub } : { page: 'list', listId };
  }
  return { page: 'home' };
}

export function routeHash(r: Route): string {
  if (r.page === 'home') return '#/';
  if (r.page === 'settings') return '#/settings';
  const base = `#/list/${encodeURIComponent(r.listId)}`;
  if (r.page === 'months') return `${base}/months`;
  return r.month ? `${base}/${r.month}` : base;
}

export function useRoute(): [Route, (r: Route, replace?: boolean) => void] {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const go = useCallback((r: Route, replace = false) => {
    const next = routeHash(r);
    if (replace) window.location.replace(next);
    else window.location.hash = next;
  }, []);
  return [parseRoute(hash), go];
}
