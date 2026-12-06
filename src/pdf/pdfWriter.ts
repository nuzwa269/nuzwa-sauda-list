/**
 * Minimal PDF 1.4 writer: one full-page JPEG image per A4 page.
 * Pages are rendered on the device (canvas), so Urdu shaping is done by the
 * browser's own text engine and no data leaves the phone.
 */
export interface PdfPageImage {
  jpeg: Uint8Array;
  widthPx: number;
  heightPx: number;
}

export const A4_PT = { width: 595.28, height: 841.89 };

function utf16beHex(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

export function buildPdf(pages: readonly PdfPageImage[], title = 'Sauda List'): Uint8Array {
  if (pages.length === 0) throw new Error('no pages');
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let length = 0;
  const offsets: number[] = [];
  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const startObj = (n: number) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
  };

  // Object numbering: 1 catalog, 2 pages, 3 info, then 3 objects per page.
  const pageObj = (i: number) => 4 + i * 3;
  const contentObj = (i: number) => 5 + i * 3;
  const imageObj = (i: number) => 6 + i * 3;
  const total = 3 + pages.length * 3;

  push('%PDF-1.4\n');
  // binary marker comment (bytes > 127) so tools treat the file as binary
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  startObj(1);
  push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  startObj(2);
  push(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] >>\nendobj\n`);
  startObj(3);
  push(`<< /Title ${utf16beHex(title)} /Producer (Nuzwa Sauda List) >>\nendobj\n`);

  pages.forEach((p, i) => {
    const w = A4_PT.width.toFixed(2);
    const h = A4_PT.height.toFixed(2);
    startObj(pageObj(i));
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im${i} ${imageObj(i)} 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ${contentObj(i)} 0 R >>\nendobj\n`,
    );
    const stream = `q ${w} 0 0 ${h} 0 0 cm /Im${i} Do Q`;
    startObj(contentObj(i));
    push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
    startObj(imageObj(i));
    push(
      `<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
    );
    push(p.jpeg);
    push('\nendstream\nendobj\n');
  });

  const xrefAt = length;
  let xref = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n <= total; n++) xref += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
  push(xref);
  push(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
