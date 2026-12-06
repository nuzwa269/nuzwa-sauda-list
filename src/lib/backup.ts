import { CATEGORIES, PACK_SIZES, SCHEMA_VERSION, UNITS, type BackupFile, type Item, type MonthList } from './types';
import { isMonthId } from './months';
import { isValidPrice, isValidQuantity } from './quantity';

export function makeBackup(months: readonly MonthList[], now = new Date()): BackupFile {
  return {
    app: 'nuzwa-sauda-list',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    months: [...months].sort((a, b) => (a.id < b.id ? -1 : 1)),
  };
}

export function backupFileName(now = new Date()): string {
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `sauda-list-backup-${d}.json`;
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

export type ParseBackupResult = { ok: true; months: MonthList[] } | { ok: false; reason: string };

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
  const seen = new Set<string>();
  const months: MonthList[] = [];
  for (const m of data.months) {
    if (!isObj(m) || !isMonthId(m.id) || seen.has(m.id)) return { ok: false, reason: 'bad month' };
    seen.add(m.id);
    if (!Array.isArray(m.items)) return { ok: false, reason: 'bad items' };
    const ids = new Set<string>();
    const items: Item[] = [];
    for (const raw of m.items) {
      const it = validItem(raw);
      if (!it || ids.has(it.id)) return { ok: false, reason: `bad item in ${m.id}` };
      ids.add(it.id);
      items.push(it);
    }
    const createdAt = typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString();
    const updatedAt = typeof m.updatedAt === 'string' ? m.updatedAt : createdAt;
    months.push({ id: m.id, items, createdAt, updatedAt });
  }
  return { ok: true, months };
}
