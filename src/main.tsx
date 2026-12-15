import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Defer Sentry SDK load until after initial paint so low-end Android CPUs render fast
const scheduleSentryInit = () => {
  import('./lib/sentry')
    .then((m) => m.initSentry())
    .catch(() => {});
};
if (typeof window !== 'undefined' && typeof (window as any).requestIdleCallback === 'function') {
  (window as any).requestIdleCallback(scheduleSentryInit, { timeout: 2500 });
} else {
  setTimeout(scheduleSentryInit, 1200);
}

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    console.warn('[App] Unhandled async rejection:', event.reason);
  });
}

// Register service worker for offline support
registerSW({
  onNeedRefresh() {},
  onOfflineReady() {},
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
