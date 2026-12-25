import { isDateId, isValidAmountPaisa } from './accounts';
import { CATEGORIES, ENTRY_KINDS, PACK_SIZES, SCHEMA_VERSION, UNITS, type AccountEntry, type AppData, type AppList, type BackupFile, type BackupInfo, type Item, type MonthList, type SimpleItem } from './types';
import { MAIN_LIST_ID, mainSaudaList, sortLists } from './lists';
import { isMonthId } from './months';
import { isValidPrice, isValidQuantity } from './quantity';

export function makeBackup(data: AppData, now = new Date()): BackupFile {
  return {
    app: 'nuzwa-sauda-list',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    lists: sortLists(data.lists),
    months: [...data.months].sort((a, b) => a.listId.localeCompare(b.listId) || a.id.localeCompare(b.id)),
  };
}

export function backupFileName(now = new Date()): string {
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `sauda-list-backup-${d}.json`;
}

/** Saves a backup file on the phone. */
export function downloadBackup(data: AppData): void {
  const blob = new Blob([JSON.stringify(makeBackup(data), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const DAY_MS = 86_400_000;
export const FIRST_REMINDER_DAYS = 7;
export const REMINDER_DAYS = 30;
export const SNOOZE_DAYS = 7;

/**
 * Accounts exist only on this phone and cannot be rebuilt from memory, so the
 * user is reminded: a week after starting, then monthly, but only when the
 * accounts have changed since the last backup.
 */
export function backupDue(data: AppData, info: BackupInfo, now = new Date()): boolean {
  const accounts = data.lists.filter((l) => l.type === 'accounts' && l.entries.length > 0);
  const { lastAt, snoozedAt } = info;
  const daysSince = (ts: string) => (now.getTime() - Date.parse(ts)) / DAY_MS;
  if (snoozedAt && daysSince(snoozedAt) < SNOOZE_DAYS) return false;
  if (lastAt) return daysSince(lastAt) >= REMINDER_DAYS && accounts.some((l) => l.updatedAt > lastAt);
  return accounts.some((l) => daysSince(l.createdAt) >= FIRST_REMINDER_DAYS);
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function validItem(v: unknown): Item | null {
  if (!isObj(v)) return null;
  const { id, nameUr, nameEn, category, unit, required, atHome, price, purchased, packSize } = v;
  if (typeof id !== 'string' || id === '') return null;
  if (typeof nameUr !== 'string' || typeof nameEn !== 'string') return null;
  if (nameUr.trim() === '' && nameEn.trim() === '') return null;
  if (nameUr.length > 200 || nameEn.length > 200) return null;
  if (!CATEGORIES.includes(category as never) || !UNITS.includes(unit as never)) return null;
  const u = unit as Item['unit'];
  if (!isValidQuantity(required, u) || !isValidQuantity(atHome, u)) return null;
  if (!isValidPrice(price)) return null;
  if (typeof purchased !== 'boolean') return null;
  if (packSize !== undefined && (u !== 'packet' || !PACK_SIZES.includes(packSize as never))) return null;
  const item: Item = { id, nameUr, nameEn, category: category as Item['category'], unit: u, required, atHome, price, purchased };
  if (packSize !== undefined) item.packSize = packSize as Item['packSize'];
  return item;
}

function validSimpleItem(v: unknown): SimpleItem | null {
  if (!isObj(v)) return null;
  const { id, text, note, done } = v;
  if (typeof id !== 'string' || id === '') return null;
  if (typeof text !== 'string' || text.trim() === '' || text.length > 200) return null;
  if (typeof note !== 'string' || note.length > 1000) return null;
  if (typeof done !== 'boolean') return null;
  return { id, text, note, done };
}

function validEntry(v: unknown): AccountEntry | null {
  if (!isObj(v)) return null;
  const { id, date, kind, paisa, text } = v;
  if (typeof id !== 'string' || id === '') return null;
  if (!isDateId(date) || !ENTRY_KINDS.includes(kind as never) || !isValidAmountPaisa(paisa)) return null;
  if (typeof text !== 'string' || text.length > 200) return null;
  return { id, date, kind: kind as AccountEntry['kind'], paisa, text };
}

/** Validates every entry and rejects duplicate ids; null if anything is wrong. */
function validItems<T extends { id: string }>(v: unknown, valid: (raw: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null;
  const ids = new Set<string>();
  const out: T[] = [];
  for (const raw of v) {
    const it = valid(raw);
    if (!it || ids.has(it.id)) return null;
    ids.add(it.id);
    out.push(it);
  }
  return out;
}

function timestamps(v: Record<string, unknown>) {
  const createdAt = typeof v.createdAt === 'string' ? v.createdAt : new Date().toISOString();
  return { createdAt, updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : createdAt };
}

function validList(v: unknown): AppList | null {
  if (!isObj(v)) return null;
  const { id, type, name } = v;
  if (typeof id !== 'string' || id === '') return null;
  if (typeof name !== 'string' || name.length > 200) return null;
  const base = { id, name, ...timestamps(v) };
  if (type === 'sauda') return { ...base, type };
  if (type === 'accounts') {
    const entries = validItems(v.entries, validEntry);
    return entries && { ...base, type, entries };
  }
  if (type !== 'simple') return null;
  const items = validItems(v.items, validSimpleItem);
  return items && { ...base, type, items };
}

export type ParseBackupResult = { ok: true; data: AppData } | { ok: false; reason: string };

/**
 * Fully validates a backup before anything is written. Any problem rejects
 * the whole file, so a bad backup can never partially replace data.
 */
export function parseBackup(text: string): ParseBackupResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not JSON' };
  }
  if (!isObj(data)) return { ok: false, reason: 'not an object' };
  if (data.app !== 'nuzwa-sauda-list') return { ok: false, reason: 'wrong app' };
  if (typeof data.schemaVersion !== 'number' || data.schemaVersion < 1 || data.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, reason: 'unsupported version' };
  }
  if (!Array.isArray(data.months)) return { ok: false, reason: 'no months' };

  // Version 1 files hold months only; they belong to the main grocery list.
  const isV1 = data.schemaVersion === 1;
  const lists = isV1 ? [mainSaudaList()] : validItems(data.lists, validList);
  if (!lists) return { ok: false, reason: 'bad lists' };
  const saudaIds = new Set(lists.filter((l) => l.type === 'sauda').map((l) => l.id));

  const seen = new Set<string>();
  const months: MonthList[] = [];
  for (const m of data.months) {
    if (!isObj(m) || !isMonthId(m.id)) return { ok: false, reason: 'bad month' };
    const listId = isV1 ? MAIN_LIST_ID : m.listId;
    if (typeof listId !== 'string' || !saudaIds.has(listId)) return { ok: false, reason: 'month without a list' };
    const key = JSON.stringify([listId, m.id]);
    if (seen.has(key)) return { ok: false, reason: 'duplicate month' };
    seen.add(key);
    const items = validItems(m.items, validItem);
    if (!items) return { ok: false, reason: `bad item in ${m.id}` };
    months.push({ listId, id: m.id, items, ...timestamps(m) });
  }
  return { ok: true, data: { lists, months } };
}
