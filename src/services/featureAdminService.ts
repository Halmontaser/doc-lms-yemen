import { DEFAULT_RESOLVED_FEATURES } from '../features/core/features.config';
import { clearFeatureCache, forceRefreshFeatures } from '../features/core/featureController';
import { validateFeatureUpdates } from '../features/core/resolver';
import type { FeatureAccessState, FeatureCategory } from '../features/core/types';
import type {
  AdminUiSettingsDraftState,
  UiSettingsSchema,
  UserUiMetadataPayload,
} from '../features/core/uiSettings.types';
import { featureConfigSyncClient } from '../features/core/featureConfigSync';
import { toApiUrl } from '../lib/apiConfig';
import { supabase } from '../lib/supabase';

export interface PlatformFeatureRow {
  id: string;
  name_ar: string;
  name_en: string;
  description_ar?: string | null;
  description_en?: string | null;
  icon: string;
  category: FeatureCategory;
  global_state: FeatureAccessState;
  unlock_cost_gems: number;
  requires_subscription: boolean;
  min_plan_tier?: string | null;
  plan_access_map: Record<string, FeatureAccessState>;
  sort_order: number;
  is_core: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FeatureOverrideRow {
  id: string;
  feature_id: string;
  user_id?: string | null;
  tenant_id?: string | null;
  role_target?: string | null;
  state: FeatureAccessState;
  reason?: string | null;
  expires_at?: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
  user_name?: string | null;
  tenant_name?: string | null;
}

export interface CreateOverrideInput {
  feature_id: string;
  user_id?: string | null;
  tenant_id?: string | null;
  role_target?: string | null;
  state: FeatureAccessState;
  reason?: string | null;
  expires_at?: string | null;
  created_by?: string | null;
}

export interface FeatureAuditLogRow {
  id: string;
  feature_id: string;
  action: string;
  old_state?: string | null;
  new_state?: string | null;
  target_type: 'global' | 'plan' | 'user' | 'tenant' | 'role';
  target_id?: string | null;
  performed_by?: string | null;
  performer_name?: string | null;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface FeatureTenantOption {
  id: string;
  name: string;
  slug?: string;
  status?: string;
}

const ADMIN_FEATURES_CACHE_KEY = 'lms_admin_features_cache';
const ADMIN_OVERRIDES_CACHE_KEY = 'lms_admin_overrides_cache';
const ADMIN_AUDIT_CACHE_KEY = 'lms_admin_feature_audit_cache';

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // ignore
  }
  return null;
}

function defaultFeatureRows(): PlatformFeatureRow[] {
  return Object.values(DEFAULT_RESOLVED_FEATURES)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((f) => ({
      id: String(f.id),
      name_ar: f.nameAr,
      name_en: f.nameEn,
      description_ar: f.descriptionAr,
      description_en: f.descriptionEn,
      icon: f.icon,
      category: f.category,
      global_state: f.state,
      unlock_cost_gems: f.unlockCost,
      requires_subscription: f.requiresSubscription,
      min_plan_tier: f.requiresSubscription ? 'term_pass' : null,
      plan_access_map: f.requiresSubscription
        ? { free: 'locked', free_tier: 'locked', term_pass: 'enabled', annual_pro: 'enabled', school_standard: 'enabled', pioneer_annual: 'enabled' }
        : {},
      sort_order: f.sortOrder,
      is_core: f.isCore,
    }));
}

function readCachedJson<T>(key: string, fallback: T): T {
  const ls = getStorage();
  if (!ls) return fallback;
  try {
    const raw = ls.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeCachedJson(key: string, value: unknown): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) headers['Authorization'] = `Bearer ${token}`;
  } catch {
    // ignore
  }
  return headers;
}

async function callAdminApi<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (typeof fetch !== 'function') return null;
  if (typeof window !== 'undefined' && !window.location) return null;
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(toApiUrl(path), {
      ...init,
      headers: { ...headers, ...(init?.headers || {}) },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const json = await res.json();
    if (!res.ok) {
      // Fall back to direct Supabase on server/gateway errors or unmounted local routes
      if (res.status >= 500 || res.status === 404) {
        return null;
      }
      const err = new Error(json?.error || `HTTP ${res.status}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    return json as T;
  } catch (err: any) {
    if (typeof err?.status === 'number' && err.status >= 400 && err.status < 500) {
      throw err;
    }
    return null;
  }
}

function isHttpAuthError(err: any): boolean {
  return err?.status === 401 || err?.status === 403;
}

function sanitizeSearchTerm(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[,().%_*\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

export class FeatureAdminService {
  static async getAllFeatures(options?: { skipRemote?: boolean }): Promise<PlatformFeatureRow[]> {
    const cached = readCachedJson<PlatformFeatureRow[] | null>(ADMIN_FEATURES_CACHE_KEY, null);
    if (options?.skipRemote) {
      return cached && cached.length > 0 ? cached : defaultFeatureRows();
    }

    // 1. Backend API
    try {
      const apiRes = await callAdminApi<{ success: boolean; features: PlatformFeatureRow[] }>('/api/admin/features');
      if (apiRes?.features && Array.isArray(apiRes.features)) {
        writeCachedJson(ADMIN_FEATURES_CACHE_KEY, apiRes.features);
        return apiRes.features;
      }
    } catch (err) {
      if (isHttpAuthError(err)) throw err;
      // Fallback to direct Supabase when API is unreachable
    }

    // 2. Direct Supabase query
    try {
      const { data, error } = await supabase
        .from('platform_features')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        writeCachedJson(ADMIN_FEATURES_CACHE_KEY, data);
        return data as PlatformFeatureRow[];
      }
    } catch {
      // Fallback to cache/defaults
    }

    // 3. Cache / Default rows
    return cached && cached.length > 0 ? cached : defaultFeatureRows();
  }

  static async updateFeature(
    featureId: string,
    updates: Partial<
      Pick<
        PlatformFeatureRow,
        'global_state' | 'unlock_cost_gems' | 'requires_subscription' | 'plan_access_map' | 'min_plan_tier'
      >
    >,
    performedBy?: string
  ): Promise<PlatformFeatureRow> {
    const validation = validateFeatureUpdates(updates);
    if (!validation.ok) {
      throw new Error(validation.error);
    }

    const cachedList = readCachedJson<PlatformFeatureRow[]>(ADMIN_FEATURES_CACHE_KEY, []);
    const cachedTarget = cachedList.find((f) => f.id === featureId);
    if (cachedTarget?.is_core && updates.global_state === 'hidden') {
      throw new Error('لا يمكن إخفاء ميزة أساسية في المنصة');
    }
    if (
      cachedTarget?.is_core &&
      updates.plan_access_map &&
      Object.values(updates.plan_access_map).some((v) => v === 'hidden')
    ) {
      throw new Error('لا يمكن إخفاء ميزة أساسية ضمن خطط الاشتراك');
    }

    const mergeFeatureIntoCache = (row: PlatformFeatureRow) => {
      const base = cachedList.length > 0 ? cachedList : defaultFeatureRows();
      const next = base.some((f) => f.id === featureId)
        ? base.map((f) => (f.id === featureId ? row : f))
        : [...base, row];
      writeCachedJson(ADMIN_FEATURES_CACHE_KEY, next);
    };

    // 1. Backend API (handles audit + backend cache invalidation)
    const apiRes = await callAdminApi<{ success: boolean; feature: PlatformFeatureRow }>(
      `/api/admin/features/${encodeURIComponent(featureId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );

    if (apiRes?.feature) {
      mergeFeatureIntoCache(apiRes.feature);
      clearFeatureCache();
      return apiRes.feature;
    }

    // 2. Direct Supabase fallback
    const { data: existing, error: fetchErr } = await supabase
      .from('platform_features')
      .select('*')
      .eq('id', featureId)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);
    if (!existing) throw new Error('الميزة غير موجودة');
    if (existing.is_core && updates.global_state === 'hidden') {
      throw new Error('لا يمكن إخفاء ميزة أساسية في المنصة');
    }
    if (
      existing.is_core &&
      updates.plan_access_map &&
      Object.values(updates.plan_access_map).some((v) => v === 'hidden')
    ) {
      throw new Error('لا يمكن إخفاء ميزة أساسية ضمن خطط الاشتراك');
    }

    const prevGlobalState = existing.global_state;
    const prevPlanAccessMap = existing.plan_access_map ? { ...existing.plan_access_map } : {};
    const prevUnlockCost = existing.unlock_cost_gems;
    const prevRequiresSubscription = existing.requires_subscription;

    const { data: updated, error: updateErr } = await supabase
      .from('platform_features')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', featureId)
      .select()
      .single();

    if (updateErr) throw new Error(updateErr.message);

    const isPlanUpdate = updates.plan_access_map !== undefined && updates.global_state === undefined;
    const isGlobalStateUpdate = updates.global_state !== undefined && updates.global_state !== prevGlobalState;
    const auditAction = isPlanUpdate
      ? 'update_plan_map'
      : isGlobalStateUpdate
        ? 'update_global'
        : 'update_config';
    try {
      await supabase.from('feature_audit_log').insert({
        feature_id: featureId,
        action: auditAction,
        old_state: isPlanUpdate
          ? JSON.stringify(prevPlanAccessMap)
          : auditAction === 'update_config'
            ? JSON.stringify({
                unlock_cost_gems: prevUnlockCost,
                requires_subscription: prevRequiresSubscription,
              })
            : prevGlobalState,
        new_state: isPlanUpdate
          ? JSON.stringify(updated.plan_access_map || {})
          : auditAction === 'update_config'
            ? JSON.stringify({
                unlock_cost_gems: updated.unlock_cost_gems,
                requires_subscription: updated.requires_subscription,
              })
            : updated.global_state,
        target_type: isPlanUpdate ? 'plan' : 'global',
        target_id: featureId,
        performed_by: performedBy || null,
        metadata: { updates },
      });
    } catch {
      // Non-fatal if audit insert fails in fallback
    }

    mergeFeatureIntoCache(updated as PlatformFeatureRow);
    clearFeatureCache();
    return updated as PlatformFeatureRow;
  }

  static async getOverrides(featureId?: string): Promise<FeatureOverrideRow[]> {
    let rows: FeatureOverrideRow[] | null = null;

    try {
      const qs = featureId ? `?featureId=${encodeURIComponent(featureId)}` : '';
      const apiRes = await callAdminApi<{ success: boolean; overrides: FeatureOverrideRow[] }>(
        `/api/admin/feature-overrides${qs}`
      );
      if (apiRes?.overrides) rows = apiRes.overrides;
    } catch (err) {
      if (isHttpAuthError(err)) throw err;
      // Fallback to direct Supabase when API is unreachable
    }

    if (!rows) {
      try {
        let query = supabase
          .from('feature_overrides')
          .select('*')
          .order('created_at', { ascending: false });
        if (featureId) query = query.eq('feature_id', featureId);
        const { data, error } = await query;
        if (!error && Array.isArray(data)) rows = data as FeatureOverrideRow[];
      } catch {
        // Fallback to cache
      }
    }

    if (!rows) {
      const cached = readCachedJson<FeatureOverrideRow[]>(ADMIN_OVERRIDES_CACHE_KEY, []);
      return featureId ? cached.filter((o) => o.feature_id === featureId) : cached;
    }

    // Enrich missing display names in batch (skip entries already enriched server-side)
    const userIds = Array.from(
      new Set(rows.filter((r) => r.user_id && !r.user_name).map((r) => r.user_id as string))
    );
    const tenantIds = Array.from(
      new Set(rows.filter((r) => r.tenant_id && !r.tenant_name).map((r) => r.tenant_id as string))
    );

    const userMap = new Map<string, string>();
    const tenantMap = new Map<string, string>();

    if (userIds.length > 0) {
      try {
        const { data: users } = await supabase
          .from('profiles')
          .select('id, full_name, username')
          .in('id', userIds);
        for (const u of users || []) {
          userMap.set(u.id, u.full_name || u.username || u.id);
        }
      } catch {
        // ignore
      }
    }

    if (tenantIds.length > 0) {
      try {
        const { data: tenants } = await supabase
          .from('tenants')
          .select('id, name')
          .in('id', tenantIds);
        for (const t of tenants || []) {
          tenantMap.set(t.id, t.name || t.id);
        }
      } catch {
        // ignore
      }
    }

    const enriched = rows.map((r) => ({
      ...r,
      user_name: r.user_name || (r.user_id ? userMap.get(r.user_id) || r.user_id : null),
      tenant_name: r.tenant_name || (r.tenant_id ? tenantMap.get(r.tenant_id) || r.tenant_id : null),
    }));

    if (!featureId) writeCachedJson(ADMIN_OVERRIDES_CACHE_KEY, enriched);
    return enriched;
  }

  static async createOverride(input: CreateOverrideInput): Promise<FeatureOverrideRow> {
    if (!input.feature_id || !input.state) {
      throw new Error('feature_id والحالة مطلوبان');
    }
    const normUserId = input.user_id ? String(input.user_id).trim() : null;
    const normTenantId = input.tenant_id ? String(input.tenant_id).trim() : null;
    const normRole = input.role_target ? String(input.role_target).trim().toLowerCase() : null;

    const targetCount = [normUserId, normTenantId, normRole].filter(Boolean).length;
    if (targetCount === 0) {
      throw new Error('يجب تحديد مستهدف (مستخدم أو مدرسة أو دور)');
    }
    if (targetCount > 1) {
      throw new Error('يجب اختيار مستهدف واحد فقط لكل استثناء (مستخدم أو مدرسة أو دور)');
    }

    const cachedFeatures = readCachedJson<PlatformFeatureRow[]>(ADMIN_FEATURES_CACHE_KEY, []);
    const cachedFeatMeta = cachedFeatures.find((f) => f.id === input.feature_id);
    if (cachedFeatMeta?.is_core && input.state === 'hidden') {
      throw new Error('لا يمكن إخفاء ميزة أساسية عبر الاستثناءات المخصصة');
    }

    const targetType: 'user' | 'tenant' | 'role' = normUserId ? 'user' : normTenantId ? 'tenant' : 'role';
    const normalizedInput: CreateOverrideInput = {
      ...input,
      user_id: targetType === 'user' ? normUserId : null,
      tenant_id: targetType === 'tenant' ? normTenantId : null,
      role_target: targetType === 'role' ? normRole : null,
    };

    const apiRes = await callAdminApi<{ success: boolean; override: FeatureOverrideRow }>(
      '/api/admin/feature-overrides',
      {
        method: 'POST',
        body: JSON.stringify(normalizedInput),
      }
    );

    if (apiRes?.override) {
      clearFeatureCache();
      return apiRes.override;
    }

    // Direct Supabase fallback
    let existingQuery = supabase
      .from('feature_overrides')
      .select('*')
      .eq('feature_id', input.feature_id);
    if (targetType === 'user') existingQuery = existingQuery.eq('user_id', normUserId);
    else if (targetType === 'tenant') existingQuery = existingQuery.eq('tenant_id', normTenantId);
    else existingQuery = existingQuery.eq('role_target', normRole);

    const { data: existingList } = await existingQuery;
    const existing = Array.isArray(existingList) ? existingList[0] : null;

    const payload = {
      feature_id: input.feature_id,
      user_id: normalizedInput.user_id,
      tenant_id: normalizedInput.tenant_id,
      role_target: normalizedInput.role_target,
      state: input.state,
      reason: input.reason || null,
      expires_at: input.expires_at || null,
      created_by: input.created_by || null,
      updated_at: new Date().toISOString(),
    };

    const { data: saved, error } = existing?.id
      ? await supabase.from('feature_overrides').update(payload).eq('id', existing.id).select().single()
      : await supabase.from('feature_overrides').insert(payload).select().single();

    if (error) throw new Error(error.message);

    try {
      await supabase.from('feature_audit_log').insert({
        feature_id: input.feature_id,
        action: 'create_override',
        old_state: existing?.state ?? null,
        new_state: input.state,
        target_type: targetType,
        target_id: String(normalizedInput.user_id || normalizedInput.tenant_id || normalizedInput.role_target),
        performed_by: input.created_by || null,
        metadata: { reason: input.reason || null, expires_at: input.expires_at || null },
      });
    } catch {
      // ignore
    }

    clearFeatureCache();
    return saved as FeatureOverrideRow;
  }

  static async deleteOverride(overrideId: string, performedBy?: string): Promise<void> {
    const apiRes = await callAdminApi<{ success: boolean }>(
      `/api/admin/feature-overrides/${encodeURIComponent(overrideId)}`,
      { method: 'DELETE' }
    );
    if (apiRes?.success) {
      clearFeatureCache();
      return;
    }

    const { data: existing } = await supabase
      .from('feature_overrides')
      .select('*')
      .eq('id', overrideId)
      .maybeSingle();

    const { error } = await supabase.from('feature_overrides').delete().eq('id', overrideId);
    if (error) throw new Error(error.message);

    if (existing) {
      const targetType: 'user' | 'tenant' | 'role' = existing.user_id
        ? 'user'
        : existing.tenant_id
          ? 'tenant'
          : 'role';
      try {
        await supabase.from('feature_audit_log').insert({
          feature_id: existing.feature_id,
          action: 'delete_override',
          old_state: existing.state,
          new_state: null,
          target_type: targetType,
          target_id: String(existing.user_id || existing.tenant_id || existing.role_target || overrideId),
          performed_by: performedBy || null,
        });
      } catch {
        // ignore
      }
    }

    clearFeatureCache();
  }

  static async getAuditLog(limit: number = 50): Promise<FeatureAuditLogRow[]> {
    let logs: FeatureAuditLogRow[] | null = null;

    try {
      const apiRes = await callAdminApi<{ success: boolean; logs: FeatureAuditLogRow[] }>(
        `/api/admin/feature-audit?limit=${limit}`
      );
      if (apiRes?.logs) logs = apiRes.logs;
    } catch (err) {
      if (isHttpAuthError(err)) throw err;
      // Fallback
    }

    if (!logs) {
      try {
        const { data, error } = await supabase
          .from('feature_audit_log')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(limit);
        if (!error && Array.isArray(data)) logs = data as FeatureAuditLogRow[];
      } catch {
        // Fallback
      }
    }

    if (!logs) {
      return readCachedJson<FeatureAuditLogRow[]>(ADMIN_AUDIT_CACHE_KEY, []);
    }

    const actorIds = Array.from(
      new Set(
        logs
          .filter((l) => l.performed_by && !l.performer_name)
          .map((l) => l.performed_by as string)
      )
    );
    const actorMap = new Map<string, string>();
    if (actorIds.length > 0) {
      try {
        const { data: actors } = await supabase
          .from('profiles')
          .select('id, full_name, username')
          .in('id', actorIds);
        for (const a of actors || []) {
          actorMap.set(a.id, a.full_name || a.username || a.id);
        }
      } catch {
        // ignore
      }
    }

    const enriched = logs.map((l) => ({
      ...l,
      performer_name: l.performer_name || (l.performed_by ? actorMap.get(l.performed_by) || l.performed_by : 'النظام'),
    }));
    writeCachedJson(ADMIN_AUDIT_CACHE_KEY, enriched);
    return enriched;
  }

  static async searchUsers(
    query: string
  ): Promise<Array<{ id: string; full_name: string; username?: string; role: string }>> {
    const clean = sanitizeSearchTerm(query);
    if (clean.length < 2) return [];

    // 1. Primary server-side search endpoint (service_role + safe filter)
    try {
      const apiRes = await callAdminApi<{
        success: boolean;
        users: Array<{ id: string; full_name?: string; username?: string; role?: string }>;
      }>(`/api/admin/feature-users?q=${encodeURIComponent(clean)}`);
      if (apiRes?.users && Array.isArray(apiRes.users)) {
        return apiRes.users.map((u) => ({
          id: u.id,
          full_name: u.full_name || u.username || u.id,
          username: u.username,
          role: u.role || 'student',
        }));
      }
    } catch (err) {
      if (isHttpAuthError(err)) throw err;
    }

    // 2. Fallback direct Supabase query (sanitized to prevent PostgREST .or() injection)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, username, role')
        .or(`full_name.ilike.%${clean}%,username.ilike.%${clean}%,custom_id.ilike.%${clean}%`)
        .limit(12);
      if (!error && Array.isArray(data)) {
        return data.map((u: any) => ({
          id: u.id,
          full_name: u.full_name || u.username || u.id,
          username: u.username,
          role: u.role || 'student',
        }));
      }
    } catch {
      // ignore
    }
    return [];
  }

  static async getTenants(): Promise<FeatureTenantOption[]> {
    try {
      const apiRes = await callAdminApi<{ success: boolean; tenants: FeatureTenantOption[] }>(
        '/api/admin/feature-tenants'
      );
      if (apiRes?.tenants && Array.isArray(apiRes.tenants)) {
        return apiRes.tenants;
      }
    } catch (err) {
      if (isHttpAuthError(err)) throw err;
      // Fallback to direct Supabase query
    }

    try {
      const { data, error } = await supabase
        .from('tenants')
        .select('id, name, slug, status')
        .order('name', { ascending: true });
      if (!error && Array.isArray(data)) {
        return data as FeatureTenantOption[];
      }
    } catch {
      // ignore
    }
    return [];
  }

  static async forceRefreshAll(
    userId?: string | null,
    userRole: string = 'super_admin',
    tenantId?: string | null,
    planId: string = 'free'
  ): Promise<void> {
    try {
      await callAdminApi('/api/admin/features/refresh', { method: 'POST' });
    } catch {
      // Fallback still clears client cache
    }
    await Promise.all([
      forceRefreshFeatures(userId, userRole, tenantId, planId),
      featureConfigSyncClient.syncNow({ force: true }),
    ]);
  }

  static async getUiSettingsState(limit = 20): Promise<AdminUiSettingsDraftState & { auditLogs: any[] }> {
    const res = await callAdminApi<
      { success: boolean; auditLogs?: any[] } & AdminUiSettingsDraftState
    >(`/api/admin/ui-settings?limit=${limit}`);
    return {
      published: res.published,
      draft: res.draft || {},
      hasDraft: Boolean(res.hasDraft),
      publishedUpdatedAt: res.publishedUpdatedAt || null,
      draftUpdatedAt: res.draftUpdatedAt || null,
      auditLogs: Array.isArray(res.auditLogs) ? res.auditLogs : [],
    };
  }

  static async saveUiSettingsDraft(patch: Partial<UiSettingsSchema>): Promise<AdminUiSettingsDraftState> {
    const res = await callAdminApi<{ success: boolean } & AdminUiSettingsDraftState>(
      '/api/admin/ui-settings',
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    return {
      published: res.published,
      draft: res.draft || {},
      hasDraft: Boolean(res.hasDraft),
      publishedUpdatedAt: res.publishedUpdatedAt || null,
      draftUpdatedAt: res.draftUpdatedAt || null,
    };
  }

  static async approveAndPublishUiSettings(
    optionalPatch?: Partial<UiSettingsSchema>,
    reason?: string
  ): Promise<AdminUiSettingsDraftState> {
    const res = await callAdminApi<{ success: boolean } & AdminUiSettingsDraftState>(
      '/api/admin/ui-settings/approve',
      {
        method: 'POST',
        body: JSON.stringify({ ...(optionalPatch || {}), ...(reason ? { reason } : {}) }),
      }
    );
    await featureConfigSyncClient.syncNow({ force: true });
    return {
      published: res.published,
      draft: res.draft || {},
      hasDraft: Boolean(res.hasDraft),
      publishedUpdatedAt: res.publishedUpdatedAt || null,
      draftUpdatedAt: res.draftUpdatedAt || null,
    };
  }

  static async discardUiSettingsDraft(): Promise<AdminUiSettingsDraftState> {
    const res = await callAdminApi<{ success: boolean } & AdminUiSettingsDraftState>(
      '/api/admin/ui-settings/draft',
      { method: 'DELETE' }
    );
    return {
      published: res.published,
      draft: res.draft || {},
      hasDraft: Boolean(res.hasDraft),
      publishedUpdatedAt: res.publishedUpdatedAt || null,
      draftUpdatedAt: res.draftUpdatedAt || null,
    };
  }

  static async getUserUiMetadata(userId: string): Promise<UserUiMetadataPayload> {
    const res = await callAdminApi<{ success: boolean; metadata: UserUiMetadataPayload }>(
      `/api/admin/users/${encodeURIComponent(userId)}/ui-metadata`
    );
    return res?.metadata || {};
  }

  static async setUserUiMetadata(
    userId: string,
    patch: UserUiMetadataPayload,
    reset = false
  ): Promise<UserUiMetadataPayload> {
    const res = await callAdminApi<{ success: boolean; metadata: UserUiMetadataPayload }>(
      `/api/admin/users/${encodeURIComponent(userId)}/ui-metadata`,
      {
        method: 'PATCH',
        body: JSON.stringify(reset ? { reset: true } : patch),
      }
    );
    return res?.metadata || {};
  }
}
