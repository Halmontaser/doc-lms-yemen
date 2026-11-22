import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { initSentry } from './lib/sentry';

// Initialize Sentry Application Monitoring & Exception Tracking
initSentry();

// Register service worker for offline support
const updateSW = registerSW({
  onNeedRefresh() {},
  onOfflineReady() {
    console.log('App is ready to work offline');
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
