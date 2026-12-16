# AGENT.md

Operational manual and quick-reference playbook for AI agents working in **LMS Yemen (`المدرسة الرقمية الذكية`)**.

Cross-agent compatibility: [`AGENTS.md`](./AGENTS.md) · [`CLAUDE.md`](./CLAUDE.md) · [`PROGRESS_LOG.md`](./PROGRESS_LOG.md) · [`HANDOFF.md`](./HANDOFF.md) · [Feature Manager Policy](./.agents/rules/feature_manager_core_policy.md) · [Post-Change Sync Rule](./.agents/rules/mandatory_change_tracking_and_docs.md) · [Tracking Agent Skill](./.agents/skills/student-tracking-agent/SKILL.md)

---

## 1. Quick Task Router ("I want to... → Look here")

| Task | Authoritative Files & Symbols | Mandatory Gate / Check |
|---|---|---|
| **Add ANY new feature, route, or tab** | `src/features/core/types.ts`, `features.config.ts`, `src/features/<id>/manifest.ts`, `src/features/index.ts`, `supabase/migrations/` | Wrap UI with `<FeatureGuard>`, backend with `featureGate.require('<id>')`, run `npm run test:tracking` |
| **Track a lesson, quiz, video, or CourseViewer2 asset** | `src/features/student-tracking/agent/StudentTrackingAgent.ts`, `courseviewer2Bridge.ts` | Use `useStudentTrackingAgent()` / `emitCourseViewerAssetEvent()` / `resolveVerbFromInteraction()` |
| **Add or edit an API endpoint** | Register in **BOTH** `server.ts` AND `api/index.ts` (routers live in `api/_lib/`) | Add `authenticateUser` + `featureGate.require(...)` + run `npm run build:api` |
| **Save offline CourseViewer2 assets** | `src/lib/courseviewerStorage.ts`, `src/services/unitOfflineManager.ts`, `src/hooks/useDownloadManager.ts` | Use `saveCvLocalLesson()` (`lms:courseviewer-assets-changed` auto-syncs inventory to server) |
| **Modify Parent/Student analytics UI** | `src/components/ParentDashboard.tsx`, `ParentChildAnalytics.tsx`, `ParentActivityStream.tsx`, `ProgressTracker.tsx`, `StudentTrackingSummaryCard.tsx` | Keep UI **Arabic RTL (`dir="rtl"`)**, wrap tracking views with `<FeatureGuard feature="student-tracking">` |
| **Change DB schema or RLS** | New timestamped SQL in `supabase/migrations/YYYYMMDDHHMMSS_name.sql` + add to `run_migrations.js` | Apply locally (`npx tsx run_migrations.js` — DB host has no DNS from sandboxes) |
| **Work on DeepTutor / AI Platform (`/api/ai/*`)** | `api/_lib/ai/*`, `src/features/deeptutor/manifest.ts`, `src/services/aiClient.ts`, `20261216000000_ai_platform_trust_core.sql` | Keep Feature ID `'deeptutor'`, never trust `user_metadata.role`, zero browser API keys, run `tests/ai-*.test.ts` |
| **After ANY change (Mandatory)** | `PROGRESS_LOG.md`, `HANDOFF.md`, and affected docs (`README.md`, `CLAUDE.md`, `AGENT.md`, `AGENTS.md`, guides/skills) | Record changed files, pending local steps, and exact observed test/build results |

---

## 2. Core Pillar A: Feature Manager (`src/features/core/`) — Controller for Every Feature

**Feature Manager is the single mandatory controller for EVERY existing and future feature.** No UI route, widget, or Express endpoint may bypass it.

### New Feature 7-Step Checklist
1. **Types**: Add `<feature-id>` to `FeatureId` (and `FeatureCategory` if needed) in `src/features/core/types.ts`.
2. **Registry & IDs**: Register metadata, `defaultState`, `isCore`, `unlockCost`, `routes`, and `apiPrefixes` in `FEATURES_CONFIG` AND add the ID to `PLATFORM_FEATURE_IDS` in `src/features/core/features.config.ts` (all 10 active IDs including `student-tracking` and `contacts` stay 1:1).
3. **Manifest**: Create `src/features/<feature-id>/manifest.ts` and register it in `src/features/index.ts`.
4. **Database Seed**: Add `INSERT INTO public.platform_features ...` in a timestamped migration in `supabase/migrations/` (`is_core = true` for foundational capabilities — protected from `'hidden'` by DB constraint `chk_core_not_hidden`).
5. **Frontend Gate**: Guard routes/components with `<FeatureGuard feature="<feature-id>">` or `useFeatureAccess('<feature-id>')` in `src/pages/Dashboard.tsx` / component views.
6. **Backend Gate**: Protect API routes in **BOTH** `server.ts` and `api/index.ts` via `featureGate.require('<feature-id>')`.
7. **Governance Test**: Run `npx tsx --test tests/feature-manager-governance.test.ts` (and `npm run test:features`).

---

## 3. Core Pillar B: xAPI Student Tracking (`student-tracking`) & CourseViewer2 — Core

`student-tracking` (`isCore: true`, `category: 'analytics'`) unifies live web, offline PWA, Android WebView, and `CourseViewerV2` telemetry.

| Layer | File(s) | Responsibility |
|---|---|---|
| **Global App Boot** | `src/App.tsx` | Mounts `bindCourseViewer2TrackingBridge(studentTrackingAgent)` globally and calls `studentTrackingAgent.hydrateUser(user?.id)` on login/change |
| **Runtime Agent & Hook** | `StudentTrackingAgent.ts`, `useStudentTrackingAgent.ts` | Manages study sessions, visibility-aware 30s heartbeats, online/offline/hybrid mode, auto-flush on reconnect, crash-safe `flushActiveSessionOnPageHide()`, and asset auto-sync |
| **xAPI Builder & Service** | `xapiBuilder.ts`, `src/services/xapiService.ts` | Canonical ADL IRIs (`initialized`, `experienced`, `interacted`, `progressed`, `suspended`, `resumed`, `completed`, `passed`, `failed`, `scored`, `synced` + legacy `start`/`end`/`score`/`store`) with unique `clientStatementId` |
| **Offline Queue** | `trackingQueueStorage.ts` | IndexedDB (`lms-student-tracking-db`) mirrored to `localStorage` (`enqueueTrackingItemSync` for `pagehide` crash safety) + merged reads + Expo `queueNativeOfflineAction` bridge |
| **CourseViewer2 Bridge & Assets** | `courseviewer2Bridge.ts`, `courseviewerStorage.ts`, `CourseViewerV2.tsx`, `LessonActivityViewer.tsx`, `FlashcardDeck.tsx`, `LMSQuizEmbed.tsx`, local/R2 players | Captures local classroom/page/HTML/flashcard/quiz/exam events (`resolveVerbFromInteraction`), trusted `courseviewer.lms-yemen.com` iframe `postMessage`s, and `COURSEVIEWER_ASSETS_CHANGED_EVENT` (`lms:courseviewer-assets-changed`) + `getCvInventorySummary()` |
| **Backend Routers** | `api/_lib/student_tracking_router.ts`, `offline_sync_router.ts`, `subscriptions_and_parent_router.ts` | `/api/tracking/*`, `/api/parent/child-tracking/:studentId`, `XAPI_STATEMENT` & `STUDY_SESSION` sync, `reconcileOfflineXpEvent()` via `track_learning_event`, `weeklySeries` & `assetsBreakdown`, plus `featureGate.require('student-tracking')` on `/api/xapi/*` & `/api/tracking/*` |
| **Database & Realtime** | `supabase/migrations/20261207000000_xapi_student_tracking_core.sql` | `student_study_sessions`, `student_courseviewer_assets`, enhanced `xapi_statements`, `xapi_*` RPCs accepting `p_user_id`, `is_parent_of_student()` RLS, `supabase_realtime` publication, Arabic `on_student_session_sync_notify_parents` trigger |
| **Dashboards** | `ParentDashboard.tsx`, `ParentChildAnalytics.tsx`, `ParentActivityStream.tsx`, `ProgressTracker.tsx`, `StudentTrackingSummaryCard.tsx` | Realtime parent feed (`مباشر Live`), daily/weekly online vs. offline breakdown charts, downloaded CourseViewer2 asset chips, and student 1-click offline sync |

---

## 4. Do / Don't Rules (Avoid These Mistakes)

- **DO** keep all user-facing strings, notifications, and API error messages in **Arabic (RTL, `dir="rtl"`)**.
- **DO** check `response.ok` AND `content-type?.includes('application/json')` before calling `await response.json()`.
- **DO** mirror every backend route or middleware change in **BOTH** `server.ts` and `api/index.ts`.
- **DO** update `PROGRESS_LOG.md`, `HANDOFF.md`, and affected docs after **every** change before finishing (see `.agents/rules/mandatory_change_tracking_and_docs.md`).
- **DO NOT** call `xapi_start`, `xapi_end`, `xapi_score`, or `xapi_store` from Express `supabaseAdmin` without `p_user_id` (`auth.uid()` is `NULL` under `service_role`).
- **DO NOT** gate academic `xapi_statements` or `student_study_sessions` behind optional diagnostic analytics consent; they operate under `'essential'` educational record keeping.
- **DO NOT** set `global_state: 'hidden'` on any `is_core = true` feature (`student-tracking`).
- **DO NOT** assume `db.okpruwomwojoshrbdewg.supabase.co` resolves in sandboxed/CI shells — add new SQL files to `run_migrations.js` and run `npx tsx run_migrations.js` on the developer machine.

---

## 5. Verification Commands

```bash
npm run test:tracking   # Runs all 8 xAPI tracking, CourseViewer2, UI, migration & Feature Manager governance suites
npm run test:features   # Runs Feature Manager plugin, Controller UI, SuperAdmin, Quiz Studio & School Admin suites
npm run build:api       # Compiles Express bundle (api/server.mjs)
npm run test:vercel     # Verifies compiled Vercel bundle (or --url=https://lms-yemen.com live)
npx tsc --noEmit        # Verify zero new TypeScript errors
npm run build           # Vite frontend + PWA bundle check (if Windows Temp locks esbuild, set TEMP/TMP to E:\Books\lms_yemen\scratch\esbuild-tmp-web)
```
