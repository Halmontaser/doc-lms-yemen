import type { Request, Response } from 'express';
import type { FeatureGate } from './feature_controller_router';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(val: unknown): val is string {
  return typeof val === 'string' && UUID_RE.test(val.trim());
}

export async function verifyParentOfStudent(
  admin: any,
  parentId: string,
  studentId: string
): Promise<boolean> {
  if (!admin || !parentId || !studentId) return false;
  if (parentId === studentId) return true;

  try {
    const [{ data: link }, { data: profile }] = await Promise.all([
      admin
        .from('parent_student')
        .select('student_id')
        .eq('parent_id', parentId)
        .eq('student_id', studentId)
        .maybeSingle(),
      admin
        .from('profiles')
        .select('id, parent_id')
        .eq('id', studentId)
        .maybeSingle(),
    ]);
    return Boolean(link?.student_id || profile?.parent_id === parentId);
  } catch {
    return false;
  }
}

export function buildStudySummaryFromRows(
  sessions: any[],
  assets: any[],
  nowMs: number = Date.now()
) {
  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const weekAgoIso = new Date(nowMs - 7 * 86_400_000).toISOString();

  // Initialize 7-day rolling bucket map (oldest -> today)
  const dailyMap = new Map<string, { date: string; onlineSeconds: number; offlineSeconds: number }>();
  for (let offset = 6; offset >= 0; offset--) {
    const day = new Date(nowMs - offset * 86_400_000).toISOString().slice(0, 10);
    dailyMap.set(day, { date: day, onlineSeconds: 0, offlineSeconds: 0 });
  }

  let todaySeconds = 0;
  let weeklySeconds = 0;
  let onlineSessionsCount = 0;
  let offlineSessionsCount = 0;
  let onlineSeconds = 0;
  let offlineSeconds = 0;
  let activeSession: any = null;
  let lastActiveAt: string | null = null;
  let lastConnectivityMode: 'online' | 'offline' | 'hybrid' = 'online';

  for (const s of sessions || []) {
    const secs = Number(s.active_seconds ?? s.duration_seconds ?? 0) || 0;
    const started = String(s.started_at || s.created_at || '');
    const dayKey = started.slice(0, 10);
    const heartbeat = String(s.last_heartbeat_at || s.ended_at || started);
    const mode = (s.connectivity_mode || 'online') as 'online' | 'offline' | 'hybrid';

    if (!lastActiveAt || heartbeat > lastActiveAt) {
      lastActiveAt = heartbeat;
      lastConnectivityMode = mode;
    }

    if (started.startsWith(todayIso)) {
      todaySeconds += secs;
    }
    if (started >= weekAgoIso) {
      weeklySeconds += secs;
    }

    const dayBucket = dailyMap.get(dayKey);
    if (mode === 'offline') {
      offlineSessionsCount += 1;
      offlineSeconds += secs;
      if (dayBucket) dayBucket.offlineSeconds += secs;
    } else {
      onlineSessionsCount += 1;
      onlineSeconds += secs;
      if (dayBucket) dayBucket.onlineSeconds += secs;
    }

    if (s.status === 'active' && heartbeat) {
      const hbTime = new Date(heartbeat).getTime();
      if (Number.isFinite(hbTime) && nowMs - hbTime <= 3 * 60_000) {
        activeSession = {
          id: s.id,
          clientSessionId: s.client_session_id,
          courseSlug: s.course_slug,
          unitCode: s.unit_code,
          lessonCode: s.lesson_code,
          activityType: s.activity_type,
          connectivityMode: mode,
          assetSource: s.asset_source,
          activeSeconds: secs,
          lastHeartbeatAt: heartbeat,
        };
      }
    }
  }

  const assetList = Array.isArray(assets) ? assets : [];
  const assetsBreakdown = {
    totalLessons: assetList.length,
    completeLessons: assetList.filter((a: any) => Boolean(a.is_complete ?? a.isComplete)).length,
    classroomCount: assetList.filter((a: any) => Boolean(a.has_classroom ?? a.hasClassroom)).length,
    pagesCount: assetList.reduce((acc: number, a: any) => acc + (Number(a.pages_count ?? a.pagesCount ?? 0) || 0), 0),
    totalBytes: assetList.reduce((acc: number, a: any) => acc + (Number(a.size_bytes ?? a.sizeBytes ?? 0) || 0), 0),
  };

  return {
    todayMinutes: Math.round(todaySeconds / 60),
    weeklyMinutes: Math.round(weeklySeconds / 60),
    onlineSessionsCount,
    offlineSessionsCount,
    onlineMinutes: Math.round(onlineSeconds / 60),
    offlineMinutes: Math.round(offlineSeconds / 60),
    courseviewerAssetsCount: assetList.length,
    lastActiveAt,
    lastConnectivityMode,
    activeSession,
    weeklySeries: Array.from(dailyMap.values()).map((d) => ({
      date: d.date,
      onlineMinutes: Math.round(d.onlineSeconds / 60),
      offlineMinutes: Math.round(d.offlineSeconds / 60),
    })),
    assetsBreakdown,
    recentSessions: (sessions || []).slice(0, 10).map((s: any) => ({
      id: s.id,
      clientSessionId: s.client_session_id,
      courseSlug: s.course_slug,
      unitCode: s.unit_code,
      lessonCode: s.lesson_code,
      activityType: s.activity_type,
      connectivityMode: s.connectivity_mode || 'online',
      assetSource: s.asset_source || 'online_r2',
      activeSeconds: Number(s.active_seconds ?? s.duration_seconds ?? 0) || 0,
      status: s.status || 'completed',
      startedAt: s.started_at,
      endedAt: s.ended_at,
    })),
  };
}

export async function resolveSessionUuid(
  admin: any,
  rawSessionRef: unknown
): Promise<string | null> {
  if (!rawSessionRef) return null;
  const refStr = String(rawSessionRef).trim();
  if (!refStr) return null;
  if (isUuid(refStr)) return refStr;
  if (!admin || typeof admin.from !== 'function') return null;

  try {
    const { data } = await admin
      .from('student_study_sessions')
      .select('id')
      .eq('client_session_id', refStr)
      .maybeSingle();
    return data?.id && isUuid(data.id) ? String(data.id) : null;
  } catch {
    return null;
  }
}

export async function reconcileOfflineXpEvent(
  admin: any,
  userId: string,
  stmt: Record<string, any>
): Promise<boolean> {
  if (!admin || typeof admin.rpc !== 'function' || !userId) return false;
  const verb = String(stmt.verb || '');
  const isRewardable =
    verb === 'completed' ||
    verb === 'passed' ||
    (verb === 'scored' && stmt.success !== false);
  if (!isRewardable) return false;

  const xpHint = verb === 'passed' ? 20 : 10;
  try {
    const { data, error } = await admin.rpc('track_learning_event', {
      p_user_id: userId,
      p_event_type: verb === 'passed' ? 'quiz_passed' : 'lesson_completed',
      p_entity_type: 'activity',
      p_entity_id: isUuid(stmt.entityId || stmt.entity_id) ? (stmt.entityId || stmt.entity_id) : null,
      p_course_id: isUuid(stmt.courseId || stmt.course_id) ? (stmt.courseId || stmt.course_id) : null,
      p_unit_id: isUuid(stmt.unitId || stmt.unit_id) ? (stmt.unitId || stmt.unit_id) : null,
      p_lesson_id: isUuid(stmt.lessonId || stmt.lesson_id) ? (stmt.lessonId || stmt.lesson_id) : null,
      p_metadata: {
        client_statement_id: stmt.clientStatementId || stmt.client_statement_id || null,
        activity_id: stmt.activityId || stmt.activity_id || null,
        offline_reconciled: true,
        xp_hint: xpHint,
        asset_source: stmt.assetSource || stmt.asset_source || 'courseviewer2_localdb',
      },
    });
    if (error) {
      console.warn('[StudentTracking] reconcileOfflineXpEvent RPC warning:', error.message || error);
      return false;
    }
    return data !== false;
  } catch (err: any) {
    console.warn('[StudentTracking] reconcileOfflineXpEvent exception:', err?.message);
    return false;
  }
}

export async function upsertStudySessionRow(
  admin: any,
  userId: string,
  s: Record<string, any>
): Promise<{ row: any; duplicate: boolean }> {
  const clientSessionId = String(s.clientSessionId || s.client_session_id || '').trim();
  if (!clientSessionId) {
    throw new Error('Missing clientSessionId');
  }

  const rowPayload = {
    client_session_id: clientSessionId,
    user_id: userId,
    tenant_id: isUuid(s.tenantId || s.tenant_id) ? (s.tenantId || s.tenant_id) : null,
    course_slug: s.courseSlug || s.course_slug || null,
    unit_code: s.unitCode || s.unit_code || null,
    lesson_code: s.lessonCode || s.lesson_code || null,
    lesson_id: isUuid(s.lessonId || s.lesson_id) ? (s.lessonId || s.lesson_id) : null,
    activity_type: s.activityType || s.activity_type || 'lesson',
    connectivity_mode: s.connectivityMode || s.connectivity_mode || 'online',
    asset_source: s.assetSource || s.asset_source || 'online_r2',
    platform: s.platform || 'web',
    status: s.status || 'active',
    duration_seconds: Math.max(0, Number(s.durationSeconds ?? s.duration_seconds ?? 0) || 0),
    active_seconds: Math.max(0, Number(s.activeSeconds ?? s.active_seconds ?? 0) || 0),
    progress_percent: Number(s.progressPercent ?? s.progress_percent ?? 0) || 0,
    started_at: s.startedAt || s.started_at || new Date().toISOString(),
    last_heartbeat_at: s.lastHeartbeatAt || s.last_heartbeat_at || new Date().toISOString(),
    ended_at: s.endedAt || s.ended_at || null,
    synced_at: new Date().toISOString(),
    queued_offline: Boolean(s.queuedOffline ?? s.queued_offline ?? false),
    metadata: s.metadata || {},
    updated_at: new Date().toISOString(),
  };

  const { data: existing } = await admin
    .from('student_study_sessions')
    .select('id, status, active_seconds, duration_seconds')
    .eq('client_session_id', clientSessionId)
    .maybeSingle();

  const { data, error } = await admin
    .from('student_study_sessions')
    .upsert(rowPayload, { onConflict: 'client_session_id' })
    .select()
    .maybeSingle();

  if (error) throw error;
  const duplicate = Boolean(
    existing &&
      existing.status === rowPayload.status &&
      Number(existing.active_seconds || 0) === rowPayload.active_seconds
  );
  return { row: data || rowPayload, duplicate };
}

export async function ingestXApiStatementRow(
  admin: any,
  userId: string,
  stmt: Record<string, any>,
  sessionUuidMap?: Map<string, string>
): Promise<{ inserted: boolean; duplicate: boolean }> {
  const clientStatementId = stmt.clientStatementId || stmt.client_statement_id || null;
  if (clientStatementId) {
    const { data: existing } = await admin
      .from('xapi_statements')
      .select('id')
      .eq('client_statement_id', clientStatementId)
      .maybeSingle();
    if (existing?.id) {
      return { inserted: false, duplicate: true };
    }
  }

  const rawSessionRef = stmt.sessionId || stmt.session_id || null;
  const resolvedSessionUuid = isUuid(rawSessionRef)
    ? rawSessionRef
    : rawSessionRef && sessionUuidMap?.get(String(rawSessionRef))
      ? sessionUuidMap.get(String(rawSessionRef))!
      : await resolveSessionUuid(admin, rawSessionRef);

  const durationSec = Number(stmt.durationSeconds ?? stmt.duration_seconds);
  const durationInterval =
    stmt.duration ||
    (Number.isFinite(durationSec) && durationSec >= 0 ? `${Math.round(durationSec)} seconds` : null);

  const connectivityMode =
    stmt.connectivityMode || stmt.connectivity_mode || (stmt.queuedOffline ? 'offline' : 'online');
  const assetSource =
    stmt.assetSource || stmt.asset_source || (connectivityMode === 'offline' ? 'courseviewer2_localdb' : 'online_r2');

  const row = {
    user_id: userId,
    tenant_id: isUuid(stmt.tenantId || stmt.tenant_id) ? (stmt.tenantId || stmt.tenant_id) : null,
    verb: stmt.verb || 'interacted',
    verb_iri: stmt.verbIri || stmt.verb_iri || null,
    activity_id: String(stmt.activityId || stmt.activity_id || 'lesson'),
    object_iri: stmt.objectIri || stmt.object_iri || null,
    activity_type: stmt.activityType || stmt.activity_type || null,
    score: stmt.score ?? null,
    max_score: stmt.maxScore ?? stmt.max_score ?? null,
    success: stmt.success ?? null,
    completion: stmt.completion ?? null,
    duration: durationInterval,
    client_statement_id: clientStatementId,
    session_id: resolvedSessionUuid,
    connectivity_mode: connectivityMode,
    asset_source: assetSource,
    course_slug: stmt.courseSlug || stmt.course_slug || stmt.metadata?.course_slug || null,
    unit_code: stmt.unitCode || stmt.unit_code || stmt.metadata?.unit_code || null,
    lesson_code: stmt.lessonCode || stmt.lesson_code || stmt.metadata?.lesson_code || null,
    occurred_at: stmt.occurredAt || stmt.occurred_at || new Date().toISOString(),
    synced_at: new Date().toISOString(),
    queued_offline: Boolean(stmt.queuedOffline ?? stmt.queued_offline ?? (connectivityMode === 'offline')),
    metadata: {
      ...(stmt.metadata || {}),
      connectivity_mode: connectivityMode,
      asset_source: assetSource,
      ...(rawSessionRef && !resolvedSessionUuid ? { client_session_id: rawSessionRef } : {}),
    },
    context_extensions: stmt.contextExtensions || stmt.context_extensions || {},
    is_public: Boolean(stmt.isPublic ?? stmt.is_public ?? false),
  };

  const { error } = await admin.from('xapi_statements').insert([row]);
  if (error) {
    if (error.code === '23505') return { inserted: false, duplicate: true };
    throw error;
  }
  return { inserted: true, duplicate: false };
}

export async function syncCourseViewerAssetRows(
  admin: any,
  userId: string,
  assets: Array<Record<string, any>>
): Promise<number> {
  if (!Array.isArray(assets) || assets.length === 0) return 0;

  const payload = assets
    .filter((a) => a && a.courseSlug && a.unitCode && a.lessonCode)
    .map((a) => ({
      user_id: userId,
      course_slug: String(a.courseSlug),
      unit_code: String(a.unitCode),
      lesson_code: String(a.lessonCode),
      classroom_id: String(a.classroomId || ''),
      title: a.title || null,
      has_classroom: Boolean(a.hasClassroom),
      has_pages: Boolean(a.hasPages),
      has_html: Boolean(a.hasHtml),
      pages_count: Math.max(0, Number(a.pagesCount || 0) || 0),
      size_bytes: Math.max(0, Number(a.sizeBytes || 0) || 0),
      is_complete: Boolean(a.isComplete),
      last_verified_at: a.lastVerifiedAt || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

  if (payload.length === 0) return 0;
  const { error } = await admin
    .from('student_courseviewer_assets')
    .upsert(payload, { onConflict: 'user_id,course_slug,unit_code,lesson_code,classroom_id' });

  if (error) throw error;
  return payload.length;
}

export function registerStudentTrackingRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  authenticateUser: any,
  featureGate: FeatureGate
) {
  const admin = () => getSupabaseAdmin();
  const requireTracking = featureGate.require('student-tracking');

  // 1. Start / Heartbeat / Complete Study Session
  app.post('/api/tracking/session', authenticateUser, requireTracking, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: 'Authentication required' });

      const db = admin();
      if (!db) return res.status(503).json({ error: 'Database unavailable' });

      const { row, duplicate } = await upsertStudySessionRow(db, userId, req.body || {});
      return res.json({ success: true, session: row, duplicate });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Failed to save study session' });
    }
  });

  // 2. Record one or many xAPI activity statements
  app.post('/api/tracking/events', authenticateUser, requireTracking, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: 'Authentication required' });

      const db = admin();
      if (!db) return res.status(503).json({ error: 'Database unavailable' });

      const statements = Array.isArray(req.body?.statements)
        ? req.body.statements
        : req.body
          ? [req.body]
          : [];

      let inserted = 0;
      let duplicateCount = 0;
      for (const stmt of statements) {
        const result = await ingestXApiStatementRow(db, userId, stmt);
        if (result.inserted) inserted += 1;
        if (result.duplicate) duplicateCount += 1;
      }

      return res.status(201).json({ success: true, inserted, duplicateCount });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Failed to record xAPI events' });
    }
  });

  // 3. Batch Idempotent Offline Sync (Sessions + xAPI Statements + CourseViewer2 Assets)
  app.post('/api/tracking/sync', authenticateUser, requireTracking, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: 'Authentication required' });

      const db = admin();
      if (!db) return res.status(503).json({ error: 'Database unavailable' });

      const sessions = Array.isArray(req.body?.sessions) ? req.body.sessions : [];
      const statements = Array.isArray(req.body?.statements) ? req.body.statements : [];
      const assets = Array.isArray(req.body?.assets) ? req.body.assets : [];

      let syncedSessions = 0;
      let syncedStatements = 0;
      let duplicateCount = 0;
      let reconciledXpEvents = 0;
      const sessionUuidMap = new Map<string, string>();

      for (const sess of sessions) {
        const { row, duplicate } = await upsertStudySessionRow(db, userId, sess);
        if (row?.id && sess?.clientSessionId) {
          sessionUuidMap.set(String(sess.clientSessionId), String(row.id));
        }
        if (duplicate) duplicateCount += 1;
        else syncedSessions += 1;
      }

      for (const stmt of statements) {
        const result = await ingestXApiStatementRow(db, userId, stmt, sessionUuidMap);
        if (result.inserted) {
          syncedStatements += 1;
          const reconciled = await reconcileOfflineXpEvent(db, userId, stmt);
          if (reconciled) reconciledXpEvents += 1;
        }
        if (result.duplicate) duplicateCount += 1;
      }

      const syncedAssets = await syncCourseViewerAssetRows(db, userId, assets);

      return res.json({
        success: true,
        syncedSessions,
        syncedStatements,
        syncedAssets,
        duplicateCount,
        reconciledXpEvents,
        syncedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Tracking sync failed' });
    }
  });

  // 4. Student Tracking Summary (Dashboard & ProgressTracker)
  app.get('/api/tracking/summary', authenticateUser, requireTracking, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: 'Authentication required' });

      const db = admin();
      if (!db) return res.status(503).json({ error: 'Database unavailable' });

      const [sessionsRes, statementsRes, assetsRes] = await Promise.all([
        db
          .from('student_study_sessions')
          .select('*')
          .eq('user_id', userId)
          .order('started_at', { ascending: false })
          .limit(50),
        db
          .from('xapi_statements')
          .select('*')
          .eq('user_id', userId)
          .order('occurred_at', { ascending: false })
          .limit(50),
        db
          .from('student_courseviewer_assets')
          .select('*')
          .eq('user_id', userId)
          .order('last_verified_at', { ascending: false })
          .limit(100),
      ]);

      const sessions = sessionsRes?.data || [];
      const assets = assetsRes?.data || [];
      const summary = buildStudySummaryFromRows(sessions, assets);

      return res.json({
        success: true,
        summary,
        recentStatements: statementsRes?.data || [],
        assets,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load tracking summary' });
    }
  });

  // 5. Parent Child Tracking View (Authorizes linked parent only)
  app.get('/api/parent/child-tracking/:studentId', authenticateUser, requireTracking, async (req: Request, res: Response) => {
    try {
      const parentId = (req as any).user?.id;
      const studentId = String(req.params.studentId || '').trim();
      if (!parentId) return res.status(401).json({ error: 'Authentication required' });
      if (!studentId) return res.status(400).json({ error: 'Missing studentId' });

      const db = admin();
      if (!db) return res.status(503).json({ error: 'Database unavailable' });

      const authorized = await verifyParentOfStudent(db, parentId, studentId);
      if (!authorized) {
        return res.status(403).json({ error: 'غير مصرح لك بالاطلاع على سجل هذا الطالب' });
      }

      const [sessionsRes, statementsRes, assetsRes] = await Promise.all([
        db
          .from('student_study_sessions')
          .select('*')
          .eq('user_id', studentId)
          .order('started_at', { ascending: false })
          .limit(50),
        db
          .from('xapi_statements')
          .select('*')
          .eq('user_id', studentId)
          .order('occurred_at', { ascending: false })
          .limit(50),
        db
          .from('student_courseviewer_assets')
          .select('*')
          .eq('user_id', studentId)
          .order('last_verified_at', { ascending: false })
          .limit(100),
      ]);

      const sessions = sessionsRes?.data || [];
      const assets = assetsRes?.data || [];
      const summary = buildStudySummaryFromRows(sessions, assets);

      return res.json({
        success: true,
        studentId,
        summary,
        sessions,
        statements: statementsRes?.data || [],
        assets,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load child tracking' });
    }
  });
}
