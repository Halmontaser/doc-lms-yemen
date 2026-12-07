---
description: Mandatory core architecture policy establishing Feature Manager as the single controller for every existing and future feature, and xAPI Student Tracking as a core platform system.
always_on: true
---

# Feature Manager & xAPI Student Tracking — Core Policy

## 1. Feature Manager Controls EVERY Feature (No Exceptions)

**`src/features/core/` + `public.platform_features` is the mandatory controller for every existing and future feature.** No UI route, widget, dashboard tab, or backend endpoint may bypass it.

### Wrong vs. Right (Follow Strictly)

| Action | ❌ WRONG (Rejected) | ✅ RIGHT (Required) |
|---|---|---|
| **Adding a page / route** | Adding `<Route path="/foo" element={<Foo />} />` directly | Wrapping in `<FeatureGuard feature="foo"><Foo /></FeatureGuard>` + registering in `features.config.ts` |
| **Adding an API endpoint** | Adding `app.post('/api/foo', ...)` in `server.ts` only | Registering in **both** `server.ts` & `api/index.ts` with `featureGate.require('foo')` |
| **Core feature flags** | Letting an admin set `global_state = 'hidden'` on core infra | Setting `isCore: true` (`is_core = true` in DB) — protected by `chk_core_not_hidden` |

### Copy-Paste Wiring Pattern

```tsx
// 1) Frontend Route / Inline Widget Gate
import { FeatureGuard, useFeatureAccess } from '@/features/core';

<FeatureGuard feature="my-feature" mode="inline">
  <MyFeatureComponent />
</FeatureGuard>
```

```ts
// 2) Backend Express Route Gate (mirror in server.ts AND api/index.ts)
const requireFeature = featureGate.require('my-feature');
app.get('/api/my-feature/data', authenticateUser, requireFeature, handler);
```

### Mandatory 7-Step Checklist for Every New Feature
1. Add feature ID to `FeatureId` (and `FeatureCategory` if new) in `src/features/core/types.ts`.
2. Add config entry to `FEATURES_CONFIG` AND append the ID to `PLATFORM_FEATURE_IDS` in `src/features/core/features.config.ts`.
3. Create `src/features/<feature-id>/manifest.ts` and register it in `src/features/index.ts`.
4. Add a timestamped migration in `supabase/migrations/` inserting into `public.platform_features` (use `is_core = true` for foundational capabilities) and register it in `run_migrations.js`.
5. Guard all UI routes/widgets with `<FeatureGuard feature="<feature-id>">` or `useFeatureAccess('<feature-id>')`.
6. Guard all backend endpoints with `featureGate.require('<feature-id>')` in **both** `server.ts` and `api/index.ts`.
7. Verify with `npm run test:tracking` (`tests/feature-manager-governance.test.ts`) and `npm run test:features`.

---

## 2. xAPI Student Tracking (`student-tracking`) Is Core Infrastructure

- `student-tracking` is registered with `isCore: true` (`category: 'analytics'`) and guarded on all `/api/tracking/*` and `/api/xapi/*` endpoints.
- **Global Lifecycle**: `src/App.tsx` binds `CourseViewer2` telemetry once globally (`bindCourseViewer2TrackingBridge`) and hydrates user state (`studentTrackingAgent.hydrateUser`).
- **Required Provenance Fields**: Every `student_study_sessions` and `xapi_statements` record must carry:
  - `connectivity_mode`: `'online' | 'offline' | 'hybrid'`
  - `asset_source`: `'online_r2' | 'courseviewer2_localdb' | 'cache_storage' | 'cloudflare_iframe' | 'local_bundle' | 'external'`
  - `client_session_id` / `client_statement_id` for idempotent offline replay & duplicate-free XP reconciliation (`reconcileOfflineXpEvent`).
- **Crash Safety**: Active sessions flush synchronously to `localStorage` on `pagehide` via `StudentTrackingAgent.flushActiveSessionOnPageHide()` (`enqueueTrackingItemSync`).
- **Consent Rule**: Core educational xAPI statements run under `'essential'` academic record keeping; never block them on optional diagnostic analytics consent.
