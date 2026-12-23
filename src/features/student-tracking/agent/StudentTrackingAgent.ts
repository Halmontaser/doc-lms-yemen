import { isFeatureEnabled, subscribeToFeatureChanges } from '../../core/featureManager';
import { FEATURES_UPDATED_EVENT } from '../../core/featureController';
import { getIsOnlineNow } from '../../../hooks/useNetworkStatus';
import { toApiUrl } from '../../../lib/apiConfig';
import { getMobilePlatform, isMobileApp, queueNativeOfflineAction } from '../../../lib/mobileBridge';
import { COURSEVIEWER_ASSETS_CHANGED_EVENT, listCvLocalLessons } from '../../../lib/courseviewerStorage';
import { supabase } from '../../../lib/supabase';
import { buildXApiStatement, createClientTrackingId } from '../xapiBuilder';
import {
  clearLocalTrackingSummary,
  enqueueTrackingItem,
  enqueueTrackingItemSync,
  getLocalTrackingSummary,
  getPendingTrackingCount,
  getPendingTrackingCountSync,
  getQueuedTrackingItems,
  removeQueuedTrackingItems,
  saveLocalTrackingSummary,
  TRACKING_QUEUE_UPDATED_EVENT,
} from '../trackingQueueStorage';
import type {
  AssetSource,
  ConnectivityMode,
  CourseViewerAssetSnapshot,
  StudentTrackingSummary,
  StudySessionRecord,
  TrackingPlatform,
  TrackingSyncResult,
  XApiVerb,
} from '../types';

export interface SessionStartContext {
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  lessonId?: string;
  lessonTitle?: string;
  subjectName?: string;
  activityType?: string;
  assetSource?: AssetSource;
  tenantId?: string | null;
  metadata?: Record<string, any>;
}

export interface ActivityXApiInput {
  verb: XApiVerb;
  activityId: string;
  activityType?: string;
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  assetSource?: AssetSource;
  connectivityMode?: 'online' | 'offline';
  score?: number;
  maxScore?: number;
  success?: boolean;
  completion?: boolean;
  durationSeconds?: number;
  metadata?: Record<string, any>;
}

export interface ActiveSessionHandle {
  clientSessionId: string;
  connectivityMode: ConnectivityMode;
  assetSource: AssetSource;
  startedAt: string;
}

export interface TrackingAgentSnapshot {
  isEnabled: boolean;
  isOnline: boolean;
  activeSession: StudySessionRecord | null;
  pendingSyncCount: number;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  summary: StudentTrackingSummary | null;
  recentStatements: any[];
}

export interface StudentTrackingAgentOptions {
  getAccessToken?: () => Promise<string | null>;
  getUserId?: () => string | null;
  fetcher?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  heartbeatIntervalMs?: number;
  idleTimeoutMs?: number;
}

const DEFAULT_SUMMARY: StudentTrackingSummary = {
  todayMinutes: 0,
  weeklyMinutes: 0,
  onlineSessionsCount: 0,
  offlineSessionsCount: 0,
  onlineMinutes: 0,
  offlineMinutes: 0,
  courseviewerAssetsCount: 0,
  lastActiveAt: null,
};

export class StudentTrackingAgent {
  private activeSession: StudySessionRecord | null = null;
  private lastTickMs: number = Date.now();
  private lastUserInteractionMs: number = Date.now();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private isSyncing = false;
  private lastSyncedAt: string | null = null;
  private pendingSyncCount = 0;
  private cachedSummary: StudentTrackingSummary | null = null;
  private cachedRecentStatements: any[] = [];
  private listeners = new Set<(snapshot: TrackingAgentSnapshot) => void>();
  private initializedListeners = false;
  private cleanupBrowserListeners: (() => void) | null = null;
  private hydratedUserId: string | null = null;
  private cachedAccessToken: string | null = null;
  private assetSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private lifecycleChain: Promise<void> = Promise.resolve();

  private enqueueLifecycleOp<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.lifecycleChain.then(fn, fn);
    this.lifecycleChain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  private readonly getAccessToken: () => Promise<string | null>;
  private readonly getUserId: () => string | null;
  private readonly fetcher: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  private readonly heartbeatIntervalMs: number;
  private readonly idleTimeoutMs: number;

  constructor(options: StudentTrackingAgentOptions = {}) {
    this.getAccessToken =
      options.getAccessToken ||
      (async () => {
        try {
          const { data } = await supabase.auth.getSession();
          return data?.session?.access_token || null;
        } catch {
          return null;
        }
      });

    this.getUserId =
      options.getUserId ||
      (() => {
        try {
          if (typeof window !== 'undefined' && (window as any).__LMS_USER_ID__) {
            return String((window as any).__LMS_USER_ID__);
          }
        } catch {}
        return null;
      });

    this.fetcher =
      options.fetcher ||
      ((input, init) => fetch(input, init));

    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? 30_000;
    this.idleTimeoutMs = options.idleTimeoutMs ?? 5 * 60_000;
    this.bindBrowserEvents();
    void this.refreshPendingCount();
  }

  private bindBrowserEvents(): void {
    if (this.initializedListeners || typeof window === 'undefined') return;
    this.initializedListeners = true;

    const onOnline = () => {
      this.emitChange();
      void this.syncOfflineQueue();
    };
    const onOffline = () => {
      if (this.activeSession && this.activeSession.connectivityMode === 'online') {
        this.activeSession.connectivityMode = 'hybrid';
      }
      this.emitChange();
    };
    const onUserInteraction = () => {
      const now = Date.now();
      const isPausedVisible =
        this.activeSession &&
        this.activeSession.status === 'paused' &&
        (typeof document === 'undefined' || document.visibilityState !== 'hidden');
      if (!isPausedVisible && now - this.lastUserInteractionMs < 1000) return;
      this.lastUserInteractionMs = now;
      if (isPausedVisible && this.activeSession) {
        this.lastTickMs = now;
        this.activeSession.status = 'active';
        this.activeSession.endedAt = undefined;
        this.startHeartbeatLoop();
        this.emitChange();
      }
    };
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        this.stopHeartbeatLoop();
        if (this.activeSession) {
          void this.heartbeat({ status: 'paused' });
        }
      } else {
        const now = Date.now();
        this.lastTickMs = now;
        this.lastUserInteractionMs = now;
        if (this.activeSession) {
          this.activeSession.status = 'active';
          this.activeSession.endedAt = undefined;
          this.startHeartbeatLoop();
        }
      }
    };
    const onPageHide = () => {
      this.flushActiveSessionOnPageHide();
    };
    const onAssetsChanged = () => {
      if (!this.isEnabled()) return;
      if (this.assetSyncTimer) clearTimeout(this.assetSyncTimer);
      this.assetSyncTimer = setTimeout(() => {
        void this.syncCourseViewerAssets();
      }, 400);
    };

    const onQueueUpdated = () => {
      void this.refreshPendingCount();
    };
    const onFeaturesUpdated = () => this.emitChange();

    window.addEventListener?.('online', onOnline);
    window.addEventListener?.('offline', onOffline);
    window.addEventListener?.('lms:connectivity-change', onOnline as EventListener);
    window.addEventListener?.('pagehide', onPageHide);
    window.addEventListener?.('beforeunload', onPageHide);
    window.addEventListener?.('pointerdown', onUserInteraction, { passive: true } as any);
    window.addEventListener?.('keydown', onUserInteraction, { passive: true } as any);
    window.addEventListener?.('touchstart', onUserInteraction, { passive: true } as any);
    window.addEventListener?.('scroll', onUserInteraction, { passive: true } as any);
    window.addEventListener?.(COURSEVIEWER_ASSETS_CHANGED_EVENT, onAssetsChanged as EventListener);
    window.addEventListener?.(TRACKING_QUEUE_UPDATED_EVENT, onQueueUpdated as EventListener);
    window.addEventListener?.(FEATURES_UPDATED_EVENT, onFeaturesUpdated);
    if (typeof document !== 'undefined') {
      document.addEventListener?.('visibilitychange', onVisibility);
      document.addEventListener?.('freeze', onPageHide);
    }

    const unsubFeature = subscribeToFeatureChanges((featureId) => {
      if (featureId === 'student-tracking') {
        this.emitChange();
      }
    });

    this.cleanupBrowserListeners = () => {
      window.removeEventListener?.('online', onOnline);
      window.removeEventListener?.('offline', onOffline);
      window.removeEventListener?.('lms:connectivity-change', onOnline as EventListener);
      window.removeEventListener?.('pagehide', onPageHide);
      window.removeEventListener?.('beforeunload', onPageHide);
      window.removeEventListener?.('pointerdown', onUserInteraction as EventListener);
      window.removeEventListener?.('keydown', onUserInteraction as EventListener);
      window.removeEventListener?.('touchstart', onUserInteraction as EventListener);
      window.removeEventListener?.('scroll', onUserInteraction as EventListener);
      window.removeEventListener?.(COURSEVIEWER_ASSETS_CHANGED_EVENT, onAssetsChanged as EventListener);
      window.removeEventListener?.(TRACKING_QUEUE_UPDATED_EVENT, onQueueUpdated as EventListener);
      window.removeEventListener?.(FEATURES_UPDATED_EVENT, onFeaturesUpdated);
      if (typeof document !== 'undefined') {
        document.removeEventListener?.('visibilitychange', onVisibility);
        document.removeEventListener?.('freeze', onPageHide);
      }
      unsubFeature();
    };
  }

  public destroy(): void {
    this.stopHeartbeatLoop();
    if (this.assetSyncTimer) {
      clearTimeout(this.assetSyncTimer);
      this.assetSyncTimer = null;
    }
    this.cleanupBrowserListeners?.();
    this.cleanupBrowserListeners = null;
    this.initializedListeners = false;
  }

  private detectPlatform(): TrackingPlatform {
    if (!isMobileApp()) return 'web';
    const plat = getMobilePlatform();
    return plat === 'ios' ? 'mobile_ios' : 'mobile_android';
  }

  private async resolveUserId(): Promise<string | null> {
    if (this.hydratedUserId) return this.hydratedUserId;
    const syncId = this.getUserId();
    if (syncId) return syncId;
    try {
      const { data } = await supabase.auth.getUser();
      return data?.user?.id || null;
    } catch {
      return null;
    }
  }

  public hydrateUser(userId: string | null): void {
    const prevUserId = this.hydratedUserId;
    if (!userId && this.activeSession) {
      void this.endSession({ completed: false });
    } else if (!userId) {
      this.stopHeartbeatLoop();
    }
    if (prevUserId !== userId) {
      this.cachedSummary = null;
      this.cachedRecentStatements = [];
      if (!userId) {
        this.cachedAccessToken = null;
        if (prevUserId) {
          clearLocalTrackingSummary(prevUserId);
        }
      }
    }
    this.hydratedUserId = userId;
    if (typeof window !== 'undefined') {
      try {
        (window as any).__LMS_USER_ID__ = userId;
      } catch {}
    }
    if (userId) {
      const local = getLocalTrackingSummary(userId);
      if (local && !this.cachedSummary) {
        this.cachedSummary = local;
      }
      void this.resolveAccessToken();
      if (getIsOnlineNow() && this.isEnabled()) {
        void this.syncOfflineQueue();
        void this.syncCourseViewerAssets();
      }
    }
    this.emitChange();
  }

  /**
   * Crash-safe synchronous flush used on browser `pagehide` / WebView close:
   * writes final session & suspended xAPI statement to localStorage immediately
   * so re-opening or reconnect can sync even if async IndexedDB/fetch is cancelled.
   */
  public flushActiveSessionOnPageHide(): void {
    if (!this.isEnabled() || !this.activeSession) return;
    this.stopHeartbeatLoop();

    const nowMs = Date.now();
    const elapsedSec = Math.max(0, Math.round((nowMs - this.lastTickMs) / 1000));
    this.lastTickMs = nowMs;

    const session = { ...this.activeSession };
    session.durationSeconds += elapsedSec;
    session.activeSeconds += elapsedSec;
    if (elapsedSec > 0) {
      this.updateOptimisticSummary(session, elapsedSec);
    }
    session.status = 'paused';
    session.endedAt = new Date(nowMs).toISOString();
    session.lastHeartbeatAt = session.endedAt;

    const online = getIsOnlineNow();
    if (!online && session.connectivityMode === 'online') {
      session.connectivityMode = 'hybrid';
    }
    session.queuedOffline = true;

    enqueueTrackingItemSync({
      clientId: session.clientSessionId,
      kind: 'study_session',
      payload: session,
      connectivityMode: session.connectivityMode,
      assetSource: session.assetSource,
      occurredAt: session.startedAt,
    });

    const suspendStmt = buildXApiStatement({
      verb: 'suspended',
      activityId: `${session.courseSlug || 'course'}/${session.unitCode || 'u1'}/${session.lessonCode || 'l1'}/${session.activityType || 'lesson'}`,
      activityType: session.activityType,
      sessionId: session.clientSessionId,
      courseSlug: session.courseSlug,
      unitCode: session.unitCode,
      lessonCode: session.lessonCode,
      assetSource: session.assetSource,
      connectivityMode: online ? 'online' : 'offline',
      durationSeconds: session.activeSeconds,
      metadata: session.metadata,
    });

    enqueueTrackingItemSync({
      clientId: suspendStmt.clientStatementId,
      kind: 'xapi_statement',
      payload: { ...suspendStmt, queuedOffline: true },
      connectivityMode: online ? 'online' : 'offline',
      assetSource: session.assetSource,
      occurredAt: suspendStmt.occurredAt,
    });

    this.activeSession = null;
    this.pendingSyncCount = getPendingTrackingCountSync();
    this.emitChange();

    if (online) {
      const payload = {
        sessions: [session],
        statements: [suspendStmt],
        assets: [],
      };
      const syncPromise = this.cachedAccessToken
        ? this.fetcher(toApiUrl('/api/tracking/sync'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${this.cachedAccessToken}`,
            },
            body: JSON.stringify(payload),
            keepalive: true,
          }).then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res;
          })
        : this.postJson('/api/tracking/sync', payload);

      void syncPromise
        .then(() =>
          removeQueuedTrackingItems([session.clientSessionId, suspendStmt.clientStatementId])
        )
        .then(() => this.refreshPendingCount())
        .catch(() => {});
    }
  }

  private async resolveAccessToken(): Promise<string | null> {
    try {
      const token = await this.getAccessToken();
      if (token) this.cachedAccessToken = token;
      return token;
    } catch {
      return this.cachedAccessToken;
    }
  }

  private async postJson(path: string, body: Record<string, any>): Promise<any> {
    const token = await this.resolveAccessToken();
    if (!token) throw new Error('No access token');

    const res = await this.fetcher(toApiUrl(path), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      keepalive: true,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const ct = res.headers.get('content-type') || '';
    return ct.includes('application/json') ? res.json() : { success: true };
  }

  private async refreshPendingCount(): Promise<number> {
    this.pendingSyncCount = await getPendingTrackingCount();
    this.emitChange();
    return this.pendingSyncCount;
  }

  private updateOptimisticSummary(session: StudySessionRecord, deltaSeconds: number): void {
    const userId = session.userId || this.getUserId() || 'local';
    const base = this.cachedSummary || getLocalTrackingSummary(userId) || { ...DEFAULT_SUMMARY };
    const deltaMinutes = deltaSeconds / 60;
    const isOff = session.connectivityMode === 'offline';

    const next: StudentTrackingSummary = {
      ...base,
      todayMinutes: Math.max(0, Math.round((base.todayMinutes || 0) + deltaMinutes)),
      weeklyMinutes: Math.max(0, Math.round((base.weeklyMinutes || 0) + deltaMinutes)),
      onlineMinutes: isOff ? base.onlineMinutes : Math.max(0, Math.round((base.onlineMinutes || 0) + deltaMinutes)),
      offlineMinutes: isOff ? Math.max(0, Math.round((base.offlineMinutes || 0) + deltaMinutes)) : base.offlineMinutes,
      lastActiveAt: new Date().toISOString(),
      lastConnectivityMode: session.connectivityMode,
    };

    this.cachedSummary = next;
    saveLocalTrackingSummary(userId, next);
  }

  public isEnabled(): boolean {
    return isFeatureEnabled('student-tracking');
  }

  public getStatusSnapshot(): TrackingAgentSnapshot {
    return {
      isEnabled: this.isEnabled(),
      isOnline: getIsOnlineNow(),
      activeSession: this.activeSession ? { ...this.activeSession } : null,
      pendingSyncCount: this.pendingSyncCount,
      isSyncing: this.isSyncing,
      lastSyncedAt: this.lastSyncedAt,
      summary: this.cachedSummary,
      recentStatements: this.cachedRecentStatements,
    };
  }

  public subscribe(listener: (snapshot: TrackingAgentSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStatusSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange(): void {
    const snap = this.getStatusSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {}
    });
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        window.dispatchEvent(new CustomEvent('lms:tracking-updated', { detail: snap }));
      } catch {}
    }
  }

  public startSession(ctx: SessionStartContext): Promise<ActiveSessionHandle | null> {
    return this.enqueueLifecycleOp(() => this.startSessionInternal(ctx));
  }

  private async startSessionInternal(ctx: SessionStartContext): Promise<ActiveSessionHandle | null> {
    if (!this.isEnabled()) return null;

    if (this.activeSession) {
      await this.endSessionInternal({ completed: false });
    }

    const online = getIsOnlineNow();
    const connectivityMode: ConnectivityMode = online ? 'online' : 'offline';
    const assetSource: AssetSource = ctx.assetSource || (online ? 'online_r2' : 'courseviewer2_localdb');
    const nowIso = new Date().toISOString();
    const userId = await this.resolveUserId();

    const session: StudySessionRecord = {
      clientSessionId: createClientTrackingId('sess'),
      userId: userId || undefined,
      tenantId: ctx.tenantId ?? null,
      courseSlug: ctx.courseSlug,
      unitCode: ctx.unitCode,
      lessonCode: ctx.lessonCode,
      lessonId: ctx.lessonId,
      activityType: ctx.activityType || 'lesson',
      connectivityMode,
      assetSource,
      platform: this.detectPlatform(),
      status: 'active',
      durationSeconds: 0,
      activeSeconds: 0,
      progressPercent: 0,
      startedAt: nowIso,
      lastHeartbeatAt: nowIso,
      queuedOffline: !online,
      metadata: {
        ...(ctx.metadata || {}),
        ...(ctx.lessonTitle ? { lesson_title: ctx.lessonTitle } : {}),
        ...(ctx.subjectName ? { subject_name: ctx.subjectName } : {}),
      },
    };

    this.activeSession = session;
    const nowTick = Date.now();
    this.lastTickMs = nowTick;
    this.lastUserInteractionMs = nowTick;
    this.startHeartbeatLoop();

    const userKey = userId || 'local';
    const base = this.cachedSummary || getLocalTrackingSummary(userKey) || { ...DEFAULT_SUMMARY };
    this.cachedSummary = {
      ...base,
      onlineSessionsCount: online ? base.onlineSessionsCount + 1 : base.onlineSessionsCount,
      offlineSessionsCount: !online ? base.offlineSessionsCount + 1 : base.offlineSessionsCount,
      lastActiveAt: nowIso,
      lastConnectivityMode: connectivityMode,
    };
    saveLocalTrackingSummary(userKey, this.cachedSummary);

    if (online) {
      try {
        await this.postJson('/api/tracking/session', session);
      } catch {
        session.queuedOffline = true;
        await this.queueSessionOffline(session);
      }
    } else {
      await this.queueSessionOffline(session);
    }

    await this.recordXApiActivity({
      verb: 'initialized',
      activityId: `${ctx.courseSlug || 'course'}/${ctx.unitCode || 'u1'}/${ctx.lessonCode || 'l1'}/${ctx.activityType || 'lesson'}`,
      activityType: ctx.activityType || 'lesson',
      courseSlug: ctx.courseSlug,
      unitCode: ctx.unitCode,
      lessonCode: ctx.lessonCode,
      assetSource,
      connectivityMode: online ? 'online' : 'offline',
      metadata: session.metadata,
    });

    this.emitChange();
    return {
      clientSessionId: session.clientSessionId,
      connectivityMode: session.connectivityMode,
      assetSource: session.assetSource,
      startedAt: session.startedAt,
    };
  }

  private startHeartbeatLoop(): void {
    this.stopHeartbeatLoop();
    if (this.heartbeatIntervalMs <= 0) return;
    this.heartbeatTimer = setInterval(() => {
      void this.heartbeat();
    }, this.heartbeatIntervalMs);
    if (typeof (this.heartbeatTimer as any)?.unref === 'function') {
      (this.heartbeatTimer as any).unref();
    }
  }

  private stopHeartbeatLoop(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  public heartbeat(
    extra: { progressPercent?: number; assetSource?: AssetSource; status?: 'active' | 'paused' } = {}
  ): Promise<void> {
    return this.enqueueLifecycleOp(() => this.heartbeatInternal(extra));
  }

  private async heartbeatInternal(
    extra: { progressPercent?: number; assetSource?: AssetSource; status?: 'active' | 'paused' } = {}
  ): Promise<void> {
    if (!this.isEnabled() || !this.activeSession) return;

    const nowMs = Date.now();
    const isVisible = typeof document === 'undefined' || document.visibilityState !== 'hidden';
    const isIdle = this.idleTimeoutMs > 0 && nowMs - this.lastUserInteractionMs > this.idleTimeoutMs;
    const elapsedSec = Math.max(0, Math.round((nowMs - this.lastTickMs) / 1000));
    this.lastTickMs = nowMs;

    this.activeSession.durationSeconds += elapsedSec;
    if (isVisible && !isIdle) {
      this.activeSession.activeSeconds += elapsedSec;
      this.updateOptimisticSummary(this.activeSession, elapsedSec);
    }
    this.activeSession.lastHeartbeatAt = new Date(nowMs).toISOString();
    if (extra.status) {
      this.activeSession.status = extra.status;
      if (extra.status === 'paused') {
        this.activeSession.endedAt = this.activeSession.lastHeartbeatAt;
      }
    } else if (isIdle) {
      this.activeSession.status = 'paused';
      this.activeSession.endedAt = this.activeSession.lastHeartbeatAt;
      this.stopHeartbeatLoop();
    }
    if (typeof extra.progressPercent === 'number') {
      this.activeSession.progressPercent = extra.progressPercent;
    }
    if (extra.assetSource) {
      this.activeSession.assetSource = extra.assetSource;
    }

    const online = getIsOnlineNow();
    if (!online && this.activeSession.connectivityMode === 'online') {
      this.activeSession.connectivityMode = 'hybrid';
    }

    if (online) {
      try {
        await this.postJson('/api/tracking/session', this.activeSession);
      } catch {
        await this.queueSessionOffline(this.activeSession);
      }
    } else {
      await this.queueSessionOffline(this.activeSession);
    }

    this.emitChange();
  }

  public async recordXApiActivity(input: ActivityXApiInput): Promise<void> {
    if (!this.isEnabled()) return;

    const online = input.connectivityMode ? input.connectivityMode === 'online' : getIsOnlineNow();
    const connectivityMode: 'online' | 'offline' = online ? 'online' : 'offline';
    const assetSource =
      input.assetSource ||
      this.activeSession?.assetSource ||
      (online ? 'online_r2' : 'courseviewer2_localdb');

    const statement = buildXApiStatement({
      ...input,
      sessionId: this.activeSession?.clientSessionId ?? null,
      connectivityMode,
      assetSource,
      courseSlug: input.courseSlug || this.activeSession?.courseSlug,
      unitCode: input.unitCode || this.activeSession?.unitCode,
      lessonCode: input.lessonCode || this.activeSession?.lessonCode,
    });

    if (online) {
      try {
        await this.postJson('/api/tracking/events', { statements: [statement] });
        return;
      } catch {
        // Fallback to offline queue
      }
    }

    await enqueueTrackingItem({
      clientId: statement.clientStatementId,
      kind: 'xapi_statement',
      payload: { ...statement, connectivityMode: 'offline', queuedOffline: true },
      connectivityMode: 'offline',
      assetSource,
      occurredAt: statement.occurredAt,
    });

    if (isMobileApp()) {
      queueNativeOfflineAction('LESSON_PROGRESS', {
        studentId: this.activeSession?.userId || this.getUserId(),
        lessonId: this.activeSession?.lessonId || statement.lessonCode,
        activityId: statement.activityId,
        completed: Boolean(statement.completion),
        progressPercent: statement.completion ? 100 : 50,
        score: statement.score,
      });
    }

    await this.refreshPendingCount();
  }

  public endSession(opts: { completed?: boolean; progressPercent?: number } = {}): Promise<void> {
    return this.enqueueLifecycleOp(() => this.endSessionInternal(opts));
  }

  private async endSessionInternal(opts: { completed?: boolean; progressPercent?: number } = {}): Promise<void> {
    if (!this.activeSession) return;
    this.stopHeartbeatLoop();

    const nowMs = Date.now();
    const elapsedSec = Math.max(0, Math.round((nowMs - this.lastTickMs) / 1000));
    this.lastTickMs = nowMs;

    const session = this.activeSession;
    session.durationSeconds += elapsedSec;
    session.activeSeconds += elapsedSec;
    if (elapsedSec > 0) {
      this.updateOptimisticSummary(session, elapsedSec);
    }
    session.status = opts.completed ? 'completed' : 'paused';
    if (typeof opts.progressPercent === 'number') {
      session.progressPercent = opts.progressPercent;
    }
    session.endedAt = new Date(nowMs).toISOString();
    session.lastHeartbeatAt = session.endedAt;

    const online = getIsOnlineNow();
    if (!online && session.connectivityMode === 'online') {
      session.connectivityMode = 'hybrid';
    }

    if (this.isEnabled()) {
      if (online) {
        try {
          await this.postJson('/api/tracking/session', session);
        } catch {
          session.queuedOffline = true;
          await this.queueSessionOffline(session);
        }
      } else {
        session.queuedOffline = true;
        await this.queueSessionOffline(session);
      }

      await this.recordXApiActivity({
        verb: opts.completed ? 'completed' : 'suspended',
        activityId: `${session.courseSlug || 'course'}/${session.unitCode || 'u1'}/${session.lessonCode || 'l1'}/${session.activityType || 'lesson'}`,
        activityType: session.activityType,
        courseSlug: session.courseSlug,
        unitCode: session.unitCode,
        lessonCode: session.lessonCode,
        assetSource: session.assetSource,
        connectivityMode: online ? 'online' : 'offline',
        completion: Boolean(opts.completed),
        durationSeconds: session.activeSeconds,
        metadata: session.metadata,
      });
    }

    this.activeSession = null;
    this.emitChange();
  }

  private async queueSessionOffline(session: StudySessionRecord): Promise<void> {
    await enqueueTrackingItem({
      clientId: session.clientSessionId,
      kind: 'study_session',
      payload: { ...session, queuedOffline: true },
      connectivityMode: session.connectivityMode,
      assetSource: session.assetSource,
      occurredAt: session.startedAt,
    });
    await this.refreshPendingCount();
  }

  public async getCourseViewerAssetSnapshots(): Promise<CourseViewerAssetSnapshot[]> {
    try {
      const localLessons = await listCvLocalLessons();
      return (localLessons || []).map((rec) => ({
        courseSlug: rec.subject,
        unitCode: rec.unit,
        lessonCode: rec.lesson,
        classroomId: rec.classroomId || '',
        title: rec.title,
        hasClassroom: Boolean(rec.classroomData && (rec.scenesCount > 0 || rec.classroomId)),
        hasPages: Boolean(rec.hasPrintedPages),
        hasHtml: false,
        pagesCount: rec.printedPagesRange
          ? Math.max(0, rec.printedPagesRange.end - rec.printedPagesRange.start + 1)
          : 0,
        sizeBytes: rec.sizeBytes || 0,
        isComplete: Boolean(rec.isComplete),
        lastVerifiedAt: new Date(rec.downloadedAt || Date.now()).toISOString(),
      }));
    } catch {
      return [];
    }
  }

  public async syncCourseViewerAssets(): Promise<void> {
    if (!this.isEnabled()) return;
    const assets = await this.getCourseViewerAssetSnapshots();
    const userId = await this.resolveUserId();
    const userKey = userId || 'local';
    const base = this.cachedSummary || getLocalTrackingSummary(userKey) || { ...DEFAULT_SUMMARY };
    this.cachedSummary = {
      ...base,
      courseviewerAssetsCount: assets.length,
    };
    saveLocalTrackingSummary(userKey, this.cachedSummary);
    this.emitChange();

    if (!getIsOnlineNow() || (assets.length === 0 && (base.courseviewerAssetsCount || 0) === 0)) return;

    try {
      await this.postJson('/api/tracking/sync', { sessions: [], statements: [], assets, replaceAssets: true });
    } catch {
      // Best-effort asset inventory sync
    }
  }

  public async syncOfflineQueue(): Promise<TrackingSyncResult> {
    if (!this.isEnabled()) {
      return { success: false, syncedCount: 0, duplicateCount: 0, failedCount: 0, remainingPending: this.pendingSyncCount, error: 'Feature disabled' };
    }
    if (!getIsOnlineNow() || this.isSyncing) {
      return { success: false, syncedCount: 0, duplicateCount: 0, failedCount: 0, remainingPending: this.pendingSyncCount };
    }

    const items = await getQueuedTrackingItems();
    if (items.length === 0) {
      return { success: true, syncedCount: 0, duplicateCount: 0, failedCount: 0, remainingPending: 0 };
    }

    this.isSyncing = true;
    this.emitChange();

    try {
      const sessions = items.filter((i) => i.kind === 'study_session').map((i) => i.payload);
      const statements = items.filter((i) => i.kind === 'xapi_statement').map((i) => i.payload);
      const assets = await this.getCourseViewerAssetSnapshots();

      const res = await this.postJson('/api/tracking/sync', { sessions, statements, assets });
      await removeQueuedTrackingItems(items.map((i) => i.clientId));

      this.lastSyncedAt = res?.syncedAt || new Date().toISOString();
      const remaining = await this.refreshPendingCount();
      return {
        success: true,
        syncedCount: items.length,
        duplicateCount: Number(res?.duplicateCount || 0),
        failedCount: 0,
        remainingPending: remaining,
      };
    } catch (err: any) {
      return {
        success: false,
        syncedCount: 0,
        duplicateCount: 0,
        failedCount: items.length,
        remainingPending: this.pendingSyncCount,
        error: err?.message || 'Sync failed',
      };
    } finally {
      this.isSyncing = false;
      this.emitChange();
    }
  }

  public async fetchSummary(): Promise<StudentTrackingSummary | null> {
    if (!this.isEnabled()) return null;
    const startHydratedUserId = this.hydratedUserId;
    const userId = await this.resolveUserId();

    if (!getIsOnlineNow()) {
      if (this.hydratedUserId !== startHydratedUserId) return this.cachedSummary;
      const local = userId ? getLocalTrackingSummary(userId) : null;
      this.cachedSummary = local || this.cachedSummary;
      this.emitChange();
      return this.cachedSummary;
    }

    try {
      const token = await this.resolveAccessToken();
      if (!token) return this.cachedSummary;

      const res = await this.fetcher(toApiUrl('/api/tracking/summary'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (this.hydratedUserId !== startHydratedUserId) {
        return this.cachedSummary;
      }
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const json = await res.json();
        if (this.hydratedUserId !== startHydratedUserId) {
          return this.cachedSummary;
        }
        if (Array.isArray(json?.recentStatements)) {
          this.cachedRecentStatements = json.recentStatements.slice(0, 6);
        }
        if (json?.summary) {
          const nextSummary: StudentTrackingSummary = {
            ...json.summary,
            ...(Array.isArray(json?.courseProgress) && !Array.isArray(json.summary.courseProgress)
              ? { courseProgress: json.courseProgress }
              : {}),
          };
          this.cachedSummary = nextSummary;
          if (userId) saveLocalTrackingSummary(userId, nextSummary);
          this.emitChange();
          return nextSummary;
        }
      }
    } catch {
      // Fallback to local summary
    }
    return userId ? getLocalTrackingSummary(userId) || this.cachedSummary : this.cachedSummary;
  }
}

export const studentTrackingAgent = new StudentTrackingAgent();
