export type ConnectivityMode = 'online' | 'offline' | 'hybrid';

export type AssetSource =
  | 'online_r2'
  | 'courseviewer2_localdb'
  | 'cache_storage'
  | 'cloudflare_iframe'
  | 'local_bundle'
  | 'external';

export type TrackingPlatform = 'web' | 'mobile_android' | 'mobile_ios';

export type SessionStatus = 'active' | 'paused' | 'completed' | 'abandoned';

export type XApiVerb =
  | 'start'
  | 'end'
  | 'score'
  | 'store'
  | 'initialized'
  | 'experienced'
  | 'interacted'
  | 'progressed'
  | 'suspended'
  | 'resumed'
  | 'completed'
  | 'passed'
  | 'failed'
  | 'scored'
  | 'synced';

export interface XApiTrackingStatement {
  clientStatementId: string;
  sessionId?: string | null;
  verb: XApiVerb;
  verbIri: string;
  activityId: string;
  objectIri: string;
  activityType?: string;
  tenantId?: string | null;
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  connectivityMode: 'online' | 'offline';
  assetSource: AssetSource;
  queuedOffline: boolean;
  score?: number;
  maxScore?: number;
  success?: boolean;
  completion?: boolean;
  durationSeconds?: number;
  durationIso?: string;
  occurredAt: string;
  isPublic?: boolean;
  metadata: Record<string, any>;
  contextExtensions: Record<string, any>;
}

export interface StudySessionRecord {
  clientSessionId: string;
  userId?: string;
  tenantId?: string | null;
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  lessonId?: string;
  activityType: string;
  connectivityMode: ConnectivityMode;
  assetSource: AssetSource;
  platform: TrackingPlatform;
  status: SessionStatus;
  durationSeconds: number;
  activeSeconds: number;
  progressPercent: number;
  startedAt: string;
  lastHeartbeatAt: string;
  endedAt?: string;
  queuedOffline: boolean;
  metadata?: Record<string, any>;
}

export interface CourseViewerAssetSnapshot {
  courseSlug: string;
  unitCode: string;
  lessonCode: string;
  classroomId: string;
  title?: string;
  hasClassroom: boolean;
  hasPages: boolean;
  hasHtml: boolean;
  pagesCount: number;
  sizeBytes: number;
  isComplete: boolean;
  lastVerifiedAt: string;
}

export type OfflineQueueKind = 'xapi_statement' | 'study_session' | 'courseviewer_assets';

export interface OfflineTrackingQueueItem {
  clientId: string;
  kind: OfflineQueueKind;
  payload: Record<string, any>;
  connectivityMode: ConnectivityMode;
  assetSource: AssetSource;
  occurredAt: string;
  attempts?: number;
}

export interface UnitTrackingProgress {
  unitId?: string | null;
  unitCode: string;
  unitTitle: string;
  orderIndex: number;
  totalLessons: number;
  completedLessons: number;
  verifiedCompletedLessons: number;
  inProgressLessons: number;
  progressPercent: number;
  studyMinutes: number;
  onlineMinutes: number;
  offlineMinutes: number;
  sessionsCount: number;
  averageScore: number | null;
  offlineAssetsCount: number;
  lastActiveAt: string | null;
}

export interface CourseTrackingProgress {
  courseId?: string | null;
  courseSlug: string;
  courseTitle: string;
  subjectCode?: string | null;
  totalUnits: number;
  completedUnits: number;
  totalLessons: number;
  completedLessons: number;
  verifiedCompletedLessons: number;
  inProgressLessons: number;
  progressPercent: number;
  studyMinutes: number;
  onlineMinutes: number;
  offlineMinutes: number;
  sessionsCount: number;
  averageScore: number | null;
  offlineAssetsCount: number;
  lastActiveAt: string | null;
  units: UnitTrackingProgress[];
}

export interface StudentTrackingSummary {
  todayMinutes: number;
  weeklyMinutes: number;
  onlineSessionsCount: number;
  offlineSessionsCount: number;
  onlineMinutes: number;
  offlineMinutes: number;
  courseviewerAssetsCount: number;
  lastActiveAt: string | null;
  lastConnectivityMode?: ConnectivityMode;
  weeklySeries?: Array<{
    date: string;
    onlineMinutes: number;
    offlineMinutes: number;
  }>;
  assetsBreakdown?: {
    totalLessons: number;
    completeLessons: number;
    classroomCount: number;
    pagesCount: number;
    totalBytes: number;
  };
  recentSessions?: Array<{
    id?: string;
    clientSessionId?: string;
    courseSlug?: string;
    courseTitle?: string;
    unitCode?: string;
    unitTitle?: string;
    lessonCode?: string;
    activityType?: string;
    connectivityMode: ConnectivityMode;
    assetSource: AssetSource;
    activeSeconds: number;
    status: SessionStatus;
    startedAt: string;
    endedAt?: string;
  }>;
  courseProgress?: CourseTrackingProgress[];
}

export interface TrackingSyncResult {
  success: boolean;
  syncedCount: number;
  duplicateCount: number;
  failedCount: number;
  remainingPending: number;
  error?: string;
}
