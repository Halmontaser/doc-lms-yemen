# Feature Controller System — Design Specification

> **Status:** Draft — awaiting team review  
> **Author:** Antigravity Agent  
> **Date:** 2026-11-27  
> **Relates to:** Points Economy Skill, Subscription System, SuperAdmin Dashboard

---

## 1. Intent & Why

LMS Yemen has two disconnected access-control systems:

1. **Feature flags** (`src/features/core/`) — client-only localStorage toggles for social features (chat, social-hub, study-party). Binary on/off. No server persistence. No role/plan awareness.
2. **Subscription gating** (`useSubscription()`) — server-backed points/plan checks for premium content (DeepTutor, Classroom, Almotahib). Hardcoded per-feature functions. No admin UI to toggle.

**The admin cannot:**
- Hide Social Hub from all students during exam season
- Enable Chat only for a specific school
- Lock DeepTutor behind points for free users but unlock it for subscribers — from a dashboard
- Override a feature for a single student (e.g., grant DeepTutor access as a reward)

**This project unifies both systems** into a single Feature Controller where every feature has a tri-state (`enabled` / `locked` / `hidden`) resolved from a cascading priority chain, all managed from the SuperAdmin dashboard with zero redeployment.

---

## 2. Goals, Non-Goals, Anti-Goals

### Goals
- **Single source of truth** for all feature visibility and access — stored in Supabase, cached locally
- **Admin panel** in SuperAdmin dashboard to toggle features globally, per-plan, per-school, and per-user
- **Smart gating** that integrates with Points Economy (unlock with gems) and Subscription tiers
- **Grace period aware** — during 4-month promo, all `locked` features resolve to `enabled`
- **Offline resilient** — features degrade gracefully when network is unavailable (cached defaults)
- **Backward compatible** — existing `useFeature()` and `<FeatureGuard>` consumers continue to work

### Non-Goals
- Real-time Supabase Realtime subscriptions for instant propagation (too complex for Yemen's bandwidth; 5-minute TTL cache is sufficient)
- School admin self-service (school admins can view but not change feature states in v1)
- A/B testing or percentage-based rollouts
- Feature flags for individual lesson activities (too granular; this is for platform-level features)

### Anti-Goals
- **Paywall creep** — this must NOT be used to lock previously-free core features (HTML lessons, textbooks, simulations) behind points
- **Breaking the grace period promise** — during the 4-month promotional window, locked features MUST still resolve to enabled for all users
- **Admin lock-out** — super_admin and pioneers always bypass all locks

---

## 3. Constraints

- Must use existing Supabase PostgreSQL — no new infrastructure
- Must work on 2G connections in rural Yemen (small payload, aggressive caching)
- Must follow the existing Senior Resilience pattern (API → Supabase direct → localStorage → hardcoded defaults)
- Arabic RTL UI with the existing Slate-900 dark theme
- No new npm dependencies (use existing lucide, framer-motion, cn utility)

---

## 4. Approaches Considered

### Approach A: Extend localStorage Feature Manager (Rejected)
Keep the current client-only approach but add an admin API to broadcast localStorage updates.

**Trade-offs:**
- ✅ Simplest change
- ❌ No persistence across browsers/devices
- ❌ No per-user or per-school targeting possible
- ❌ Race conditions between tabs
- ❌ No audit trail

**Verdict:** Doesn't solve the core problem. Each browser is an island.

### Approach B: Supabase `system_app_config` Key-Value (Rejected)
Store all feature flags as a single JSON blob in the existing `system_app_config` table.

**Trade-offs:**
- ✅ Uses existing table, no migration
- ✅ Simple read (one row)
- ❌ No per-user or per-school overrides without complex JSON merging
- ❌ No relational integrity (can't reference users, tenants)
- ❌ Audit trail requires custom triggers
- ❌ RLS is too coarse (whole row or nothing)

**Verdict:** Works for global toggles only. Breaks down for per-user/school targeting.

### Approach C: Dedicated `platform_features` + `feature_overrides` Tables (Selected ✅)
Two purpose-built tables with a PostgreSQL RPC function that resolves the final feature state using cascading priority.

**Trade-offs:**
- ✅ Full relational model — per-user, per-school, per-role, per-plan overrides
- ✅ Server-authoritative with RLS
- ✅ Audit trail via dedicated table
- ✅ Single RPC call returns all resolved features (efficient for client)
- ✅ Integrates with existing subscription plan data
- ⚠️ Requires a migration (acceptable; we have a well-established migration pipeline)
- ⚠️ Slightly more complex than a key-value store

**Verdict:** Right balance of power and simplicity. The RPC function keeps the client thin.

---

## 5. Architecture

### 5.1 Data Model

```
┌─────────────────────────────────────────────┐
│ platform_features                            │
├─────────────────────────────────────────────┤
│ id (PK)          VARCHAR(60)                │  'social-hub', 'deeptutor', etc.
│ name_ar          TEXT                        │  Arabic display name
│ name_en          TEXT                        │  English display name
│ icon             TEXT                        │  Lucide icon name
│ category         VARCHAR(30)                 │  'social' | 'ai' | 'content' | ...
│ global_state     VARCHAR(10) DEFAULT enabled │  'enabled' | 'locked' | 'hidden'
│ unlock_cost_gems INTEGER DEFAULT 0           │  Points cost (0 = free)
│ requires_subscription BOOLEAN DEFAULT false  │  Needs paid plan?
│ plan_access_map  JSONB                       │  {"free":"locked","term_pass":"enabled",...}
│ sort_order       INTEGER                     │
│ is_core          BOOLEAN DEFAULT false       │  Core features can't be hidden
│ created_at / updated_at                      │
└─────────────────────────────────────────────┘
         │
         │ 1:N
         ▼
┌─────────────────────────────────────────────┐
│ feature_overrides                            │
├─────────────────────────────────────────────┤
│ id (PK)          UUID                        │
│ feature_id (FK)  → platform_features.id      │
│ user_id (FK)     → auth.users.id  (nullable) │  Per-user override
│ tenant_id (FK)   → tenants.id     (nullable) │  Per-school override
│ role_target      VARCHAR(30)      (nullable) │  Per-role override
│ state            VARCHAR(10)                 │  'enabled' | 'locked' | 'hidden'
│ reason           TEXT                        │  Admin note
│ expires_at       TIMESTAMPTZ      (nullable) │  Time-limited override
│ created_by (FK)  → auth.users.id             │
│ created_at / updated_at                      │
└─────────────────────────────────────────────┘
         │
         │ audit
         ▼
┌─────────────────────────────────────────────┐
│ feature_audit_log                            │
├─────────────────────────────────────────────┤
│ id, feature_id, action, old_state, new_state│
│ target_type, target_id, performed_by        │
│ metadata (JSONB), created_at                │
└─────────────────────────────────────────────┘
```

### 5.2 Resolution Priority (Cascading Override)

```
 Priority (highest → lowest):
 ┌──────────────────────────────────────────┐
 │ 1. Dev localStorage  (lms_feature_*)     │  Developer testing escape hatch
 │ 2. Per-User Override  (feature_overrides) │  Admin grants/revokes for one person
 │ 3. Per-School Override (tenant_id)        │  School-level policy
 │ 4. Per-Role Override   (role_target)      │  Role-wide rule
 │ 5. Plan Access Map     (plan_access_map)  │  Subscription tier default
 │ 6. Global State        (global_state)     │  Platform-wide default
 └──────────────────────────────────────────┘

 Special bypass rules:
 • super_admin → always 'enabled' for everything
 • is_pioneer  → 'locked' resolves to 'enabled'
 • Grace Period active → 'locked' resolves to 'enabled'
```

### 5.3 Client Architecture

```
 Supabase RPC                   Client
 ┌────────────┐    JSON     ┌──────────────────────┐
 │ resolve_   │ ──────────▶ │ featureController.ts  │
 │ user_      │             │ (fetch + 5min cache)  │
 │ features() │             └──────────┬───────────┘
 └────────────┘                        │
                                       ▼
                            ┌──────────────────────┐
                            │ useFeatureAccess()    │
                            │ (hook: merged feature │
                            │  + subscription state)│
                            └──────────┬───────────┘
                                       │
                     ┌─────────────────┼─────────────────┐
                     ▼                 ▼                  ▼
              ┌─────────────┐  ┌──────────────┐  ┌──────────────┐
              │ FeatureGuard│  │ Dashboard    │  │ Tab/Route    │
              │ (tri-state) │  │ tabs render  │  │ visibility   │
              └─────────────┘  └──────────────┘  └──────────────┘
```

### 5.4 Registered Features (v1)

| Feature ID | Arabic Name | Category | Default State | Points Cost | Subscription? |
|:--|:--|:--|:--|--:|:--|
| `social-hub` | ملتقى الطلاب | social | enabled | 0 | No |
| `chat` | المحادثات والتواصل | social | enabled | 0 | No |
| `study-party` | غرف المذاكرة الجماعية | collaboration | enabled | 0 | No |
| `deeptutor` | المعلم الذكي DeepTutor | ai | enabled | 40 | Yes |
| `classroom` | الفصول الافتراضية | content | enabled | 100 | Yes |
| `almotahib` | بنك المتأهب | content | enabled | 50 | Yes |
| `book-solutions` | حلول الكتب النموذجية | content | enabled | 30 | Yes |
| `flashcards` | البطاقات التعليمية | gamification | enabled | 0 | No |

---

## 6. Design Decisions (Builder's Reference)

| Decision | Choice | Rationale |
|:--|:--|:--|
| Cache TTL | 5 minutes | Balances freshness vs. bandwidth on 2G Yemen networks. Admin can wait 5 min for propagation. |
| Feature state model | Tri-state (enabled/locked/hidden) | Binary is too coarse. "Locked" allows showing features as aspirational (drives upgrades). |
| School admin access | View-only in v1 | Reduces complexity. Super admin is the single authority. Can delegate in v2. |
| Realtime propagation | No (TTL cache) | Realtime channels add connection overhead. For feature flags (not chat), freshness within 5 min is fine. |
| `is_core` flag | Prevents hiding lessons/books | Safety net so admin can't accidentally remove access to core educational content. |
| Dev override priority | Highest (localStorage) | Developers must be able to test any state without touching the database. |
| Grace period integration | Automatic `locked → enabled` | Honors the Golden Launch Rule without requiring admin to manually enable everything. |
| Backward compatibility | `useFeature()` delegates to `useFeatureAccess()` | Zero migration for existing Dashboard code. Old API works, new API adds power. |

---

## 7. What's Left to the Builder

- Exact UI layout and animations for the SuperAdmin Feature Controller tab (follow existing tab patterns in `SuperadminPlansStudio.tsx`)
- Toast messages and confetti patterns (match existing `showToast` + `confetti` usage)
- Error boundary handling for the RPC call failure path
- Whether to show a subtle lock badge on the mobile bottom nav tabs (recommended: yes)
- Exact Arabic copy for lock modal messages (should match existing grace period banner tone)

---

## 8. File Map

| Action | File | Responsibility |
|:--|:--|:--|
| **NEW** | `supabase/migrations/20261128100000_platform_features_controller.sql` | DB tables, seed data, RPC, RLS |
| **NEW** | `src/features/core/featureController.ts` | Server fetch + cache + fallback resolver |
| **NEW** | `src/features/core/useFeatureAccess.ts` | Unified React hook (features + subscription) |
| **NEW** | `src/services/featureAdminService.ts` | Admin CRUD for SuperAdmin panel |
| **NEW** | `src/components/SuperAdmin/FeatureControllerTab.tsx` | Admin UI with 4 sections |
| **MODIFY** | `src/features/core/types.ts` | Add FeatureId variants, tri-state types |
| **MODIFY** | `src/features/core/featureManager.ts` | Read from new cache; keep backward compat |
| **MODIFY** | `src/features/core/useFeature.ts` | Delegate to useFeatureAccess internally |
| **MODIFY** | `src/features/core/FeatureGuard.tsx` | Tri-state rendering (enabled/locked/hidden) |
| **MODIFY** | `src/features/core/index.ts` | Re-export new modules |
| **MODIFY** | `src/features/index.ts` | Register new feature manifests |
| **MODIFY** | `src/components/SuperAdmin/SuperAdminDashboard.tsx` | Add Feature Controller tab |
| **MODIFY** | `src/pages/Dashboard.tsx` | Use useFeatureAccess; tri-state tab rendering |
