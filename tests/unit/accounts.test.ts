import { describe, expect, it } from 'vitest';
import { accountsShareText, buildAccountsExport, daysOfMonth, isDateId, lastMonth, monthSummary, parseAmount } from '../../src/lib/accounts';
import { itemCount, newList } from '../../src/lib/lists';
import { paginate } from '../../src/pdf/renderPages';
import { accountsList, entry } from './helpers';

const entries = [
  entry('2026-11-28', 'in', 1000, 'بچا ہوا'),
  entry('2026-11-30', 'out', 1500.25),
  entry('2026-12-10', 'out', 450.1, 'سبزی'),
  entry('2026-12-01', 'in', 85000, 'تنخواہ'),
  entry('2026-12-10', 'out', 0.2, 'Rickshaw'),
  entry('2027-01-02', 'out', 9),
];
const list = accountsList({ entries });
const plain = (t: string) => t.replace(/[\u2066\u2069]/g, '');

describe('amounts', () => {
  const paisa = (raw: string) => {
    const r = parseAmount(raw);
    return r.ok ? r.paisa : r.error;
  };
  it('accepts plain, Urdu and grouped numbers', () => {
    expect(paisa('1500')).toBe(150000);
    expect(paisa('0.05')).toBe(5);
    expect(paisa('۱۵۰۰٫۵')).toBe(150050);
    expect(paisa('1,500')).toBe(150000);
    expect(paisa('1،500')).toBe(150000); // Urdu comma is a separator, never a decimal point
    expect(paisa('1،50،000.25')).toBe(15000025);
    expect(paisa('999999999')).toBe(99999999900);
  });
  it('rejects anything doubtful', () => {
    expect(paisa('')).toBe('required');
    expect(paisa('0')).toBe('required');
    expect(paisa('1،5')).toBe('invalid');
    expect(paisa('15،00')).toBe('invalid');
    expect(paisa('abc')).toBe('invalid');
    expect(paisa('-5')).toBe('negative');
    expect(paisa('1.234')).toBe('tooManyDecimals');
    expect(paisa('1000000000')).toBe('tooLarge');
  });
});

describe('dates', () => {
  it('accepts only real days in range', () => {
    expect(isDateId('2028-02-29')).toBe(true);
    for (const d of ['2026-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '1999-12-31', '2101-01-01', '', null]) expect(isDateId(d)).toBe(false);
  });
});

describe('month summary', () => {
  it('adds exactly and carries the earlier balance forward', () => {
    expect(monthSummary(entries, '2026-12')).toEqual({ income: 8500000, expense: 45030, net: 8454970, opening: -50025, closing: 8404945, hasEarlier: true });
    expect(monthSummary(entries, '2026-11')).toMatchObject({ net: -50025, opening: 0, closing: -50025, hasEarlier: false });
  });
  it('an empty month still shows what was left before it', () => {
    expect(monthSummary(entries, '2027-02')).toMatchObject({ income: 0, expense: 0, closing: 8404045 });
  });
  it('groups by day in date order, keeping the order of entry', () => {
    expect(daysOfMonth(entries, '2026-12').map((d) => [d.date, d.entries.map((e) => e.text)])).toEqual([
      ['2026-12-01', ['تنخواہ']],
      ['2026-12-10', ['سبزی', 'Rickshaw']],
    ]);
  });
  it('lets the user move forward only as far as there are entries', () => {
    expect(lastMonth([], '2026-12')).toBe('2026-12');
    expect(lastMonth(entries, '2026-12')).toBe('2027-01');
  });
});

describe('accounts export', () => {
  it('shares the entries and the totals as text', () => {
    const text = plain(accountsShareText(list, '2026-12', 'ur'));
    expect(text).toContain('📒 گھر کا خرچ — دسمبر 2026');
    expect(text).toContain('*10 دسمبر*\nسبزی: −450.10\nRickshaw: −0.20');
    expect(text).toContain('پچھلے مہینوں کا بقایا: -500.25 روپے');
    expect(text).toContain('کل بقایا: 84,049.45 روپے');
    expect(text).not.toContain('بچا ہوا');
  });
  it('puts income and expenses in separate columns and ends with the summary', () => {
    const doc = buildAccountsExport(list, '2026-12', 'en', new Date('2026-12-25T10:00:00'));
    expect(doc.rowCount).toBe(3);
    expect(doc.fileName).toBe('گھر-کا-خرچ-2026-12.pdf');
    expect(doc.sections[0].rows.map((r) => [r.cells.date, r.cells.in, r.cells.out])).toEqual([
      ['1 December', '85,000.00', undefined],
      ['10 December', undefined, '450.10'],
      ['10 December', undefined, '0.20'],
    ]);
    expect(doc.summary?.map((l) => plain(l.text))).toEqual(['Rs 85,000.00', 'Rs 450.30', 'Rs 84,549.70', 'Rs -500.25', 'Rs 84,049.45']);
    expect(paginate(doc).at(-1)?.at(-1)?.kind).toBe('summary');
  });
  it('an entry without a description shows its type', () => {
    expect(buildAccountsExport(list, '2026-11', 'ur').sections[0].rows[1].name).toBe('خرچ');
  });
  it('a new list is empty and counts its entries', () => {
    expect(newList('accounts', 'x')).toMatchObject({ type: 'accounts', entries: [] });
    expect(itemCount(list, [])).toBe(6);
  });
});
