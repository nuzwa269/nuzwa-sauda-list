import type { Lang } from '../lib/types';

export function LangSwitch({ lang, setLang, label }: { lang: Lang; setLang: (l: Lang) => void; label: string }) {
  return (
    <div className="lang-switch" role="group" aria-label={label} data-testid="lang-switch">
      <button type="button" lang="ur" aria-pressed={lang === 'ur'} className={lang === 'ur' ? 'on' : ''} onClick={() => setLang('ur')}>
        اردو
      </button>
      <span aria-hidden="true">/</span>
      <button type="button" lang="en" aria-pressed={lang === 'en'} className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>
        English
      </button>
    </div>
  );
}
