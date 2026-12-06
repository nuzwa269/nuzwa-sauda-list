import type { Lang, MonthList } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { monthLabel } from '../lib/months';
import type { MonthSource } from '../lib/store';

export function StartMonth({
  monthId,
  previous,
  s,
  lang,
  onCreate,
}: {
  monthId: string;
  previous: MonthList | undefined;
  s: Strings;
  lang: Lang;
  onCreate: (src: MonthSource) => void;
}) {
  return (
    <section className="card start" data-testid="start-month">
      <h2>{s.startTitle(monthLabel(monthId, lang))}</h2>
      <div className="stack">
        {previous && (
          <button type="button" className="btn btn-primary btn-block" onClick={() => onCreate({ kind: 'copy', fromId: previous.id })}>
            {s.startCopy(monthLabel(previous.id, lang))}
          </button>
        )}
        <button type="button" className="btn btn-block" onClick={() => onCreate({ kind: 'seed' })}>
          {s.startSeed}
        </button>
        <button type="button" className="btn btn-block" onClick={() => onCreate({ kind: 'empty' })}>
          {s.startEmpty}
        </button>
      </div>
      {previous && <p className="muted small">{s.copyNote}</p>}
    </section>
  );
}
