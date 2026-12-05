import { createFeatureEngine } from '../../src/features/core/engine';
import { FEATURES_CONFIG } from '../../src/features/core/features.config';
import { isGracePeriodActive } from '../../src/features/core/gracePeriod';
import { isValidFeatureState, normalizeResolvedFeatures } from '../../src/features/core/resolver';
import type {
  FeatureAccessState,
  FeatureDecision,
  FeatureEngine,
  FeatureEvaluationContext,
  FeatureId,
  FeatureResolutionRequestContext,
  FeatureStorageAdapter,
  ResolvedFeaturesMap,
} from '../../src/features/core/types';

const VALID_STATES = new Set<FeatureAccessState>(['enabled', 'locked', 'hidden']);

function createServerMemoryStorage(): FeatureStorageAdapter {
  const store = new Map<string, string>();
  return {
    get: (k) => (store.has(k) ? store.get(k)! : null),
    set: (k, v) => {
      store.set(k, v);
    },
    remove: (k) => {
      store.delete(k);
    },
  };
}

function readExplicitLocalOrEnvOverride(featureId: FeatureId): FeatureAccessState | null {
  if (typeof window !== 'undefined' && (window as any).localStorage) {
    try {
      const stored = (window as any).localStorage.getItem(`lms_feature_${featureId}`);
      if (stored === 'true') return 'enabled';
      if (stored === 'false') return 'hidden';
      if (isValidFeatureState(stored)) return stored;
    } catch {
      // ignore
    }
  }

  const cfg = FEATURES_CONFIG[featureId];
  if (cfg?.envVar && typeof process !== 'undefined' && process.env) {
    const envVal = process.env[cfg.envVar];
    if (envVal === 'true' || envVal === '1') return 'enabled';
    if (envVal === 'false' || envVal === '0') return 'hidden';
  }
  return null;
}

export interface CreateFeatureGateOptions {
  cacheTtlMs?: number;
  now?: () => number;
}

export interface FeatureGate {
  engine: FeatureEngine;
  resolveForRequest(req: any): Promise<{
    features: ResolvedFeaturesMap;
    context: FeatureEvaluationContext;
    requestContext: FeatureResolutionRequestContext;
  }>;
  canAccess(req: any, featureId: FeatureId): Promise<FeatureDecision>;
  attachResolved(): (req: any, res: any, next: any) => Promise<void>;
  require(featureId: FeatureId): (req: any, res: any, next: any) => Promise<void>;
  invalidate(scopeKey?: string): void;
}

export function createFeatureGate(
  getSupabaseAdmin: () => any,
  options: CreateFeatureGateOptions = {}
): FeatureGate {
  const now = options.now ?? (() => Date.now());
  const storage = createServerMemoryStorage();

  const engine = createFeatureEngine({
    ttlMs: options.cacheTtlMs ?? 5 * 60 * 1000,
    now,
    storage,
    cacheKey: 'server_resolved_features',
    transport: {
      async fetchResolved(ctx: FeatureResolutionRequestContext): Promise<ResolvedFeaturesMap> {
        const admin = getSupabaseAdmin?.();
        if (!admin || typeof admin.rpc !== 'function') {
          return normalizeResolvedFeatures(null);
        }
        const { data, error } = await admin.rpc('resolve_user_features', {
          p_user_id: ctx.userId || null,
          p_user_role: ctx.userRole || 'student',
          p_tenant_id: ctx.tenantId || null,
          p_plan_id: ctx.planId || 'free',
        });
        if (error) {
          throw new Error(error.message || 'resolve_user_features RPC error');
        }
        return normalizeResolvedFeatures(data);
      },
    },
  });

  async function extractContext(req: any): Promise<{
    requestContext: FeatureResolutionRequestContext;
    evaluationContext: FeatureEvaluationContext;
  }> {
    const admin = getSupabaseAdmin?.();
    let user = req?.user || null;

    if (!user && process.env.NODE_ENV === 'test' && req?.headers?.['x-user-id']) {
      const testRole = String(req.headers['x-user-role'] || 'student');
      user = {
        id: String(req.headers['x-user-id']),
        role: testRole,
        user_metadata: { role: testRole },
      };
    }

    if (!user && req?.headers?.authorization && admin?.auth?.getUser) {
      try {
        const token = String(req.headers.authorization).split(' ')[1];
        if (token) {
          const { data } = await admin.auth.getUser(token);
          if (data?.user) user = data.user;
        }
      } catch {
        // Optional auth: anonymous fallback
      }
    }

    const userId: string | null = user?.id || null;
    let userRole = String(user?.user_metadata?.role || user?.role || 'student').toLowerCase();
    let isPioneer = false;
    let isSubscribed = false;
    let tenantId: string | null =
      (req?.query?.tenantId && String(req.query.tenantId)) ||
      (req?.headers?.['x-tenant-id'] && String(req.headers['x-tenant-id'])) ||
      null;
    let planId = 'free';

    if (userId && admin && typeof admin.from === 'function') {
      try {
        const { data: prof } = await admin
          .from('profiles')
          .select('role, is_pioneer')
          .eq('id', userId)
          .maybeSingle();

        if (prof?.role) userRole = String(prof.role).toLowerCase();
        if (prof?.is_pioneer) {
          isPioneer = true;
          isSubscribed = true;
          planId = 'pioneer_annual';
        }
      } catch {
        // Ignore on partial mock DBs
      }

      if (userRole !== 'super_admin') {
        try {
          const { data: mems } = await admin
            .from('memberships')
            .select('tenant_id, role')
            .eq('user_id', userId);
          if (Array.isArray(mems) && mems.length > 0) {
            if (mems.some((m: any) => String(m.role).toLowerCase() === 'super_admin')) {
              userRole = 'super_admin';
            }
            if (tenantId) {
              const hasRequested = mems.some((m: any) => m.tenant_id === tenantId);
              if (!hasRequested) tenantId = mems[0].tenant_id || null;
            } else {
              tenantId = mems[0].tenant_id || null;
            }
          }
        } catch {
          // Ignore on partial mock DBs
        }

        try {
          const { data: activeSub } = await admin
            .from('subscriptions')
            .select('plan_id, status, end_date')
            .eq('user_id', userId)
            .eq('status', 'active')
            .maybeSingle();
          if (activeSub && (!activeSub.end_date || new Date(activeSub.end_date).getTime() > now())) {
            isSubscribed = true;
            if (activeSub.plan_id) planId = String(activeSub.plan_id);
          }
        } catch {
          // Ignore
        }

        if (!isSubscribed && tenantId) {
          try {
            const { data: tenantSub } = await admin
              .from('tenant_subscriptions')
              .select('plan_id, status, end_date')
              .eq('tenant_id', tenantId)
              .eq('status', 'active')
              .maybeSingle();
            if (tenantSub && (!tenantSub.end_date || new Date(tenantSub.end_date).getTime() > now())) {
              isSubscribed = true;
              planId = String(tenantSub.plan_id || 'school_standard');
            }
          } catch {
            // Ignore
          }
        }
      }
    }

    return {
      requestContext: { userId, userRole, tenantId, planId },
      evaluationContext: {
        userRole,
        isPioneer,
        isSubscribed,
        isGracePeriodActive: isGracePeriodActive(now()),
      },
    };
  }

  const resolveForRequest = async (req: any) => {
    if (req._resolvedFeatureBundle) {
      return req._resolvedFeatureBundle as {
        features: ResolvedFeaturesMap;
        context: FeatureEvaluationContext;
        requestContext: FeatureResolutionRequestContext;
      };
    }

    const { requestContext, evaluationContext } = await extractContext(req);
    const force = req?.query?.force === 'true' || req?.query?.refresh === 'true';
    const features = await engine.resolveAll(requestContext, force);
    const bundle = { features, context: evaluationContext, requestContext };
    if (req) req._resolvedFeatureBundle = bundle;
    return bundle;
  };

  const canAccess = async (req: any, featureId: FeatureId): Promise<FeatureDecision> => {
    const devOverride = readExplicitLocalOrEnvOverride(featureId);
    if (devOverride) {
      const fallbackMap = engine.getActiveCached() || normalizeResolvedFeatures(null);
      return engine.evaluate(featureId, fallbackMap, {}, devOverride);
    }

    const { features, context } = await resolveForRequest(req);
    return engine.evaluate(featureId, features, context, null);
  };

  const attachResolved = () => async (req: any, _res: any, next: any) => {
    try {
      const { features } = await resolveForRequest(req);
      req.resolvedFeatures = features;
    } catch {
      req.resolvedFeatures = normalizeResolvedFeatures(null);
    }
    next();
  };

  const require = (featureId: FeatureId) => async (req: any, res: any, next: any) => {
    try {
      const decision = await canAccess(req, featureId);
      req.featureDecision = decision;

      if (decision.isHidden) {
        return res.status(503).json({
          error: `ميزة "${decision.feature.nameAr}" معطلة حالياً في المنصة.`,
          code: 'FEATURE_DISABLED',
          featureId,
          state: 'hidden',
        });
      }

      if (decision.isLocked) {
        return res.status(403).json({
          error: `ميزة "${decision.feature.nameAr}" تتطلب ترقية الاشتراك أو فتحها بالنقاط.`,
          code: 'FEATURE_LOCKED',
          featureId,
          state: 'locked',
          unlockCost: decision.unlockCost,
          requiresSubscription: decision.requiresSubscription,
        });
      }

      next();
    } catch {
      next();
    }
  };

  const invalidate = (scopeKey?: string) => {
    engine.invalidate(scopeKey);
  };

  return {
    engine,
    resolveForRequest,
    canAccess,
    attachResolved,
    require,
    invalidate,
  };
}

export function registerFeatureControllerRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  authenticateUser: any,
  requireSuperAdmin: any,
  existingGate?: FeatureGate
) {
  const gate = existingGate || createFeatureGate(getSupabaseAdmin);
  const admin = () => getSupabaseAdmin();

  const writeAudit = async (entry: {
    feature_id: string;
    action: string;
    old_state?: string | null;
    new_state?: string | null;
    target_type: 'global' | 'plan' | 'user' | 'tenant' | 'role';
    target_id?: string | null;
    performed_by?: string | null;
    metadata?: Record<string, any>;
  }) => {
    try {
      await admin().from('feature_audit_log').insert({
        feature_id: entry.feature_id,
        action: entry.action,
        old_state: entry.old_state ?? null,
        new_state: entry.new_state ?? null,
        target_type: entry.target_type,
        target_id: entry.target_id ?? null,
        performed_by: entry.performed_by ?? null,
        metadata: entry.metadata || {},
      });
    } catch (err) {
      console.warn('[FeatureController] Audit log write failed:', err);
    }
  };

  // ── 1. Client/Guest Resolved Features Endpoint ──
  app.get('/api/features/resolved', async (req: any, res: any) => {
    try {
      const { features, context, requestContext } = await gate.resolveForRequest(req);
      return res.json({
        success: true,
        features,
        context: {
          userRole: context.userRole,
          planId: requestContext.planId,
          isGracePeriodActive: context.isGracePeriodActive,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      return res.status(200).json({
        success: true,
        fallback: true,
        features: normalizeResolvedFeatures(null),
        error: err?.message,
      });
    }
  });

  // ── 2. SuperAdmin: List All Platform Features ──
  app.get('/api/admin/features', authenticateUser, requireSuperAdmin, async (_req: any, res: any) => {
    try {
      const { data, error } = await admin()
        .from('platform_features')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ success: true, features: data || [] });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch features' });
    }
  });

  // ── 3. SuperAdmin: Update Global State / Points Cost / Plan Map ──
  app.patch('/api/admin/features/:id', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const featureId = String(req.params.id || '').trim();
      const body = req.body || {};

      const { data: existing, error: fetchErr } = await admin()
        .from('platform_features')
        .select('*')
        .eq('id', featureId)
        .maybeSingle();

      if (fetchErr) return res.status(500).json({ error: fetchErr.message });
      if (!existing) return res.status(404).json({ error: 'الميزة غير موجودة' });

      if (body.global_state !== undefined && !VALID_STATES.has(body.global_state)) {
        return res.status(400).json({ error: 'حالة غير صالحة للميزة' });
      }
      if (existing.is_core && body.global_state === 'hidden') {
        return res.status(400).json({ error: 'لا يمكن إخفاء ميزة أساسية في المنصة' });
      }

      const updates: Record<string, any> = { updated_at: new Date().toISOString() };
      if (body.global_state !== undefined) updates.global_state = body.global_state;
      if (body.unlock_cost_gems !== undefined) updates.unlock_cost_gems = Math.max(0, Number(body.unlock_cost_gems) || 0);
      if (body.requires_subscription !== undefined) updates.requires_subscription = Boolean(body.requires_subscription);
      if (body.min_plan_tier !== undefined) updates.min_plan_tier = body.min_plan_tier;
      if (body.plan_access_map !== undefined && typeof body.plan_access_map === 'object') {
        updates.plan_access_map = body.plan_access_map;
      }

      const { data: updated, error: updateErr } = await admin()
        .from('platform_features')
        .update(updates)
        .eq('id', featureId)
        .select()
        .single();

      if (updateErr) return res.status(500).json({ error: updateErr.message });

      const isPlanUpdate = body.plan_access_map !== undefined && body.global_state === undefined;
      await writeAudit({
        feature_id: featureId,
        action: isPlanUpdate ? 'update_plan_map' : 'update_global',
        old_state: isPlanUpdate ? JSON.stringify(existing.plan_access_map || {}) : existing.global_state,
        new_state: isPlanUpdate ? JSON.stringify(updated.plan_access_map || {}) : updated.global_state,
        target_type: isPlanUpdate ? 'plan' : 'global',
        target_id: featureId,
        performed_by: req.user?.id || null,
        metadata: { updates },
      });

      gate.invalidate();
      return res.json({ success: true, feature: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to update feature' });
    }
  });

  // ── 4. SuperAdmin: List Overrides ──
  app.get('/api/admin/feature-overrides', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const featureId = req.query?.featureId ? String(req.query.featureId) : null;
      let query = admin()
        .from('feature_overrides')
        .select('*')
        .order('created_at', { ascending: false });
      if (featureId) query = query.eq('feature_id', featureId);

      const { data, error } = await query;
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ success: true, overrides: data || [] });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load overrides' });
    }
  });

  // ── 5. SuperAdmin: Create/Upsert Override ──
  app.post('/api/admin/feature-overrides', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const { feature_id, user_id, tenant_id, role_target, state, reason, expires_at } = req.body || {};
      if (!feature_id || !VALID_STATES.has(state)) {
        return res.status(400).json({ error: 'feature_id و state صالحة مطلوبان' });
      }
      if (!user_id && !tenant_id && !role_target) {
        return res.status(400).json({ error: 'يجب تحديد مستهدف (مستخدم أو مدرسة أو دور)' });
      }

      const targetType: 'user' | 'tenant' | 'role' = user_id ? 'user' : tenant_id ? 'tenant' : 'role';
      const targetId = String(user_id || tenant_id || role_target);

      const payload: Record<string, any> = {
        feature_id,
        user_id: user_id || null,
        tenant_id: tenant_id || null,
        role_target: role_target || null,
        state,
        reason: reason || null,
        expires_at: expires_at || null,
        created_by: req.user?.id || null,
        updated_at: new Date().toISOString(),
      };

      // Check existing override for same (feature_id, target) to avoid partial unique conflicts cleanly
      let existingQuery = admin().from('feature_overrides').select('*').eq('feature_id', feature_id);
      if (user_id) existingQuery = existingQuery.eq('user_id', user_id);
      else if (tenant_id) existingQuery = existingQuery.eq('tenant_id', tenant_id);
      else existingQuery = existingQuery.eq('role_target', role_target);

      const { data: existingList } = await existingQuery;
      const existing = Array.isArray(existingList) ? existingList[0] : existingList;

      let saved: any = null;
      let opErr: any = null;
      if (existing?.id) {
        const resUpdate = await admin()
          .from('feature_overrides')
          .update(payload)
          .eq('id', existing.id)
          .select()
          .single();
        saved = resUpdate.data;
        opErr = resUpdate.error;
      } else {
        const resInsert = await admin()
          .from('feature_overrides')
          .insert(payload)
          .select()
          .single();
        saved = resInsert.data;
        opErr = resInsert.error;
      }

      if (opErr) return res.status(500).json({ error: opErr.message });

      await writeAudit({
        feature_id,
        action: 'create_override',
        old_state: existing?.state ?? null,
        new_state: state,
        target_type: targetType,
        target_id: targetId,
        performed_by: req.user?.id || null,
        metadata: { reason: reason || null, expires_at: expires_at || null },
      });

      gate.invalidate();
      return res.json({ success: true, override: saved });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to create override' });
    }
  });

  // ── 6. SuperAdmin: Delete Override ──
  app.delete('/api/admin/feature-overrides/:id', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const overrideId = String(req.params.id || '').trim();
      const { data: existing } = await admin()
        .from('feature_overrides')
        .select('*')
        .eq('id', overrideId)
        .maybeSingle();

      const { error } = await admin().from('feature_overrides').delete().eq('id', overrideId);
      if (error) return res.status(500).json({ error: error.message });

      if (existing) {
        const targetType: 'user' | 'tenant' | 'role' = existing.user_id
          ? 'user'
          : existing.tenant_id
            ? 'tenant'
            : 'role';
        await writeAudit({
          feature_id: existing.feature_id,
          action: 'delete_override',
          old_state: existing.state,
          new_state: null,
          target_type: targetType,
          target_id: String(existing.user_id || existing.tenant_id || existing.role_target || overrideId),
          performed_by: req.user?.id || null,
        });
      }

      gate.invalidate();
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to delete override' });
    }
  });

  // ── 7. SuperAdmin: Audit Log & Force Refresh ──
  app.get('/api/admin/feature-audit', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const limit = Math.min(Math.max(Number(req.query?.limit || 50), 1), 200);
      const { data, error } = await admin()
        .from('feature_audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ success: true, logs: data || [] });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch audit logs' });
    }
  });

  app.post('/api/admin/features/refresh', authenticateUser, requireSuperAdmin, (_req: any, res: any) => {
    gate.invalidate();
    return res.json({ success: true, timestamp: new Date().toISOString() });
  });
}
