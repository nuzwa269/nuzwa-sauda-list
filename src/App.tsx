import { useCallback, useEffect, useState } from 'react';
import { useStore } from './lib/store';
import { STRINGS } from './lib/i18n';
import { monthIdOf } from './lib/months';
import { useRoute } from './lib/route';
import { AccountsPage } from './components/AccountsPage';
import { HomePage } from './components/HomePage';
import { ListHeader } from './components/ListHeader';
import { ListPage } from './components/ListPage';
import { SimpleListPage } from './components/SimpleListPage';
import { MonthsPage } from './components/MonthsPage';
import { SettingsPage } from './components/SettingsPage';
import { LangSwitch } from './components/LangSwitch';
import { Toast, type ToastState } from './components/ui';
import { useInstallPrompt, isStandalone } from './lib/useInstall';
import { swEvents } from './swEvents';

export default function App() {
  const store = useStore();
  const { lang } = store;
  const s = STRINGS[lang];
  const [currentId] = useState(() => monthIdOf(new Date()));
  const [route, go] = useRoute();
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
  }, [route.page]);

  const goHome = () => go({ page: 'home' });
  const list = 'listId' in route ? store.lists.find((l) => l.id === route.listId) : undefined;
  const monthId = (route.page === 'list' && route.month) || currentId;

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
      {canInstall && !isStandalone() && route.page !== 'settings' && (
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
          <p className="muted">{store.blocked ? s.closeOtherTabs : s.loading}</p>
        ) : route.page === 'home' ? (
          <HomePage store={store} s={s} lang={lang} currentId={currentId} notify={notify} onOpen={(listId) => go({ page: 'list', listId })} />
        ) : route.page === 'settings' ? (
          <SettingsPage store={store} s={s} lang={lang} notify={notify} />
        ) : !list ? (
          <p className="empty">{s.listMissing}</p>
        ) : (
          <>
            <ListHeader key={list.id} store={store} list={list} s={s} showToast={showToast} onHome={() => go({ page: 'home' }, true)} />
            {list.type === 'simple' ? (
              <SimpleListPage key={list.id} store={store} list={list} s={s} lang={lang} showToast={showToast} />
            ) : list.type === 'accounts' ? (
              <AccountsPage
                key={list.id}
                store={store}
                list={list}
                monthId={monthId}
                currentId={currentId}
                s={s}
                lang={lang}
                showToast={showToast}
                onMonth={(month) => go({ page: 'list', listId: list.id, month }, true)}
              />
            ) : route.page === 'months' ? (
              <MonthsPage store={store} listId={list.id} s={s} lang={lang} currentId={currentId} notify={notify} onOpen={(month) => go({ page: 'list', listId: list.id, month })} />
            ) : (
              <ListPage
                key={`${list.id}/${monthId}`}
                store={store}
                list={list}
                monthId={monthId}
                isCurrent={monthId === currentId}
                s={s}
                lang={lang}
                showToast={showToast}
                onOpenMonths={() => go({ page: 'months', listId: list.id })}
              />
            )}
          </>
        )}
      </main>

      <nav className="bottomnav" aria-label="main">
        {(
          [
            ['home', s.navLists, '📋', goHome],
            ['settings', s.navSettings, '⚙️', () => go({ page: 'settings' })],
          ] as const
        ).map(([p, label, icon, open]) => (
          <button key={p} type="button" className={route.page === p ? 'on' : ''} aria-current={route.page === p ? 'page' : undefined} onClick={open} data-testid={`nav-${p}`}>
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
