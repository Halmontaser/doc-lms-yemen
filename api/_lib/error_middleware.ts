import * as Sentry from '@sentry/node';
import type { Express, NextFunction, Request, Response } from 'express';
import { captureServerException } from './sentry';

let processHandlersRegistered = false;

/**
 * Registers idempotent process-level handlers for unhandled rejections and uncaught exceptions.
 */
export function registerProcessErrorHandlers(): void {
  if (processHandlersRegistered) return;
  processHandlersRegistered = true;

  process.on('unhandledRejection', (reason: unknown) => {
    console.error('[Backend] Unhandled Promise Rejection:', reason);
    try {
      captureServerException(reason, { source: 'unhandledRejection' });
    } catch {
      // Never throw inside process error handler
    }
  });

  process.on('uncaughtException', (err: Error) => {
    console.error('[Backend] Uncaught Exception:', err);
    try {
      captureServerException(err, { source: 'uncaughtException' });
    } catch {
      // Never throw inside process error handler
    }
  });
}

/**
 * Registers API 404 JSON fallback, Sentry Express error middleware, and final JSON error handler.
 */
export function registerApiErrorHandlers(app: Express): void {
  // 1. Unmatched /api/* routes return structured JSON instead of Express HTML 404
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next();
    return res.status(404).json({
      error: 'نقطة النهاية المطلوبة غير موجودة',
      code: 'API_NOT_FOUND',
      path: req.originalUrl,
    });
  });

  // 2. Attach Sentry Express error handling middleware (non-fatal on serverless cold start)
  try {
    Sentry.setupExpressErrorHandler(app);
  } catch (err) {
    console.warn('[Server Sentry] setupExpressErrorHandler skipped:', err instanceof Error ? err.message : err);
  }

  // 3. Final JSON error middleware — catches malformed JSON, sync throws, and next(err)
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }

    const isMalformedJson =
      err?.type === 'entity.parse.failed' ||
      (err instanceof SyntaxError && (err as any)?.status === 400 && 'body' in err);

    if (isMalformedJson) {
      return res.status(400).json({
        error: 'تنسيق البيانات المرسلة غير صالح (JSON)',
        code: 'INVALID_JSON',
      });
    }

    const rawStatus = Number(err?.status || err?.statusCode || 500);
    const statusCode = Number.isFinite(rawStatus) && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

    if (statusCode >= 500) {
      console.error(`[Backend Error] ${req.method} ${req.originalUrl}:`, err);
      try {
        captureServerException(err, {
          method: req.method,
          path: req.originalUrl,
          statusCode,
        });
      } catch {
        // Non-blocking Sentry capture
      }
    }

    const isProd = process.env.NODE_ENV === 'production';
    const message =
      statusCode >= 500 && isProd
        ? 'حدث خطأ داخلي في الخادم، يرجى المحاولة لاحقاً'
        : String(err?.message || 'حدث خطأ داخلي في الخادم');

    return res.status(statusCode).json({
      error: message,
      code: err?.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR'),
    });
  });
}
