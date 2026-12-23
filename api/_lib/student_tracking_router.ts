import type { Request, Response } from 'express';
import type { FeatureGate } from './feature_controller_router';
import type {
  CourseTrackingProgress,
  UnitTrackingProgress,
} from '../../src/features/student-tracking/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_SLUG_RE = /^[a-z0-9_-]{1,120}$/i;
const YEMEN_TZ_OFFSET_MINUTES = 180;
const TRACKING_FETCH_LIMIT = 500;

function isUuid(val: unknown): val is string {
  return typeof val === 'string' && UUID_RE.test(val.trim());
}

function sanitizeSlug(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return SAFE_SLUG_RE.test(trimmed) ? trimmed : '';
}

export function normalizeUnitCode(raw: unknown): string {
  if (!raw) return '';
  const str = String(raw).trim().toLowerCase();
  if (!str) return '';
  const tail = str.split('_').pop() || str;
  return tail.trim();
}

export function normalizeLessonCode(raw: unknown): string {
  if (!raw) return '';
  const str = String(raw).trim().toLowerCase();
  if (!str) return '';
  const tail = str.split('_').pop() || str;
  return tail.trim();
}

function extractOrderIndex(code: string, fallback: number): number {
  const m = String(code || '').match(/(\d+)\s*$/);
  if (m) return Number(m[1]);
  return fallback;
}

function toLocalDayKey(isoOrMs: string | number, tzOffsetMinutes: number): string {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + tzOffsetMinutes * 60_000).toISOString().slice(0, 10);
}

function formatFallbackCourseTitle(slug: string, meta?: any): string {
  const fromMeta = meta?.subject_name || meta?.course_title || meta?.title;
  if (fromMeta && String(fromMeta).trim()) return String(fromMeta).trim();
  return slug;
}

function formatFallbackUnitTitle(unitCode: string, meta?: any): string {
  const fromMeta = meta?.unit_name || meta?.unit_title;
  if (fromMeta && String(fromMeta).trim()) return String(fromMeta).trim();
  const numMatch = unitCode.match(/^u(\d+)$/i);
  if (numMatch) return `الوحدة ${numMatch[1]}`;
  return unitCode || 'الوحدة';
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
  nowMs: number = Date.now(),
  tzOffsetMinutes: number = 0
) {
  const todayIso = toLocalDayKey(nowMs, tzOffsetMinutes);
  const weekAgoIso = new Date(nowMs - 7 * 86_400_000).toISOString();

  // Initialize 7-day rolling bucket map (oldest -> today)
  const dailyMap = new Map<string, { date: string; onlineSeconds: number; offlineSeconds: number }>();
  for (let offset = 6; offset >= 0; offset--) {
    const day = toLocalDayKey(nowMs - offset * 86_400_000, tzOffsetMinutes);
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
    const dayKey = tzOffsetMinutes !== 0 && started ? toLocalDayKey(started, tzOffsetMinutes) : started.slice(0, 10);
    const heartbeat = String(s.last_heartbeat_at || s.ended_at || started);
    const mode = (s.connectivity_mode || 'online') as 'online' | 'offline' | 'hybrid';

    if (!lastActiveAt || heartbeat > lastActiveAt) {
      lastActiveAt = heartbeat;
      lastConnectivityMode = mode;
    }

    if (dayKey === todayIso) {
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

export interface CourseUnitProgressBuildInput {
  courses?: any[];
  modules?: any[];
  subCourses?: any[];
  enrollments?: any[];
  userProgress?: any[];
  sessions?: any[];
  statements?: any[];
  assets?: any[];
  allowedCourseIds?: Set<string>;
}

interface InternalUnitBucket {
  unitId: string | null;
  unitCode: string;
  unitTitle: string;
  orderIndex: number;
  catalogLessonIds: Set<string>;
  completedLessonKeys: Set<string>;
  verifiedLessonIds: Set<string>;
  inProgressLessonKeys: Set<string>;
  observedLessonKeys: Set<string>;
  onlineSeconds: number;
  offlineSeconds: number;
  sessionsCount: number;
  scoresByKey: Map<string, { pct: number; ts: string }>;
  offlineAssetsCount: number;
  lastActiveAt: string | null;
}

interface InternalCourseBucket {
  courseId: string | null;
  courseSlug: string;
  courseTitle: string;
  subjectCode: string | null;
  units: Map<string, InternalUnitBucket>;
}

export interface CourseUnitProgressTreeResult {
  courseProgress: CourseTrackingProgress[];
  courseTitleBySlug: Map<string, string>;
  unitTitleByCourseAndCode: Map<string, string>;
  lessonTitleByKey: Map<string, string>;
}

const COMPLETED_XAPI_VERBS = new Set(['completed', 'passed', 'end']);

function isCompletedXApiStatement(stmt: any): boolean {
  const verb = String(stmt?.verb || '').toLowerCase();
  return Boolean(stmt?.completion === true || COMPLETED_XAPI_VERBS.has(verb));
}

function normalizeXApiScore(stmt: any): number | null {
  if (typeof stmt?.score !== 'number' || !Number.isFinite(stmt.score)) return null;
  const maxRaw = typeof stmt?.max_score === 'number' ? stmt.max_score : typeof stmt?.maxScore === 'number' ? stmt.maxScore : 100;
  const max = Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : 100;
  return Math.max(0, Math.min(100, Math.round((stmt.score / max) * 100)));
}

function normalizeProgressScore(rawScore: unknown): number | null {
  if (typeof rawScore !== 'number' || !Number.isFinite(rawScore) || rawScore < 0) return null;
  return Math.max(0, Math.min(100, Math.round(rawScore)));
}

function parseSlugAndUnitFromActivityId(activityId: unknown): { courseSlug?: string; unitCode?: string; lessonCode?: string } {
  if (!activityId) return {};
  const parts = String(activityId).split('/').map((s) => s.trim()).filter(Boolean);
  if (parts.length < 3) return {};
  return {
    courseSlug: parts[0] && parts[0] !== 'course' ? parts[0] : undefined,
    unitCode: parts[1],
    lessonCode: parts[2],
  };
}

export function buildCourseUnitProgressTree(
  input: CourseUnitProgressBuildInput
): CourseUnitProgressTreeResult {
  const coursesById = new Map<string, any>();
  const coursesBySlug = new Map<string, any>();
  const subCourseSlugToCourseId = new Map<string, string>();
  const courseTitleBySlug = new Map<string, string>();
  const unitTitleByCourseAndCode = new Map<string, string>();
  const lessonTitleByKey = new Map<string, string>();

  const allowed = input.allowedCourseIds;
  for (const c of input.courses || []) {
    if (!c?.id) continue;
    if (allowed && !allowed.has(String(c.id))) continue;
    const cid = String(c.id);
    coursesById.set(cid, c);
    const slugLower = String(c.slug || '').trim().toLowerCase();
    if (slugLower) {
      coursesBySlug.set(slugLower, c);
      courseTitleBySlug.set(slugLower, String(c.title || slugLower));
    }
    const subCodeLower = String(c.metadata?.subject_code || '').trim().toLowerCase();
    if (subCodeLower && !coursesBySlug.has(subCodeLower)) {
      coursesBySlug.set(subCodeLower, c);
      courseTitleBySlug.set(subCodeLower, String(c.title || subCodeLower));
    }
  }

  for (const sc of input.subCourses || []) {
    const cid = sc?.course_id ? String(sc.course_id) : '';
    if (!cid || !coursesById.has(cid)) continue;
    const scSlug = String(sc.slug || '').trim().toLowerCase();
    if (scSlug) subCourseSlugToCourseId.set(scSlug, cid);
  }

  // Index modules (units) & lessons
  const moduleById = new Map<string, any>();
  const moduleByCourseAndCode = new Map<string, any>();
  const lessonById = new Map<string, { courseId: string; moduleId: string; unitCode: string; lessonCode: string; title: string }>();
  const lessonByTuple = new Map<string, string>();

  for (const m of input.modules || []) {
    if (!m?.id || !m?.course_id) continue;
    const courseId = String(m.course_id);
    if (!coursesById.has(courseId)) continue;
    const course = coursesById.get(courseId);
    const courseSlugLower = String(course?.slug || courseId).toLowerCase();
    const uCode = normalizeUnitCode(m.slug || m.metadata?.unit_code) || `u${(m.order_index ?? 0) + 1}`;
    const uTitle = String(m.title || m.metadata?.unit_name || formatFallbackUnitTitle(uCode));
    const modRec = { ...m, _normCode: uCode, _title: uTitle };
    moduleById.set(String(m.id), modRec);
    moduleByCourseAndCode.set(`${courseId}::${uCode}`, modRec);
    unitTitleByCourseAndCode.set(`${courseSlugLower}::${uCode}`, uTitle);
    unitTitleByCourseAndCode.set(`${courseId}::${uCode}`, uTitle);

    for (const l of m.lessons || []) {
      if (!l?.id) continue;
      const lid = String(l.id);
      const rawLCode = l.slug || l.lesson_code || l.metadata?.lesson_code || '';
      const lCode = normalizeLessonCode(rawLCode) || `l${(l.order_index ?? 0) + 1}`;
      const lTitle = String(l.title || l.metadata?.lesson_name || l.metadata?.activity_data?.lesson_name || 'درس');
      lessonById.set(lid, { courseId, moduleId: String(m.id), unitCode: uCode, lessonCode: lCode, title: lTitle });
      lessonByTuple.set(`${courseId}::${uCode}::${lCode}`, lid);
      lessonTitleByKey.set(`${courseSlugLower}::${uCode}::${lCode}`, lTitle);
    }
  }

  const courseBuckets = new Map<string, InternalCourseBucket>();

  const getOrCreateCourseBucket = (opts: {
    courseId?: string | null;
    courseSlug?: string;
    meta?: any;
  }): InternalCourseBucket | null => {
    let resolvedCourse: any = null;
    if (opts.courseId && coursesById.has(String(opts.courseId))) {
      resolvedCourse = coursesById.get(String(opts.courseId));
    } else if (opts.courseSlug) {
      const slugLower = opts.courseSlug.trim().toLowerCase();
      resolvedCourse = coursesBySlug.get(slugLower) || null;
      if (!resolvedCourse && subCourseSlugToCourseId.has(slugLower)) {
        resolvedCourse = coursesById.get(subCourseSlugToCourseId.get(slugLower)!) || null;
      }
    }

    const cid = resolvedCourse ? String(resolvedCourse.id) : null;
    const rawSlug = String(resolvedCourse?.slug || opts.courseSlug || opts.courseId || '').trim();
    if (!rawSlug && !cid) return null;

    const bucketKey = cid ? `cid:${cid}` : `slug:${rawSlug.toLowerCase()}`;
    let bucket = courseBuckets.get(bucketKey);
    if (!bucket) {
      const title = resolvedCourse?.title
        ? String(resolvedCourse.title)
        : formatFallbackCourseTitle(rawSlug, opts.meta);
      bucket = {
        courseId: cid,
        courseSlug: rawSlug,
        courseTitle: title,
        subjectCode: resolvedCourse?.metadata?.subject_code || null,
        units: new Map(),
      };
      courseBuckets.set(bucketKey, bucket);
      if (rawSlug && !courseTitleBySlug.has(rawSlug.toLowerCase())) {
        courseTitleBySlug.set(rawSlug.toLowerCase(), title);
      }
      // Pre-populate all catalog modules (units) when course exists in DB
      if (cid) {
        const courseModules = Array.from(moduleById.values())
          .filter((m) => String(m.course_id) === cid)
          .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
        for (const m of courseModules) {
          const uCode = m._normCode;
          const uKey = `mid:${m.id}`;
          const lessonIds = new Set<string>(
            Array.isArray(m.lessons) ? m.lessons.map((l: any) => String(l.id)).filter(Boolean) : []
          );
          bucket.units.set(uKey, {
            unitId: String(m.id),
            unitCode: uCode,
            unitTitle: m._title,
            orderIndex: typeof m.order_index === 'number' ? m.order_index : extractOrderIndex(uCode, bucket.units.size),
            catalogLessonIds: lessonIds,
            completedLessonKeys: new Set(),
            verifiedLessonIds: new Set(),
            inProgressLessonKeys: new Set(),
            observedLessonKeys: new Set(),
            onlineSeconds: 0,
            offlineSeconds: 0,
            sessionsCount: 0,
            scoresByKey: new Map(),
            offlineAssetsCount: 0,
            lastActiveAt: null,
          });
        }
      }
    }
    return bucket;
  };

  const getOrCreateUnitBucket = (
    courseBucket: InternalCourseBucket,
    opts: { moduleId?: string | null; unitCode?: string; meta?: any }
  ): InternalUnitBucket => {
    const normCode = normalizeUnitCode(opts.unitCode) || 'u1';
    let mod: any = opts.moduleId ? moduleById.get(String(opts.moduleId)) : null;
    if (!mod && courseBucket.courseId) {
      mod = moduleByCourseAndCode.get(`${courseBucket.courseId}::${normCode}`) || null;
    }

    const uKey = mod ? `mid:${mod.id}` : `ucode:${normCode}`;
    let unit = courseBucket.units.get(uKey);
    if (!unit) {
      const title = mod?._title || formatFallbackUnitTitle(normCode, opts.meta);
      unit = {
        unitId: mod ? String(mod.id) : null,
        unitCode: mod?._normCode || normCode,
        unitTitle: title,
        orderIndex: mod && typeof mod.order_index === 'number'
          ? mod.order_index
          : extractOrderIndex(normCode, courseBucket.units.size + 1),
        catalogLessonIds: new Set(
          Array.isArray(mod?.lessons) ? mod.lessons.map((l: any) => String(l.id)).filter(Boolean) : []
        ),
        completedLessonKeys: new Set(),
        verifiedLessonIds: new Set(),
        inProgressLessonKeys: new Set(),
        observedLessonKeys: new Set(),
        onlineSeconds: 0,
        offlineSeconds: 0,
        sessionsCount: 0,
        scoresByKey: new Map(),
        offlineAssetsCount: 0,
        lastActiveAt: null,
      };
      courseBucket.units.set(uKey, unit);
      if (courseBucket.courseSlug && !unitTitleByCourseAndCode.has(`${courseBucket.courseSlug.toLowerCase()}::${normCode}`)) {
        unitTitleByCourseAndCode.set(`${courseBucket.courseSlug.toLowerCase()}::${normCode}`, title);
      }
    }
    return unit;
  };

  const resolveCanonicalLessonKey = (
    courseBucket: InternalCourseBucket,
    unitBucket: InternalUnitBucket,
    rawLessonId?: unknown,
    rawLessonCode?: unknown
  ): string => {
    const lid = rawLessonId ? String(rawLessonId).trim() : '';
    if (lid && lessonById.has(lid)) return `lid:${lid}`;
    const normLCode = normalizeLessonCode(rawLessonCode);
    if (courseBucket.courseId && normLCode) {
      const matchedLid = lessonByTuple.get(`${courseBucket.courseId}::${unitBucket.unitCode}::${normLCode}`);
      if (matchedLid) return `lid:${matchedLid}`;
    }
    return `code:${unitBucket.unitCode}::${normLCode || lid || 'l1'}`;
  };

  // 1. Seed enrolled courses
  for (const enr of input.enrollments || []) {
    if (!enr?.course_id) continue;
    getOrCreateCourseBucket({ courseId: String(enr.course_id) });
  }

  // 2. Merge verified user_progress
  for (const up of input.userProgress || []) {
    const lid = up?.lesson_id ? String(up.lesson_id) : '';
    const lessonMeta = lid ? lessonById.get(lid) : undefined;
    if (!lessonMeta) continue;
    const cBucket = getOrCreateCourseBucket({ courseId: lessonMeta.courseId });
    if (!cBucket) continue;
    const uBucket = getOrCreateUnitBucket(cBucket, { moduleId: lessonMeta.moduleId, unitCode: lessonMeta.unitCode });
    const lKey = `lid:${lid}`;
    uBucket.observedLessonKeys.add(lKey);

    const ts = String(up.completion_date || up.updated_at || up.created_at || '');
    if (ts && (!uBucket.lastActiveAt || ts > uBucket.lastActiveAt)) uBucket.lastActiveAt = ts;

    if (up.status === 'completed') {
      uBucket.verifiedLessonIds.add(lid);
      uBucket.completedLessonKeys.add(lKey);
      uBucket.inProgressLessonKeys.delete(lKey);
    } else if (!uBucket.completedLessonKeys.has(lKey)) {
      uBucket.inProgressLessonKeys.add(lKey);
    }

    const scorePct = normalizeProgressScore(up.score);
    if (scorePct !== null) {
      const prev = uBucket.scoresByKey.get(lKey);
      if (!prev || ts >= prev.ts) {
        uBucket.scoresByKey.set(lKey, { pct: scorePct, ts });
      }
    }
  }

  // 3. Merge student_study_sessions
  for (const s of input.sessions || []) {
    const lessonMeta = s?.lesson_id ? lessonById.get(String(s.lesson_id)) : undefined;
    const cSlug = String(s?.course_slug || s?.metadata?.course_slug || '').trim();
    const uCode = s?.unit_code || s?.metadata?.unit_code || lessonMeta?.unitCode;
    const lCode = s?.lesson_code || s?.metadata?.lesson_code || lessonMeta?.lessonCode;

    const cBucket = getOrCreateCourseBucket({
      courseId: lessonMeta?.courseId,
      courseSlug: cSlug,
      meta: s?.metadata,
    });
    if (!cBucket) continue;
    const uBucket = getOrCreateUnitBucket(cBucket, {
      moduleId: lessonMeta?.moduleId,
      unitCode: uCode,
      meta: s?.metadata,
    });

    const secs = Math.max(0, Number(s.active_seconds ?? s.duration_seconds ?? 0) || 0);
    const mode = String(s.connectivity_mode || 'online');
    if (mode === 'offline') uBucket.offlineSeconds += secs;
    else uBucket.onlineSeconds += secs;
    uBucket.sessionsCount += 1;

    const ts = String(s.last_heartbeat_at || s.ended_at || s.started_at || s.created_at || '');
    if (ts && (!uBucket.lastActiveAt || ts > uBucket.lastActiveAt)) uBucket.lastActiveAt = ts;

    if (s?.lesson_id || lCode) {
      const lKey = resolveCanonicalLessonKey(cBucket, uBucket, s.lesson_id, lCode);
      uBucket.observedLessonKeys.add(lKey);
      if (s.status === 'completed') {
        uBucket.completedLessonKeys.add(lKey);
        uBucket.inProgressLessonKeys.delete(lKey);
      } else if (!uBucket.completedLessonKeys.has(lKey)) {
        uBucket.inProgressLessonKeys.add(lKey);
      }
    }
  }

  // 4. Merge xapi_statements
  for (const st of input.statements || []) {
    const parsed = parseSlugAndUnitFromActivityId(st?.activity_id);
    const cSlug = String(st?.course_slug || st?.metadata?.course_slug || parsed.courseSlug || '').trim();
    const uCode = st?.unit_code || st?.metadata?.unit_code || parsed.unitCode;
    const lCode = st?.lesson_code || st?.metadata?.lesson_code || parsed.lessonCode;
    if (!cSlug) continue;

    const cBucket = getOrCreateCourseBucket({ courseSlug: cSlug, meta: st?.metadata });
    if (!cBucket) continue;
    const uBucket = getOrCreateUnitBucket(cBucket, { unitCode: uCode, meta: st?.metadata });

    const ts = String(st.occurred_at || st.created_at || '');
    if (ts && (!uBucket.lastActiveAt || ts > uBucket.lastActiveAt)) uBucket.lastActiveAt = ts;

    const lKey = resolveCanonicalLessonKey(cBucket, uBucket, undefined, lCode);
    if (lCode) {
      uBucket.observedLessonKeys.add(lKey);
      if (isCompletedXApiStatement(st)) {
        uBucket.completedLessonKeys.add(lKey);
        uBucket.inProgressLessonKeys.delete(lKey);
      } else if (!uBucket.completedLessonKeys.has(lKey)) {
        uBucket.inProgressLessonKeys.add(lKey);
      }
    }

    const scorePct = normalizeXApiScore(st);
    if (scorePct !== null) {
      const scoreKey = lCode ? lKey : `act:${String(st.activity_id || 'quiz')}`;
      const prev = uBucket.scoresByKey.get(scoreKey);
      if (!prev || ts >= prev.ts) {
        uBucket.scoresByKey.set(scoreKey, { pct: scorePct, ts });
      }
    }
  }

  // 5. Merge student_courseviewer_assets
  for (const a of input.assets || []) {
    const cSlug = String(a?.course_slug ?? a?.courseSlug ?? '').trim();
    if (!cSlug) continue;
    const uCode = a?.unit_code ?? a?.unitCode;
    const cBucket = getOrCreateCourseBucket({ courseSlug: cSlug });
    if (!cBucket) continue;
    const uBucket = getOrCreateUnitBucket(cBucket, { unitCode: uCode });
    uBucket.offlineAssetsCount += 1;
    const ts = String(a?.last_verified_at ?? a?.lastVerifiedAt ?? '');
    if (ts && (!uBucket.lastActiveAt || ts > uBucket.lastActiveAt)) uBucket.lastActiveAt = ts;
  }

  // 6. Roll up into sorted CourseTrackingProgress[]
  const courseProgress: CourseTrackingProgress[] = [];

  for (const cBucket of courseBuckets.values()) {
    const units: UnitTrackingProgress[] = [];
    let courseTotalLessons = 0;
    let courseCompletedLessons = 0;
    let courseVerifiedLessons = 0;
    let courseInProgressLessons = 0;
    let courseCompletedUnits = 0;
    let courseOnlineSeconds = 0;
    let courseOfflineSeconds = 0;
    let courseSessionsCount = 0;
    let courseOfflineAssetsCount = 0;
    let courseLastActiveAt: string | null = null;
    const courseScores: number[] = [];

    const sortedUnits = Array.from(cBucket.units.values()).sort((a, b) => a.orderIndex - b.orderIndex);
    for (const u of sortedUnits) {
      const totalLessons = u.catalogLessonIds.size > 0
        ? u.catalogLessonIds.size
        : Math.max(u.observedLessonKeys.size, u.completedLessonKeys.size);

      // Count completed lessons bounded by known total when catalog exists
      const completedLessons = u.catalogLessonIds.size > 0
        ? Math.min(totalLessons, u.completedLessonKeys.size)
        : u.completedLessonKeys.size;

      const verifiedCompletedLessons = u.verifiedLessonIds.size;
      const inProgressLessons = u.inProgressLessonKeys.size;
      const progressPercent = totalLessons > 0
        ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
        : 0;

      const unitScoreValues = Array.from(u.scoresByKey.values()).map((s) => s.pct);
      const averageScore = unitScoreValues.length > 0
        ? Math.round(unitScoreValues.reduce((acc, v) => acc + v, 0) / unitScoreValues.length)
        : null;
      if (unitScoreValues.length > 0) courseScores.push(...unitScoreValues);

      const onlineMinutes = Math.round(u.onlineSeconds / 60);
      const offlineMinutes = Math.round(u.offlineSeconds / 60);
      const studyMinutes = Math.round((u.onlineSeconds + u.offlineSeconds) / 60);

      if (totalLessons > 0 && completedLessons >= totalLessons) {
        courseCompletedUnits += 1;
      }

      courseTotalLessons += totalLessons;
      courseCompletedLessons += completedLessons;
      courseVerifiedLessons += verifiedCompletedLessons;
      courseInProgressLessons += inProgressLessons;
      courseOnlineSeconds += u.onlineSeconds;
      courseOfflineSeconds += u.offlineSeconds;
      courseSessionsCount += u.sessionsCount;
      courseOfflineAssetsCount += u.offlineAssetsCount;
      if (u.lastActiveAt && (!courseLastActiveAt || u.lastActiveAt > courseLastActiveAt)) {
        courseLastActiveAt = u.lastActiveAt;
      }

      units.push({
        unitId: u.unitId,
        unitCode: u.unitCode,
        unitTitle: u.unitTitle,
        orderIndex: u.orderIndex,
        totalLessons,
        completedLessons,
        verifiedCompletedLessons,
        inProgressLessons,
        progressPercent,
        studyMinutes,
        onlineMinutes,
        offlineMinutes,
        sessionsCount: u.sessionsCount,
        averageScore,
        offlineAssetsCount: u.offlineAssetsCount,
        lastActiveAt: u.lastActiveAt,
      });
    }

    const courseProgressPercent = courseTotalLessons > 0
      ? Math.min(100, Math.round((courseCompletedLessons / courseTotalLessons) * 100))
      : 0;

    const courseAverageScore = courseScores.length > 0
      ? Math.round(courseScores.reduce((acc, v) => acc + v, 0) / courseScores.length)
      : null;

    courseProgress.push({
      courseId: cBucket.courseId,
      courseSlug: cBucket.courseSlug,
      courseTitle: cBucket.courseTitle,
      subjectCode: cBucket.subjectCode,
      totalUnits: units.length,
      completedUnits: courseCompletedUnits,
      totalLessons: courseTotalLessons,
      completedLessons: courseCompletedLessons,
      verifiedCompletedLessons: courseVerifiedLessons,
      inProgressLessons: courseInProgressLessons,
      progressPercent: courseProgressPercent,
      studyMinutes: Math.round((courseOnlineSeconds + courseOfflineSeconds) / 60),
      onlineMinutes: Math.round(courseOnlineSeconds / 60),
      offlineMinutes: Math.round(courseOfflineSeconds / 60),
      sessionsCount: courseSessionsCount,
      averageScore: courseAverageScore,
      offlineAssetsCount: courseOfflineAssetsCount,
      lastActiveAt: courseLastActiveAt,
      units,
    });
  }

  courseProgress.sort((a, b) => {
    const tA = a.lastActiveAt || '';
    const tB = b.lastActiveAt || '';
    if (tB !== tA) return tB.localeCompare(tA);
    if (b.progressPercent !== a.progressPercent) return b.progressPercent - a.progressPercent;
    return a.courseTitle.localeCompare(b.courseTitle);
  });

  return {
    courseProgress,
    courseTitleBySlug,
    unitTitleByCourseAndCode,
    lessonTitleByKey,
  };
}

async function safeQueryRows(promise: Promise<any>): Promise<any[]> {
  try {
    const res = await promise;
    return Array.isArray(res?.data) ? res.data : [];
  } catch {
    return [];
  }
}

export async function fetchCourseUnitProgressForUser(
  db: any,
  userId: string,
  sessions: any[],
  statements: any[],
  assets: any[]
): Promise<CourseUnitProgressTreeResult> {
  if (!db || typeof db.from !== 'function' || !userId) {
    return buildCourseUnitProgressTree({ sessions, statements, assets });
  }

  const [enrollments, userProgress, profileRes, memberships] = await Promise.all([
    safeQueryRows(db.from('enrollments').select('course_id, tenant_id').eq('user_id', userId)),
    safeQueryRows(
      db.from('user_progress').select('lesson_id, status, score, completion_date, updated_at, created_at').eq('user_id', userId)
    ),
    db.from('profiles').select('id, tenant_id').eq('id', userId).maybeSingle().then((r: any) => r?.data || null).catch(() => null),
    safeQueryRows(db.from('memberships').select('tenant_id').eq('user_id', userId)),
  ]);

  const userTenantIds = new Set<string>();
  if (profileRes?.tenant_id) userTenantIds.add(String(profileRes.tenant_id));
  for (const m of memberships) {
    if (m?.tenant_id) userTenantIds.add(String(m.tenant_id));
  }
  for (const e of enrollments) {
    if (e?.tenant_id) userTenantIds.add(String(e.tenant_id));
  }

  const enrolledCourseIds = new Set<string>(
    enrollments.map((e: any) => String(e?.course_id || '')).filter((id: string) => isUuid(id))
  );

  // Collect referenced lessonIds & slugs safely (parameterized .in() only, never .or() string interpolation)
  const lessonIdsToResolve = Array.from(
    new Set<string>(
      [
        ...userProgress.map((p: any) => String(p?.lesson_id || '')),
        ...sessions.map((s: any) => String(s?.lesson_id || '')),
      ].filter((id) => isUuid(id))
    )
  );

  const slugsToResolve = Array.from(
    new Set<string>(
      [
        ...sessions.map((s: any) => sanitizeSlug(s?.course_slug || s?.metadata?.course_slug)),
        ...statements.map((st: any) => {
          const parsed = parseSlugAndUnitFromActivityId(st?.activity_id);
          return sanitizeSlug(st?.course_slug || st?.metadata?.course_slug || parsed.courseSlug);
        }),
        ...assets.map((a: any) => sanitizeSlug(a?.course_slug ?? a?.courseSlug)),
      ].filter(Boolean)
    )
  );

  // Resolve lessons -> module -> course_id for user_progress rows
  const extraCourseIds = new Set<string>(enrolledCourseIds);
  if (lessonIdsToResolve.length > 0) {
    const lessonRows = await safeQueryRows(
      db.from('lessons').select('id, module_id').in('id', lessonIdsToResolve.slice(0, 500))
    );
    const modIds = Array.from(
      new Set<string>(lessonRows.map((l: any) => String(l?.module_id || '')).filter((id) => isUuid(id)))
    );
    if (modIds.length > 0) {
      const modRows = await safeQueryRows(db.from('modules').select('id, course_id').in('id', modIds));
      for (const m of modRows) {
        if (m?.course_id && isUuid(String(m.course_id))) {
          extraCourseIds.add(String(m.course_id));
        }
      }
    }
  }

  // Resolve sub_courses slugs safely
  let subCourses: any[] = [];
  if (slugsToResolve.length > 0) {
    subCourses = await safeQueryRows(
      db.from('sub_courses').select('id, course_id, slug').in('slug', slugsToResolve.slice(0, 100))
    );
    for (const sc of subCourses) {
      if (sc?.course_id && isUuid(String(sc.course_id))) {
        extraCourseIds.add(String(sc.course_id));
      }
    }
  }

  // Fetch courses by IDs and slugs separately with parameterized .in()
  const [coursesByIdRows, coursesBySlugRows] = await Promise.all([
    extraCourseIds.size > 0
      ? safeQueryRows(
          db.from('courses').select('id, title, subject, slug, is_global, tenant_id, metadata').in('id', Array.from(extraCourseIds))
        )
      : Promise.resolve([]),
    slugsToResolve.length > 0
      ? safeQueryRows(
          db.from('courses').select('id, title, subject, slug, is_global, tenant_id, metadata').in('slug', slugsToResolve.slice(0, 100))
        )
      : Promise.resolve([]),
  ]);

  // Deduplicate courses & enforce tenant/global/enrollment isolation
  const mergedCourseMap = new Map<string, any>();
  for (const c of [...coursesByIdRows, ...coursesBySlugRows]) {
    if (c?.id) mergedCourseMap.set(String(c.id), c);
  }

  const allowedCourseIds = new Set<string>();
  for (const [cid, c] of mergedCourseMap.entries()) {
    const isGlobal = Boolean(c.is_global);
    const isEnrolled = enrolledCourseIds.has(cid);
    const isSameTenant = Boolean(c.tenant_id && userTenantIds.has(String(c.tenant_id)));
    if (isGlobal || isEnrolled || isSameTenant) {
      allowedCourseIds.add(cid);
    }
  }

  // Respect active academic year via course_year_map when present (fail-open)
  if (allowedCourseIds.size > 0) {
    const yearRows = await safeQueryRows(
      db.from('course_year_map').select('course_id, is_current, status').in('course_id', Array.from(allowedCourseIds))
    );
    if (yearRows.length > 0) {
      const currentIds = new Set<string>();
      for (const yr of yearRows) {
        if (yr?.course_id && yr.is_current === true && yr.status !== 'withdrawn') {
          currentIds.add(String(yr.course_id));
        }
      }
      // Only filter if currentIds has at least one match (never wipe legacy/mocked data)
      if (currentIds.size > 0) {
        for (const cid of Array.from(allowedCourseIds)) {
          const hasYearRow = yearRows.some((yr: any) => String(yr?.course_id) === cid);
          if (hasYearRow && !currentIds.has(cid) && !enrolledCourseIds.has(cid)) {
            allowedCourseIds.delete(cid);
          }
        }
      }
    }
  }

  const modules = allowedCourseIds.size > 0
    ? await safeQueryRows(
        db
          .from('modules')
          .select('id, course_id, title, slug, order_index, metadata, lessons(id, module_id, title, slug, order_index, metadata)')
          .in('course_id', Array.from(allowedCourseIds))
          .order('order_index', { ascending: true })
      )
    : [];

  return buildCourseUnitProgressTree({
    courses: Array.from(mergedCourseMap.values()),
    modules,
    subCourses,
    enrollments,
    userProgress,
    sessions,
    statements,
    assets,
    allowedCourseIds,
  });
}

function enrichSummaryAndStatements(
  summary: ReturnType<typeof buildStudySummaryFromRows>,
  statements: any[],
  tree: CourseUnitProgressTreeResult
) {
  const enrichedRecentSessions = (summary.recentSessions || []).map((s: any) => {
    const slugLower = String(s.courseSlug || '').trim().toLowerCase();
    const uCode = normalizeUnitCode(s.unitCode);
    const courseTitle = slugLower ? tree.courseTitleBySlug.get(slugLower) : undefined;
    const unitTitle = slugLower && uCode ? tree.unitTitleByCourseAndCode.get(`${slugLower}::${uCode}`) : undefined;
    return {
      ...s,
      ...(courseTitle ? { courseTitle } : {}),
      ...(unitTitle ? { unitTitle } : {}),
    };
  });

  const enrichedStatements = (statements || []).map((st: any) => {
    const parsed = parseSlugAndUnitFromActivityId(st?.activity_id);
    const slugLower = String(st?.course_slug || st?.metadata?.course_slug || parsed.courseSlug || '').trim().toLowerCase();
    const uCode = normalizeUnitCode(st?.unit_code || st?.metadata?.unit_code || parsed.unitCode);
    const lCode = normalizeLessonCode(st?.lesson_code || st?.metadata?.lesson_code || parsed.lessonCode);
    const courseTitle = slugLower ? tree.courseTitleBySlug.get(slugLower) : undefined;
    const unitTitle = slugLower && uCode ? tree.unitTitleByCourseAndCode.get(`${slugLower}::${uCode}`) : undefined;
    const lessonTitle = slugLower && uCode && lCode ? tree.lessonTitleByKey.get(`${slugLower}::${uCode}::${lCode}`) : undefined;
    const existingMeta = st?.metadata && typeof st.metadata === 'object' ? st.metadata : {};
    return {
      ...st,
      metadata: {
        ...existingMeta,
        ...(courseTitle && !existingMeta.course_title ? { course_title: courseTitle } : {}),
        ...(unitTitle && !existingMeta.unit_title ? { unit_title: unitTitle } : {}),
        ...(lessonTitle && !existingMeta.lesson_title ? { lesson_title: lessonTitle } : {}),
      },
    };
  });

  return {
    summary: {
      ...summary,
      recentSessions: enrichedRecentSessions,
      courseProgress: tree.courseProgress,
    },
    recentStatements: enrichedStatements,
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
  assets: Array<Record<string, any>>,
  replaceAssets: boolean = false
): Promise<number> {
  const payload = Array.isArray(assets)
    ? assets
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
        }))
    : [];

  if (replaceAssets) {
    try {
      const existingRes = await admin
        .from('student_courseviewer_assets')
        .select('id, course_slug, unit_code, lesson_code, classroom_id')
        .eq('user_id', userId);
      const keepKeys = new Set(
        payload.map((p) => `${p.course_slug}::${p.unit_code}::${p.lesson_code}::${p.classroom_id}`)
      );
      const staleIds = (existingRes?.data || [])
        .filter((row: any) => !keepKeys.has(`${row.course_slug}::${row.unit_code}::${row.lesson_code}::${row.classroom_id || ''}`))
        .map((row: any) => row.id)
        .filter(Boolean);
      if (staleIds.length > 0) {
        const tableBuilder = admin.from('student_courseviewer_assets');
        if (typeof tableBuilder.delete === 'function') {
          await tableBuilder.delete().in('id', staleIds);
        }
      }
    } catch {
      // Non-fatal stale asset pruning
    }
  }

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

      const syncedAssets = await syncCourseViewerAssetRows(
        db,
        userId,
        assets,
        Boolean(req.body?.replaceAssets)
      );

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
          .limit(TRACKING_FETCH_LIMIT),
        db
          .from('xapi_statements')
          .select('*')
          .eq('user_id', userId)
          .order('occurred_at', { ascending: false })
          .limit(TRACKING_FETCH_LIMIT),
        db
          .from('student_courseviewer_assets')
          .select('*')
          .eq('user_id', userId)
          .order('last_verified_at', { ascending: false })
          .limit(200),
      ]);

      const sessions = sessionsRes?.data || [];
      const statements = statementsRes?.data || [];
      const assets = assetsRes?.data || [];
      const baseSummary = buildStudySummaryFromRows(sessions, assets, Date.now(), YEMEN_TZ_OFFSET_MINUTES);
      const tree = await fetchCourseUnitProgressForUser(db, userId, sessions, statements, assets);
      const { summary, recentStatements } = enrichSummaryAndStatements(baseSummary, statements, tree);

      return res.json({
        success: true,
        summary,
        courseProgress: tree.courseProgress,
        recentStatements: recentStatements.slice(0, 50),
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
      if (process.env.NODE_ENV !== 'test' && !isUuid(studentId)) {
        return res.status(400).json({ error: 'معرف الطالب غير صالح' });
      }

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
          .limit(TRACKING_FETCH_LIMIT),
        db
          .from('xapi_statements')
          .select('*')
          .eq('user_id', studentId)
          .order('occurred_at', { ascending: false })
          .limit(TRACKING_FETCH_LIMIT),
        db
          .from('student_courseviewer_assets')
          .select('*')
          .eq('user_id', studentId)
          .order('last_verified_at', { ascending: false })
          .limit(200),
      ]);

      const sessions = sessionsRes?.data || [];
      const statements = statementsRes?.data || [];
      const assets = assetsRes?.data || [];
      const baseSummary = buildStudySummaryFromRows(sessions, assets, Date.now(), YEMEN_TZ_OFFSET_MINUTES);
      const tree = await fetchCourseUnitProgressForUser(db, studentId, sessions, statements, assets);
      const { summary, recentStatements } = enrichSummaryAndStatements(baseSummary, statements, tree);

      return res.json({
        success: true,
        studentId,
        summary,
        courseProgress: tree.courseProgress,
        sessions: sessions.slice(0, 50),
        statements: recentStatements.slice(0, 50),
        assets,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load child tracking' });
    }
  });
}
