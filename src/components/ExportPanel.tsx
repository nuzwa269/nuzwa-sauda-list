import { useEffect, useState, type ReactNode } from 'react';
import type { ExportDoc } from '../lib/exportModel';
import type { Strings } from '../lib/i18n';
import { makePdfBlob } from '../pdf/renderPages';
import { Modal } from './ui';

export function ExportPanel<S extends string>({
  s,
  scopes,
  scope,
  onScope,
  extra,
  doc,
  notify,
}: {
  s: Strings;
  /** Which part of the list to export: [value, label]. Absent = no choice. */
  scopes?: readonly (readonly [S, string])[];
  scope?: S;
  onScope?: (scope: S) => void;
  /** More options, shown below the scopes. */
  extra?: ReactNode;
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
      {scopes && (
        <fieldset className="radio-group">
          <legend className="sr-only">{s.exportTitle}</legend>
          {scopes.map(([value, label]) => (
            <label key={value} className="check-line">
              <input type="radio" name="scope" checked={scope === value} onChange={() => onScope?.(value)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      )}
      {extra}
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
