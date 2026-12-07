import { getIsOnlineNow } from '../../hooks/useNetworkStatus';
import type { StudentTrackingAgent } from './agent/StudentTrackingAgent';
import type { AssetSource, XApiVerb } from './types';

export const COURSEVIEWER_ASSET_EVENT = 'lms:courseviewer-asset-event';

export interface CourseViewerAssetEventDetail {
  activityType: string;
  action: string;
  subject?: string;
  unit?: string;
  lesson?: string;
  classroomId?: string;
  isOfflinePlaying?: boolean;
  assetSource?: AssetSource;
  sceneIndex?: number;
  pageNumber?: number;
  durationSeconds?: number;
  metadata?: Record<string, any>;
}

const TRUSTED_IFRAME_ORIGINS = [
  'https://courseviewer.lms-yemen.com',
  'https://lms-yemen.com',
];

function isTrustedCourseViewerOrigin(origin?: string): boolean {
  if (!origin) return false;
  if (TRUSTED_IFRAME_ORIGINS.includes(origin)) return true;
  return /^https:\/\/[a-z0-9-]+\.courseviewer\.pages\.dev$/i.test(origin);
}

export function emitCourseViewerAssetEvent(detail: CourseViewerAssetEventDetail): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    const evt =
      typeof CustomEvent !== 'undefined'
        ? new CustomEvent(COURSEVIEWER_ASSET_EVENT, { detail })
        : ({ type: COURSEVIEWER_ASSET_EVENT, detail } as any);
    window.dispatchEvent(evt);
  } catch {
    // Ignore in non-DOM mocks
  }
}

export function resolveActivityAssetSource(opts: {
  isOnline: boolean;
  isOfflinePlaying?: boolean;
  hasLocalCache?: boolean;
  isExternal?: boolean;
  isIframe?: boolean;
}): AssetSource {
  if (opts.isOfflinePlaying || (!opts.isOnline && opts.hasLocalCache)) {
    return 'courseviewer2_localdb';
  }
  if (opts.hasLocalCache && opts.isOnline) {
    return 'cache_storage';
  }
  if (opts.isIframe) return 'cloudflare_iframe';
  if (opts.isExternal) return 'external';
  return 'online_r2';
}

export function resolveVerbFromInteraction(
  action: string,
  detail?: Record<string, unknown>
): { verb: XApiVerb; completion?: boolean; success?: boolean; score?: number; maxScore?: number } {
  const score = typeof detail?.score === 'number' ? detail.score : undefined;
  const maxScore = typeof detail?.maxScore === 'number'
    ? detail.maxScore
    : score !== undefined
      ? 100
      : undefined;
  const explicitlyPassed = typeof detail?.passed === 'boolean'
    ? detail.passed
    : typeof detail?.success === 'boolean'
      ? detail.success
      : score !== undefined && maxScore && maxScore > 0
        ? (score / maxScore) >= 0.5
        : undefined;

  if (
    action === 'submit_quiz' ||
    action === 'exam_completed' ||
    action === 'quiz_scored' ||
    action.includes('score')
  ) {
    const verb: XApiVerb = explicitlyPassed === true
      ? 'passed'
      : explicitlyPassed === false
        ? 'failed'
        : 'scored';
    return {
      verb,
      completion: true,
      success: explicitlyPassed,
      score,
      maxScore,
    };
  }

  if (
    action === 'completed' ||
    action === 'classroom_completed' ||
    action === 'flashcard_completed' ||
    action === 'video_completed' ||
    action.includes('complete')
  ) {
    return { verb: 'completed', completion: true, success: true, score, maxScore };
  }

  if (
    action === 'scene_played' ||
    action === 'page_viewed' ||
    action === 'html_lesson_opened' ||
    action === 'flashcard_flipped'
  ) {
    return { verb: 'experienced', score, maxScore };
  }

  return { verb: 'interacted', score, maxScore };
}

const activeBridgeRefs = new WeakMap<
  StudentTrackingAgent,
  { count: number; cleanup: () => void }
>();

export function bindCourseViewer2TrackingBridge(agent: StudentTrackingAgent): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }

  const existing = activeBridgeRefs.get(agent);
  if (existing && existing.count > 0) {
    existing.count += 1;
    return () => {
      existing.count -= 1;
      if (existing.count <= 0) {
        existing.cleanup();
        activeBridgeRefs.delete(agent);
      }
    };
  }

  const handleAssetEvent = (evt: any) => {
    const detail = evt?.detail as CourseViewerAssetEventDetail | undefined;
    if (!detail || !detail.activityType) return;

    const online = getIsOnlineNow();
    const assetSource =
      detail.assetSource ||
      (detail.isOfflinePlaying ? 'courseviewer2_localdb' : online ? 'online_r2' : 'courseviewer2_localdb');

    const activityId = [
      detail.subject || 'course',
      detail.unit || 'u1',
      detail.lesson || 'l1',
      detail.activityType,
      detail.classroomId || '',
    ]
      .filter(Boolean)
      .join('/');

    const resolvedVerb = resolveVerbFromInteraction(detail.action, detail.metadata);
    void agent.recordXApiActivity({
      verb: resolvedVerb.verb,
      activityId,
      activityType: detail.activityType,
      courseSlug: detail.subject,
      unitCode: detail.unit,
      lessonCode: detail.lesson,
      assetSource,
      connectivityMode: online ? 'online' : 'offline',
      score: resolvedVerb.score,
      maxScore: resolvedVerb.maxScore,
      success: resolvedVerb.success,
      completion: resolvedVerb.completion,
      durationSeconds: detail.durationSeconds,
      metadata: {
        ...(detail.metadata || {}),
        action: detail.action,
        is_offline_playing: Boolean(detail.isOfflinePlaying),
        ...(detail.classroomId ? { classroom_id: detail.classroomId } : {}),
        ...(typeof detail.sceneIndex === 'number' ? { scene_index: detail.sceneIndex } : {}),
        ...(typeof detail.pageNumber === 'number' ? { page_number: detail.pageNumber } : {}),
      },
    });
  };

  const handleIframeMessage = (evt: MessageEvent) => {
    if (!isTrustedCourseViewerOrigin(evt?.origin)) return;
    const msg = evt?.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type !== 'COURSEVIEWER_EVENT' && msg.type !== 'OPENMAIC_EVENT') return;

    const online = getIsOnlineNow();
    const verb = (msg.verb as XApiVerb) || 'experienced';
    void agent.recordXApiActivity({
      verb,
      activityId: String(msg.activityId || `${msg.courseSlug || 'course'}/${msg.unitCode || 'u1'}/${msg.lessonCode || 'l1'}/classrooms`),
      activityType: msg.activityType || 'classrooms',
      courseSlug: msg.courseSlug,
      unitCode: msg.unitCode,
      lessonCode: msg.lessonCode,
      assetSource: msg.assetSource || 'cloudflare_iframe',
      connectivityMode: online ? 'online' : 'offline',
      durationSeconds: typeof msg.durationSeconds === 'number' ? msg.durationSeconds : undefined,
      score: typeof msg.score === 'number' ? msg.score : undefined,
      maxScore: typeof msg.maxScore === 'number' ? msg.maxScore : undefined,
      completion: msg.verb === 'completed' || Boolean(msg.completion),
      metadata: msg.metadata || {},
    });
  };

  window.addEventListener(COURSEVIEWER_ASSET_EVENT, handleAssetEvent as EventListener);
  window.addEventListener('message', handleIframeMessage);

  const cleanup = () => {
    window.removeEventListener(COURSEVIEWER_ASSET_EVENT, handleAssetEvent as EventListener);
    window.removeEventListener('message', handleIframeMessage);
  };
  const entry = { count: 1, cleanup };
  activeBridgeRefs.set(agent, entry);

  return () => {
    entry.count -= 1;
    if (entry.count <= 0) {
      cleanup();
      activeBridgeRefs.delete(agent);
    }
  };
}
