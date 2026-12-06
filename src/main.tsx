import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/noto-nastaliq-urdu/400.css';
import '@fontsource/noto-nastaliq-urdu/700.css';
import './styles.css';
import App from './App';
import { swEvents } from './swEvents';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  import('virtual:pwa-register').then(({ registerSW }) => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh: () => swEvents.dispatchEvent(new Event('need-refresh')),
      onOfflineReady: () => swEvents.dispatchEvent(new Event('offline-ready')),
    });
    swEvents.addEventListener('do-update', () => {
      void updateSW(true);
    });
  });
}
