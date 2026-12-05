# Feature Controller (Isomorphic Backend + Frontend) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single, reusable, Hexagonal (Port/Adapter) Feature Controller engine shared across the Express/Vercel backend (`api/`, `server.ts`, `src/features/*/server/router.ts`) and React frontend (`src/`), backed by Supabase PostgreSQL (`platform_features`, `feature_overrides`, `feature_audit_log`, tamper-safe `resolve_user_features` RPC) and managed from the SuperAdmin dashboard.

**Architecture:** One pure isomorphic engine (`src/features/core/engine.ts`, `resolver.ts`, `gracePeriod.ts`, `features.config.ts`, `types.ts`) owns the canonical 8-feature registry, 4-month grace-period logic, cascading state resolution (`devOverride → user → tenant → role → plan → global`), and scoped TTL + in-flight dedup caching via pluggable `FeatureTransportAdapter` and `FeatureStorageAdapter` ports. The backend (`api/_lib/feature_controller_router.ts`) instantiates this engine with a Supabase Admin RPC transport + memory store and exposes `gate.require(featureId)`, `gate.canAccess(req, featureId)`, `gate.attachResolved()`, `GET /api/features/resolved`, and `/api/admin/features*` (invalidating cache on every write). The frontend (`src/features/core/featureController.ts`) instantiates the exact same engine with a Senior Resilience transport (`/api/features/resolved → supabase.rpc → localStorage → defaults`) and feeds `useFeaturesMap()`, `useFeatureAccess()`, backward-compatible `useFeature()`, `<FeatureGuard>`, `Dashboard.tsx`, `FeatureAdminService`, and `FeatureControllerTab`.

**Tech Stack:** Supabase PostgreSQL + RPC + RLS, Express / Vercel Serverless (`api/index.ts`, `server.ts`), React 19 + TypeScript, `motion/react`, `lucide-react`, `canvas-confetti`, `tsx --test` (`node:test` + `node:assert`)

**Spec:** [docs/superpowers/specs/2026-11-27-feature-controller-design.md](file:///E:/Books/lms_yemen/docs/superpowers/specs/2026-11-27-feature-controller-design.md)

## Global Constraints

- Zero new npm dependencies — use existing `lucide-react`, `motion/react`, `canvas-confetti`, `cn` (`src/lib/utils.ts`), and `@supabase/supabase-js`.
- **Isomorphic core boundary:** Modules under `src/features/core/` MUST NOT import Node-only built-ins (`express`, `fs`, `crypto`, `path`) or assume browser globals without `typeof` guards, because `src/features/*/index.ts` and `tsconfig.json` (`include: ["src/**/*"]`) share code across Vite browser builds, SSR (`renderToStaticMarkup`), and Node/Vercel servers.
- Arabic RTL UI (`dir="rtl"`) with the existing Slate-900 dark theme.
- Senior Resilience fallback chain: `/api/features/resolved` (via `toApiUrl()`) → direct Supabase `resolve_user_features` RPC → in-memory / `localStorage` cache (5-min TTL) → hardcoded `DEFAULT_RESOLVED_FEATURES`.
- Single Grace Period source of truth (`src/features/core/gracePeriod.ts`): reused by `src/services/subscriptionService.ts`, `api/_lib/deeptutor_router.ts`, `api/_lib/feature_controller_router.ts`, and `src/features/core/resolver.ts`. During grace period (`!isSubscriptionEnforced()`), `locked` resolves to `enabled`, while `hidden` remains `hidden`.
- `super_admin` always resolves to `enabled` for all features; `isPioneer` resolves `locked` → `enabled`; `is_core = true` features cannot be set to `hidden`.
- Full backward compatibility for `useFeature()`, `isFeatureEnabled()`, `<FeatureGuard>`, `registerStudyPartyRoutes(app, options)`, `registerSocialHubRoutes(app, options)`, and `registerDeepTutorRoutes(app, getSupabaseAdmin, authenticateUser, options)`.
- Test runner is `tsx --test` (`node:test` + `node:assert`), NOT Vitest.

## Review Focus

1. **JWT parameter spoofing on direct Supabase RPC fallback** — When `resolve_user_features()` is called directly by a client JWT (`current_setting('request.jwt.claim.role', true) = 'authenticated'`), it MUST ignore caller-supplied `p_user_role`/`p_plan_id` and derive `user_id = auth.uid()`, role from `profiles`/`memberships`, tenant from verified membership/`profiles.tenant_id`, and active plan from `profiles.is_pioneer`/`subscriptions`/`tenant_subscriptions` (honoring explicit parameters only for `service_role` backend calls and SQL verification).
2. **SSR / Provider-less `<FeatureGuard>` rendering** — `useAuth()` in `src/context/AuthContext.tsx` throws outside `<AuthProvider>`, which crashes `tests/features-ui.test.ts` (`renderToStaticMarkup`). Both `useFeatureAccess()`, `useFeaturesMap()`, and `useSubscription()` must use a non-throwing `useOptionalAuth()` helper and degrade cleanly outside `<AuthProvider>`.
3. **Backend + Frontend behavioral parity & existing route tests** — `tests/features-plugin.test.ts` toggles `setFeatureEnabled('study-party', false)` and calls `POST /api/meet/create-space`, expecting HTTP `503` with `code: 'FEATURE_DISABLED'` without Supabase; `tests/deeptutor-contract.test.ts` mocks Supabase without `.rpc()`. `featureGate.require()` must check local/dev override first, tolerate missing `.rpc()`, return `503 FEATURE_DISABLED` for `hidden` and `403 FEATURE_LOCKED` for `locked`.
4. **Expired overrides & audit RLS** — `resolve_user_features()` must filter `(expires_at IS NULL OR expires_at > now())`, and `super_admin` must have both `SELECT` and `INSERT` RLS policies on `feature_audit_log`.
5. **Migration ordering & `run_migrations.js` registration** — `supabase/migrations/` already contains `20261129000001_google_play_production_readiness.sql`, so the new migration MUST use timestamp `20261205000000_platform_features_controller.sql`, be idempotent, and be added to `run_migrations.js`.

---

## File Structure

| Action | File | Responsibility |
|:--|:--|:--|
| Create | `supabase/migrations/20261205000000_platform_features_controller.sql` | Tables, constraints, 8 seeded features, tamper-safe `resolve_user_features` RPC, RLS |
| Modify | `run_migrations.js` | Register `20261205000000_platform_features_controller.sql` |
| Modify | `src/features/core/types.ts` | Shared types (`FeatureId`, `FeatureAccessState`, `ResolvedFeature`, `FeatureDecision`, `FeatureTransportAdapter`, `FeatureStorageAdapter`, `FeatureEngine`) |
| Create | `src/features/core/gracePeriod.ts` | Single source of truth for 4-month promo launch dates & `isWithinGracePeriod()` |
| Modify | `src/features/core/features.config.ts` | Canonical 8+1 feature registry (`FEATURES_CONFIG` + `DEFAULT_RESOLVED_FEATURES`) |
| Create | `src/features/core/resolver.ts` | Pure `normalizeResolvedFeatures()`, `computeEffectiveState()`, `evaluateFeatureAccess()`, `createScopedTtlCache()` |
| Create | `src/features/core/engine.ts` | Reusable Hexagonal `createFeatureEngine({ transport, storage?, ttlMs? })` shared by backend & frontend |
| Modify | `src/services/subscriptionService.ts` | Reuse `src/features/core/gracePeriod.ts` constants (`PLATFORM_LAUNCH_DATE`, `PROMOTIONAL_GRACE_MONTHS`, `GRACE_PERIOD_EXPIRY`) |
| Create | `api/_lib/feature_controller_router.ts` | Backend `createFeatureGate()`, `require()`, `canAccess()`, `attachResolved()`, `/api/features/resolved`, `/api/admin/features*` |
| Modify | `src/features/study-party/server/router.ts` | Accept optional `featureMiddleware` in `registerStudyPartyRoutes` while keeping `options.isEnabled` |
| Modify | `src/features/social-hub/server/router.ts` | Accept optional `featureMiddleware` in `registerSocialHubRoutes` while keeping `options.isEnabled` |
| Modify | `api/_lib/deeptutor_router.ts` | Reuse `gracePeriod.ts` (`GRACE_PERIOD_EXPIRY_MS`) and optional `featureMiddleware` on protected routes |
| Modify | `api/index.ts` & `server.ts` | Mount `registerFeatureControllerRoutes` and wire `featureGate.require(...)` into feature routers (deduping `server.ts`) |
| Create | `src/features/core/featureController.ts` | Frontend engine instance (Senior Resilience transport + `localStorage` adapter) |
| Modify | `src/features/core/featureManager.ts` | `isFeatureEnabled()` checks dev override → frontend engine cache → env → defaults |
| Modify | `src/context/AuthContext.tsx` & `src/hooks/useSubscription.ts` | Export `useOptionalAuth()` and make `useSubscription()` safe outside `<AuthProvider>` |
| Create | `src/features/core/useFeatureAccess.ts` | Unified React hooks (`useFeaturesMap()` + `useFeatureAccess(id)` with built-in `redeem()`) |
| Modify | `src/features/core/useFeature.ts` & `src/features/core/index.ts` | Backward-compatible wrapper + re-exports |
| Modify | `src/features/core/FeatureGuard.tsx` | Tri-state rendering (`enabled`, `hidden`, `locked` with points unlock & upgrade CTA, `mode?: 'page' \| 'inline'`) |
| Modify | `src/pages/Dashboard.tsx` | Use `useFeaturesMap()`, tri-state sidebar/menu items (`hidden` omitted, `locked` shows `🔒`), wrap `/deeptutor/*` in `<FeatureGuard>` |
| Create | `src/services/featureAdminService.ts` | Senior Resilience admin service (`/api/admin/features*` → Supabase direct → `localStorage` cache) |
| Create | `src/components/SuperAdmin/FeatureControllerTab.tsx` | 4-section Arabic RTL Dark Slate-900 SuperAdmin UI |
| Modify | `src/components/SuperAdmin/SuperAdminDashboard.tsx` | Lazy-load and register `features` tab (`التحكم بالميزات والصلاحيات`) |
| Create | `tests/feature-controller.test.ts` | Unit + integration tests covering isomorphic `FeatureEngine`, Express `featureGate` middleware & REST routes, `FeatureGuard` SSR, and `FeatureAdminService` |

---

### Task 1: Database Migration — Tables, Seed Data, Tamper-Safe RPC, and RLS

**Files:**
- Create: `supabase/migrations/20261205000000_platform_features_controller.sql`
- Modify: `run_migrations.js`

**Interfaces:**
- Produces SQL RPC: `resolve_user_features(p_user_id UUID DEFAULT NULL, p_user_role TEXT DEFAULT 'student', p_tenant_id UUID DEFAULT NULL, p_plan_id TEXT DEFAULT 'free') RETURNS JSONB`
- Produces tables: `platform_features`, `feature_overrides`, `feature_audit_log`

- [ ] **Step 1: Write `supabase/migrations/20261205000000_platform_features_controller.sql`**

Create an idempotent migration (`CREATE TABLE IF NOT EXISTS`, `CREATE UNIQUE INDEX IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `DROP POLICY IF EXISTS` + `CREATE POLICY`, `INSERT ... ON CONFLICT (id) DO NOTHING`):
1. `platform_features`:
   - `id VARCHAR(60) PRIMARY KEY`
   - `name_ar TEXT NOT NULL`, `name_en TEXT NOT NULL`, `description_ar TEXT`, `description_en TEXT`
   - `icon TEXT NOT NULL DEFAULT 'Sparkles'`
   - `category VARCHAR(30) NOT NULL CHECK (category IN ('social', 'ai', 'content', 'collaboration', 'gamification'))`
   - `global_state VARCHAR(10) NOT NULL DEFAULT 'enabled' CHECK (global_state IN ('enabled', 'locked', 'hidden'))`
   - `unlock_cost_gems INTEGER NOT NULL DEFAULT 0 CHECK (unlock_cost_gems >= 0)`
   - `requires_subscription BOOLEAN NOT NULL DEFAULT false`
   - `min_plan_tier VARCHAR(50)`
   - `plan_access_map JSONB NOT NULL DEFAULT '{}'::jsonb`
   - `sort_order INTEGER NOT NULL DEFAULT 0`
   - `is_core BOOLEAN NOT NULL DEFAULT false`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - Constraint: `CONSTRAINT chk_core_not_hidden CHECK (NOT (is_core = true AND global_state = 'hidden'))`
2. `feature_overrides`:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `feature_id VARCHAR(60) NOT NULL REFERENCES platform_features(id) ON DELETE CASCADE`
   - `user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE`
   - `tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE`
   - `role_target VARCHAR(30)`
   - `state VARCHAR(10) NOT NULL CHECK (state IN ('enabled', 'locked', 'hidden'))`
   - `reason TEXT`, `expires_at TIMESTAMPTZ`
   - `created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - Constraint: `CONSTRAINT chk_override_has_target CHECK (user_id IS NOT NULL OR tenant_id IS NOT NULL OR role_target IS NOT NULL)`
   - Partial unique indexes:
     - `CREATE UNIQUE INDEX IF NOT EXISTS uq_feature_override_user ON feature_overrides(feature_id, user_id) WHERE user_id IS NOT NULL;`
     - `CREATE UNIQUE INDEX IF NOT EXISTS uq_feature_override_tenant ON feature_overrides(feature_id, tenant_id) WHERE tenant_id IS NOT NULL;`
     - `CREATE UNIQUE INDEX IF NOT EXISTS uq_feature_override_role ON feature_overrides(feature_id, role_target) WHERE role_target IS NOT NULL;`
3. `feature_audit_log`:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `feature_id VARCHAR(60) NOT NULL REFERENCES platform_features(id) ON DELETE CASCADE`
   - `action VARCHAR(30) NOT NULL`
   - `old_state TEXT`, `new_state TEXT`
   - `target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('global', 'plan', 'user', 'tenant', 'role'))`
   - `target_id TEXT`
   - `performed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL`
   - `metadata JSONB NOT NULL DEFAULT '{}'::jsonb`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
4. Seed all 8 features (`social-hub`, `chat`, `study-party`, `deeptutor`, `classroom`, `almotahib`, `book-solutions`, `flashcards`) with `ON CONFLICT (id) DO NOTHING`, including `plan_access_map` for `free`, `free_tier`, `term_pass`, `annual_pro`, `school_standard`, `pioneer_annual`.
5. RPC `resolve_user_features(p_user_id UUID DEFAULT NULL, p_user_role TEXT DEFAULT 'student', p_tenant_id UUID DEFAULT NULL, p_plan_id TEXT DEFAULT 'free')`:
   - `SECURITY DEFINER`, `SET search_path = public`
   - **Tamper resistance:** If `auth.uid() IS NOT NULL` AND `current_setting('request.jwt.claim.role', true) = 'authenticated'`, override `v_user_id := auth.uid()`, derive `v_user_role` from `profiles.role` / `memberships.role`, derive `v_tenant_id` only from verified membership or `profiles.tenant_id`, and derive `v_plan_id` from `profiles.is_pioneer` / active `subscriptions` / `tenant_subscriptions` (default `'free'`). When called by `service_role` or SQL console (`auth.uid() IS NULL`), honor passed parameters directly.
   - Filter active overrides by `(o.expires_at IS NULL OR o.expires_at > now())`.
   - Resolution priority: if `v_user_role = 'super_admin'` → `'enabled'`; else `COALESCE(user_override, tenant_override, role_override, plan_access_map ->> COALESCE(v_plan_id, 'free'), global_state)`.
   - Returns JSONB object keyed by `feature.id` containing `{ state, name_ar, name_en, description_ar, description_en, icon, category, unlock_cost, requires_subscription, is_core, sort_order }`.
   - `GRANT EXECUTE ON FUNCTION resolve_user_features(UUID, TEXT, UUID, TEXT) TO anon, authenticated, service_role;`
6. RLS policies:
   - Super admin predicate: `(EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin') OR EXISTS (SELECT 1 FROM memberships WHERE user_id = auth.uid() AND role = 'super_admin'))`
   - `platform_features`: `SELECT` for `anon, authenticated` (`USING (true)`); `ALL` for `authenticated` super_admin.
   - `feature_overrides`: `SELECT` own (`user_id = auth.uid()`); `ALL` for `authenticated` super_admin.
   - `feature_audit_log`: `SELECT` and `INSERT` for `authenticated` super_admin.

- [ ] **Step 2: Register migration in `run_migrations.js`**

Add `'20261205000000_platform_features_controller.sql'` to `filesToRun` in `run_migrations.js`.

- [ ] **Step 3: Push migration to Supabase & verify RPC via `lms_query_db`**

Run: `npx supabase db push` (or `node run_migrations.js` if DB password is set), then run via `lms_query_db`:
1. `SELECT resolve_user_features(NULL, 'student', NULL, 'free') AS res;` → verify `deeptutor.state = 'locked'` and `social-hub.state = 'enabled'`.
2. `SELECT resolve_user_features(NULL, 'super_admin', NULL, 'free') AS res;` → verify all 8 features have `state = 'enabled'`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20261205000000_platform_features_controller.sql run_migrations.js
git commit -m "feat(db): add platform_features, feature_overrides, audit log, and tamper-safe resolve_user_features RPC"
```

---

### Task 2: Isomorphic Hexagonal Core (`types.ts`, `gracePeriod.ts`, `features.config.ts`, `resolver.ts`, `engine.ts`)

**Files:**
- Modify: `src/features/core/types.ts`
- Create: `src/features/core/gracePeriod.ts`
- Modify: `src/features/core/features.config.ts`
- Create: `src/features/core/resolver.ts`
- Create: `src/features/core/engine.ts`
- Modify: `src/services/subscriptionService.ts`
- Test: `tests/feature-controller.test.ts`

**Interfaces:**
- `types.ts`: `FeatureId`, `FeatureAccessState = 'enabled' | 'locked' | 'hidden'`, `FeatureCategory`, `RedeemFeatureType`, `ResolvedFeature`, `ResolvedFeaturesMap`, `FeatureEvaluationContext`, `FeatureDecision`, `FeatureTransportAdapter`, `FeatureStorageAdapter`, `FeatureEngine`
- `gracePeriod.ts`: `PLATFORM_LAUNCH_DATE`, `PROMOTIONAL_GRACE_MONTHS`, `GRACE_PERIOD_EXPIRY`, `GRACE_PERIOD_EXPIRY_MS`, `isWithinGracePeriod(nowMs?: number, envOverride?: string): boolean`, `getGracePeriodStatus(nowMs?: number)`
- `features.config.ts`: `FEATURES_CONFIG` (canonical registry including `redeemFeatureType`, `unlockCost`, `requiresSubscription`, `routes`, `apiBase`), `DEFAULT_RESOLVED_FEATURES: ResolvedFeaturesMap`
- `resolver.ts`: `normalizeResolvedFeatures(raw: unknown): ResolvedFeaturesMap`, `computeEffectiveState(...)`, `evaluateFeatureAccess(...)`, `createScopedTtlCache<T>(ttlMs)`
- `engine.ts`: `createFeatureEngine({ transport, storage?, cacheKey?, ttlMs?, now? }): FeatureEngine` with `resolveAll(ctx, force?)`, `evaluate(featureId, ctx, devOverride?)`, `getCached(scopeKey?)`, `getActiveCached()`, `invalidate(scopeKey?)`

- [ ] **Step 1: Write failing unit tests for the isomorphic core & `FeatureEngine` in `tests/feature-controller.test.ts`**

Write tests asserting:
1. `DEFAULT_RESOLVED_FEATURES` contains all 8 features (`social-hub`, `chat`, `study-party`, `deeptutor`, `classroom`, `almotahib`, `book-solutions`, `flashcards`).
2. `isWithinGracePeriod(Date.parse('2026-10-01T00:00:00Z'))` returns `true`; `isWithinGracePeriod(Date.parse('2027-02-01T00:00:00Z'))` returns `false`.
3. `computeEffectiveState`:
   - `super_admin` + `'hidden'` → `'enabled'`
   - `isGracePeriodActive: true` + `'locked'` → `'enabled'`
   - `isGracePeriodActive: true` + `'hidden'` → `'hidden'`
   - `isPioneer: true` + `'locked'` → `'enabled'`
   - `isSubscribed: true, requiresSubscription: true` + `'locked'` → `'enabled'`
   - Free user (`isGracePeriodActive: false, isSubscribed: false`) + `'locked'` → `'locked'`
4. `evaluateFeatureAccess`: dev override overrides server state; returns `redeemFeatureType: 'deeptutor_unit'` and `unlockCost: 40` for `deeptutor`.
5. `createFeatureEngine` with mock `transport` and in-memory `storage`:
   - Deduplicates concurrent `resolveAll` calls for the same scope (`transport.fetchResolved` called once).
   - Serves cached state within TTL and falls back to stale `storage` / `DEFAULT_RESOLVED_FEATURES` if `transport` rejects.
   - `invalidate()` forces next `resolveAll` to re-fetch.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/feature-controller.test.ts`
Expected: FAIL because `gracePeriod.ts`, `resolver.ts`, and `engine.ts` do not exist yet.

- [ ] **Step 3: Implement `types.ts`, `gracePeriod.ts`, `features.config.ts`, `resolver.ts`, `engine.ts`, and wire `subscriptionService.ts`**

- Keep zero Node-only imports and guard `localStorage`, `process`, and `import.meta.env` via `typeof` checks.
- In `src/services/subscriptionService.ts` lines 59-106, import & re-export `PLATFORM_LAUNCH_DATE`, `PROMOTIONAL_GRACE_MONTHS`, `GRACE_PERIOD_EXPIRY`, and delegate date/env grace-period math to `isWithinGracePeriod()` in `../features/core/gracePeriod`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx tsx --test tests/feature-controller.test.ts && npx tsc --noEmit`
Expected: PASS and `tsc --noEmit` exits 0.

- [ ] **Step 5: Commit**

```bash
git add src/features/core/types.ts src/features/core/gracePeriod.ts src/features/core/features.config.ts src/features/core/resolver.ts src/features/core/engine.ts src/services/subscriptionService.ts tests/feature-controller.test.ts
git commit -m "feat(features): add isomorphic FeatureEngine, canonical registry, and shared gracePeriod"
```

---

### Task 3: Reusable Backend Feature Gate & REST API (`api/_lib/`, `server.ts`, `api/index.ts`)

**Files:**
- Create: `api/_lib/feature_controller_router.ts`
- Modify: `src/features/study-party/server/router.ts`
- Modify: `src/features/social-hub/server/router.ts`
- Modify: `api/_lib/deeptutor_router.ts`
- Modify: `api/index.ts`
- Modify: `server.ts`
- Modify: `tests/feature-controller.test.ts`

**Interfaces:**
- `api/_lib/feature_controller_router.ts`:
  - `createFeatureGate(getSupabaseAdmin: () => any, options?: { cacheTtlMs?: number; now?: () => number })` returning:
    - `engine: FeatureEngine`
    - `resolveForRequest(req): Promise<{ features: ResolvedFeaturesMap; context: FeatureEvaluationContext }>`
    - `canAccess(req, featureId: FeatureId): Promise<FeatureDecision>`
    - `attachResolved(): (req: any, res: any, next: any) => Promise<void>`
    - `require(featureId: FeatureId): (req: any, res: any, next: any) => Promise<void>` (attaches `req.featureDecision`, returns `503 FEATURE_DISABLED` on `hidden` and `403 FEATURE_LOCKED` on `locked`)
    - `invalidate(scopeKey?: string): void`
  - `registerFeatureControllerRoutes(app: any, getSupabaseAdmin: () => any, authenticateUser: any, requireSuperAdmin: any, featureGate?: ReturnType<typeof createFeatureGate>)` exposing:
    - `GET /api/features/resolved` (guest-safe optional auth)
    - `GET /api/admin/features`, `PATCH /api/admin/features/:id` (`authenticateUser, requireSuperAdmin` — enforces `is_core` guard, writes `feature_audit_log`, calls `gate.invalidate()`)
    - `GET /api/admin/feature-overrides`, `POST /api/admin/feature-overrides`, `DELETE /api/admin/feature-overrides/:id` (`authenticateUser, requireSuperAdmin` — writes audit log + calls `gate.invalidate()`)
    - `GET /api/admin/feature-audit`, `POST /api/admin/features/refresh` (`authenticateUser, requireSuperAdmin`)

- [ ] **Step 1: Add failing backend integration tests in `tests/feature-controller.test.ts`**

Using an in-process Express app + mock Supabase (`rpc` + `.from(...)`), test:
1. `GET /api/features/resolved` returns resolved features for anonymous/guest user without 401 and caches repeated calls within TTL.
2. `featureGate.require('deeptutor')` returns `403` (`code: 'FEATURE_LOCKED'`) when grace period is expired and RPC returns `locked` for free student; allows `super_admin` (`200`); returns `503` (`code: 'FEATURE_DISABLED'`) when `hidden`.
3. `PATCH /api/admin/features/social-hub` updates DB, writes `feature_audit_log`, and calls `gate.invalidate()` so the next `GET /api/social/status` returns `503` immediately.
4. `PATCH /api/admin/features/social-hub` rejects `global_state: 'hidden'` with `400` if `is_core === true`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/feature-controller.test.ts`
Expected: FAIL because `api/_lib/feature_controller_router.ts` does not exist yet.

- [ ] **Step 3: Implement `api/_lib/feature_controller_router.ts`**

- Instantiate `createFeatureEngine` from `../src/features/core/engine` with a Supabase Admin `.rpc('resolve_user_features', ...)` transport adapter.
- In `canAccess` / `require(featureId)`: check synchronous `isFeatureEnabled(featureId)` local/test override first (so `tests/features-plugin.test.ts` continues to work synchronously with zero DB dependency), then evaluate server policy via `engine`.
- Support `NODE_ENV === 'test'` header extraction (`x-user-id`, `x-user-role`) matching `api/index.ts:172` and tolerate mock Supabase objects lacking `.rpc()`.

- [ ] **Step 4: Wire `featureGate` into `study-party`, `social-hub`, `deeptutor_router.ts`, `api/index.ts`, and `server.ts`**

- `src/features/study-party/server/router.ts`: accept `options?: { isEnabled?: () => boolean; featureMiddleware?: any }`; apply `featureMiddleware` before handler (defaulting to existing `checkEnabled()` when omitted).
- `src/features/social-hub/server/router.ts`: same pattern for `/api/social/status`.
- `api/_lib/deeptutor_router.ts`: replace duplicated `DEEPTUTOR_GRACE_EXPIRY_MS` calculation with `GRACE_PERIOD_EXPIRY_MS` from `../../src/features/core/gracePeriod`, add optional `featureMiddleware?: any` to `DeepTutorRouterOptions`, and apply it to `/api/deeptutor/context`, `/api/deeptutor/chat`, `/api/deeptutor/questions`, `/api/deeptutor/mastery/:bookId`.
- `api/index.ts` and `server.ts`: instantiate `featureGate = createFeatureGate(...)`, mount `registerFeatureControllerRoutes(...)`, and pass `featureMiddleware: featureGate.require(...)` into `registerStudyPartyRoutes`, `registerSocialHubRoutes`, and `registerDeepTutorRoutes` (removing the duplicate `registerStudyPartyRoutes` / `registerSocialHubRoutes` calls in `server.ts`).

- [ ] **Step 5: Run backend + contract tests and typecheck**

Run: `npx tsx --test tests/feature-controller.test.ts tests/features-plugin.test.ts tests/deeptutor-contract.test.ts && npx tsc --noEmit`
Expected: All PASS and `tsc --noEmit` exits 0.

- [ ] **Step 6: Commit**

```bash
git add api/_lib/feature_controller_router.ts api/_lib/deeptutor_router.ts src/features/study-party/server/router.ts src/features/social-hub/server/router.ts api/index.ts server.ts tests/feature-controller.test.ts
git commit -m "feat(api): add reusable backend FeatureGate middleware and /api/features endpoints"
```

---

### Task 4: Frontend Client Engine & `featureManager.ts` Bridge

**Files:**
- Create: `src/features/core/featureController.ts`
- Modify: `src/features/core/featureManager.ts`
- Modify: `tests/feature-controller.test.ts`

**Interfaces:**
- `fetchResolvedFeatures(userId?: string | null, userRole?: string, tenantId?: string | null, planId?: string, force?: boolean): Promise<ResolvedFeaturesMap>`
- `getCachedFeatures(scopeKey?: string): ResolvedFeaturesMap`
- `getActiveCachedFeatures(): ResolvedFeaturesMap | null`
- `resolveFeatureState(featureId: FeatureId, features: ResolvedFeaturesMap): FeatureAccessState`
- `clearFeatureCache(): void`
- `forceRefreshFeatures(userId?: string | null, userRole?: string, tenantId?: string | null, planId?: string): Promise<ResolvedFeaturesMap>`

- [ ] **Step 1: Add failing frontend engine & `isFeatureEnabled` tests to `tests/feature-controller.test.ts`**

Test with mocked `window.localStorage`:
1. `getCachedFeatures` returns `DEFAULT_RESOLVED_FEATURES` when cache is empty or older than 5 minutes, and returns cached map when fresh.
2. `isFeatureEnabled(featureId)` honors `lms_feature_*` first (`'false'` → `false`, `'true'` → `true`), then active engine cache (`state === 'enabled'`), then `FEATURES_CONFIG` defaults.
3. `resolveFeatureState` applies `lms_feature_*` dev override on top of server state.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/feature-controller.test.ts`
Expected: FAIL because `featureController.ts` does not exist yet.

- [ ] **Step 3: Implement `src/features/core/featureController.ts` and update `src/features/core/featureManager.ts`**

- Instantiate `createFeatureEngine` from `./engine` with a `localStorage` storage adapter (`CACHE_KEY = 'lms_resolved_features'`, `TTL = 5 * 60 * 1000`) and a chained Senior Resilience transport:
  1. `fetch(toApiUrl('/api/features/resolved?...'))` with bearer token if Supabase session exists.
  2. Fallback to direct `supabase.rpc('resolve_user_features', ...)` if `/api` is unreachable or returns non-2xx.
- `forceRefreshFeatures()` calls `engine.invalidate()`, re-fetches, and dispatches `window.dispatchEvent(new CustomEvent('lms_features_updated'))`.
- Update `featureManager.ts` `isFeatureEnabled()` to check `lms_feature_*` → `getActiveCachedFeatures()` → env / `FEATURES_CONFIG` / `manifestsRegistry`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx tsx --test tests/feature-controller.test.ts tests/features-plugin.test.ts && npx tsc --noEmit`
Expected: PASS and `tsc --noEmit` exits 0.

- [ ] **Step 5: Commit**

```bash
git add src/features/core/featureController.ts src/features/core/featureManager.ts tests/feature-controller.test.ts
git commit -m "feat(features): add Senior Resilience frontend engine adapter and featureManager bridge"
```

---

### Task 5: Unified SSR-Safe `useFeaturesMap()`, `useFeatureAccess()`, and `useFeature()`

**Files:**
- Modify: `src/context/AuthContext.tsx`
- Modify: `src/hooks/useSubscription.ts`
- Create: `src/features/core/useFeatureAccess.ts`
- Modify: `src/features/core/useFeature.ts`
- Modify: `src/features/core/index.ts`
- Modify: `tests/feature-controller.test.ts`

**Interfaces:**
- `AuthContext.tsx`: `export const useOptionalAuth = (): AuthContextType | null => useContext(AuthContext) ?? null;`
- `useFeatureAccess.ts`:
  - `export function useFeaturesMap(): { features: ResolvedFeaturesMap; evaluate: (featureId: FeatureId) => FeatureDecision; loading: boolean; refresh: () => Promise<ResolvedFeaturesMap> }`
  - `export function useFeatureAccess(featureId: FeatureId): UseFeatureAccessReturn` returning `{ state, isEnabled, isLocked, isHidden, feature, unlockCost, canUnlockWithPoints, needsSubscriptionUpgrade, redeemFeatureType, isGracePeriodActive, redeem, setEnabled, allFeatures, loading, refresh }`

- [ ] **Step 1: Add `useOptionalAuth()` in `src/context/AuthContext.tsx` and update `src/hooks/useSubscription.ts`**

- Export `useOptionalAuth()` returning `useContext(AuthContext) ?? null` (leaving `useAuth()` unchanged).
- In `src/hooks/useSubscription.ts` line 12, use `useOptionalAuth()` with safe fallbacks (`user = null`, `activeTenant = null`, `isGuest = false`) so `useSubscription()` works safely in SSR tests without `<AuthProvider>`.

- [ ] **Step 2: Implement `src/features/core/useFeatureAccess.ts`, update `useFeature.ts` & `core/index.ts`**

- `useFeaturesMap()` fetches once via `fetchResolvedFeatures()` (deduped by `FeatureEngine`), listens to `'lms_features_updated'` and `subscribeToFeatureChanges`, and provides `evaluate(featureId)` using `evaluateFeatureAccess()` + `useSubscription()`.
- `useFeatureAccess(featureId)` builds on `useFeaturesMap()` and exposes a built-in `redeem(targetId?: string)` action calling `subscriptionService.redeemFeatureWithPoints(...)` + `refresh()`.
- `useFeature(featureId)` delegates to `useFeatureAccess(featureId)` and returns `{ isEnabled, manifest, setEnabled, toggle }`.
- Re-export `gracePeriod`, `resolver`, `engine`, `featureController`, and `useFeatureAccess` from `src/features/core/index.ts`.

- [ ] **Step 3: Run tests and typecheck**

Run: `npx tsx --test tests/feature-controller.test.ts tests/features-ui.test.ts tests/features-plugin.test.ts && npx tsc --noEmit`
Expected: All PASS (including existing SSR tests in `tests/features-ui.test.ts`!) and `tsc --noEmit` exits 0.

- [ ] **Step 4: Commit**

```bash
git add src/context/AuthContext.tsx src/hooks/useSubscription.ts src/features/core/useFeatureAccess.ts src/features/core/useFeature.ts src/features/core/index.ts tests/feature-controller.test.ts
git commit -m "feat(features): add SSR-safe useFeaturesMap, useFeatureAccess, and useFeature wrapper"
```

---

### Task 6: Tri-State `FeatureGuard` Component & `Dashboard.tsx` Integration

**Files:**
- Modify: `src/features/core/FeatureGuard.tsx`
- Modify: `src/pages/Dashboard.tsx`
- Modify: `tests/feature-controller.test.ts`

**Interfaces:**
- `FeatureGuardProps`: existing `{ feature?, featureId?, children?, fallback?, showDisabledNotice? }` plus optional `{ lockedFallback?, mode?: 'page' | 'inline' }`

- [ ] **Step 1: Add failing SSR tri-state tests in `tests/feature-controller.test.ts`**

Test `renderToStaticMarkup(<MemoryRouter><FeatureGuard feature="deeptutor">...</FeatureGuard></MemoryRouter>)`:
1. `enabled` → renders children.
2. `hidden` (`lms_feature_study-party = 'false'`) → with `showDisabledNotice: false` returns `""`; with default `showDisabledNotice: true` renders Arabic disabled notice (`غير مفع` + `لوحة التحكم الرئيسية`), keeping `tests/features-ui.test.ts` passing.
3. `locked` (via cached `deeptutor` `state: 'locked'` + `lms_subscription_enforced = 'true'`) → renders lock modal with Arabic feature name (`المعلم الذكي`), upgrade CTA (`ترقية الاشتراك`), and points cost/unlock indicator (`💎`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/feature-controller.test.ts`
Expected: FAIL before `FeatureGuard` tri-state update.

- [ ] **Step 3: Update `src/features/core/FeatureGuard.tsx` and `src/pages/Dashboard.tsx`**

- In `FeatureGuard.tsx`: render `{children}` for `enabled`, `fallback ?? (showDisabledNotice ? disabledNotice : null)` for `hidden`, and `lockedFallback ?? LockModal` for `locked` (using `useFeatureAccess(targetId)` and its `redeem()` helper + `/subscriptions` CTA).
- In `Dashboard.tsx`:
  - Replace the three `useFeature` calls (lines 269-271) with `const { evaluate } = useFeaturesMap();` and derive `studyPartyAccess`, `socialHubAccess`, `chatAccess`, `deeptutorAccess`.
  - Hide sidebar/user-menu items (`lines 547, 613, 622, 724, 810, 818, 1215`) when `isHidden`; show `lockBadge="🔒"` when `isLocked`; wrap `/deeptutor/*` route element (`line 1498`) in `<FeatureGuard feature="deeptutor">`.

- [ ] **Step 4: Run tests, typecheck, and production build**

Run: `npx tsx --test tests/feature-controller.test.ts tests/features-ui.test.ts && npx tsc --noEmit && npm run build`
Expected: PASS and Vite build exits 0.

- [ ] **Step 5: Commit**

```bash
git add src/features/core/FeatureGuard.tsx src/pages/Dashboard.tsx tests/feature-controller.test.ts
git commit -m "feat(ui): upgrade FeatureGuard and Dashboard to tri-state feature access"
```

---

### Task 7: Feature Admin Service & SuperAdmin Feature Controller Tab

**Files:**
- Create: `src/services/featureAdminService.ts`
- Create: `src/components/SuperAdmin/FeatureControllerTab.tsx`
- Modify: `src/components/SuperAdmin/SuperAdminDashboard.tsx`
- Modify: `tests/feature-controller.test.ts`

**Interfaces:**
- `FeatureAdminService`: `getAllFeatures()`, `updateFeature(featureId, updates, performedBy?)`, `getOverrides(featureId?)`, `createOverride(input)`, `deleteOverride(overrideId, performedBy?)`, `getAuditLog(limit?)`, `searchUsers(query)`, `forceRefreshAll()`

- [ ] **Step 1: Add failing `FeatureAdminService` tests in `tests/feature-controller.test.ts`**

Test:
1. `getAllFeatures()` returns fallback list from `localStorage` / defaults when API and Supabase are unavailable.
2. `updateFeature()` rejects setting `global_state: 'hidden'` on a feature with `is_core: true`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/feature-controller.test.ts`
Expected: FAIL because `featureAdminService.ts` does not exist yet.

- [ ] **Step 3: Implement `src/services/featureAdminService.ts`**

Follow Senior Resilience: try `/api/admin/features*` (via `toApiUrl()` + bearer token, which invalidates backend cache immediately!) → fall back to direct Supabase tables (`platform_features`, `feature_overrides`, `feature_audit_log`) → fall back to `localStorage` (`lms_admin_features_cache`). Call `clearFeatureCache()` after every mutation.

- [ ] **Step 4: Implement `src/components/SuperAdmin/FeatureControllerTab.tsx` and wire into `SuperAdminDashboard.tsx`**

- Use `motion/react`, `lucide-react`, `cn` (`../../lib/utils`), `canvas-confetti`, `SubscriptionAdminService.getPlans()`, and `superAdminService.getSchools()`.
- Build 4 RTL Slate-900 sections:
  - **A: Global Feature Matrix (`التحكم العام بالميزات`)** — 3-way state toggle (`enabled` / `locked` / `hidden`, disabled for `is_core`), points cost input, `requires_subscription` switch.
  - **B: Plan Access Matrix (`صلاحيات الباقات`)** — dynamic plan columns from `SubscriptionAdminService.getPlans()`.
  - **C: Override Manager (`الاستثناءات المخصصة`)** — target (`user` / `tenant` / `role`), live search, optional `expires_at` + `reason`, active list with delete.
  - **D: Audit Log (`سجل التغييرات`)** — last 50 audit entries + Force Refresh button (`تحديث الكاش الفوري`).
- Register lazy-loaded `FeatureControllerTab` in `SuperAdminDashboard.tsx` (`activeTab` union + `tabsConfig` entry `{ id: 'features', label: 'التحكم بالميزات والصلاحيات', icon: Sliders }`).

- [ ] **Step 5: Run full verification suite**

Run:
1. `npx tsc --noEmit`
2. `npx tsx --test tests/feature-controller.test.ts tests/deeptutor-contract.test.ts`
3. `npm run test:features`
4. `npm run build`
Expected: All commands exit 0 with zero failures.

- [ ] **Step 6: Commit**

```bash
git add src/services/featureAdminService.ts src/components/SuperAdmin/FeatureControllerTab.tsx src/components/SuperAdmin/SuperAdminDashboard.tsx tests/feature-controller.test.ts
git commit -m "feat(admin): add FeatureAdminService and SuperAdmin FeatureControllerTab"
```
