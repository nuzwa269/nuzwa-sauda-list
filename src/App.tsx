import { useCallback, useEffect, useState } from 'react';
import { useStore } from './lib/store';
import { STRINGS } from './lib/i18n';
import { monthIdOf } from './lib/months';
import { ListPage } from './components/ListPage';
import { MonthsPage } from './components/MonthsPage';
import { SettingsPage } from './components/SettingsPage';
import { LangSwitch } from './components/LangSwitch';
import { Toast, type ToastState } from './components/ui';
import { useInstallPrompt, isStandalone } from './lib/useInstall';
import { swEvents } from './swEvents';

type Page = 'list' | 'months' | 'settings';

export default function App() {
  const store = useStore();
  const { lang } = store;
  const s = STRINGS[lang];
  const [currentId] = useState(() => monthIdOf(new Date()));
  const [monthId, setMonthId] = useState(currentId);
  const [page, setPage] = useState<Page>('list');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [needRefresh, setNeedRefresh] = useState(false);
  const { available: canInstall, install } = useInstallPrompt();

  const showToast = useCallback((t: Omit<ToastState, 'id'>) => setToast({ ...t, id: Date.now() }), []);
  const notify = useCallback((text: string) => showToast({ text }), [showToast]);
  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    const onReady = () => notify(STRINGS[store.lang].offlineReady);
    const onRefresh = () => setNeedRefresh(true);
    swEvents.addEventListener('offline-ready', onReady);
    swEvents.addEventListener('need-refresh', onRefresh);
    return () => {
      swEvents.removeEventListener('offline-ready', onReady);
      swEvents.removeEventListener('need-refresh', onRefresh);
    };
  }, [notify, store.lang]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  return (
    <div className="app" data-ready={store.loaded ? 'true' : 'false'}>
      <header className="topbar">
        <div className="brand">
          <img src="icons/icon-192.png" alt="" width={36} height={36} />
          <span className="brand-name">{s.appName}</span>
        </div>
        <LangSwitch lang={lang} setLang={store.setLang} label={s.langSwitchLabel} />
      </header>

      {needRefresh && (
        <div className="banner" role="status">
          <span>{s.updateReady}</span>
          <button type="button" className="btn btn-small btn-primary" onClick={() => swEvents.dispatchEvent(new Event('do-update'))}>
            {s.updateNow}
          </button>
        </div>
      )}
      {canInstall && !isStandalone() && page !== 'settings' && (
        <div className="banner subtle">
          <span>{s.installTitle}</span>
          <button type="button" className="btn btn-small btn-primary" onClick={install}>
            {s.installButton}
          </button>
        </div>
      )}

      <main className="content">
        {store.loadError ? (
          <p className="error">{s.storageError}</p>
        ) : !store.loaded ? (
          <p className="muted">{s.loading}</p>
        ) : page === 'list' ? (
          <ListPage store={store} monthId={monthId} isCurrent={monthId === currentId} s={s} lang={lang} showToast={showToast} onOpenMonths={() => setPage('months')} />
        ) : page === 'months' ? (
          <MonthsPage
            store={store}
            s={s}
            lang={lang}
            currentId={currentId}
            notify={notify}
            onOpen={(id) => {
              setMonthId(id);
              setPage('list');
            }}
          />
        ) : (
          <SettingsPage store={store} s={s} lang={lang} notify={notify} />
        )}
      </main>

      <nav className="bottomnav" aria-label="main">
        {(
          [
            ['list', s.navList, '🛒'],
            ['months', s.navMonths, '🗓️'],
            ['settings', s.navSettings, '⚙️'],
          ] as const
        ).map(([p, label, icon]) => (
          <button key={p} type="button" className={page === p ? 'on' : ''} aria-current={page === p ? 'page' : undefined} onClick={() => setPage(p)} data-testid={`nav-${p}`}>
            <span aria-hidden="true" className="nav-icon">
              {icon}
            </span>
            {label}
          </button>
        ))}
      </nav>

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
}
