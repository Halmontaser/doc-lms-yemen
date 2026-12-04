# Feature Controller — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a server-authoritative Feature Controller that lets the SuperAdmin dynamically enable/disable/lock platform features (Social Hub, Chat, DeepTutor, Classroom, Study Party, etc.) globally, per-school, per-plan, and per-user — with smart integration into the existing Points Economy and Subscription system.

**Architecture:** A `platform_features` table in Supabase stores global feature states and plan access maps. A `feature_overrides` table handles per-user/school/role granular overrides. A PostgreSQL RPC function resolves the final tri-state (`enabled`/`locked`/`hidden`) using cascading priority. The client fetches resolved features once and caches for 5 minutes (Senior Resilience pattern). A new SuperAdmin tab provides the admin UI.

**Tech Stack:** Supabase PostgreSQL + RPC + RLS, React 18 + TypeScript, Framer Motion, Lucide icons

**Spec:** [docs/superpowers/specs/2026-11-27-feature-controller-design.md](file:///E:/Books/lms_yemen/docs/superpowers/specs/2026-11-27-feature-controller-design.md)

## Global Constraints

- No new npm dependencies (use existing lucide, framer-motion, cn, supabase-js)
- Arabic RTL UI with existing Slate-900 dark theme
- Senior Resilience fallback chain: API → Supabase direct → localStorage cache → hardcoded defaults
- Must honor 4-month Grace Period (locked → enabled during promo)
- Super admin and pioneers always bypass all locks
- Backward compatible with existing `useFeature()` and `<FeatureGuard>` consumers

## Review Focus

1. **Grace period bypass correctness** — `locked` features must resolve to `enabled` during grace period for ALL users, never accidentally locking a student out of content that was previously free
2. **Cache staleness** — after admin toggles a feature, users on cached state must get the update within 5 minutes (TTL expiry); manual "force refresh" in admin panel resets the flag
3. **RPC failure resilience** — if `resolve_user_features()` fails (network, Supabase outage), the client must fall back to cached state → then hardcoded defaults, never showing a blank screen
4. **Super admin self-lock prevention** — the `is_core` flag and super_admin bypass must prevent an admin from accidentally hiding ALL features and locking themselves out
5. **Plan access map consistency** — when a new subscription plan is created in SuperadminPlansStudio, the Feature Controller's plan_access_map should still work (unknown plans fall back to global_state)

---

### Task 1: Database Migration — Tables, Seed Data, RPC, RLS

**Files:**
- Create: `supabase/migrations/20261128100000_platform_features_controller.sql`

**Steps:**

- [ ] Create `platform_features` table with columns: `id` (PK VARCHAR(60)), `name_ar`, `name_en`, `description_ar`, `description_en`, `icon` (TEXT, Lucide icon name), `category` (VARCHAR(30): social/ai/content/collaboration/gamification), `global_state` (VARCHAR(10): enabled/locked/hidden), `unlock_cost_gems` (INTEGER), `requires_subscription` (BOOLEAN), `min_plan_tier` (VARCHAR(50) nullable), `plan_access_map` (JSONB), `sort_order` (INTEGER), `is_core` (BOOLEAN), `created_at`, `updated_at`

- [ ] Create `feature_overrides` table with columns: `id` (UUID PK), `feature_id` (FK → platform_features), `user_id` (FK nullable), `tenant_id` (FK nullable), `role_target` (VARCHAR(30) nullable), `state` (VARCHAR(10)), `reason` (TEXT), `expires_at` (TIMESTAMPTZ nullable), `created_by` (FK), `created_at`, `updated_at`. Add unique constraints: `(feature_id, user_id)`, `(feature_id, tenant_id)`, `(feature_id, role_target)`

- [ ] Create `feature_audit_log` table with columns: `id` (UUID PK), `feature_id` (FK), `action` (VARCHAR(20)), `old_state`, `new_state`, `target_type` (VARCHAR(20): global/user/tenant/role), `target_id` (TEXT), `performed_by` (FK), `metadata` (JSONB), `created_at`

- [ ] Seed 8 default platform features (social-hub, chat, study-party, deeptutor, classroom, almotahib, book-solutions, flashcards) with correct plan_access_map JSON for each existing plan (free, term_pass, annual_pro, school_standard, pioneer_annual)

- [ ] Create `resolve_user_features(p_user_id UUID, p_user_role TEXT, p_tenant_id UUID, p_plan_id TEXT)` RPC function that iterates all features and resolves state using cascading priority: global → plan_access_map → role override → tenant override → user override. Super admin always gets `enabled`. Returns JSONB map of `{feature_id: {state, name_ar, name_en, icon, category, unlock_cost, requires_subscription, is_core}}`

- [ ] Enable RLS on all three tables. `platform_features`: public SELECT, super_admin ALL. `feature_overrides`: super_admin ALL, users can SELECT their own. `feature_audit_log`: super_admin SELECT only.

- [ ] Run migration: `npx supabase db push`
- [ ] Test RPC with a sample call via `lms_query_db` MCP tool

**Acceptance:** RPC returns correct JSON for a free student (deeptutor=locked, social-hub=enabled), and for a super_admin (everything=enabled).

---

### Task 2: Feature Controller Client Engine

**Files:**
- Create: `src/features/core/featureController.ts`
- Modify: `src/features/core/types.ts`

**Steps:**

- [ ] Update `types.ts`: expand `FeatureId` union to include `'deeptutor' | 'classroom' | 'almotahib' | 'book-solutions' | 'flashcards'`. Change `FeatureState` from `{enabled: boolean; source: string}` to a string literal type `'enabled' | 'locked' | 'hidden'`. Add `ResolvedFeature` interface: `{state, nameAr, nameEn, icon, category, unlockCost, requiresSubscription, isCore}`. Add `ResolvedFeaturesMap = Record<FeatureId, ResolvedFeature>`.

- [ ] Create `featureController.ts` with:
  - `DEFAULT_FEATURES` constant (hardcoded fallback for all 8 features)
  - `CACHE_KEY = 'lms_resolved_features'`, `CACHE_TTL_MS = 5 * 60 * 1000`
  - `getCachedFeatures()` — reads from memory, then localStorage, then returns defaults
  - `setCachedFeatures(features)` — writes to memory + localStorage with timestamp
  - `fetchResolvedFeatures(userId, userRole, tenantId?, planId)` — calls `supabase.rpc('resolve_user_features', ...)`, transforms result, caches it, returns it. On failure, returns cached. Follows Senior Resilience chain.
  - `resolveFeatureState(featureId, features)` — applies dev localStorage override (`lms_feature_*`) on top of server-resolved state

- [ ] Run `npx tsc --noEmit` to verify types compile
- [ ] Commit: "feat(features): add server-authoritative feature controller engine"

**Acceptance:** `fetchResolvedFeatures` returns correct map for a given user. Dev override in localStorage takes priority.

---

### Task 3: Unified `useFeatureAccess()` Hook

**Files:**
- Create: `src/features/core/useFeatureAccess.ts`
- Modify: `src/features/core/useFeature.ts` (backward compat wrapper)
- Modify: `src/features/core/index.ts` (re-export)

**Steps:**

- [ ] Create `useFeatureAccess(featureId)` hook that:
  - Reads `useAuth()` for user/profile/activeTenant
  - Reads `useSubscription()` for isSubscribed/isPioneer/gemsBalance/isGracePeriodActive/entitlements
  - Calls `fetchResolvedFeatures()` on mount (with module-level dedup to avoid N fetches for N hooks)
  - Resolves effective state: if server says `locked` but grace period is active → `enabled`; if pioneer → `enabled`; if subscribed and feature requires subscription → `enabled`
  - Returns: `{state, isEnabled, isLocked, isHidden, feature, unlockCost, canUnlockWithPoints, needsSubscriptionUpgrade, setEnabled (dev), allFeatures, loading, refresh}`

- [ ] Update `useFeature()` to delegate to `useFeatureAccess()` internally, returning the same `{isEnabled, manifest, setEnabled, toggle}` interface so existing consumers don't break

- [ ] Update `src/features/core/index.ts` to export `useFeatureAccess` and `featureController` module

- [ ] Run `npx tsc --noEmit` to verify no type errors
- [ ] Commit: "feat(features): add useFeatureAccess unified hook"

**Acceptance:** `useFeatureAccess('deeptutor')` returns `isLocked: true` for free users, `isEnabled: true` for subscribers and during grace period.

---

### Task 4: Tri-State FeatureGuard Component

**Files:**
- Modify: `src/features/core/FeatureGuard.tsx`

**Steps:**

- [ ] Rewrite `FeatureGuard` to use `useFeatureAccess()` internally and handle three states:
  - `enabled` → render `{children}`
  - `hidden` → render `{fallback}` or `null`
  - `locked` → render a lock modal with:
    - 🔒 Feature name in Arabic (`feature.nameAr`)
    - Feature description
    - If `unlockCost > 0` and `canUnlockWithPoints`: "فتح بـ {cost} 💎" button (calls `redeemFeature`)
    - If `needsSubscriptionUpgrade`: "ترقية الاشتراك" button (navigates to `/subscriptions`)
    - If grace period active: show grace banner and auto-unlock
    - "الرجوع" and "لوحة التحكم" buttons (existing behavior)

- [ ] Keep the existing `FeatureGuardProps` interface backward compatible (feature/featureId/children/fallback/showDisabledNotice props all still work)

- [ ] Run `npx tsc --noEmit`
- [ ] Commit: "feat(features): upgrade FeatureGuard to tri-state (enabled/locked/hidden)"

**Acceptance:** A `<FeatureGuard feature="deeptutor">` renders the lock modal for free users with points unlock button, renders children for subscribers, renders nothing if admin set deeptutor to `hidden`.

---

### Task 5: Dashboard Integration

**Files:**
- Modify: `src/pages/Dashboard.tsx`
- Modify: `src/features/core/featureManager.ts` (backward compat)

**Steps:**

- [ ] In `Dashboard.tsx`, replace the three `useFeature()` calls with `useFeatureAccess()`:
  ```
  const studyParty = useFeatureAccess('study-party');
  const socialHub = useFeatureAccess('social-hub');
  const chat = useFeatureAccess('chat');
  const deeptutor = useFeatureAccess('deeptutor');
  ```

- [ ] Update tab rendering logic:
  - `state === 'hidden'` → don't render tab
  - `state === 'locked'` → render tab with a small 🔒 badge; clicking navigates to route which hits FeatureGuard lock modal
  - `state === 'enabled'` → render tab normally (current behavior)

- [ ] Update `featureManager.ts` `isFeatureEnabled()` to check the new resolved features cache first (before localStorage/env/defaults), maintaining full backward compatibility

- [ ] Run `npx tsc --noEmit && npx vite build --mode production 2>&1 | Select-String -Pattern "error"`
- [ ] Commit: "feat(dashboard): integrate tri-state feature access"

**Acceptance:** Setting `social-hub` to `hidden` in DB → tab disappears from dashboard. Setting `deeptutor` to `locked` for free plan → tab shows with 🔒 badge.

---

### Task 6: Feature Admin Service

**Files:**
- Create: `src/services/featureAdminService.ts`

**Steps:**

- [ ] Create `FeatureAdminService` class with static methods:
  - `getAllFeatures()` — fetches all rows from `platform_features` ordered by `sort_order`. Fallback: Supabase direct → localStorage cache → empty array.
  - `updateFeature(featureId, updates)` — updates `platform_features` row (global_state, unlock_cost_gems, requires_subscription, plan_access_map). Logs to `feature_audit_log`.
  - `getOverrides(featureId?)` — fetches from `feature_overrides` with optional filter. Joins profiles for user display names.
  - `createOverride(override)` — inserts into `feature_overrides`. Logs to audit.
  - `deleteOverride(overrideId)` — deletes from `feature_overrides`. Logs to audit.
  - `getAuditLog(limit = 50)` — fetches recent audit entries.
  - All methods follow Senior Resilience pattern (try API → try Supabase direct → localStorage fallback)

- [ ] Run `npx tsc --noEmit`
- [ ] Commit: "feat(admin): add featureAdminService for feature controller CRUD"

**Acceptance:** `FeatureAdminService.getAllFeatures()` returns 8 features. `updateFeature('social-hub', {global_state: 'hidden'})` persists to DB and creates audit log entry.

---

### Task 7: SuperAdmin Feature Controller Tab

**Files:**
- Create: `src/components/SuperAdmin/FeatureControllerTab.tsx`
- Modify: `src/components/SuperAdmin/SuperAdminDashboard.tsx`

**Steps:**

- [ ] Create `FeatureControllerTab.tsx` with 4 sections:

  **Section A — Global Feature Matrix:**
  Grid of feature cards. Each card shows: icon, Arabic name, category badge, current global_state as a 3-way toggle (enabled ✅ / locked 🔒 / hidden 👁️‍🗨️), unlock cost input, requires_subscription checkbox. Changes call `FeatureAdminService.updateFeature()`.

  **Section B — Plan Access Matrix:**
  Table where rows = features, columns = subscription plans. Each cell is a dropdown (enabled/locked/hidden). Header row shows plan names. Changes update the `plan_access_map` JSONB.

  **Section C — Override Manager:**
  Search input to find user/school by name. Create override form: select feature, select target (user/school/role), select state, optional expiry date, optional reason note. Active overrides list with delete buttons. Shows override count badge.

  **Section D — Audit Log:**
  Scrollable table of recent 50 feature changes. Columns: timestamp, who, feature, action, old→new state, target. Auto-refreshes on any change.

- [ ] Add the tab to `SuperAdminDashboard.tsx`:
  - Import `FeatureControllerTab` as lazy component
  - Add to `tabsConfig` array: `{ id: 'features', label: 'التحكم بالميزات والصلاحيات', icon: Sliders }`
  - Add tab type to `activeTab` state union
  - Add render case in tab panels

- [ ] Run `npx tsc --noEmit && npx vite build --mode production 2>&1 | Select-String -Pattern "error"`
- [ ] Commit: "feat(admin): add Feature Controller tab to SuperAdmin dashboard"

**Acceptance:** Super admin sees new tab. Can toggle social-hub to hidden → audit log records it. Can create per-user override for DeepTutor. Plan matrix shows current access states per plan.

---

### Task 8: Integration Testing & Verification

**Files:**
- No new files

**Steps:**

- [ ] Run full TypeScript check: `npx tsc --noEmit`
- [ ] Run production build: `npx vite build --mode production`
- [ ] Run existing tests: `npx vitest run --reporter=verbose`
- [ ] Manual test: Log in as super_admin → Feature Controller tab → toggle social-hub to hidden → log out → log in as student → verify social-hub tab is gone
- [ ] Manual test: Set deeptutor plan_access_map free=locked → log in as free student → verify lock modal appears with points unlock option
- [ ] Manual test: Create per-user override (enable deeptutor for specific student) → verify only that student sees DeepTutor enabled
- [ ] Manual test: Disconnect network → verify features still render from localStorage cache
- [ ] Manual test: Set `localStorage.setItem('lms_feature_chat', 'false')` → verify Chat disappears regardless of server state (dev override)
- [ ] Commit: "test(features): verify feature controller integration"

**Acceptance:** All builds pass, all manual tests pass, no existing functionality is broken.
