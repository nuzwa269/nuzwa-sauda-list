import { useRef, useState } from 'react';
import type { Lang, MonthList } from '../lib/types';
import type { Strings } from '../lib/i18n';
import type { Store } from '../lib/store';
import { backupFileName, makeBackup, parseBackup } from '../lib/backup';
import { isIos, isStandalone, useInstallPrompt } from '../lib/useInstall';
import { ConfirmDialog } from './ui';
import { LangSwitch } from './LangSwitch';

export function SettingsPage({ store, s, lang, notify }: { store: Store; s: Strings; lang: Lang; notify: (t: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<MonthList[] | null>(null);
  const { available, install } = useInstallPrompt();
  const standalone = isStandalone();
  const ios = isIos();

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(makeBackup(store.months), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      notify(s.backupInvalid);
      return;
    }
    const res = parseBackup(await f.text());
    if (!res.ok) {
      notify(s.backupInvalid);
      return;
    }
    setPending(res.months);
  };

  const androidSteps = (
    <section className={`card install-card${!ios ? ' highlight' : ''}`}>
      <h3>{s.androidTitle}</h3>
      <ol>
        {s.androidSteps.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
    </section>
  );
  const iosSteps = (
    <section className={`card install-card${ios ? ' highlight' : ''}`}>
      <h3>{s.iosTitle}</h3>
      <ol>
        {s.iosSteps.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
    </section>
  );

  return (
    <>
      <h1 className="page-title">{s.settingsTitle}</h1>

      <section className="card">
        <h2>{s.language}</h2>
        <LangSwitch lang={lang} setLang={store.setLang} label={s.langSwitchLabel} />
      </section>

      <section className="card" aria-labelledby="install-title">
        <h2 id="install-title">{s.installTitle}</h2>
        {standalone ? <p>{s.installed}</p> : null}
        {available && !standalone && (
          <button type="button" className="btn btn-primary btn-block" onClick={install}>
            {s.installButton}
          </button>
        )}
        {ios ? (
          <>
            {iosSteps}
            {androidSteps}
          </>
        ) : (
          <>
            {androidSteps}
            {iosSteps}
          </>
        )}
        <p className="muted small">{s.installNameNote}</p>
      </section>

      <section className="card" aria-labelledby="backup-title">
        <h2 id="backup-title">{s.backupTitle}</h2>
        <div className="stack">
          <button type="button" className="btn btn-block" onClick={exportBackup} data-testid="backup-export">
            {s.backupExport}
          </button>
          <button type="button" className="btn btn-block" onClick={() => fileRef.current?.click()}>
            {s.backupImport}
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} data-testid="backup-file" />
        </div>
        <p className="note">{s.syncNote}</p>
      </section>

      <section className="card">
        <p className="small">{s.privacyNote}</p>
        <p className="small">{s.roundingNote}</p>
        <p className="muted small">
          {s.version} <bdi dir="ltr">{__APP_VERSION__}</bdi>
        </p>
      </section>

      {pending && (
        <ConfirmDialog
          title={s.backupImport}
          body={s.restoreConfirm(pending.length, pending.reduce((a, m) => a + m.items.length, 0))}
          confirmText={s.restore}
          cancelText={s.cancel}
          danger
          onCancel={() => setPending(null)}
          onConfirm={async () => {
            const months = pending;
            setPending(null);
            try {
              await store.replaceAll(months);
              notify(s.restored);
            } catch {
              notify(s.storageError);
            }
          }}
        />
      )}
    </>
  );
}
