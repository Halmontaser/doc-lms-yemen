import { toApiUrl } from '../../lib/apiConfig';
import { onNativeMessage } from '../../lib/mobileBridge';
import { supabase } from '../../lib/supabase';
import {
  FEATURES_UPDATED_EVENT,
  clientFeatureEngine,
  notifyFeaturesUpdated,
} from './featureController';
import { DEFAULT_RESOLVED_FEATURES } from './features.config';
import { normalizeResolvedFeatures } from './resolver';
import type { FeatureResolutionRequestContext, ResolvedFeaturesMap } from './types';
import {
  DEFAULT_UI_SETTINGS,
  FeatureConfigSyncSnapshot,
  UiSettingKey,
  UiSettingsCore,
  UiSettingsSchema,
  UserUiMetadataPayload,
  computeDeterministicConfigVersion,
  extractCoreSettings,
  hasForbiddenUserMetadataKeys,
  resolveEffectiveUiSettings,
  sanitizeUiCorePatch,
  sanitizeUiSettingsSchema,
  sanitizeUserUiMetadataPatch,
} from './uiSettings.types';

export const SYNC_SNAPSHOT_STORAGE_PREFIX = 'lms_feature_ui_sync_v1:';
export const SYNC_LOCAL_OVERRIDES_KEY = 'lms_ui_local_overrides_v1';
export const SYNC_USER_PREFS_PREFIX = 'lms_user_ui_prefs_v1:';

export interface SyncClientContext extends FeatureResolutionRequestContext {
  isGuest?: boolean;
}

export interface SyncStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, val: string): void;
  removeItem(key: string): void;
}

export interface SyncClientOptions {
  storage?: SyncStorageLike | null;
  fetchFn?: typeof fetch;
  getAuthToken?: () => Promise<string | null>;
  minIntervalMs?: number;
}

function getDefaultStorage(): SyncStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Restricted storage environment
  }
  return null;
}

async function getSupabaseAccessToken(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

export function buildSyncScopeKey(ctx: SyncClientContext): string {
  const uid = ctx.isGuest ? 'guest' : ctx.userId || 'anon';
  const role = String(ctx.userRole || 'student').toLowerCase();
  const tid = ctx.tenantId || 'none';
  const pid = ctx.planId || 'free';
  return `${uid}:${role}:${tid}:${pid}`;
}

export class FrontendFeatureConfigSyncClient {
  private readonly storage: SyncStorageLike | null;
  private readonly fetchFn: typeof fetch | undefined;
  private readonly getAuthToken: () => Promise<string | null>;
  private readonly minIntervalMs: number;

  private ctx: SyncClientContext = {
    userId: null,
    userRole: 'student',
    tenantId: null,
    planId: 'free',
    isGuest: false,
  };
  private snapshot: FeatureConfigSyncSnapshot;
  private listeners = new Set<() => void>();
  private started = false;
  private stopFns: Array<() => void> = [];
  private inflightSync: Promise<FeatureConfigSyncSnapshot> | null = null;
  private lastSyncCheckAt = 0;

  constructor(options: SyncClientOptions = {}) {
    this.storage = options.storage !== undefined ? options.storage : getDefaultStorage();
    this.fetchFn = options.fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined);
    this.getAuthToken = options.getAuthToken || getSupabaseAccessToken;
    this.minIntervalMs = options.minIntervalMs ?? 15_000;
    this.snapshot = this.buildInitialSnapshot();
  }

  private readJson<T>(key: string): T | null {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  private writeJson(key: string, value: any): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota / read-only storage
    }
  }

  private removeKey(key: string): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(key);
    } catch {
      // ignore
    }
  }

  public getLocalOverrides(): Partial<UiSettingsCore> {
    const raw = this.readJson<any>(SYNC_LOCAL_OVERRIDES_KEY);
    return sanitizeUiCorePatch(raw);
  }

  private getLocalUserPrefs(userId?: string | null): UserUiMetadataPayload {
    const keyId = this.ctx.isGuest ? 'guest' : userId || 'anon';
    const raw = this.readJson<any>(`${SYNC_USER_PREFS_PREFIX}${keyId}`);
    return sanitizeUserUiMetadataPatch(raw);
  }

  private buildInitialSnapshot(): FeatureConfigSyncSnapshot {
    const scopeKey = buildSyncScopeKey(this.ctx);
    const cached = this.readJson<FeatureConfigSyncSnapshot>(`${SYNC_SNAPSHOT_STORAGE_PREFIX}${scopeKey}`);
    const localOverrides = this.getLocalOverrides();
    const localUserPrefs = this.getLocalUserPrefs(this.ctx.userId);

    if (cached && cached.globalUiSettings) {
      const globalUiSettings = sanitizeUiSettingsSchema(cached.globalUiSettings);
      const userMetadata = {
        ...sanitizeUserUiMetadataPatch(cached.userMetadata),
        ...localUserPrefs,
      };
      const uiSettings = resolveEffectiveUiSettings(
        globalUiSettings,
        this.ctx.userRole,
        userMetadata,
        localOverrides
      );
      return {
        version: cached.version || 'cfg-cache',
        updatedAt: cached.updatedAt || new Date(0).toISOString(),
        features: normalizeResolvedFeatures(cached.features),
        uiSettings,
        globalUiSettings,
        userMetadata,
        source: 'cache',
      };
    }

    const globalUiSettings = { ...DEFAULT_UI_SETTINGS };
    const uiSettings = resolveEffectiveUiSettings(
      globalUiSettings,
      this.ctx.userRole,
      localUserPrefs,
      localOverrides
    );
    return {
      version: computeDeterministicConfigVersion([this.ctx.userRole, JSON.stringify(uiSettings)]),
      updatedAt: new Date(0).toISOString(),
      features: clientFeatureEngine.getCached(scopeKey) || DEFAULT_RESOLVED_FEATURES,
      uiSettings,
      globalUiSettings,
      userMetadata: localUserPrefs,
      source: 'default',
    };
  }

  private recomputeEffectiveSnapshot(
    partial: Partial<Pick<FeatureConfigSyncSnapshot, 'version' | 'updatedAt' | 'features' | 'globalUiSettings' | 'userMetadata' | 'source'>>
  ): FeatureConfigSyncSnapshot {
    const globalUiSettings = partial.globalUiSettings
      ? sanitizeUiSettingsSchema(partial.globalUiSettings)
      : this.snapshot.globalUiSettings;
    const localUserPrefs = this.getLocalUserPrefs(this.ctx.userId);
    const mergedUserMeta: UserUiMetadataPayload = {
      ...(partial.userMetadata !== undefined ? partial.userMetadata : this.snapshot.userMetadata),
      ...localUserPrefs,
    };
    const localOverrides = this.getLocalOverrides();
    const uiSettings = resolveEffectiveUiSettings(
      globalUiSettings,
      this.ctx.userRole,
      mergedUserMeta,
      localOverrides
    );

    const next: FeatureConfigSyncSnapshot = {
      version: partial.version ?? this.snapshot.version,
      updatedAt: partial.updatedAt ?? this.snapshot.updatedAt,
      features: partial.features ?? this.snapshot.features,
      uiSettings,
      globalUiSettings,
      userMetadata: mergedUserMeta,
      source: partial.source ?? this.snapshot.source,
    };
    this.snapshot = next;
    return next;
  }

  private emitChange(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  public getSnapshot = (): FeatureConfigSyncSnapshot => {
    return this.snapshot;
  };

  public getUiSettingValue<K extends UiSettingKey>(
    key: K,
    fallback?: UiSettingsCore[K]
  ): UiSettingsCore[K] {
    const val = this.snapshot.uiSettings[key];
    return val !== undefined ? val : (fallback !== undefined ? fallback : extractCoreSettings(DEFAULT_UI_SETTINGS)[key]);
  }

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public setContext(nextCtx: SyncClientContext): void {
    const prevScope = buildSyncScopeKey(this.ctx);
    const nextScope = buildSyncScopeKey(nextCtx);
    const prevAuthOnlineEligible = Boolean(!this.ctx.isGuest && this.ctx.userId);
    const nextAuthOnlineEligible = Boolean(!nextCtx.isGuest && nextCtx.userId);

    this.ctx = {
      userId: nextCtx.userId || null,
      userRole: nextCtx.userRole || 'student',
      tenantId: nextCtx.tenantId || null,
      planId: nextCtx.planId || 'free',
      isGuest: Boolean(nextCtx.isGuest),
    };

    if (prevScope !== nextScope) {
      this.lastSyncCheckAt = 0;
      this.snapshot = this.buildInitialSnapshot();
      this.emitChange();
      if (this.started && prevAuthOnlineEligible !== nextAuthOnlineEligible) {
        this.restartRealtimeChannel();
      }
      if (this.started) {
        void this.syncNow({ force: true });
      }
    }
  }

  public setUiSettingOverride<K extends UiSettingKey>(key: K, value: UiSettingsCore[K] | null): void {
    const current = this.getLocalOverrides();
    if (value === null || value === undefined) {
      delete current[key];
    } else {
      (current as any)[key] = value;
    }
    const cleaned = sanitizeUiCorePatch(current);
    if (Object.keys(cleaned).length === 0) {
      this.removeKey(SYNC_LOCAL_OVERRIDES_KEY);
    } else {
      this.writeJson(SYNC_LOCAL_OVERRIDES_KEY, cleaned);
    }
    this.recomputeEffectiveSnapshot({ source: this.snapshot.source });
    this.emitChange();
  }

  public setBulkUiSettingOverrides(patch: Partial<UiSettingsCore>): void {
    const cleaned = sanitizeUiCorePatch(patch);
    if (Object.keys(cleaned).length === 0) {
      this.removeKey(SYNC_LOCAL_OVERRIDES_KEY);
    } else {
      this.writeJson(SYNC_LOCAL_OVERRIDES_KEY, cleaned);
    }
    this.recomputeEffectiveSnapshot({ source: this.snapshot.source });
    this.emitChange();
  }

  public clearUiSettingOverrides(): void {
    this.removeKey(SYNC_LOCAL_OVERRIDES_KEY);
    this.recomputeEffectiveSnapshot({ source: this.snapshot.source });
    this.emitChange();
  }

  public async syncNow(opts: { force?: boolean } = {}): Promise<FeatureConfigSyncSnapshot> {
    const now = Date.now();
    if (!opts.force && this.lastSyncCheckAt > 0 && now - this.lastSyncCheckAt < this.minIntervalMs) {
      return this.snapshot;
    }
    if (this.inflightSync) return this.inflightSync;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return this.snapshot;
    }

    this.inflightSync = (async () => {
      try {
        this.lastSyncCheckAt = Date.now();
        if (this.fetchFn) {
          const params = new URLSearchParams();
          if (this.ctx.tenantId) params.set('tenantId', this.ctx.tenantId);
          if (this.snapshot.version && !opts.force) {
            params.set('sinceVersion', this.snapshot.version);
          }
          const qs = params.toString();
          const url = toApiUrl(`/api/v1/sync/feature-config${qs ? `?${qs}` : ''}`);
          const headers: Record<string, string> = {};
          const token = await this.getAuthToken();
          if (token) {
            headers['Authorization'] = `Bearer ${token}`;
          }
          if (this.snapshot.version && !opts.force) {
            headers['If-None-Match'] = `"${this.snapshot.version}"`;
          }

          const res = await this.fetchFn(url, { headers });
          if (res.status === 304) {
            return this.snapshot;
          }
          if (res.ok && (res.headers?.get('content-type') || '').includes('application/json')) {
            const json = await res.json();
            if (json?.success && json?.snapshot) {
              const incoming = json.snapshot as FeatureConfigSyncSnapshot;
              const normalizedFeatures = normalizeResolvedFeatures(incoming.features);
              const globalUiSettings = sanitizeUiSettingsSchema(incoming.globalUiSettings || incoming.uiSettings);
              const serverUserMeta = sanitizeUserUiMetadataPatch(incoming.userMetadata);

              const scopeKey = buildSyncScopeKey(this.ctx);
              this.writeJson(`${SYNC_SNAPSHOT_STORAGE_PREFIX}${scopeKey}`, {
                ...incoming,
                features: normalizedFeatures,
                globalUiSettings,
                userMetadata: serverUserMeta,
              });

              const next = this.recomputeEffectiveSnapshot({
                version: incoming.version || this.snapshot.version,
                updatedAt: incoming.updatedAt || new Date().toISOString(),
                features: normalizedFeatures,
                globalUiSettings,
                userMetadata: serverUserMeta,
                source: 'api',
              });

              // Persist compact feature engine cache cleanly so useFeatureAccess & FeatureGuard stay aligned
              this.syncFeaturesIntoCoreCache(scopeKey, normalizedFeatures);
              this.emitChange();
              return next;
            }
          }
        }

        // Direct Supabase fallback for global public ui_settings when API endpoint is unavailable
        if (supabase && typeof supabase.from === 'function') {
          const { data } = await supabase
            .from('system_app_config')
            .select('value, updated_at')
            .eq('key', 'ui_settings')
            .maybeSingle();
          if (data?.value) {
            const globalUiSettings = sanitizeUiSettingsSchema(data.value);
            const next = this.recomputeEffectiveSnapshot({
              updatedAt: data.updated_at || this.snapshot.updatedAt,
              globalUiSettings,
              source: 'api',
            });
            this.emitChange();
            return next;
          }
        }
      } catch {
        // Offline / network blip: keep cached snapshot silently
      } finally {
        this.inflightSync = null;
      }
      return this.snapshot;
    })();

    return this.inflightSync;
  }

  private syncFeaturesIntoCoreCache(scopeKey: string, features: ResolvedFeaturesMap): void {
    try {
      if (this.storage) {
        this.storage.setItem(
          'lms_resolved_features',
          JSON.stringify({
            timestamp: Date.now(),
            scopeKey,
            data: features,
          })
        );
      }
      notifyFeaturesUpdated();
    } catch {
      // ignore
    }
  }

  public async updateUserMetadata(
    rawPatch: UserUiMetadataPayload,
    options: { reset?: boolean } = {}
  ): Promise<{ success: boolean; localOnly: boolean; metadata: UserUiMetadataPayload; error?: string }> {
    if (hasForbiddenUserMetadataKeys(rawPatch)) {
      return {
        success: false,
        localOnly: true,
        metadata: this.snapshot.userMetadata,
        error: 'غير مسموح بتعديل الصلاحيات أو الباقة عبر تفضيلات الواجهة.',
      };
    }

    const keyId = this.ctx.isGuest ? 'guest' : this.ctx.userId || 'anon';
    const prefStorageKey = `${SYNC_USER_PREFS_PREFIX}${keyId}`;
    const existingLocal = this.getLocalUserPrefs(this.ctx.userId);
    const cleanPatch = options.reset ? {} : sanitizeUserUiMetadataPatch(rawPatch);
    const optimisticNext: UserUiMetadataPayload = options.reset
      ? {}
      : {
          ...existingLocal,
          ...this.snapshot.userMetadata,
          ...cleanPatch,
        };

    if (options.reset) {
      this.removeKey(prefStorageKey);
    } else {
      this.writeJson(prefStorageKey, optimisticNext);
    }
    this.recomputeEffectiveSnapshot({
      userMetadata: optimisticNext,
      source: this.snapshot.source,
    });
    this.emitChange();

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const isAnonOrGuest =
      this.ctx.isGuest ||
      !this.ctx.userId ||
      this.ctx.userId === 'guest-student-session' ||
      String(this.ctx.userId).startsWith('guest-');

    if (isOffline || isAnonOrGuest || !this.fetchFn) {
      return { success: true, localOnly: true, metadata: optimisticNext };
    }

    try {
      const token = await this.getAuthToken();
      if (!token) {
        return { success: true, localOnly: true, metadata: optimisticNext };
      }
      const res = await this.fetchFn(toApiUrl('/api/v1/sync/user-metadata'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(options.reset ? { reset: true } : cleanPatch),
      });

      const contentType = res.headers?.get('content-type') || '';
      const json = contentType.includes('application/json') ? await res.json() : {};
      if (!res.ok) {
        return {
          success: false,
          localOnly: true,
          metadata: optimisticNext,
          error: json?.error || 'تعذر مزامنة تفضيلات الواجهة مع الخادم',
        };
      }

      const serverMeta = sanitizeUserUiMetadataPatch(json.metadata || optimisticNext);
      this.writeJson(prefStorageKey, serverMeta);
      const serverGlobal = json?.snapshot?.globalUiSettings
        ? sanitizeUiSettingsSchema(json.snapshot.globalUiSettings)
        : this.snapshot.globalUiSettings;

      this.recomputeEffectiveSnapshot({
        version: json?.snapshot?.version || this.snapshot.version,
        updatedAt: json?.snapshot?.updatedAt || new Date().toISOString(),
        globalUiSettings: serverGlobal,
        userMetadata: serverMeta,
        source: 'api',
      });
      this.emitChange();
      return { success: true, localOnly: false, metadata: serverMeta };
    } catch (err: any) {
      return {
        success: false,
        localOnly: true,
        metadata: optimisticNext,
        error: err?.message || 'تم الحفظ محلياً فقط بسبب انقطاع الشبكة',
      };
    }
  }

  private realtimeCleanup: (() => void) | null = null;

  private restartRealtimeChannel(): void {
    if (this.realtimeCleanup) {
      this.realtimeCleanup();
      this.realtimeCleanup = null;
    }

    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    const isEligible = Boolean(
      this.ctx.userId &&
        !this.ctx.isGuest &&
        this.ctx.userId !== 'guest-student-session' &&
        isOnline &&
        supabase &&
        typeof supabase.channel === 'function'
    );
    if (!isEligible) return;

    try {
      const channel = supabase
        .channel(`platform_feature_ui_sync_${this.ctx.userId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'system_app_config', filter: 'key=eq.ui_settings' },
          () => {
            void this.syncNow({ force: true });
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'platform_features' },
          () => {
            void this.syncNow({ force: true });
          }
        )
        .subscribe();

      this.realtimeCleanup = () => {
        try {
          void supabase.removeChannel(channel);
        } catch {
          // ignore
        }
      };
    } catch {
      // Realtime unavailable in offline/Node context
    }
  }

  public start(): () => void {
    if (this.started) {
      return () => this.stop();
    }
    this.started = true;
    this.restartRealtimeChannel();

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const handleVisibility = () => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          void this.syncNow();
        }
      };
      const handleFocus = () => {
        void this.syncNow();
      };
      const handleOnline = () => {
        this.restartRealtimeChannel();
        void this.syncNow({ force: true });
      };
      const handleFeaturesUpdated = () => {
        void this.syncNow();
      };

      window.addEventListener('focus', handleFocus);
      window.addEventListener('online', handleOnline);
      window.addEventListener(FEATURES_UPDATED_EVENT, handleFeaturesUpdated);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibility);
      }
      const unsubNative = onNativeMessage('SYNC_FEATURE_CONFIG', () => {
        void this.syncNow({ force: true });
      });

      this.stopFns.push(
        () => window.removeEventListener('focus', handleFocus),
        () => window.removeEventListener('online', handleOnline),
        () => window.removeEventListener(FEATURES_UPDATED_EVENT, handleFeaturesUpdated),
        () => {
          if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', handleVisibility);
          }
        },
        unsubNative
      );
    }

    return () => this.stop();
  }

  public stop(): void {
    this.started = false;
    if (this.realtimeCleanup) {
      this.realtimeCleanup();
      this.realtimeCleanup = null;
    }
    while (this.stopFns.length > 0) {
      const fn = this.stopFns.pop();
      try {
        fn?.();
      } catch {
        // ignore
      }
    }
  }
}

export const featureConfigSyncClient = new FrontendFeatureConfigSyncClient();
