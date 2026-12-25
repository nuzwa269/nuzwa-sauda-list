import { useRef, useState } from 'react';
import type { AppData, Lang } from '../lib/types';
import type { Strings } from '../lib/i18n';
import type { Store } from '../lib/store';
import { downloadBackup, parseBackup } from '../lib/backup';
import { itemCount } from '../lib/lists';
import { dateStamp } from '../lib/exportModel';
import { isolated } from '../lib/accounts';
import { isIos, isStandalone, useInstallPrompt } from '../lib/useInstall';
import { ConfirmDialog } from './ui';
import { LangSwitch } from './LangSwitch';

function countItems({ lists, months }: AppData): number {
  return lists.reduce((n, l) => n + itemCount(l, months), 0);
}

export function SettingsPage({ store, s, lang, notify }: { store: Store; s: Strings; lang: Lang; notify: (t: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<AppData | null>(null);
  const { available, install } = useInstallPrompt();
  const standalone = isStandalone();
  const ios = isIos();

  const exportBackup = () => {
    downloadBackup(store);
    store.markBackedUp();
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
    setPending(res.data);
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
        <p className="muted small" data-testid="last-backup">
          {store.backupInfo.lastAt ? s.backupLast(isolated(dateStamp(new Date(store.backupInfo.lastAt)))) : s.backupNever}
        </p>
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
          body={s.restoreConfirm(pending.lists.length, countItems(pending))}
          confirmText={s.restore}
          cancelText={s.cancel}
          danger
          onCancel={() => setPending(null)}
          onConfirm={async () => {
            const data = pending;
            setPending(null);
            try {
              await store.replaceAll(data);
              store.markBackedUp(); // the file just used holds exactly this data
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
