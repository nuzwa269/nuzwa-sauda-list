import { createPortal } from 'react-dom';
import type { ExportDoc } from '../lib/exportModel';
import type { Strings } from '../lib/i18n';

/** Print-only A4 layout. Hidden on screen; the app UI is hidden when printing. */
export function PrintSheet({ doc, s }: { doc: ExportDoc; s: Strings }) {
  return createPortal(
    <div className="print-root" dir={doc.dir} lang={doc.lang} data-testid="print-root">
      <h1 className="p-title">{doc.title}</h1>
      <p className="p-sub">{doc.subtitle}</p>
      <table className="p-table">
        <thead>
          <tr>
            {doc.columns.map((c) => (
              <th key={c.key} className={`p-${c.key}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        {doc.sections.map((sec) => (
          <tbody key={sec.key}>
            {sec.title && (
              <tr className="p-section">
                <th colSpan={doc.columns.length}>{sec.title}</th>
              </tr>
            )}
            {sec.rows.map((r) => (
              <tr key={r.id}>
                {doc.columns.map((c) => {
                  if (c.key === 'tick')
                    return (
                      <td key={c.key} className="p-tick">
                        <span className="p-box">{r.cells.tick}</span>
                      </td>
                    );
                  if (c.key === 'item')
                    return (
                      <td key={c.key} className="p-item">
                        {r.name}
                        {r.secondary && (doc.wrap ? <div className="p-note-line">{r.secondary}</div> : <span className="p-sec"> ({r.secondary})</span>)}
                      </td>
                    );
                  return (
                    <td key={c.key} className={`p-${c.key}${c.numeric ? ' p-num' : ''}`}>
                      {c.numeric ? <bdi dir="ltr">{r.cells[c.key]}</bdi> : r.cells[c.key]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      {doc.rowCount === 0 && <p>{s.exportNothing}</p>}
      {doc.summary && (
        <table className="p-summary">
          <tbody>
            {doc.summary.map((l) => (
              <tr key={l.label} className={l.strong ? 'p-strong' : undefined}>
                <th scope="row">{l.label}</th>
                <td>{l.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {doc.total && (
        <div className="p-total">
          <strong>
            {s.totalExported}: <bdi>{doc.total.text}</bdi>
          </strong>
          {doc.total.note && <div className="p-note">{doc.total.note}</div>}
        </div>
      )}
      <p className="p-foot">{s.appFullName}</p>
    </div>,
    document.body,
  );
}
