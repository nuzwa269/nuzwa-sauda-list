import type { ExportDoc, ExportColumn, ExportRow } from '../lib/exportModel';
import { buildPdf, type PdfPageImage } from './pdfWriter';

/** A4 at 150 dpi. */
export const PAGE_W = 1240;
export const PAGE_H = 1754;
const MARGIN = 70;
const WRAP_PAD = 8;
const SUMMARY_PAD = 10;
const URDU_FONT = '"Noto Nastaliq Urdu", "Noto Naskh Arabic", serif';
const LATIN_FONT = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';

interface Metrics {
  textFont: string;
  titleSize: number;
  bodySize: number;
  smallSize: number;
  headerH: number;
  tableHeadH: number;
  sectionH: number;
  rowH: number;
  rowH2: number;
  nameLineH: number;
  noteLineH: number;
  totalH: number;
  footerH: number;
}

function metrics(doc: ExportDoc): Metrics {
  const ur = doc.lang === 'ur';
  return {
    textFont: ur ? URDU_FONT : LATIN_FONT,
    titleSize: ur ? 40 : 40,
    bodySize: ur ? 25 : 25,
    smallSize: 19,
    headerH: ur ? 170 : 130,
    tableHeadH: ur ? 70 : 52,
    sectionH: ur ? 66 : 50,
    rowH: ur ? 66 : 52,
    rowH2: ur ? 90 : 84,
    nameLineH: ur ? 54 : 34,
    noteLineH: ur ? 44 : 28,
    totalH: ur ? 120 : 96,
    footerH: 50,
  };
}

/** Lines of a row whose text is wrapped instead of shortened. */
interface WrappedText {
  name: string[];
  note: string[];
}

type Block =
  | { kind: 'section'; title: string; h: number }
  | { kind: 'row'; row: ExportRow; h: number; text?: WrappedText }
  | { kind: 'total'; h: number }
  | { kind: 'summary'; h: number };

/** Splits the document into pages; rows are never cut and section titles are never left alone at a page bottom. */
export function paginate(doc: ExportDoc, m: Metrics = metrics(doc), wrapRow?: (row: ExportRow) => WrappedText): Block[][] {
  const bodyTop = MARGIN + m.headerH + m.tableHeadH;
  const bodyBottom = PAGE_H - MARGIN - m.footerH;
  const capacity = bodyBottom - bodyTop;
  const blocks: Block[] = [];
  for (const sec of doc.sections) {
    if (sec.title) blocks.push({ kind: 'section', title: sec.title, h: m.sectionH });
    for (const row of sec.rows) {
      if (wrapRow) {
        const text = wrapRow(row);
        const h = Math.max(m.rowH, WRAP_PAD * 2 + text.name.length * m.nameLineH + text.note.length * m.noteLineH);
        blocks.push({ kind: 'row', row, h, text });
      } else {
        blocks.push({ kind: 'row', row, h: row.secondary ? m.rowH2 : m.rowH });
      }
    }
  }
  if (doc.total) blocks.push({ kind: 'total', h: m.totalH });
  if (doc.summary?.length) blocks.push({ kind: 'summary', h: SUMMARY_PAD * 3 + doc.summary.length * m.sectionH });

  const pages: Block[][] = [[]];
  let used = 0;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    let need = b.h;
    if (b.kind === 'section' && blocks[i + 1]?.kind === 'row') need += blocks[i + 1].h; // keep with first row
    if (used + need > capacity && pages[pages.length - 1].length > 0) {
      pages.push([]);
      used = 0;
    }
    pages[pages.length - 1].push(b);
    used += b.h;
  }
  return pages;
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo) + '…';
}

/** Breaks text at spaces (and inside words that are too long for a line) so nothing is cut off. */
export function wrapText(text: string, maxW: number, measure: (t: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const joined = line ? `${line} ${word}` : word;
      if (measure(joined) <= maxW) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) {
        if (line && measure(line + ch) > maxW) {
          lines.push(line);
          line = '';
        }
        line += ch;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

interface ColBox {
  col: ExportColumn;
  x: number;
  w: number;
}

function layoutColumns(doc: ExportDoc): ColBox[] {
  const width = PAGE_W - MARGIN * 2;
  const totalW = doc.columns.reduce((a, c) => a + c.weight, 0);
  let cursor = 0;
  return doc.columns.map((col) => {
    const w = (col.weight / totalW) * width;
    const start = cursor;
    cursor += w;
    // RTL: first column sits at the right edge.
    const x = doc.dir === 'rtl' ? PAGE_W - MARGIN - start - w : MARGIN + start;
    return { col, x, w };
  });
}

function hasArabic(s: string): boolean {
  return /[؀-ۿ]/.test(s);
}

function fontFor(text: string, size: number, doc: ExportDoc, bold = false): string {
  const family = hasArabic(text) || (doc.lang === 'ur' && !/^[\d.,\-—\s✓]*$/.test(text)) ? URDU_FONT : LATIN_FONT;
  return `${bold ? '700 ' : ''}${size}px ${family}`;
}

/** Vertical nudge so Nastaliq (tall ascenders/descenders) looks centred. */
function yNudge(font: string): number {
  return font.includes('Nastaliq') ? 5 : 0;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  doc: ExportDoc,
  text: string,
  box: { x: number; w: number },
  y: number,
  opts: { size: number; bold?: boolean; align: 'start' | 'center' | 'end'; color?: string; pad?: number },
) {
  if (!text) return;
  const pad = opts.pad ?? 12;
  const font = fontFor(text, opts.size, doc, opts.bold);
  ctx.font = font;
  ctx.fillStyle = opts.color ?? '#111';
  ctx.textBaseline = 'middle';
  ctx.direction = doc.dir;
  const t = fit(ctx, text, box.w - pad * 2);
  let x: number;
  if (opts.align === 'center') {
    ctx.textAlign = 'center';
    x = box.x + box.w / 2;
  } else {
    const startIsRight = doc.dir === 'rtl';
    const atRight = opts.align === 'start' ? startIsRight : !startIsRight;
    ctx.textAlign = atRight ? 'right' : 'left';
    x = atRight ? box.x + box.w - pad : box.x + pad;
  }
  ctx.fillText(t, x, y + yNudge(font));
}

function drawCheckbox(ctx: CanvasRenderingContext2D, cx: number, cy: number, checked: boolean) {
  const s = 26;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#1f6f43';
  ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
  if (checked) {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy);
    ctx.lineTo(cx - 2, cy + 7);
    ctx.lineTo(cx + 9, cy - 8);
    ctx.stroke();
  }
}

function drawPage(
  ctx: CanvasRenderingContext2D,
  doc: ExportDoc,
  blocks: Block[],
  pageIndex: number,
  pageCount: number,
  labels: RenderLabels,
  m: Metrics,
) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  const full = { x: MARGIN, w: PAGE_W - MARGIN * 2 };
  const cols = layoutColumns(doc);

  // Header
  let y = MARGIN;
  drawText(ctx, doc, doc.title, full, y + m.headerH * 0.3, { size: m.titleSize, bold: true, align: 'start', pad: 0, color: '#1f6f43' });
  drawText(ctx, doc, doc.subtitle, full, y + m.headerH * 0.72, { size: m.smallSize + 2, align: 'start', pad: 0, color: '#444' });
  y += m.headerH;

  // Table head
  ctx.fillStyle = '#1f6f43';
  ctx.fillRect(MARGIN, y, full.w, m.tableHeadH);
  for (const c of cols) {
    drawText(ctx, doc, c.col.label, c, y + m.tableHeadH / 2, { size: m.smallSize + 2, bold: true, align: c.col.key === 'item' ? 'start' : 'center', color: '#fff', pad: 8 });
  }
  y += m.tableHeadH;

  for (const b of blocks) {
    if (b.kind === 'section') {
      ctx.fillStyle = '#e6f1e9';
      ctx.fillRect(MARGIN, y, full.w, b.h);
      drawText(ctx, doc, b.title, full, y + b.h / 2, { size: m.bodySize, bold: true, align: 'start', color: '#174d30', pad: 14 });
    } else if (b.kind === 'row') {
      const r = b.row;
      for (const c of cols) {
        const cy = y + b.h / 2;
        if (c.col.key === 'tick') {
          drawCheckbox(ctx, c.x + c.w / 2, cy, r.cells.tick === '✓');
        } else if (c.col.key === 'item') {
          if (b.text) {
            let ly = y + (b.h - b.text.name.length * m.nameLineH - b.text.note.length * m.noteLineH) / 2;
            for (const line of b.text.name) {
              drawText(ctx, doc, line, c, ly + m.nameLineH / 2, { size: m.bodySize, align: 'start' });
              ly += m.nameLineH;
            }
            for (const line of b.text.note) {
              drawText(ctx, doc, line, c, ly + m.noteLineH / 2, { size: m.smallSize, align: 'start', color: '#555' });
              ly += m.noteLineH;
            }
          } else if (r.secondary) {
            drawText(ctx, doc, r.name, c, y + b.h * 0.36, { size: m.bodySize, align: 'start' });
            drawText(ctx, doc, r.secondary, c, y + b.h * 0.76, { size: m.smallSize, align: 'start', color: '#555' });
          } else {
            drawText(ctx, doc, r.name, c, cy, { size: m.bodySize, align: 'start' });
          }
        } else {
          const v = r.cells[c.col.key] ?? '';
          drawText(ctx, doc, v, c, cy, { size: c.col.key === 'unit' ? m.smallSize + 2 : m.bodySize - 1, align: 'center', bold: c.col.key === 'buy' });
        }
      }
      ctx.strokeStyle = '#c9c9c9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN, y + b.h);
      ctx.lineTo(PAGE_W - MARGIN, y + b.h);
      ctx.stroke();
      ctx.strokeStyle = '#e2e2e2';
      for (const c of cols) {
        ctx.beginPath();
        ctx.moveTo(c.x, y);
        ctx.lineTo(c.x, y + b.h);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(PAGE_W - MARGIN, y);
      ctx.lineTo(PAGE_W - MARGIN, y + b.h);
      ctx.stroke();
    } else if (b.kind === 'summary' && doc.summary) {
      ctx.fillStyle = '#f7f3e8';
      ctx.fillRect(MARGIN, y + SUMMARY_PAD, full.w, b.h - SUMMARY_PAD);
      let ly = y + SUMMARY_PAD * 2;
      for (const line of doc.summary) {
        drawText(ctx, doc, line.label, full, ly + m.sectionH / 2, { size: m.bodySize, bold: line.strong, align: 'start', pad: 18 });
        drawText(ctx, doc, line.text, full, ly + m.sectionH / 2, { size: m.bodySize, bold: line.strong, align: 'end', pad: 18 });
        ly += m.sectionH;
      }
    } else if (b.kind === 'total' && doc.total) {
      ctx.fillStyle = '#f7f3e8';
      ctx.fillRect(MARGIN, y + 10, full.w, b.h - 10);
      const labelBox = { x: full.x, w: full.w };
      drawText(ctx, doc, doc.total.text, labelBox, y + 10 + (b.h - 10) * 0.33, { size: m.bodySize + 2, bold: true, align: 'end', pad: 18 });
      drawText(ctx, doc, labels.totalLabel, labelBox, y + 10 + (b.h - 10) * 0.33, { size: m.bodySize, bold: true, align: 'start', pad: 18 });
      if (doc.total.note) {
        drawText(ctx, doc, doc.total.note, labelBox, y + 10 + (b.h - 10) * 0.75, { size: m.smallSize, align: 'start', color: '#8a4b00', pad: 18 });
      }
    }
    y += b.h;
  }

  // Footer
  const fy = PAGE_H - MARGIN - m.footerH / 2 + 20;
  drawText(ctx, doc, labels.pageOf(pageIndex + 1, pageCount), full, fy, { size: m.smallSize, align: 'end', pad: 0, color: '#666' });
  drawText(ctx, doc, labels.appName, full, fy, { size: m.smallSize, align: 'start', pad: 0, color: '#666' });
}

export async function ensureFonts(lang: 'ur' | 'en'): Promise<void> {
  if (lang !== 'ur' || typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([
    document.fonts.load('25px "Noto Nastaliq Urdu"', 'سودا لسٹ'),
    document.fonts.load('700 25px "Noto Nastaliq Urdu"', 'سودا لسٹ'),
  ]);
}

export interface RenderLabels {
  pageOf: (p: number, n: number) => string;
  appName: string;
  totalLabel: string;
}

/** Renders the export document into A4 canvases (one per page). */
export async function renderCanvases(doc: ExportDoc, labels: RenderLabels): Promise<HTMLCanvasElement[]> {
  await ensureFonts(doc.lang);
  const m = metrics(doc);
  const pages = paginate(doc, m, doc.wrap ? rowWrapper(doc, m) : undefined);
  return pages.map((blocks, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas unsupported');
    drawPage(ctx, doc, blocks, i, pages.length, labels, m);
    return canvas;
  });
}

/** Measures with the same fonts that `drawPage` uses. */
function rowWrapper(doc: ExportDoc, m: Metrics): (row: ExportRow) => WrappedText {
  const ctx = document.createElement('canvas').getContext('2d');
  const box = layoutColumns(doc).find((c) => c.col.key === 'item');
  if (!ctx || !box) throw new Error('canvas unsupported');
  const lines = (text: string, size: number) => {
    // A little narrower than the cell: a line may switch font when drawn on its own.
    return wrapText(text, box.w - 40, (t) => {
      ctx.font = fontFor(t, size, doc);
      return ctx.measureText(t).width;
    });
  };
  return (row) => ({ name: lines(row.name, m.bodySize), note: lines(row.secondary, m.smallSize) });
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('toBlob failed'));
        blob.arrayBuffer().then((b) => resolve(new Uint8Array(b)), reject);
      },
      'image/jpeg',
      0.9,
    );
  });
}

/** Produces a real PDF file entirely on the device. */
export async function makePdfBlob(doc: ExportDoc, labels: RenderLabels): Promise<Blob> {
  const canvases = await renderCanvases(doc, labels);
  const images: PdfPageImage[] = [];
  for (const c of canvases) images.push({ jpeg: await canvasToJpeg(c), widthPx: c.width, heightPx: c.height });
  const bytes = buildPdf(images, doc.title);
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
