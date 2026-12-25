import { describe, expect, it } from 'vitest';
import { STRINGS } from '../../src/lib/i18n';
import { listName, mainSaudaList, newList, sortLists } from '../../src/lib/lists';
import { insertAt } from '../../src/lib/store';
import { parseRoute, routeHash, type Route } from '../../src/lib/route';
import { buildSimpleExport, simpleShareText } from '../../src/lib/simpleExport';
import { buildExport, safeFileName } from '../../src/lib/exportModel';
import { shareText } from '../../src/lib/share';
import { paginate, wrapText } from '../../src/pdf/renderPages';
import { item, month, simpleList } from './helpers';

const list = simpleList({
  items: [
    { id: 'a', text: 'بل جمع کرانا', note: 'بجلی کا', done: false },
    { id: 'b', text: 'دوائی لینا', note: '', done: true },
    { id: 'c', text: 'Call school', note: '', done: false },
  ],
});

describe('simple list', () => {
  it('shares only what is left, with notes', () => {
    expect(simpleShareText(list, 'ur')).toBe('📝 آج کے کام\n\n☐ بل جمع کرانا — بجلی کا\n☐ Call school');
  });
  it('exports pending items by default and done items last in the full list', () => {
    const now = new Date('2026-12-25T10:00:00');
    const pending = buildSimpleExport(list, 'pending', 'ur', now);
    expect(pending.rowCount).toBe(2);
    expect(pending.fileName).toBe('آج-کے-کام-2026-12-25.pdf');
    const all = buildSimpleExport(list, 'all', 'en', now);
    expect(all.sections[0].rows.map((r) => [r.id, r.cells.tick])).toEqual([['a', ''], ['c', ''], ['b', '✓']]);
  });
  it('undo puts an item back where it was, once', () => {
    const without = list.items.filter((i) => i.id !== 'b');
    expect(insertAt(without, list.items[1], 1).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(insertAt(list.items, list.items[1], 1)).toBe(list.items);
  });
});

describe('list names', () => {
  it('an unnamed list follows the app language; a named one keeps its name', () => {
    expect(listName(mainSaudaList(), STRINGS.ur)).toBe('سودا');
    expect(listName(mainSaudaList(), STRINGS.en)).toBe('Groceries');
    expect(listName(newList('simple', '  Trip '), STRINGS.ur)).toBe('Trip');
  });
  it('sorts by creation time', () => {
    const old = simpleList({ id: 'z', createdAt: '2026-01-01T00:00:00.000Z' });
    expect(sortLists([list, old]).map((l) => l.id)).toEqual(['z', 'tasks']);
  });
  it('a named grocery list shows its name in share text, title and file name', () => {
    const m = month('2026-12', [item({ required: 1 })]);
    expect(shareText(m, 'ur', 'شادی کا سودا')).toContain('شادی کا سودا — دسمبر 2026');
    const doc = buildExport(m, { scope: 'toBuy', includePrices: false }, 'en', 'Wedding: food/drinks');
    expect(doc.title).toBe('Wedding: food/drinks — December 2026');
    expect(doc.fileName).toBe('Wedding-food-drinks-2026-12-to-buy-en.pdf');
    expect(safeFileName('...')).toBe('list');
  });
});

describe('routes', () => {
  it('round-trip through the address bar', () => {
    const routes: Route[] = [
      { page: 'home' },
      { page: 'settings' },
      { page: 'list', listId: 'main' },
      { page: 'list', listId: 'a/b c', month: '2026-11' },
      { page: 'months', listId: 'main' },
    ];
    for (const r of routes) expect(parseRoute(routeHash(r))).toEqual(r);
    expect(parseRoute('')).toEqual({ page: 'home' });
    expect(parseRoute('#/list/%E0%A4%A')).toEqual({ page: 'home' });
  });
});

describe('wrapped PDF rows', () => {
  const measure = (t: string) => t.length;
  it('wraps at spaces, splits over-long words and loses no text', () => {
    const text = 'one two three aaaaaaaaaaaaaaaaaaaaaaaaa\nlast';
    const lines = wrapText(text, 10, measure);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(10);
    expect(lines.join('').replace(/\s/g, '')).toBe(text.replace(/\s/g, ''));
    expect(wrapText('', 10, measure)).toEqual([]);
  });
  it('taller rows still fit on their pages', () => {
    const long = simpleList({ items: Array.from({ length: 60 }, (_, i) => ({ id: `i${i}`, text: `Task ${i}`, note: 'x '.repeat(100), done: false })) });
    const doc = buildSimpleExport(long, 'pending', 'ur');
    const pages = paginate(doc, undefined, (r) => ({ name: [r.name], note: wrapText(r.secondary, 40, measure) }));
    expect(pages.flat()).toHaveLength(60);
    for (const p of pages) expect(p.reduce((h, b) => h + b.h, 0)).toBeLessThanOrEqual(1754 - 140 - 170 - 70 - 50);
  });
});
