import type { Request, Response } from 'express';

// In-memory idempotency cache (LRU with 24-hour expiration)
const processedEventsCache = new Map<string, number>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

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

export function registerOfflineSyncRoutes(app: any, getSupabaseAdmin: () => any) {
  /**
   * POST /api/v1/sync/offline_event
   * Idempotent receiver for actions queued by native Android/iOS offline storage engine.
   */
  app.post('/api/v1/sync/offline_event', async (req: Request, res: Response) => {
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

      switch (actionType) {
        case 'QUIZ_SUBMISSION': {
          if (admin) {
            try {
              await admin.from('quiz_submissions').insert([{
                id: idempotencyKey,
                student_id: payload?.studentId || null,
                quiz_id: payload?.quizId || null,
                score: payload?.score ?? 0,
                total_questions: payload?.totalQuestions ?? 0,
                answers: payload?.answers || {},
                submitted_at: clientTimestamp ? new Date(clientTimestamp).toISOString() : new Date().toISOString(),
                metadata: { offlineSync: true },
              }]);
            } catch (err: any) {
              console.warn('[OfflineSync] quiz_submissions fallback:', err?.message);
            }
          }
          break;
        }

        case 'LESSON_PROGRESS': {
          if (admin && payload?.studentId && payload?.lessonId) {
            try {
              await admin.from('student_lesson_progress').upsert({
                student_id: payload.studentId,
                lesson_id: payload.lessonId,
                progress_percent: payload.progressPercent || 100,
                updated_at: new Date().toISOString(),
              }, { onConflict: 'student_id,lesson_id' });
            } catch (err: any) {
              console.warn('[OfflineSync] lesson_progress fallback:', err?.message);
            }
          }
          break;
        }

        case 'POINTS_AWARD': {
          if (admin && payload?.studentId && typeof payload?.points === 'number') {
            try {
              await admin.rpc('increment_student_points', {
                p_student_id: payload.studentId,
                p_points: payload.points,
              });
            } catch (err: any) {
              console.warn('[OfflineSync] points fallback:', err?.message);
            }
          }
          break;
        }

        case 'UNIT_COMPLETION': {
          if (admin && payload?.studentId && payload?.unitCode) {
            try {
              await admin.from('student_unit_completions').upsert({
                student_id: payload.studentId,
                unit_code: payload.unitCode,
                course_slug: payload.courseSlug || '',
                completed_at: new Date().toISOString(),
              }, { onConflict: 'student_id,unit_code' });
            } catch (err: any) {
              console.warn('[OfflineSync] unit_completion fallback:', err?.message);
            }
          }
          break;
        }

        default:
          break;
      }

      // Mark as processed in cache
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
