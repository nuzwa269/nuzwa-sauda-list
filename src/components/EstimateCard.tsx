import { useState } from 'react';
import type { Item, Lang } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { itemName, unitLabel } from '../lib/i18n';
import { estimate, formatPaisa, lineEstimatePaisa, toBuy } from '../lib/calc';
import { formatQty, toMilli } from '../lib/quantity';
import { Num } from './ui';

export function EstimateCard({ items, s, lang }: { items: Item[]; s: Strings; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const est = estimate(items);
  const lines = items.filter((it) => toMilli(toBuy(it)) > 0);
  return (
    <section className="card estimate" aria-labelledby="est-title" data-testid="estimate">
      <div className="estimate-head">
        <h2 id="est-title">{s.estimateTitle}</h2>
        <div className="estimate-value" data-testid="estimate-value">
          {est.status === 'none' && <span className="muted">{s.nothingToBuy}</span>}
          {est.status === 'noPrices' && <span>{s.noPrices}</span>}
          {(est.status === 'partial' || est.status === 'complete') && (
            <strong>{s.money(formatPaisa(est.totalPaisa))}</strong>
          )}
        </div>
      </div>
      {est.status === 'partial' && (
        <p className="warn" data-testid="estimate-partial">
          {s.estimatePartial} — {s.estimateMissing(est.missingCount)}
        </p>
      )}
      {est.status === 'noPrices' && (
        <p className="muted small">{s.estimateMissing(est.missingCount)}</p>
      )}
      {lines.length > 0 && (
        <>
          <button type="button" className="link-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? s.hideDetails : s.showDetails}
          </button>
          {open && (
            <ul className="est-lines">
              {lines.map((it) => {
                const l = lineEstimatePaisa(it);
                return (
                  <li key={it.id}>
                    <span>
                      {itemName(it, lang)} · <Num>{formatQty(toBuy(it))}</Num> {unitLabel(s, it)}
                    </span>
                    <span>{l === null ? <span className="muted">—</span> : <Num>{formatPaisa(l)}</Num>}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="muted small">{s.estimateNote}</p>
        </>
      )}
    </section>
  );
}
