import type { FeatureGate } from './feature_controller_router';
import { invalidateSystemConfigCache } from './yemen_privacy_router';
import { isUuid, normalizeUuid } from '../../src/features/core/resolver';
import {
  AdminUiSettingsDraftState,
  DEFAULT_UI_SETTINGS,
  FeatureConfigSyncSnapshot,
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
} from '../../src/features/core/uiSettings.types';

export interface BackendSyncOptions {
  featureGate: FeatureGate;
  getSupabaseAdmin: () => any;
  onInvalidate?: () => void;
}

function stripEtagQuotes(raw: string): string {
  return raw
    .trim()
    .replace(/^W\//i, '')
    .replace(/^"+|"+$/g, '');
}

function mergeGlobalSchemaPatch(base: UiSettingsSchema, patch: any): UiSettingsSchema {
  if (!patch || typeof patch !== 'object') return base;
  const mergedRoleOverrides: NonNullable<UiSettingsSchema['roleOverrides']> = {
    ...(base.roleOverrides || {}),
  };

  if (patch.roleOverrides && typeof patch.roleOverrides === 'object') {
    for (const roleKey of ['student', 'teacher', 'parent'] as const) {
      if (patch.roleOverrides[roleKey] === null) {
        delete mergedRoleOverrides[roleKey];
      } else if (patch.roleOverrides[roleKey] && typeof patch.roleOverrides[roleKey] === 'object') {
        const nextRolePatch = sanitizeUiCorePatch({
          ...(mergedRoleOverrides[roleKey] || {}),
          ...patch.roleOverrides[roleKey],
        });
        if (Object.keys(nextRolePatch).length > 0) {
          mergedRoleOverrides[roleKey] = nextRolePatch;
        } else {
          delete mergedRoleOverrides[roleKey];
        }
      }
    }
  }

  return sanitizeUiSettingsSchema({
    ...base,
    ...patch,
    announcementBanner: patch.announcementBanner
      ? { ...base.announcementBanner, ...patch.announcementBanner }
      : base.announcementBanner,
    roleOverrides: mergedRoleOverrides,
  });
}

/**
 * Stateless server-side sync coordinator pairing FeatureGate resolution with
 * dynamic UI settings (`system_app_config`) and per-user preferences (`user_learning_preferences`).
 * Computes deterministic ETag/versions from persisted timestamps so Vercel lambdas stay consistent.
 */
export class BackendFeatureConfigSyncService {
  private readonly featureGate: FeatureGate;
  private readonly getSupabaseAdmin: () => any;
  private readonly onInvalidate?: () => void;

  constructor(options: BackendSyncOptions) {
    this.featureGate = options.featureGate;
    this.getSupabaseAdmin = options.getSupabaseAdmin;
    this.onInvalidate = options.onInvalidate;
  }

  public invalidate(): void {
    this.featureGate.invalidate();
    invalidateSystemConfigCache('ui_settings');
    this.onInvalidate?.();
  }

  private async loadConfigRow(key: 'ui_settings' | 'ui_settings_draft'): Promise<{
    value: any;
    updatedAt: string | null;
  }> {
    const admin = this.getSupabaseAdmin?.();
    if (!admin || typeof admin.from !== 'function') {
      return { value: null, updatedAt: null };
    }
    try {
      const { data, error } = await admin
        .from('system_app_config')
        .select('value, updated_at')
        .eq('key', key)
        .maybeSingle();
      if (error || !data) return { value: null, updatedAt: null };
      return { value: data.value ?? null, updatedAt: data.updated_at || null };
    } catch {
      return { value: null, updatedAt: null };
    }
  }

  private async loadFeatureStamp(): Promise<string> {
    const admin = this.getSupabaseAdmin?.();
    if (!admin || typeof admin.from !== 'function') return '';
    try {
      const [pfRes, ovRes] = await Promise.all([
        admin
          .from('platform_features')
          .select('updated_at')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        admin
          .from('feature_overrides')
          .select('updated_at', { count: 'exact' })
          .order('updated_at', { ascending: false })
          .limit(1),
      ]);
      const pfStamp = String(pfRes?.data?.updated_at || '');
      const ovLatestRow = Array.isArray(ovRes?.data) ? ovRes.data[0] : ovRes?.data;
      const ovStamp = String(ovLatestRow?.updated_at || '');
      const ovCount = typeof ovRes?.count === 'number' ? String(ovRes.count) : '';
      return [pfStamp, ovStamp, ovCount].filter(Boolean).join('|');
    } catch {
      return '';
    }
  }

  public async getUserUiMetadata(userId: string): Promise<{
    metadata: UserUiMetadataPayload;
    updatedAt: string | null;
  }> {
    const admin = this.getSupabaseAdmin?.();
    const safeId = process.env.NODE_ENV === 'test' ? userId : normalizeUuid(userId);
    if (!admin || !safeId || typeof admin.from !== 'function') {
      return { metadata: {}, updatedAt: null };
    }
    try {
      const { data, error } = await admin
        .from('user_learning_preferences')
        .select('ui_settings, ui_settings_version, updated_at')
        .eq('user_id', safeId)
        .maybeSingle();
      if (error || !data) {
        return { metadata: {}, updatedAt: null };
      }
      const sanitized = sanitizeUserUiMetadataPatch(data.ui_settings);
      if (typeof data.ui_settings_version === 'number') {
        sanitized.ui_settings_version = data.ui_settings_version;
      }
      return { metadata: sanitized, updatedAt: data.updated_at || null };
    } catch {
      return { metadata: {}, updatedAt: null };
    }
  }

  public async getSnapshot(req: any): Promise<FeatureConfigSyncSnapshot> {
    const [resolved, publishedRow, featureStamp] = await Promise.all([
      this.featureGate.resolveForRequest(req),
      this.loadConfigRow('ui_settings'),
      this.loadFeatureStamp(),
    ]);

    const userId = resolved.requestContext.userId;
    const userPref = userId ? await this.getUserUiMetadata(userId) : { metadata: {}, updatedAt: null };
    const globalUiSettings = publishedRow.value
      ? sanitizeUiSettingsSchema(publishedRow.value)
      : { ...DEFAULT_UI_SETTINGS };

    const effectiveUiSettings: UiSettingsCore = resolveEffectiveUiSettings(
      globalUiSettings,
      resolved.requestContext.userRole,
      userPref.metadata,
      null
    );

    const updatedAt =
      publishedRow.updatedAt || userPref.updatedAt || featureStamp || new Date(0).toISOString();

    const version = computeDeterministicConfigVersion([
      publishedRow.updatedAt,
      featureStamp,
      userPref.updatedAt,
      userPref.metadata.ui_settings_version ?? 0,
      resolved.requestContext.userRole,
      resolved.requestContext.tenantId,
      resolved.requestContext.planId,
      JSON.stringify(effectiveUiSettings),
      Object.entries(resolved.features)
        .map(([k, f]) => `${k}:${f.state}:${f.unlockCost}`)
        .join(','),
    ]);

    return {
      version,
      updatedAt,
      features: resolved.features,
      uiSettings: effectiveUiSettings,
      globalUiSettings,
      userMetadata: userPref.metadata,
      source: 'api',
    };
  }

  public isNotModified(req: any, snapshot: FeatureConfigSyncSnapshot): boolean {
    const rawIfNoneMatch = String(req?.headers?.['if-none-match'] || '').trim();
    const rawQueryVer = String(req?.query?.sinceVersion || '').trim();
    const clientVer = rawIfNoneMatch ? stripEtagQuotes(rawIfNoneMatch) : stripEtagQuotes(rawQueryVer);
    return Boolean(clientVer && clientVer === snapshot.version);
  }

  public async getAdminDraftState(): Promise<AdminUiSettingsDraftState> {
    const [publishedRow, draftRow] = await Promise.all([
      this.loadConfigRow('ui_settings'),
      this.loadConfigRow('ui_settings_draft'),
    ]);
    const published = publishedRow.value
      ? sanitizeUiSettingsSchema(publishedRow.value)
      : { ...DEFAULT_UI_SETTINGS };
    const rawDraft = draftRow.value && typeof draftRow.value === 'object' ? draftRow.value : {};
    const hasDraft = Object.keys(rawDraft).length > 0;
    const draft = hasDraft ? sanitizeUiSettingsSchema({ ...published, ...rawDraft }) : {};

    return {
      published,
      draft,
      hasDraft,
      publishedUpdatedAt: publishedRow.updatedAt,
      draftUpdatedAt: draftRow.updatedAt,
    };
  }

  private async writeAuditLog(entry: {
    configKey: string;
    action: string;
    targetUserId?: string | null;
    actorId?: string | null;
    oldValue?: any;
    newValue?: any;
    metadata?: Record<string, any>;
  }): Promise<void> {
    const admin = this.getSupabaseAdmin?.();
    if (!admin || typeof admin.from !== 'function') return;
    try {
      await admin.from('system_config_audit_log').insert({
        config_key: entry.configKey,
        action: entry.action,
        target_user_id: entry.targetUserId ? normalizeUuid(entry.targetUserId) : null,
        actor_id: entry.actorId ? normalizeUuid(entry.actorId) : null,
        old_value: entry.oldValue ?? null,
        new_value: entry.newValue ?? null,
        metadata: entry.metadata ?? {},
      });
    } catch {
      // Non-fatal in minimal test mocks
    }
  }

  public async getConfigAuditLog(limit = 30): Promise<any[]> {
    const admin = this.getSupabaseAdmin?.();
    if (!admin || typeof admin.from !== 'function') return [];
    try {
      const { data, error } = await admin
        .from('system_config_audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(Math.min(100, Math.max(1, limit)));
      return error || !Array.isArray(data) ? [] : data;
    } catch {
      return [];
    }
  }

  public async saveDraftUiSettings(
    actorId: string,
    patch: any
  ): Promise<AdminUiSettingsDraftState> {
    const admin = this.getSupabaseAdmin?.();
    if (!admin || typeof admin.from !== 'function') {
      throw new Error('Database client unavailable');
    }

    const current = await this.getAdminDraftState();
    const baseForDraft = current.hasDraft
      ? mergeGlobalSchemaPatch(current.published, current.draft)
      : current.published;
    const nextDraft = mergeGlobalSchemaPatch(baseForDraft, patch);
    const nowIso = new Date().toISOString();

    const { error } = await admin.from('system_app_config').upsert(
      {
        key: 'ui_settings_draft',
        value: nextDraft,
        description: 'Pending SuperAdmin UI settings draft awaiting explicit approval before publish',
        is_public: false,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );
    if (error) throw new Error(error.message || 'Failed to save UI settings draft');

    await this.writeAuditLog({
      configKey: 'ui_settings_draft',
      action: 'draft_saved',
      actorId,
      oldValue: current.hasDraft ? current.draft : current.published,
      newValue: nextDraft,
    });

    return {
      published: current.published,
      draft: nextDraft,
      hasDraft: true,
      publishedUpdatedAt: current.publishedUpdatedAt,
      draftUpdatedAt: nowIso,
    };
  }

  public async approveAndPublishUiSettings(
    actorId: string,
    directPatch?: any,
    reason?: string
  ): Promise<AdminUiSettingsDraftState> {
    const admin = this.getSupabaseAdmin?.();
    if (!admin || typeof admin.from !== 'function') {
      throw new Error('Database client unavailable');
    }

    const current = await this.getAdminDraftState();
    const base = current.hasDraft
      ? mergeGlobalSchemaPatch(current.published, current.draft)
      : current.published;
    const nextPublished = directPatch ? mergeGlobalSchemaPatch(base, directPatch) : base;
    const nowIso = new Date().toISOString();

    const { error: pubErr } = await admin.from('system_app_config').upsert(
      {
        key: 'ui_settings',
        value: nextPublished,
        description: 'Published global and role-specific dynamic UI settings synced to clients',
        is_public: true,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );
    if (pubErr) throw new Error(pubErr.message || 'Failed to publish UI settings');

    await admin.from('system_app_config').upsert(
      {
        key: 'ui_settings_draft',
        value: {},
        description: 'Pending SuperAdmin UI settings draft awaiting explicit approval before publish',
        is_public: false,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );

    await this.writeAuditLog({
      configKey: 'ui_settings',
      action: 'approved_published',
      actorId,
      oldValue: current.published,
      newValue: nextPublished,
      metadata: { reason: reason || null },
    });

    this.invalidate();

    return {
      published: nextPublished,
      draft: {},
      hasDraft: false,
      publishedUpdatedAt: nowIso,
      draftUpdatedAt: nowIso,
    };
  }

  public async discardDraftUiSettings(actorId: string): Promise<AdminUiSettingsDraftState> {
    const admin = this.getSupabaseAdmin?.();
    if (!admin || typeof admin.from !== 'function') {
      throw new Error('Database client unavailable');
    }

    const current = await this.getAdminDraftState();
    const nowIso = new Date().toISOString();
    const { error } = await admin.from('system_app_config').upsert(
      {
        key: 'ui_settings_draft',
        value: {},
        description: 'Pending SuperAdmin UI settings draft awaiting explicit approval before publish',
        is_public: false,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );
    if (error) throw new Error(error.message || 'Failed to discard draft');

    await this.writeAuditLog({
      configKey: 'ui_settings_draft',
      action: 'draft_discarded',
      actorId,
      oldValue: current.draft,
      newValue: {},
    });

    return {
      published: current.published,
      draft: {},
      hasDraft: false,
      publishedUpdatedAt: current.publishedUpdatedAt,
      draftUpdatedAt: nowIso,
    };
  }

  public async updateUserUiMetadata(
    targetUserId: string,
    rawPatch: any,
    actorId: string,
    options: { isAdmin?: boolean; reset?: boolean } = {}
  ): Promise<UserUiMetadataPayload> {
    if (hasForbiddenUserMetadataKeys(rawPatch)) {
      const err: any = new Error('Forbidden metadata keys: cannot modify role, plan, or permissions via UI metadata');
      err.statusCode = 400;
      throw err;
    }

    const admin = this.getSupabaseAdmin?.();
    if (!admin || typeof admin.from !== 'function') {
      throw new Error('Database client unavailable');
    }

    const isTest = process.env.NODE_ENV === 'test';
    const safeTargetId = isTest ? targetUserId : normalizeUuid(targetUserId);
    if (!safeTargetId || (!isTest && !isUuid(safeTargetId))) {
      const err: any = new Error('Invalid target user ID');
      err.statusCode = 400;
      throw err;
    }

    const existing = await this.getUserUiMetadata(safeTargetId);
    const nextVersion = (existing.metadata.ui_settings_version || 0) + 1;
    const sanitizedPatch = options.reset ? {} : sanitizeUserUiMetadataPatch(rawPatch);
    const nextMetadata: UserUiMetadataPayload = options.reset
      ? { ui_settings_version: nextVersion }
      : {
          ...existing.metadata,
          ...sanitizedPatch,
          ui_settings_version: nextVersion,
        };

    const nowIso = new Date().toISOString();
    const { error: upsertErr } = await admin.from('user_learning_preferences').upsert(
      {
        user_id: safeTargetId,
        ui_settings: nextMetadata,
        ui_settings_version: nextVersion,
        updated_at: nowIso,
      },
      { onConflict: 'user_id' }
    );
    if (upsertErr) {
      throw new Error(upsertErr.message || 'Failed to save user UI metadata');
    }

    // Mirror only compact scalar flags (< 256B) to auth.users.user_metadata cleanly
    if (admin.auth?.admin?.getUserById && admin.auth?.admin?.updateUserById) {
      try {
        const { data: authLookup } = await admin.auth.admin.getUserById(safeTargetId);
        const existingAuthMeta = authLookup?.user?.user_metadata || {};
        await admin.auth.admin.updateUserById(safeTargetId, {
          user_metadata: {
            ...existingAuthMeta,
            ui_v: nextVersion,
            ui_density: nextMetadata.lessonListDensity || 'default',
          },
        });
      } catch {
        // Non-fatal in mock/offline contexts; canonical preferences live in user_learning_preferences
      }
    }

    if (options.isAdmin || actorId !== targetUserId) {
      await this.writeAuditLog({
        configKey: 'user_ui_metadata',
        action: options.reset ? 'user_metadata_reset' : 'user_metadata_updated',
        targetUserId: safeTargetId,
        actorId,
        oldValue: existing.metadata,
        newValue: nextMetadata,
      });
    }

    this.invalidate();
    return nextMetadata;
  }
}

export function registerFeatureConfigSyncRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  authenticateUser: any,
  requireSuperAdmin: any,
  featureGate: FeatureGate,
  existingService?: BackendFeatureConfigSyncService
): BackendFeatureConfigSyncService {
  const syncService =
    existingService ||
    new BackendFeatureConfigSyncService({
      featureGate,
      getSupabaseAdmin,
    });

  // Public/Optional-Auth unified sync endpoint with stateless ETag 304 support
  app.get('/api/v1/sync/feature-config', async (req: any, res: any) => {
    try {
      const snapshot = await syncService.getSnapshot(req);
      res.setHeader('ETag', `"${snapshot.version}"`);
      res.setHeader('Cache-Control', 'no-cache');

      if (syncService.isNotModified(req, snapshot)) {
        return res.status(304).end();
      }
      return res.json({ success: true, snapshot });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to sync feature configuration' });
    }
  });

  // Authenticated self-service UI metadata sync (blocks synthetic guests)
  app.patch('/api/v1/sync/user-metadata', authenticateUser, async (req: any, res: any) => {
    try {
      const userId = String(req.user?.id || '').trim();
      if (!userId || userId === 'guest-student-session' || userId.startsWith('guest-')) {
        return res.status(403).json({ error: 'Guest sessions store UI preferences locally only' });
      }
      const metadata = await syncService.updateUserUiMetadata(userId, req.body || {}, userId, {
        isAdmin: false,
        reset: Boolean(req.body?.reset),
      });
      const snapshot = await syncService.getSnapshot(req);
      res.setHeader('ETag', `"${snapshot.version}"`);
      return res.json({ success: true, metadata, snapshot });
    } catch (err: any) {
      const status = Number(err?.statusCode) || 500;
      return res.status(status).json({ error: err?.message || 'Failed to update user UI metadata' });
    }
  });

  // SuperAdmin Draft + Published UI Settings management
  app.get('/api/admin/ui-settings', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const limit = Number(req.query?.limit) || 30;
      const [state, auditLogs] = await Promise.all([
        syncService.getAdminDraftState(),
        syncService.getConfigAuditLog(limit),
      ]);
      return res.json({ success: true, ...state, auditLogs });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load UI settings' });
    }
  });

  app.patch('/api/admin/ui-settings', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const actorId = req.user.id;
      const { publishNow, action, reason, ...patch } = req.body || {};
      const shouldPublish = Boolean(publishNow || action === 'publish');
      const state = shouldPublish
        ? await syncService.approveAndPublishUiSettings(actorId, patch, reason)
        : await syncService.saveDraftUiSettings(actorId, patch);
      return res.json({ success: true, ...state });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to update UI settings' });
    }
  });

  app.post('/api/admin/ui-settings/approve', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const actorId = req.user.id;
      const { reason, ...optionalPatch } = req.body || {};
      const hasPatchKeys = Object.keys(optionalPatch).length > 0;
      const state = await syncService.approveAndPublishUiSettings(
        actorId,
        hasPatchKeys ? optionalPatch : undefined,
        reason
      );
      return res.json({ success: true, ...state });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to approve & publish UI settings' });
    }
  });

  app.delete('/api/admin/ui-settings/draft', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const state = await syncService.discardDraftUiSettings(req.user.id);
      return res.json({ success: true, ...state });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to discard draft' });
    }
  });

  // SuperAdmin per-user UI metadata read & assignment
  app.get('/api/admin/users/:userId/ui-metadata', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const targetUserId = String(req.params.userId || '').trim();
      const result = await syncService.getUserUiMetadata(targetUserId);
      return res.json({ success: true, userId: targetUserId, ...result });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to read user UI metadata' });
    }
  });

  app.patch('/api/admin/users/:userId/ui-metadata', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const targetUserId = String(req.params.userId || '').trim();
      const metadata = await syncService.updateUserUiMetadata(targetUserId, req.body || {}, req.user.id, {
        isAdmin: true,
        reset: Boolean(req.body?.reset),
      });
      return res.json({ success: true, userId: targetUserId, metadata });
    } catch (err: any) {
      const status = Number(err?.statusCode) || 500;
      return res.status(status).json({ error: err?.message || 'Failed to update user UI metadata' });
    }
  });

  return syncService;
}
