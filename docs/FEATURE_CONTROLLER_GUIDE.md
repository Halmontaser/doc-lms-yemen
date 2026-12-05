# Feature Controller Architecture & Usage Guide

Server-authoritative, tri-state (`enabled` / `locked` / `hidden`) Feature Controller unified across Express/Vercel backend (`api/`, `server.ts`) and React frontend (`src/`).

---

## 1. Architecture Overview (Hexagonal / Isomorphic Core)

One pure TypeScript core (`src/features/core/`) powers both backend and frontend with zero duplicated policy rules:

- **`src/features/core/types.ts`** — Shared types (`FeatureId`, `FeatureAccessState`, `ResolvedFeature`, `FeatureDecision`, `FeatureTransportAdapter`, `FeatureStorageAdapter`, `FeatureEngine`).
- **`src/features/core/gracePeriod.ts`** — Single source of truth for the 4-month launch grace period (`PLATFORM_LAUNCH_DATE`, `GRACE_PERIOD_EXPIRY_MS`, `isWithinGracePeriod()`, `isGracePeriodActive()`).
- **`src/features/core/features.config.ts`** — Canonical metadata & defaults for all 8 registered features (`social-hub`, `chat`, `study-party`, `deeptutor`, `classroom`, `almotahib`, `book-solutions`, `flashcards`) + `contacts`.
- **`src/features/core/resolver.ts`** — Pure `normalizeResolvedFeatures()`, `computeEffectiveState()`, `evaluateFeatureAccess()`, `createScopedTtlCache()`, and UUID sanitizers (`isUuid()`, `normalizeUuid()`).
- **`src/features/core/engine.ts`** — Reusable `createFeatureEngine({ transport, storage?, ttlMs? })` with 5-minute TTL caching, concurrent in-flight deduplication, and stale-on-error fallback scoped strictly by `userId:userRole:tenantId:planId`.

---

## 2. Cascading Priority & Security Rules

Resolution priority (highest → lowest):
1. **Dev `localStorage` / Env Override** (`lms_feature_<id>` or `VITE_FEATURE_*`)
2. **Per-User Override** (`feature_overrides.user_id`, respecting `expires_at > now()`)
3. **Per-School (Tenant) Override** (`feature_overrides.tenant_id`)
4. **Per-Role Override** (`feature_overrides.role_target`)
5. **Subscription Plan Access Map** (`platform_features.plan_access_map[plan_id]`)
6. **Global State** (`platform_features.global_state`; `'hidden'` acts as a kill-switch unless overridden by user/tenant/role)

Bypass & integrity rules:
- **Multi-role `super_admin`:** Any user with `profiles.role = 'super_admin'` OR any row in `memberships` with `role = 'super_admin'` always resolves `'enabled'` for all features (even when browsing another tenant where their local membership role is `school_admin`/`teacher`).
- **4-month Grace Period / Pioneers / Subscribers:** Upgrade `'locked'` → `'enabled'` automatically, while **never** unhiding `'hidden'` features.
- **Points Unlocks (`feature_point_unlocks`):** Redeeming a feature with gems upgrades `'locked'` → `'enabled'` on both frontend hooks and backend `FeatureGate` / `DeepTutor` routes.
- **Anti-Spoofing:** `resolve_user_features()` uses `auth.role()` and ignores caller-supplied `p_user_role`/`p_tenant_id`/`p_plan_id` for `authenticated` and `anon` JWTs; backend `createRequireSuperAdmin` and `FeatureGate` derive roles/tenants strictly from `profiles` and `memberships` outside `NODE_ENV=test`.
- **Core Safety:** Features marked `is_core = true` cannot be set to `'hidden'` (`chk_core_not_hidden` SQL constraint + API/service guard).

---

## 3. Using Feature Controller on the Backend

Defined in `api/_lib/feature_controller_router.ts` and mounted in both `api/index.ts` and `server.ts`:

```ts
const featureGate = createFeatureGate(getSupabaseAdmin);
registerFeatureControllerRoutes(app, getSupabaseAdmin, authenticateUser, requireSuperAdmin, featureGate);

// Protect any route or router:
app.get('/api/my-feature/data', authenticateUser, featureGate.require('deeptutor'), handler);

// Or check imperatively inside a multi-feature endpoint:
const decision = await featureGate.canAccess(req, 'book-solutions');
if (decision.isHidden) return res.status(503).json({ code: 'FEATURE_DISABLED' });
```

Exposed REST endpoints:
- `GET /api/features/resolved` — Public/guest-safe feature map for the caller's resolved role/tenant/plan.
- `GET /api/admin/features` — List all `platform_features` (`super_admin`).
- `GET /api/admin/feature-tenants` — List real `tenants` UUIDs for Per-School overrides (`super_admin`).
- `PATCH /api/admin/features/:id` — Update `global_state`, `unlock_cost_gems`, `requires_subscription`, or `plan_access_map` (writes `feature_audit_log` + invalidates server cache).
- `GET/POST/DELETE /api/admin/feature-overrides` — Manage user/school/role overrides with optional `expires_at` and `reason`.
- `GET /api/admin/feature-audit` — Recent audit history (`super_admin`).
- `POST /api/admin/features/refresh` — Clear server-side TTL cache (`super_admin`).

---

## 4. Using Feature Controller on the Frontend

```tsx
import { FeatureGuard, useFeatureAccess, useFeaturesMap } from '@/features';

// 1. Multiple features in one hook (e.g., sidebars / nav menus):
const { evaluate } = useFeaturesMap();
const social = evaluate('social-hub');
if (!social.isHidden) {
  // Show tab; add 🔒 badge if social.isLocked
}

// 2. Single feature + built-in points redemption:
const deeptutor = useFeatureAccess('deeptutor');
// deeptutor.state ('enabled' | 'locked' | 'hidden')
// deeptutor.redeem() -> calls points redemption & refreshes entitlements

// 3. Declarative tri-state UI guard (full-page or inline):
<FeatureGuard feature="deeptutor" mode="page">
  <DeepTutorPage />
</FeatureGuard>
```

Backward compatibility:
- `useFeature(featureId)` delegates to `useFeatureAccess(featureId)`.
- `isFeatureEnabled(featureId)` reads `lms_feature_*` → active resolved cache → env → defaults.
- All hooks (`useFeaturesMap`, `useFeatureAccess`, `useSubscription`) use `useOptionalAuth()` so SSR and unit tests outside `<AuthProvider>` render without throwing.

---

## 5. SuperAdmin Dashboard Management

Open **SuperAdmin Dashboard → `التحكم بالميزات والصلاحيات`** (`FeatureControllerTab.tsx`):
1. **Global Feature Matrix:** Toggle `enabled` / `locked` / `hidden`, edit gem unlock cost, and toggle subscription requirement.
2. **Plan Access Matrix:** Set per-plan defaults dynamically across all plans from `SubscriptionAdminService.getAdminPlans()`.
3. **Override Manager:** Search users, pick verified schools (`tenants` UUIDs), or target a role with optional expiry date and note.
4. **Audit Log & Force Refresh:** Review recent changes and force-clear both server and client caches immediately.
