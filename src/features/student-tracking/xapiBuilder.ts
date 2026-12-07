import type { AssetSource, XApiTrackingStatement, XApiVerb } from './types';

export const XAPI_VERB_IRIS: Record<XApiVerb, string> = {
  start: 'http://adlnet.gov/expapi/verbs/initialized',
  end: 'http://adlnet.gov/expapi/verbs/completed',
  score: 'http://adlnet.gov/expapi/verbs/scored',
  store: 'http://adlnet.gov/expapi/verbs/interacted',
  initialized: 'http://adlnet.gov/expapi/verbs/initialized',
  experienced: 'http://adlnet.gov/expapi/verbs/experienced',
  interacted: 'http://adlnet.gov/expapi/verbs/interacted',
  progressed: 'http://adlnet.gov/expapi/verbs/progressed',
  suspended: 'http://adlnet.gov/expapi/verbs/suspended',
  resumed: 'http://adlnet.gov/expapi/verbs/resumed',
  completed: 'http://adlnet.gov/expapi/verbs/completed',
  passed: 'http://adlnet.gov/expapi/verbs/passed',
  failed: 'http://adlnet.gov/expapi/verbs/failed',
  scored: 'http://adlnet.gov/expapi/verbs/scored',
  synced: 'https://lms-yemen.com/xapi/verbs/synced',
};

export interface BuildXApiInput {
  clientStatementId?: string;
  sessionId?: string | null;
  verb: XApiVerb;
  activityId: string;
  activityType?: string;
  tenantId?: string | null;
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  connectivityMode?: 'online' | 'offline';
  assetSource?: AssetSource;
  score?: number;
  maxScore?: number;
  success?: boolean;
  completion?: boolean;
  durationSeconds?: number;
  occurredAt?: string;
  isPublic?: boolean;
  metadata?: Record<string, any>;
}

export function createClientTrackingId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function formatIsoDuration(seconds?: number): string | undefined {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return undefined;
  return `PT${Math.round(seconds)}S`;
}

export function buildXApiObjectIri(
  activityId: string,
  courseSlug?: string,
  unitCode?: string,
  lessonCode?: string
): string {
  const cleanId = String(activityId || 'activity')
    .trim()
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const parts = [courseSlug, unitCode, lessonCode]
    .filter(Boolean)
    .map((p) => encodeURIComponent(String(p).trim()));
  const prefix = parts.join('/');
  const pathPart =
    prefix && !cleanId.startsWith(`${prefix}/`) && cleanId !== prefix
      ? `${prefix}/${cleanId}`
      : cleanId;
  return `https://lms-yemen.com/xapi/activities/${pathPart}`;
}

export function buildXApiStatement(input: BuildXApiInput): XApiTrackingStatement {
  const connectivityMode: 'online' | 'offline' = input.connectivityMode === 'offline' ? 'offline' : 'online';
  const assetSource: AssetSource = input.assetSource || (connectivityMode === 'offline' ? 'courseviewer2_localdb' : 'online_r2');
  const occurredAt = input.occurredAt || new Date().toISOString();
  const durationIso = formatIsoDuration(input.durationSeconds);

  const contextExtensions: Record<string, any> = {
    'https://lms-yemen.com/xapi/ext/connectivity_mode': connectivityMode,
    'https://lms-yemen.com/xapi/ext/asset_source': assetSource,
    'https://lms-yemen.com/xapi/ext/occurred_at': occurredAt,
  };
  if (input.courseSlug) contextExtensions['https://lms-yemen.com/xapi/ext/course_slug'] = input.courseSlug;
  if (input.unitCode) contextExtensions['https://lms-yemen.com/xapi/ext/unit_code'] = input.unitCode;
  if (input.lessonCode) contextExtensions['https://lms-yemen.com/xapi/ext/lesson_code'] = input.lessonCode;
  if (input.sessionId) contextExtensions['https://lms-yemen.com/xapi/ext/session_id'] = input.sessionId;

  return {
    clientStatementId: input.clientStatementId || createClientTrackingId('xapi'),
    sessionId: input.sessionId ?? null,
    verb: input.verb,
    verbIri: XAPI_VERB_IRIS[input.verb] || XAPI_VERB_IRIS.interacted,
    activityId: input.activityId,
    objectIri: buildXApiObjectIri(input.activityId, input.courseSlug, input.unitCode, input.lessonCode),
    activityType: input.activityType,
    tenantId: input.tenantId ?? null,
    courseSlug: input.courseSlug,
    unitCode: input.unitCode,
    lessonCode: input.lessonCode,
    connectivityMode,
    assetSource,
    queuedOffline: connectivityMode === 'offline',
    score: input.score,
    maxScore: input.maxScore,
    success: input.success,
    completion: input.completion,
    durationSeconds: input.durationSeconds,
    durationIso,
    occurredAt,
    isPublic: Boolean(input.isPublic),
    metadata: {
      ...(input.metadata || {}),
      connectivity_mode: connectivityMode,
      asset_source: assetSource,
      ...(input.courseSlug ? { course_slug: input.courseSlug } : {}),
      ...(input.unitCode ? { unit_code: input.unitCode } : {}),
      ...(input.lessonCode ? { lesson_code: input.lessonCode } : {}),
    },
    contextExtensions,
  };
}
