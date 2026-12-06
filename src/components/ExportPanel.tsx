import { useEffect, useState } from 'react';
import type { ExportDoc, ExportOptions } from '../lib/exportModel';
import type { Strings } from '../lib/i18n';
import { makePdfBlob } from '../pdf/renderPages';
import { Modal } from './ui';

export function ExportPanel({
  s,
  opts,
  setOpts,
  doc,
  notify,
}: {
  s: Strings;
  opts: ExportOptions;
  setOpts: (o: ExportOptions) => void;
  doc: ExportDoc;
  notify: (t: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<{ url: string; file: File } | null>(null);

  useEffect(() => () => {
    if (ready) URL.revokeObjectURL(ready.url);
  }, [ready]);

  const makePdf = async () => {
    if (doc.rowCount === 0) {
      notify(s.exportNothing);
      return;
    }
    setBusy(true);
    try {
      const blob = await makePdfBlob(doc, { pageOf: s.pageOf, appName: s.appFullName, totalLabel: s.totalExported });
      const file = new File([blob], doc.fileName, { type: 'application/pdf' });
      setReady({ url: URL.createObjectURL(blob), file });
    } catch (e) {
      console.error(e);
      notify(s.pdfFailed);
    } finally {
      setBusy(false);
    }
  };

  const print = () => {
    if (doc.rowCount === 0) {
      notify(s.exportNothing);
      return;
    }
    window.print();
  };

  const canShareFile = ready && typeof navigator.canShare === 'function' && navigator.canShare({ files: [ready.file] });

  return (
    <section className="card export" aria-labelledby="export-title">
      <h2 id="export-title">{s.exportTitle}</h2>
      <fieldset className="radio-group">
        <legend className="sr-only">{s.exportTitle}</legend>
        <label className="check-line">
          <input type="radio" name="scope" checked={opts.scope === 'toBuy'} onChange={() => setOpts({ ...opts, scope: 'toBuy' })} />
          <span>{s.exportOnlyToBuy}</span>
        </label>
        <label className="check-line">
          <input type="radio" name="scope" checked={opts.scope === 'all'} onChange={() => setOpts({ ...opts, scope: 'all' })} />
          <span>{s.exportAll}</span>
        </label>
      </fieldset>
      <label className="check-line">
        <input type="checkbox" checked={opts.includePrices} onChange={(e) => setOpts({ ...opts, includePrices: e.target.checked })} />
        <span>{s.includePrices}</span>
      </label>
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={makePdf} disabled={busy} data-testid="pdf-button">
          {busy ? s.pdfMaking : s.downloadPdf}
        </button>
        <button type="button" className="btn" onClick={print} data-testid="print-button">
          {s.print}
        </button>
      </div>
      {ready && (
        <Modal title={s.pdfReady} onClose={() => setReady(null)} labelledBy="pdf-ready-title">
          <p className="ltr-block" dir="ltr">
            {ready.file.name}
          </p>
          <div className="btn-row">
            <a className="btn btn-primary" href={ready.url} download={ready.file.name} data-testid="pdf-save">
              {s.pdfSave}
            </a>
            {canShareFile && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  navigator.share({ files: [ready.file], title: doc.title }).catch(() => undefined);
                }}
              >
                {s.pdfShare}
              </button>
            )}
            <button type="button" className="btn" onClick={() => setReady(null)}>
              {s.close}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
