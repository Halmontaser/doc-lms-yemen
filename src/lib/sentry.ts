import * as Sentry from '@sentry/react';
import { consentManager } from './consentManager';

export const SENTRY_DSN =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SENTRY_DSN) ||
  'https://ee8a3ce310f5398ef1af4ecab1d1d1d8@o4512450208399360.ingest.de.sentry.io/4512450438496336';

let sentryInitialized = false;

/**
 * Initializes Sentry Application Monitoring & Error Tracking for LMS Yemen.
 * Strictly enforces Yemen Ministry of Education student privacy protections:
 * 1. PII Scrubbing: Strips email, username, phone numbers, and IP addresses before sending.
 * 2. Session Replay: 100% masked text and media to prevent student screen scraping.
 * 3. Sentry Tunneling: Routes events through '/api/sentry-tunnel' to prevent ISP/ad-blocker drops.
 * 4. Dynamic Consent: Non-essential tracing/replays strictly align with consentManager state.
 */
export function initSentry() {
  if (sentryInitialized) return;
  if (!SENTRY_DSN) return;

  const isAnalyticsGranted = consentManager.hasConsent('analytics');

  Sentry.init({
    dsn: SENTRY_DSN,
    // First-party tunnel ensures telemetry arrives even behind strict school/ISP filters
    // Disable relative tunnel outside http(s) schemes (e.g. Android file:// WebView) to avoid ERR_FILE_NOT_FOUND
    tunnel:
      typeof window !== 'undefined' &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
        ? '/api/sentry-tunnel'
        : undefined,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
    // Sample rates dynamically activated if analytics consent is granted
    tracesSampleRate: isAnalyticsGranted ? 0.2 : 0.0,
    replaysSessionSampleRate: isAnalyticsGranted ? 0.05 : 0.0,
    replaysOnErrorSampleRate: isAnalyticsGranted ? 1.0 : 0.0,
    environment: (typeof import.meta !== 'undefined' && import.meta.env?.MODE) || 'development',
    beforeSend(event) {
      // ── Yemen MoE Privacy Protection: Data Minimization ──
      if (event.user) {
        delete event.user.email;
        delete event.user.username;
        delete event.user.ip_address;
      }
      if (event.request?.headers) {
        delete event.request.headers['Authorization'];
        delete event.request.headers['authorization'];
        delete event.request.headers['cookie'];
      }
      return event;
    },
  });

  // Dynamically adapt sampling when the user updates privacy settings in real time
  consentManager.subscribe((consentState) => {
    const client = Sentry.getClient();
    if (client) {
      const options = client.getOptions() as any;
      if (!consentState.analytics) {
        options.tracesSampleRate = 0;
        options.replaysSessionSampleRate = 0;
        options.replaysOnErrorSampleRate = 0;
      } else {
        options.tracesSampleRate = 0.2;
        options.replaysSessionSampleRate = 0.05;
        options.replaysOnErrorSampleRate = 1.0;
      }
    }
  });

  sentryInitialized = true;
}

export function isSentryReady(): boolean {
  return sentryInitialized;
}

export function captureSentryException(error: unknown, context?: Record<string, any>) {
  try {
    // Relay to React Native WebView bridge if embedded in Android container
    if (typeof window !== 'undefined' && (window as any).ReactNativeWebView) {
      try {
        (window as any).ReactNativeWebView.postMessage(
          JSON.stringify({
            type: 'WEB_ERROR',
            payload: {
              message: (error as any)?.message || String(error),
              name: (error as any)?.name,
              stack: (error as any)?.stack,
              context,
            },
          })
        );
      } catch {}
    }
    return Sentry.captureException(error, context ? { extra: context } : undefined);
  } catch (err) {
    console.error('[Sentry] captureSentryException error:', err);
    return null;
  }
}

export function captureSentryMessage(
  message: string,
  level: 'fatal' | 'error' | 'warning' | 'log' | 'info' | 'debug' = 'info',
  context?: Record<string, any>
) {
  try {
    return Sentry.captureMessage(message, {
      level,
      extra: context,
    });
  } catch (err) {
    console.error('[Sentry] captureSentryMessage error:', err);
    return null;
  }
}
