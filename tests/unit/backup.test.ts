import { describe, expect, it } from 'vitest';
import { backupDue, makeBackup, parseBackup } from '../../src/lib/backup';
import { MAIN_LIST_ID } from '../../src/lib/lists';
import { accountsList, appData, entry, item, month, simpleList } from './helpers';

const tasks = simpleList({ items: [{ id: 't1', text: 'بل جمع کرانا', note: 'بجلی', done: true }] });
const data = appData([month('2026-11', [item({ id: 'a', required: 2, atHome: 0.5, price: 320 })]), month('2026-12', [])], [tasks, accountsList({ entries: [entry('2026-12-25', 'out', 450.5, 'سبزی')] })]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;

function parsesAfter(mutate: (b: Loose) => void): boolean {
  const b: Loose = structuredClone(makeBackup(data));
  mutate(b);
  return parseBackup(JSON.stringify(b)).ok;
}

describe('backup', () => {
  it('round-trips every list and month', () => {
    const res = parseBackup(JSON.stringify(makeBackup(data)));
    expect(res).toEqual({ ok: true, data });
  });

  it('restores a version 1 file (months only) into the main grocery list', () => {
    const v1 = {
      app: 'nuzwa-sauda-list',
      schemaVersion: 1,
      exportedAt: '2026-12-01T00:00:00.000Z',
      months: data.months.map((m) => ({ id: m.id, items: m.items, createdAt: m.createdAt, updatedAt: m.updatedAt })),
    };
    const res = parseBackup(JSON.stringify(v1));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.lists.map((l) => [l.id, l.type])).toEqual([[MAIN_LIST_ID, 'sauda']]);
    expect(res.data.months).toEqual(data.months);
  });

  it('rejects invalid files entirely', () => {
    expect(parsesAfter(() => undefined)).toBe(true);
    expect(parseBackup('not json').ok).toBe(false);
    expect(parseBackup('[]').ok).toBe(false);
    expect(parsesAfter((b) => (b.app = 'other'))).toBe(false);
    expect(parsesAfter((b) => (b.schemaVersion = 99))).toBe(false);
    expect(parsesAfter((b) => (b.months[0].id = '2026-13'))).toBe(false);
    expect(parsesAfter((b) => (b.months[0].items[0].required = -1))).toBe(false);
    expect(parsesAfter((b) => (b.months[0].items[0].unit = 'packet'))).toBe(false); // 2 ok but atHome 0.5 not integer
    expect(parsesAfter((b) => (b.months[0].items[0].price = '320'))).toBe(false);
    expect(parsesAfter((b) => b.months.push(structuredClone(b.months[0])))).toBe(false); // duplicate month
  });

  it('rejects broken lists', () => {
    expect(parsesAfter((b) => delete b.lists)).toBe(false);
    expect(parsesAfter((b) => (b.lists[1].type = 'unknown'))).toBe(false);
    expect(parsesAfter((b) => (b.lists[1].id = b.lists[0].id))).toBe(false); // duplicate list
    expect(parsesAfter((b) => (b.lists[1].items[0].done = 'yes'))).toBe(false);
    expect(parsesAfter((b) => (b.lists[1].items[0].text = ' '))).toBe(false);
    expect(parsesAfter((b) => (b.months[0].listId = 'nowhere'))).toBe(false);
    expect(parsesAfter((b) => (b.months[0].listId = 'tasks'))).toBe(false); // a simple list has no months
  });
});

describe('accounts in a backup', () => {
  it('still restores a version 2 file', () => {
    expect(parsesAfter((b) => {
      b.schemaVersion = 2;
      b.lists.pop();
    })).toBe(true);
  });
  it('rejects broken entries', () => {
    const bad = (patch: object) => parsesAfter((b) => Object.assign(b.lists[2].entries[0], patch));
    expect(bad({})).toBe(true);
    for (const patch of [{ date: '2026-02-30' }, { date: '1999-01-01' }, { kind: 'gift' }, { paisa: 0 }, { paisa: -5 }, { paisa: 1.5 }, { paisa: '450' }, { text: 7 }, { id: '' }]) {
      expect(bad(patch), JSON.stringify(patch)).toBe(false);
    }
    expect(parsesAfter((b) => b.lists[2].entries.push(structuredClone(b.lists[2].entries[0])))).toBe(false);
    expect(parsesAfter((b) => delete b.lists[2].entries)).toBe(false);
  });
});

describe('backup reminder', () => {
  const now = new Date('2026-12-25T10:00:00.000Z');
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  const due = (createdDaysAgo: number, lastAt: string | null, snoozedAt: string | null = null, updatedDaysAgo = 0) =>
    backupDue(
      appData([], [accountsList({ entries: [entry('2026-12-01', 'out', 1)], createdAt: ago(createdDaysAgo), updatedAt: ago(updatedDaysAgo) })]),
      { lastAt, snoozedAt },
      now,
    );
  it('starts after a week, then comes monthly', () => {
    expect(due(6, null)).toBe(false);
    expect(due(7, null)).toBe(true);
    expect(due(90, ago(29))).toBe(false);
    expect(due(90, ago(30))).toBe(true);
  });
  it('stays quiet when nothing changed, when put off, and without entries', () => {
    expect(due(90, ago(40), null, 41)).toBe(false);
    expect(due(90, null, ago(6))).toBe(false);
    expect(due(90, null, ago(7))).toBe(true);
    expect(backupDue(appData([], [accountsList({ createdAt: ago(90) })]), { lastAt: null, snoozedAt: null }, now)).toBe(false);
  });
});
