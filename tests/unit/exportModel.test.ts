import { describe, expect, it } from 'vitest';
import { buildExport } from '../../src/lib/exportModel';
import { buildPdf } from '../../src/pdf/pdfWriter';
import { paginate } from '../../src/pdf/renderPages';
import { item, month } from './helpers';

const m = month('2026-12', [
  item({ id: 'a', required: 2, atHome: 0.5, price: 320 }),
  item({ id: 'b', nameUr: 'سرف', nameEn: 'Surf', unit: 'packet', category: 'cleaning', required: 3, atHome: 1 }),
  item({ id: 'c', nameUr: 'صابن', nameEn: 'Soap', unit: 'piece', category: 'cleaning', required: 2, atHome: 3, price: 90 }),
]);

describe('export model (PDF + print)', () => {
  it('defaults: only items to buy, no price columns', () => {
    const d = buildExport(m, { scope: 'toBuy', includePrices: false }, 'ur');
    expect(d.columns.map((c) => c.key)).toEqual(['tick', 'item', 'buy', 'unit']);
    expect(d.rowCount).toBe(2);
    expect(d.total).toBeUndefined();
    expect(d.dir).toBe('rtl');
    expect(d.title).toContain('دسمبر 2026');
  });
  it('full list adds required and at-home columns and includes zero items', () => {
    const d = buildExport(m, { scope: 'all', includePrices: false }, 'en');
    expect(d.columns.map((c) => c.key)).toEqual(['tick', 'item', 'required', 'atHome', 'buy', 'unit']);
    expect(d.rowCount).toBe(3);
    expect(d.dir).toBe('ltr');
  });
  it('prices: per-unit price, amount, partial total; missing price shown as — not 0', () => {
    const d = buildExport(m, { scope: 'toBuy', includePrices: true }, 'en');
    expect(d.columns.map((c) => c.key)).toContain('amount');
    const rows = d.sections.flatMap((s) => s.rows);
    expect(rows.find((r) => r.id === 'a')?.cells.amount).toBe('480.00');
    expect(rows.find((r) => r.id === 'b')?.cells.price).toBe('—');
    expect(d.total?.text).toBe('Rs 480.00');
    expect(d.total?.partial).toBe(true);
    expect(d.total?.note).toContain('Partial estimate');
  });
  it('no prices at all => "No prices entered" instead of an amount', () => {
    const d = buildExport(month('2026-12', [item({ required: 1 })]), { scope: 'toBuy', includePrices: true }, 'ur');
    expect(d.total?.text).toBe('قیمتیں درج نہیں');
  });
  it('long lists paginate without splitting rows and keep section titles with a row', () => {
    const many = month(
      '2026-12',
      Array.from({ length: 90 }, (_, i) => item({ id: `i${i}`, nameEn: `Item ${i}`, required: i + 1, category: i % 2 ? 'cleaning' : 'ration' })),
    );
    for (const lang of ['ur', 'en'] as const) {
      const d = buildExport(many, { scope: 'all', includePrices: true }, lang);
      const pages = paginate(d);
      expect(pages.length).toBeGreaterThan(1);
      const rows = pages.flat().filter((b) => b.kind === 'row');
      expect(rows).toHaveLength(90);
      for (const p of pages) expect(p[p.length - 1].kind).not.toBe('section');
      expect(pages[pages.length - 1].some((b) => b.kind === 'total')).toBe(true);
    }
  });
});

describe('pdf writer', () => {
  it('writes a structurally valid multi-page PDF', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const bytes = buildPdf([
      { jpeg, widthPx: 10, heightPx: 10 },
      { jpeg, widthPx: 10, heightPx: 10 },
    ], 'سودا لسٹ');
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Count 2');
    // xref offsets point at "N 0 obj"
    const xrefAt = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(xrefAt, xrefAt + 4)).toBe('xref');
    const entries = text.slice(xrefAt).split('\n').slice(3).filter((l) => / n $/.test(l));
    entries.forEach((e, i) => {
      const off = Number(e.slice(0, 10));
      expect(text.slice(off, off + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
    });
  });
});
