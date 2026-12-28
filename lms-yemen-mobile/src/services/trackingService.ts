import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './apiClient';

const QUEUE_KEY = 'lms_mobile_xapi_queue_v1';
const SUMMARY_CACHE_KEY = 'lms_mobile_tracking_summary_v1';

export type ConnectivityMode = 'online' | 'offline' | 'hybrid';

export interface TrackingEventPayload {
  client_statement_id: string;
  verb: string;
  object_id: string;
  object_name?: string;
  course_slug?: string;
  unit_code?: string;
  lesson_code?: string;
  activity_type?: string;
  connectivity_mode: ConnectivityMode;
  asset_source: string;
  score_scaled?: number;
  duration_seconds?: number;
  occurred_at: string;
}

export interface TrackingUnitProgress {
  unitCode: string;
  title: string;
  percent: number;
  completedLessons: number;
  totalLessons: number;
}

export interface TrackingCourseProgress {
  courseSlug: string;
  title: string;
  percent: number;
  onlineMinutes?: number;
  offlineMinutes?: number;
  quizAverage?: number | null;
  units: TrackingUnitProgress[];
}

export interface TrackingSummary {
  overallMastery: number;
  streakDays: number;
  totalPoints: number;
  totalMinutes: number;
  onlineMinutes: number;
  offlineMinutes: number;
  badgesCount: number;
  weeklyMinutes: { day: string; value: number }[];
  courseProgress: TrackingCourseProgress[];
  source: 'live' | 'cache' | 'mock';
  lastUpdatedAt: string;
}

const DEFAULT_WEEK = [
  { day: 'السبت', value: 80 },
  { day: 'الأحد', value: 55 },
  { day: 'الاثنين', value: 90 },
  { day: 'الثلاثاء', value: 40 },
  { day: 'الأربعاء', value: 65 },
  { day: 'الخميس', value: 75 },
  { day: 'الجمعة', value: 30 },
];

export const MOCK_TRACKING_SUMMARY: TrackingSummary = {
  overallMastery: 70,
  streakDays: 12,
  totalPoints: 2450,
  totalMinutes: 315,
  onlineMinutes: 230,
  offlineMinutes: 85,
  badgesCount: 24,
  weeklyMinutes: DEFAULT_WEEK,
  courseProgress: [
    {
      courseSlug: 'phy10',
      title: 'الفيزياء — الصف العاشر',
      percent: 62,
      onlineMinutes: 140,
      offlineMinutes: 45,
      quizAverage: 84,
      units: [
        { unitCode: 'u1', title: 'الوحدة 1: القياس والوحدات', percent: 100, completedLessons: 3, totalLessons: 3 },
        { unitCode: 'u2', title: 'الوحدة 2: الحركة والسرعة', percent: 62, completedLessons: 2, totalLessons: 3 },
      ],
    },
    {
      courseSlug: 'math10',
      title: 'الرياضيات — الصف العاشر',
      percent: 38,
      onlineMinutes: 90,
      offlineMinutes: 40,
      quizAverage: 76,
      units: [
        { unitCode: 'u1', title: 'الوحدة 1: المجموعات والعلاقات', percent: 75, completedLessons: 3, totalLessons: 4 },
        { unitCode: 'u2', title: 'الوحدة 2: الدوال الحقيقية', percent: 0, completedLessons: 0, totalLessons: 4 },
      ],
    },
  ],
  source: 'mock',
  lastUpdatedAt: new Date().toISOString(),
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function getTrackingQueue(): Promise<TrackingEventPayload[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function recordXApiEvent(input: {
  verb: string;
  objectId: string;
  objectName?: string;
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  activityType?: string;
  assetSource?: string;
  connectivityMode?: ConnectivityMode;
  scoreScaled?: number;
  durationSeconds?: number;
}): Promise<{ queued: boolean; queueSize: number }> {
  const event: TrackingEventPayload = {
    client_statement_id: makeId('mob-stmt'),
    verb: input.verb,
    object_id: input.objectId,
    object_name: input.objectName,
    course_slug: input.courseSlug,
    unit_code: input.unitCode,
    lesson_code: input.lessonCode,
    activity_type: input.activityType,
    connectivity_mode: input.connectivityMode || 'online',
    asset_source: input.assetSource || 'lms-yemen-mobile',
    score_scaled: input.scoreScaled,
    duration_seconds: input.durationSeconds,
    occurred_at: new Date().toISOString(),
  };

  const queue = await getTrackingQueue();
  queue.push(event);
  const trimmed = queue.slice(-200);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(trimmed)).catch(() => {});

  // Best-effort non-blocking flush
  flushTrackingQueue().catch(() => {});
  return { queued: true, queueSize: trimmed.length };
}

export async function flushTrackingQueue(): Promise<{ flushed: number; remaining: number; ok: boolean }> {
  const queue = await getTrackingQueue();
  if (queue.length === 0) return { flushed: 0, remaining: 0, ok: true };

  const res = await apiRequest('/api/tracking/sync', {
    method: 'POST',
    body: {
      statements: queue.map((q) => ({
        client_statement_id: q.client_statement_id,
        verb: q.verb,
        object_id: q.object_id,
        object_name: q.object_name,
        course_slug: q.course_slug,
        unit_code: q.unit_code,
        lesson_code: q.lesson_code,
        activity_type: q.activity_type,
        connectivity_mode: q.connectivity_mode,
        asset_source: q.asset_source,
        score_scaled: q.score_scaled,
        duration_seconds: q.duration_seconds,
        occurred_at: q.occurred_at,
      })),
    },
  });

  if (res.ok) {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify([])).catch(() => {});
    return { flushed: queue.length, remaining: 0, ok: true };
  }

  return { flushed: 0, remaining: queue.length, ok: false };
}

export async function fetchTrackingSummary(isDemo: boolean): Promise<TrackingSummary> {
  if (isDemo) return MOCK_TRACKING_SUMMARY;

  const res = await apiRequest<any>('/api/tracking/summary', { method: 'GET' });
  if (res.ok && res.data?.summary) {
    const s = res.data.summary;
    const rawCourses: any[] = Array.isArray(res.data.courseProgress) ? res.data.courseProgress : [];
    const mappedCourses: TrackingCourseProgress[] = rawCourses.map((c) => ({
      courseSlug: String(c.courseSlug || c.slug || c.course_id || 'course'),
      title: String(c.courseTitle || c.title || c.name || 'مقرر دراسي'),
      percent: Number(c.percentage ?? c.percent ?? c.progress ?? 0),
      onlineMinutes: Number(c.onlineMinutes ?? 0),
      offlineMinutes: Number(c.offlineMinutes ?? 0),
      quizAverage: c.quizAverage !== undefined ? Number(c.quizAverage) : null,
      units: Array.isArray(c.units)
        ? c.units.map((u: any) => ({
            unitCode: String(u.unitCode || u.code || 'u1'),
            title: String(u.unitTitle || u.title || u.name || 'وحدة'),
            percent: Number(u.percentage ?? u.percent ?? u.progress ?? 0),
            completedLessons: Number(u.completedLessons ?? u.completed ?? 0),
            totalLessons: Number(u.totalLessons ?? u.total ?? 0),
          }))
        : [],
    }));

    const overall =
      mappedCourses.length > 0
        ? Math.round(mappedCourses.reduce((acc, c) => acc + c.percent, 0) / mappedCourses.length)
        : Number(s.averageScore ?? s.completionRate ?? 0);

    const result: TrackingSummary = {
      overallMastery: Math.max(0, Math.min(100, overall)),
      streakDays: Number(s.streakDays ?? s.currentStreak ?? 0),
      totalPoints: Number(s.totalXp ?? s.points ?? 0),
      totalMinutes: Number(s.totalMinutes ?? 0),
      onlineMinutes: Number(s.onlineMinutes ?? 0),
      offlineMinutes: Number(s.offlineMinutes ?? 0),
      badgesCount: Number(s.completedLessonsCount ?? s.badgesCount ?? 0),
      weeklyMinutes: DEFAULT_WEEK,
      courseProgress: mappedCourses,
      source: 'live',
      lastUpdatedAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(SUMMARY_CACHE_KEY, JSON.stringify(result)).catch(() => {});
    return result;
  }

  try {
    const cached = await AsyncStorage.getItem(SUMMARY_CACHE_KEY);
    if (cached) return { ...(JSON.parse(cached) as TrackingSummary), source: 'cache' };
  } catch {}

  return MOCK_TRACKING_SUMMARY;
}
