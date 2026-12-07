import * as Sentry from '@sentry/node';

export const SERVER_SENTRY_DSN =
  process.env.SENTRY_DSN ||
  'https://ee8a3ce310f5398ef1af4ecab1d1d1d8@o4512450208399360.ingest.de.sentry.io/4512450438496336';

let serverSentryInitialized = false;

/**
 * Initializes Sentry Application Monitoring for Node.js Express Backend.
 * Enforces Yemen MoE privacy policy and data minimization across server routes.
 */
export function initServerSentry() {
  if (serverSentryInitialized) return;
  if (!SERVER_SENTRY_DSN) return;

  try {
    Sentry.init({
      dsn: SERVER_SENTRY_DSN,
      environment: process.env.NODE_ENV || 'development',
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.2 : 1.0,
      beforeSend(event) {
        // ── Yemen MoE Privacy Protection: Data Minimization ──
        if (event.user) {
          delete event.user.email;
          delete event.user.username;
          delete event.user.ip_address;
        }
        return event;
      },
    });

    serverSentryInitialized = true;
  } catch (err) {
    console.warn('[Server Sentry] init skipped:', err instanceof Error ? err.message : err);
  }
}

export function captureServerException(error: unknown, context?: Record<string, any>) {
  try {
    return Sentry.captureException(error, context ? { extra: context } : undefined);
  } catch (err) {
    console.error('[Server Sentry] captureServerException error:', err);
    return null;
  }
}

export function captureServerMessage(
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
    console.error('[Server Sentry] captureServerMessage error:', err);
    return null;
  }
}
