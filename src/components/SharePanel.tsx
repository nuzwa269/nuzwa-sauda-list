import { useState } from 'react';
import type { Strings } from '../lib/i18n';

/** Shares or copies plain text. `text` is null when there is nothing to share. */
export function SharePanel({ s, title, emptyText, text, notify }: { s: Strings; title: string; emptyText: string; text: string | null; notify: (t: string) => void }) {
  const [fallback, setFallback] = useState<string | null>(null);

  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
      notify(s.copied);
      setFallback(null);
    } catch {
      notify(s.copyFailed);
      setFallback(t);
    }
  };

  const share = async (t: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ text: t });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return;
      }
    }
    await copy(t);
  };

  return (
    <section className="card" aria-labelledby="share-title">
      <h2 id="share-title">{title}</h2>
      {text === null ? (
        <p className="muted">{emptyText}</p>
      ) : (
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={() => share(text)}>
            {s.share}
          </button>
          <button type="button" className="btn" onClick={() => copy(text)}>
            {s.copyText}
          </button>
        </div>
      )}
      {fallback && <textarea className="share-fallback" readOnly value={fallback} rows={8} onFocus={(e) => e.currentTarget.select()} />}
    </section>
  );
}
