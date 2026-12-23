import type { Request, Response } from 'express';
import type { FeatureGate } from './feature_controller_router';
import {
  ingestXApiStatementRow,
  reconcileOfflineXpEvent,
  upsertStudySessionRow,
} from './student_tracking_router';

// In-memory idempotency cache (LRU with 24-hour expiration)
const processedEventsCache = new Map<string, number>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function isTransientSyncFailure(err: any): boolean {
  if (!err) return false;
  if (err?.transient === true) return true;
  const code = String(err?.code || '');
  if (code.startsWith('22') || code.startsWith('23') || code.startsWith('PGRST')) return false;
  const status = Number(err?.status ?? err?.statusCode ?? 0);
  if (status >= 500) return true;
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('fetch failed') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('econn') ||
    msg.includes('service unavailable') ||
    msg.includes('bad gateway') ||
    msg.includes('too many requests')
  );
}

function cleanExpiredCache() {
  const now = Date.now();
  for (const [key, timestamp] of processedEventsCache.entries()) {
    if (now - timestamp > CACHE_TTL_MS) {
      processedEventsCache.delete(key);
    }
  }
}

// Periodically clean cache every hour
setInterval(cleanExpiredCache, 60 * 60 * 1000).unref();

export function registerOfflineSyncRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  options: { featureMiddleware?: any; featureGate?: FeatureGate } = {}
) {
  const gateMw = options.featureMiddleware
    ? [options.featureMiddleware]
    : [];

  /**
   * POST /api/v1/sync/offline_event
   * Idempotent receiver for actions queued by native Android/iOS offline storage engine.
   */
  app.post('/api/v1/sync/offline_event', ...gateMw, async (req: Request, res: Response) => {
    try {
      const idempotencyKey =
        (req.headers['x-idempotency-key'] as string) ||
        req.body?.id ||
        null;

      if (!idempotencyKey) {
        return res.status(400).json({ error: 'Missing event ID or X-Idempotency-Key' });
      }

      // Check idempotency cache
      if (processedEventsCache.has(idempotencyKey)) {
        return res.status(409).json({
          success: true,
          idempotent: true,
          message: 'Offline action was already processed',
          id: idempotencyKey,
        });
      }

      const { actionType, payload, clientTimestamp } = req.body;
      if (!actionType) {
        return res.status(400).json({ error: 'Missing actionType' });
      }

      const admin = getSupabaseAdmin();

      // Resolve authenticated user context when Bearer token (or test header) is present
      let reqUser: any = (req as any).user || null;
      if (!reqUser && process.env.NODE_ENV === 'test' && req.headers['x-user-id']) {
        reqUser = {
          id: String(req.headers['x-user-id']),
          role: String(req.headers['x-user-role'] || 'student'),
        };
      }
      if (!reqUser && req.headers.authorization && admin?.auth?.getUser) {
        try {
          const token = String(req.headers.authorization).split(' ')[1];
          if (token) {
            const { data } = await admin.auth.getUser(token);
            if (data?.user) reqUser = data.user;
          }
        } catch {
          // Ignore invalid optional token until gated below
        }
      }
      if (reqUser) {
        (req as any).user = reqUser;
      }

      const isTrackingAction = actionType === 'XAPI_STATEMENT' || actionType === 'STUDY_SESSION';
      const requestedStudentId = payload?.studentId || payload?.userId || null;

      if (isTrackingAction && !reqUser?.id) {
        return res.status(401).json({ error: 'Authentication required for xAPI and study session sync' });
      }
      if (reqUser?.id && requestedStudentId && String(requestedStudentId) !== String(reqUser.id)) {
        return res.status(403).json({ error: 'غير مصرح بمزامنة نشاط مستخدم آخر' });
      }

      if (isTrackingAction && options.featureGate) {
        const decision = await options.featureGate.canAccess(req, 'student-tracking');
        if (decision.isHidden || decision.isLocked || !decision.isEnabled) {
          return res.status(403).json({
            error: `ميزة "${decision.feature?.nameAr || 'تتبع الطالب'}" غير متاحة حالياً`,
            code: decision.state === 'hidden' ? 'FEATURE_HIDDEN' : 'FEATURE_LOCKED',
            featureId: 'student-tracking',
          });
        }
      }

      const authenticatedStudentId = reqUser?.id ? String(reqUser.id) : requestedStudentId;
      let transientError: any = null;

      switch (actionType) {
        case 'QUIZ_SUBMISSION': {
          if (admin) {
            try {
              const score = payload?.score ?? 0;
              const totalQuestions = payload?.totalQuestions ?? 0;
              const passed = Boolean(
                payload?.passed ?? (totalQuestions > 0 ? (score / totalQuestions) >= 0.5 : true)
              );
              const { error: dbErr } = await admin.from('quiz_submissions').insert([{
                user_id: payload?.studentId || payload?.userId || null,
                quiz_id: payload?.quizId || null,
                score,
                total_questions: totalQuestions,
                passed,
                answers: payload?.answers || {},
                submitted_at: clientTimestamp ? new Date(clientTimestamp).toISOString() : new Date().toISOString(),
                ...(payload?.timeTaken ? { time_taken: payload.timeTaken } : {}),
              }]);
              if (isTransientSyncFailure(dbErr)) transientError = dbErr;
            } catch (err: any) {
              console.warn('[OfflineSync] quiz_submissions fallback:', err?.message);
              if (isTransientSyncFailure(err)) transientError = err;
            }
          }
          break;
        }

        case 'LESSON_PROGRESS': {
          const studentId = payload?.studentId || payload?.userId;
          if (admin && studentId && payload?.lessonId) {
            try {
              const progressPercent = Number(payload?.progressPercent ?? 100);
              const isCompleted = Boolean(payload?.completed ?? (progressPercent >= 100));
              const { error: dbErr } = await admin.from('user_progress').upsert({
                user_id: studentId,
                lesson_id: payload.lessonId,
                activity_id: payload.activityId || null,
                completed: isCompleted,
                status: isCompleted ? 'completed' : 'in_progress',
                accuracy_percentage: progressPercent,
                score: payload?.score ?? null,
                completion_date: isCompleted ? new Date().toISOString() : null,
                updated_at: new Date().toISOString(),
              }, { onConflict: 'user_id,lesson_id,activity_id' });
              if (isTransientSyncFailure(dbErr)) transientError = dbErr;
            } catch (err: any) {
              console.warn('[OfflineSync] user_progress fallback:', err?.message);
              if (isTransientSyncFailure(err)) transientError = err;
            }
          }
          break;
        }

        case 'POINTS_AWARD': {
          const studentId = payload?.studentId || payload?.userId;
          if (admin && studentId && typeof payload?.points === 'number') {
            try {
              const { data: currentStats } = await admin
                .from('user_stats')
                .select('gems, total_xp')
                .eq('user_id', studentId)
                .maybeSingle();

              const currentGems = currentStats?.gems || 0;
              const currentXp = Number(currentStats?.total_xp || 0);

              const { error: dbErr } = await admin.from('user_stats').upsert({
                user_id: studentId,
                gems: currentGems + payload.points,
                total_xp: currentXp + payload.points,
                updated_at: new Date().toISOString(),
              }, { onConflict: 'user_id' });
              if (isTransientSyncFailure(dbErr)) transientError = dbErr;
            } catch (err: any) {
              console.warn('[OfflineSync] points fallback:', err?.message);
              if (isTransientSyncFailure(err)) transientError = err;
            }
          }
          break;
        }

        case 'UNIT_COMPLETION': {
          const studentId = payload?.studentId || payload?.userId;
          if (admin && studentId && payload?.unitCode) {
            try {
              const { error: dbErr } = await admin.from('learning_events').insert([{
                user_id: studentId,
                event_type: 'unit_completed',
                entity_type: 'unit',
                metadata: {
                  unit_code: payload.unitCode,
                  course_slug: payload.courseSlug || '',
                  offline_sync: true,
                },
                created_at: new Date().toISOString(),
              }]);
              if (isTransientSyncFailure(dbErr)) transientError = dbErr;
            } catch (err: any) {
              console.warn('[OfflineSync] unit_completion fallback:', err?.message);
              if (isTransientSyncFailure(err)) transientError = err;
            }
          }
          break;
        }

        case 'XAPI_STATEMENT': {
          const studentId = authenticatedStudentId;
          if (admin && studentId) {
            try {
              const normalizedStmt = {
                ...payload,
                clientStatementId: payload?.clientStatementId || idempotencyKey,
                connectivityMode: 'offline',
                queuedOffline: true,
                occurredAt: payload?.occurredAt || (clientTimestamp ? new Date(clientTimestamp).toISOString() : undefined),
              };
              const result = await ingestXApiStatementRow(admin, studentId, normalizedStmt);
              if (result.inserted) {
                await reconcileOfflineXpEvent(admin, studentId, normalizedStmt);
              }
            } catch (err: any) {
              console.warn('[OfflineSync] xapi_statements fallback:', err?.message);
              if (isTransientSyncFailure(err)) transientError = err;
            }
          }
          break;
        }

        case 'STUDY_SESSION': {
          const studentId = authenticatedStudentId;
          if (admin && studentId) {
            try {
              await upsertStudySessionRow(admin, studentId, {
                ...payload,
                clientSessionId: payload?.clientSessionId || idempotencyKey,
                connectivityMode: payload?.connectivityMode || 'offline',
                queuedOffline: true,
              });
            } catch (err: any) {
              console.warn('[OfflineSync] student_study_sessions fallback:', err?.message);
              if (isTransientSyncFailure(err)) transientError = err;
            }
          }
          break;
        }

        default:
          break;
      }

      if (transientError) {
        return res.status(503).json({
          success: false,
          error: 'Temporary offline sync failure; client should retry',
          id: idempotencyKey,
          actionType,
        });
      }

      // Mark as processed in cache only after persistence succeeds
      processedEventsCache.set(idempotencyKey, Date.now());

      return res.status(200).json({
        success: true,
        id: idempotencyKey,
        actionType,
        syncedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[OfflineSync Error]:', err);
      return res.status(500).json({ error: 'Failed to process offline event', details: err?.message });
    }
  });

  // Diagnostic endpoint to check sync queue stats
  app.get('/api/v1/sync/status', (_req: Request, res: Response) => {
    res.json({
      status: 'operational',
      service: 'lms-yemen-offline-sync',
      cachedIdempotencyKeys: processedEventsCache.size,
      ttlHours: 24,
    });
  });
}
