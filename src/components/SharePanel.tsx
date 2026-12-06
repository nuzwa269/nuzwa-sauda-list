import { useState } from 'react';
import type { Lang, MonthList } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { shareText } from '../lib/share';
import { inView } from '../lib/calc';

export function SharePanel({ month, s, lang, notify }: { month: MonthList; s: Strings; lang: Lang; notify: (t: string) => void }) {
  const [fallback, setFallback] = useState<string | null>(null);
  const count = month.items.filter((it) => inView(it, 'toBuy')).length;
  const text = () => shareText(month, lang);

  const copy = async () => {
    const t = text();
    try {
      await navigator.clipboard.writeText(t);
      notify(s.copied);
      setFallback(null);
    } catch {
      notify(s.copyFailed);
      setFallback(t);
    }
  };

  const share = async () => {
    const t = text();
    if (navigator.share) {
      try {
        await navigator.share({ text: t });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return;
      }
    }
    await copy();
  };

  return (
    <section className="card" aria-labelledby="share-title">
      <h2 id="share-title">{s.shareTitle}</h2>
      {count === 0 ? (
        <p className="muted">{s.shareEmpty}</p>
      ) : (
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={share}>
            {s.share}
          </button>
          <button type="button" className="btn" onClick={copy}>
            {s.copyText}
          </button>
        </div>
      )}
      {fallback && <textarea className="share-fallback" readOnly value={fallback} rows={8} onFocus={(e) => e.currentTarget.select()} />}
    </section>
  );
}
