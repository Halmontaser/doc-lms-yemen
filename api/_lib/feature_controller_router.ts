import { createFeatureEngine } from '../../src/features/core/engine';
import { FEATURES_CONFIG } from '../../src/features/core/features.config';
import { isGracePeriodActive } from '../../src/features/core/gracePeriod';
import {
  isUuid,
  isValidFeatureState,
  normalizeResolvedFeatures,
  normalizeUuid,
  validateFeatureUpdates,
} from '../../src/features/core/resolver';
import type {
  FeatureAccessState,
  FeatureDecision,
  FeatureEngine,
  FeatureEvaluationContext,
  FeatureId,
  FeatureResolutionRequestContext,
  ResolvedFeaturesMap,
} from '../../src/features/core/types';

const VALID_STATES = new Set<FeatureAccessState>(['enabled', 'locked', 'hidden']);

function readExplicitDevEnvOverride(featureId: FeatureId): FeatureAccessState | null {
  const isAllowed =
    typeof process !== 'undefined' &&
    Boolean(process.env) &&
    (process.env.NODE_ENV === 'test' ||
      (process.env.NODE_ENV !== 'production' && process.env.ALLOW_FEATURE_ENV_OVERRIDE === 'true'));
  if (!isAllowed) return null;

  const cfg = FEATURES_CONFIG[featureId];
  if (cfg?.envVar && process.env) {
    const envVal = process.env[cfg.envVar];
    if (envVal === 'true' || envVal === '1') return 'enabled';
    if (envVal === 'false' || envVal === '0') return 'hidden';
  }
  return null;
}

function sanitizeSearchTerm(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[,().%_*\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

function rejectConflictingTargets(
  normUserId: string | null,
  normTenantId: string | null,
  normRole: string | null
): number {
  return [normUserId, normTenantId, normRole].filter(Boolean).length;
}

function mapPointUnlockRows(rows: Array<{ feature_type?: string; target_id?: string }>): string[] {
  const unlocked = new Set<string>();
  for (const row of rows) {
    const ft = String(row?.feature_type || '');
    const tid = String(row?.target_id || '');
    if (ft === 'deeptutor_unit' && (tid === 'deeptutor' || tid === '*')) unlocked.add('deeptutor');
    if (ft === 'classroom' && (tid === 'classroom' || tid === '*')) unlocked.add('classroom');
    if (ft === 'almotahib' && (tid === 'almotahib' || tid === '*')) unlocked.add('almotahib');
    if (ft === 'book_answers' && (tid === 'book-solutions' || tid === '*')) unlocked.add('book-solutions');
  }
  return Array.from(unlocked);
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

  // Server engine uses scoped in-memory cache ONLY (no shared single-key storage across users)
  const engine = createFeatureEngine({
    ttlMs: options.cacheTtlMs ?? 5 * 60 * 1000,
    now,
    cacheKey: 'server_resolved_features',
    transport: {
      async fetchResolved(ctx: FeatureResolutionRequestContext): Promise<ResolvedFeaturesMap> {
        const admin = getSupabaseAdmin?.();
        if (!admin || typeof admin.rpc !== 'function') {
          return normalizeResolvedFeatures(null);
        }
        const safeUserId = process.env.NODE_ENV === 'test' ? ctx.userId || null : normalizeUuid(ctx.userId);
        const safeTenantId = process.env.NODE_ENV === 'test' ? ctx.tenantId || null : normalizeUuid(ctx.tenantId);

        const { data, error } = await admin.rpc('resolve_user_features', {
          p_user_id: safeUserId,
          p_user_role: ctx.userRole || 'student',
          p_tenant_id: safeTenantId,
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
    const isTestEnv = process.env.NODE_ENV === 'test';
    let user = req?.user || null;

    if (!user && isTestEnv && req?.headers?.['x-user-id']) {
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

    const rawUserId = user?.id ? String(user.id) : null;
    const userId = isTestEnv ? rawUserId : normalizeUuid(rawUserId);

    // NEVER trust user_metadata.role outside test env; map Supabase default 'authenticated' -> 'student'
    let userRole = 'student';
    if (isTestEnv) {
      const candidate = String(user?.user_metadata?.role || user?.role || 'student').toLowerCase();
      userRole = candidate === 'authenticated' ? 'student' : candidate;
    }

    let isPioneer = false;
    let isSubscribed = false;
    let pointUnlockedFeatureIds: string[] = [];

    const rawRequestedTenant =
      (req?.query?.tenantId && String(req.query.tenantId)) ||
      (req?.headers?.['x-tenant-id'] && String(req.headers['x-tenant-id'])) ||
      null;
    const requestedTenantId = isTestEnv ? rawRequestedTenant : normalizeUuid(rawRequestedTenant);

    // Default tenantId is strictly null until membership is verified
    let tenantId: string | null = null;
    let planId = 'free';

    if (userId && admin && typeof admin.from === 'function') {
      const [profResult, memsResult, subResult, unlocksResult] = await Promise.all([
        (async () => {
          try {
            return await admin.from('profiles').select('role, is_pioneer').eq('id', userId).maybeSingle();
          } catch {
            return { data: null };
          }
        })(),
        (async () => {
          try {
            const q = admin.from('memberships').select('tenant_id, role').eq('user_id', userId);
            return typeof q.order === 'function' ? await q.order('created_at', { ascending: true }) : await q;
          } catch {
            return { data: null };
          }
        })(),
        (async () => {
          try {
            let q = admin
              .from('subscriptions')
              .select('plan_id, status, end_date')
              .eq('user_id', userId)
              .eq('status', 'active');
            if (typeof q.order === 'function') q = q.order('created_at', { ascending: false });
            if (typeof q.limit === 'function') q = q.limit(1);
            return await q.maybeSingle();
          } catch {
            return { data: null };
          }
        })(),
        (async () => {
          try {
            return await admin
              .from('feature_point_unlocks')
              .select('feature_type, target_id')
              .eq('user_id', userId);
          } catch {
            return { data: null };
          }
        })(),
      ]);

      const prof = profResult?.data;
      if (prof?.role && String(prof.role).toLowerCase() !== 'authenticated') {
        userRole = String(prof.role).toLowerCase();
      }
      if (prof?.is_pioneer) {
        isPioneer = true;
        isSubscribed = true;
        planId = 'pioneer_annual';
      }

      const mems = memsResult?.data;
      if (Array.isArray(mems) && mems.length > 0) {
        if (mems.some((m: any) => String(m?.role || '').toLowerCase() === 'super_admin')) {
          userRole = 'super_admin';
        }
        const matched = requestedTenantId
          ? mems.find((m: any) => m.tenant_id === requestedTenantId) || mems[0]
          : mems[0];
        if (matched) {
          tenantId = matched.tenant_id || null;
          if (
            userRole !== 'super_admin' &&
            matched.role &&
            String(matched.role).toLowerCase() !== 'authenticated'
          ) {
            userRole = String(matched.role).toLowerCase();
          }
        }
      }

      if (userRole !== 'super_admin') {
        const activeSub = subResult?.data;
        if (activeSub && (!activeSub.end_date || new Date(activeSub.end_date).getTime() > now())) {
          isSubscribed = true;
          if (activeSub.plan_id) planId = String(activeSub.plan_id);
        }

        if (!isSubscribed && tenantId) {
          try {
            let tq = admin
              .from('tenant_subscriptions')
              .select('plan_id, status, end_date')
              .eq('tenant_id', tenantId)
              .eq('status', 'active');
            if (typeof tq.order === 'function') tq = tq.order('created_at', { ascending: false });
            if (typeof tq.limit === 'function') tq = tq.limit(1);
            const { data: tenantSub } = await tq.maybeSingle();
            if (tenantSub && (!tenantSub.end_date || new Date(tenantSub.end_date).getTime() > now())) {
              isSubscribed = true;
              planId = String(tenantSub.plan_id || 'school_standard');
            }
          } catch {
            // Ignore
          }
        }

        const unlocks = unlocksResult?.data;
        if (Array.isArray(unlocks) && unlocks.length > 0) {
          pointUnlockedFeatureIds = mapPointUnlockRows(unlocks);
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
        pointUnlockedFeatureIds,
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
    const { features, context } = await resolveForRequest(req);
    const devOverride =
      String(context.userRole || '').toLowerCase() === 'super_admin'
        ? null
        : readExplicitDevEnvOverride(featureId);
    return engine.evaluate(featureId, features, context, devOverride);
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
      const decision = await gateObj.canAccess(req, featureId);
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
    } catch (err: any) {
      return res.status(503).json({
        error: 'تعذر التحقق من صلاحية الميزة حالياً.',
        code: 'FEATURE_CHECK_FAILED',
        featureId,
        details: process.env.NODE_ENV === 'production' ? undefined : err?.message,
      });
    }
  };

  const invalidate = (scopeKey?: string) => {
    engine.invalidate(scopeKey);
  };

  const gateObj: FeatureGate = {
    engine,
    resolveForRequest,
    canAccess,
    attachResolved,
    require,
    invalidate,
  };

  return gateObj;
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
    res.setHeader?.('Cache-Control', 'private, no-store');
    res.setHeader?.('Vary', 'Authorization');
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
      return res.status(503).json({
        success: false,
        fallback: true,
        features: normalizeResolvedFeatures(null),
        error: err?.message || 'Feature resolution unavailable',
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

  // ── 3. SuperAdmin: List Real Tenants (UUIDs) for Override Manager ──
  app.get('/api/admin/feature-tenants', authenticateUser, requireSuperAdmin, async (_req: any, res: any) => {
    try {
      const { data, error } = await admin()
        .from('tenants')
        .select('id, name, slug, status')
        .order('name', { ascending: true });
      if (error) return res.status(500).json({ error: error.message });
      const validTenants = (data || []).filter((t: any) => isUuid(t?.id));
      return res.json({ success: true, tenants: validTenants });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch tenants' });
    }
  });

  // ── 3b. SuperAdmin: Search Users Safely Server-Side ──
  app.get('/api/admin/feature-users', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const clean = sanitizeSearchTerm(String(req.query?.q || ''));
      if (clean.length < 2) {
        return res.json({ success: true, users: [] });
      }
      const { data, error } = await admin()
        .from('profiles')
        .select('id, full_name, username, role')
        .or(`full_name.ilike.%${clean}%,username.ilike.%${clean}%,custom_id.ilike.%${clean}%`)
        .limit(12);
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ success: true, users: data || [] });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to search users' });
    }
  });

  // ── 4. SuperAdmin: Update Global State / Points Cost / Plan Map ──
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

      const validation = validateFeatureUpdates(body);
      if (!validation.ok) {
        return res.status(400).json({ error: validation.error });
      }
      if (existing.is_core && body.global_state === 'hidden') {
        return res.status(400).json({ error: 'لا يمكن إخفاء ميزة أساسية في المنصة' });
      }
      if (
        existing.is_core &&
        body.plan_access_map &&
        Object.values(body.plan_access_map).some((v) => v === 'hidden')
      ) {
        return res.status(400).json({ error: 'لا يمكن إخفاء ميزة أساسية ضمن خطط الاشتراك' });
      }

      const prevGlobalState = existing.global_state;
      const prevPlanAccessMap = existing.plan_access_map ? { ...existing.plan_access_map } : {};
      const prevUnlockCost = existing.unlock_cost_gems;
      const prevRequiresSubscription = existing.requires_subscription;

      const updates: Record<string, any> = { updated_at: new Date().toISOString() };
      if (body.global_state !== undefined) updates.global_state = body.global_state;
      if (body.unlock_cost_gems !== undefined) updates.unlock_cost_gems = Math.max(0, Number(body.unlock_cost_gems) || 0);
      if (body.requires_subscription !== undefined) updates.requires_subscription = Boolean(body.requires_subscription);
      if (body.min_plan_tier !== undefined) updates.min_plan_tier = body.min_plan_tier;
      if (body.plan_access_map !== undefined) updates.plan_access_map = body.plan_access_map;

      const { data: updated, error: updateErr } = await admin()
        .from('platform_features')
        .update(updates)
        .eq('id', featureId)
        .select()
        .single();

      if (updateErr) return res.status(500).json({ error: updateErr.message });

      const isPlanUpdate = body.plan_access_map !== undefined && body.global_state === undefined;
      const isGlobalStateUpdate = body.global_state !== undefined && body.global_state !== prevGlobalState;
      const auditAction = isPlanUpdate
        ? 'update_plan_map'
        : isGlobalStateUpdate
          ? 'update_global'
          : 'update_config';
      await writeAudit({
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
        performed_by: req.user?.id || null,
        metadata: { updates },
      });

      gate.invalidate();
      return res.json({ success: true, feature: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to update feature' });
    }
  });

  // ── 5. SuperAdmin: List Overrides ──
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

      const rows = data || [];
      if (rows.length > 0 && typeof admin().from === 'function') {
        try {
          const userIds = Array.from(new Set(rows.map((r: any) => r.user_id).filter(Boolean)));
          const tenantIds = Array.from(new Set(rows.map((r: any) => r.tenant_id).filter(Boolean)));
          const [usersRes, tenantsRes] = await Promise.all([
            userIds.length > 0
              ? admin().from('profiles').select('id, full_name, username').in('id', userIds)
              : Promise.resolve({ data: [] }),
            tenantIds.length > 0
              ? admin().from('tenants').select('id, name').in('id', tenantIds)
              : Promise.resolve({ data: [] }),
          ]);
          const userMap = new Map(
            (usersRes?.data || []).map((u: any) => [u.id, u.full_name || u.username || u.id])
          );
          const tenantMap = new Map((tenantsRes?.data || []).map((t: any) => [t.id, t.name || t.id]));
          for (const row of rows) {
            if (row.user_id) row.user_name = userMap.get(row.user_id) || row.user_id;
            if (row.tenant_id) row.tenant_name = tenantMap.get(row.tenant_id) || row.tenant_id;
          }
        } catch {
          // Best-effort server enrichment
        }
      }

      return res.json({ success: true, overrides: rows });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load overrides' });
    }
  });

  // ── 6. SuperAdmin: Create/Upsert Override ──
  app.post('/api/admin/feature-overrides', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const { feature_id, user_id, tenant_id, role_target, state, reason, expires_at } = req.body || {};
      if (!feature_id || !VALID_STATES.has(state)) {
        return res.status(400).json({ error: 'feature_id و state صالحة مطلوبان' });
      }

      const normUserId = user_id ? String(user_id).trim() : null;
      const normTenantId = tenant_id ? String(tenant_id).trim() : null;
      const normRole = role_target ? String(role_target).trim().toLowerCase() : null;
      const targetCount = rejectConflictingTargets(normUserId, normTenantId, normRole);

      if (targetCount === 0) {
        return res.status(400).json({ error: 'يجب تحديد مستهدف (مستخدم أو مدرسة أو دور)' });
      }
      if (targetCount > 1) {
        return res.status(400).json({ error: 'يجب اختيار مستهدف واحد فقط لكل استثناء (مستخدم أو مدرسة أو دور)' });
      }
      if (process.env.NODE_ENV !== 'test') {
        if (normUserId && !isUuid(normUserId)) {
          return res.status(400).json({ error: 'معرّف المستخدم يجب أن يكون UUID صالحاً' });
        }
        if (normTenantId && !isUuid(normTenantId)) {
          return res.status(400).json({ error: 'معرّف المدرسة يجب أن يكون UUID صالحاً' });
        }
      }

      try {
        const { data: featMeta } = await admin()
          .from('platform_features')
          .select('id, is_core')
          .eq('id', feature_id)
          .maybeSingle();
        if (featMeta?.is_core && state === 'hidden') {
          return res.status(400).json({ error: 'لا يمكن إخفاء ميزة أساسية عبر الاستثناءات المخصصة' });
        }
      } catch {
        // Ignore if metadata lookup unavailable in minimal mock
      }

      const targetType: 'user' | 'tenant' | 'role' = normUserId ? 'user' : normTenantId ? 'tenant' : 'role';
      const targetId = String(normUserId || normTenantId || normRole);

      // Mutually exclusive target columns
      const payload: Record<string, any> = {
        feature_id,
        user_id: targetType === 'user' ? normUserId : null,
        tenant_id: targetType === 'tenant' ? normTenantId : null,
        role_target: targetType === 'role' ? normRole : null,
        state,
        reason: reason || null,
        expires_at: expires_at || null,
        created_by: req.user?.id || null,
        updated_at: new Date().toISOString(),
      };

      let existingQuery = admin().from('feature_overrides').select('*').eq('feature_id', feature_id);
      if (targetType === 'user') existingQuery = existingQuery.eq('user_id', normUserId);
      else if (targetType === 'tenant') existingQuery = existingQuery.eq('tenant_id', normTenantId);
      else existingQuery = existingQuery.eq('role_target', normRole);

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

  // ── 7. SuperAdmin: Delete Override ──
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

  // ── 8. SuperAdmin: Audit Log & Force Refresh ──
  app.get('/api/admin/feature-audit', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const limit = Math.min(Math.max(Number(req.query?.limit || 50), 1), 200);
      const { data, error } = await admin()
        .from('feature_audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) return res.status(500).json({ error: error.message });
      const rows = data || [];
      if (rows.length > 0 && typeof admin().from === 'function') {
        try {
          const actorIds = Array.from(new Set(rows.map((r: any) => r.performed_by).filter(Boolean)));
          if (actorIds.length > 0) {
            const { data: actors } = await admin()
              .from('profiles')
              .select('id, full_name, username')
              .in('id', actorIds);
            const actorMap = new Map(
              (actors || []).map((u: any) => [u.id, u.full_name || u.username || u.id])
            );
            for (const row of rows) {
              if (row.performed_by) row.performer_name = actorMap.get(row.performed_by) || row.performed_by;
            }
          }
        } catch {
          // Best-effort actor enrichment
        }
      }
      return res.json({ success: true, logs: rows });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch audit logs' });
    }
  });

  app.post('/api/admin/features/refresh', authenticateUser, requireSuperAdmin, (_req: any, res: any) => {
    gate.invalidate();
    return res.json({ success: true, timestamp: new Date().toISOString() });
  });
}
