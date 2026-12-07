# Engineering Progress Tracking Log (`lms_yemen`)

> Chronological ledger of shipped fixes, production releases, verified test runs, and completed one-off migrations.
> For active handoff context and next actions, see [`HANDOFF.md`](file:///E:/Books/lms_yemen/HANDOFF.md).

---

## 2026-12-07 — Session 7: Android v1.0.8 (`versionCode 14`) EAS Build & Google Play Closed Testing (`alpha`) Release (`b9b819d`)

- **Version Bump & Pre-Flight Verification (`b9b819d`):**
  - Bumped Android version to **`1.0.8` (`versionCode: 14`)** in `lms-yemen-expo/app.json`, `lms-yemen-expo/android/app/build.gradle`, and `scripts/lib/googlePlayClient.ts`, and rebuilt `lms-yemen-expo/android/app/src/main/assets/web/` via `npm run bundle:expo:local` (`9.23 MB` verified clean structural invariant).
  - Pre-flight gates passed: `npm run test:google-play:e2e` (**7 / 7**), `npm run test:google-play` (**8 / 8**), `npm run test:mobile-edition` (**5 / 5**), `tsc --noEmit` in both root and `lms-yemen-expo` (`0` errors), and `npm run test:google-play:connection` (Edit session `04251291449875843722`).
  - GitHub Actions on `b9b819d`: `Deploy to Vercel` (`47903728798`, `2m 19s`) and `Build Expo Android APK` (`47903728786`, `13m 44s`) both completed **`success`**.
- **EAS Production `.aab` Build & Google Play `alpha` Track Verification:**
  - Completed EAS Cloud `.aab` build [`22afaea1-0f2b-47d5-abc7-99f641760735`](https://expo.dev/accounts/lms-yemens-team/projects/lms-yemen/builds/22afaea1-0f2b-47d5-abc7-99f641760735) (`appVersion: 1.0.8`, `appBuildVersion: 14`, artifact `https://expo.dev/artifacts/eas/tHjj-dUwjWYiN4KqIvJwGYkydOMeEX9CG_yiWM8m6ew.aab`, `29,092,377` bytes).
  - Verified live on Google Play Console via `npm run play:status` (Edit `17113137932668351564`): **`track: "alpha"`** now holds release **`"14 (1.0.8)"`** (`versionCodes: ["14"]`, `status: "completed"`), with bundle `versionCode: 14` (`sha1: 3925b92629e16d605d193d53ddbcab2b85e93323`) active.

---

## 2026-12-07 — Session 6: Core xAPI Student Tracking, CourseViewer2 Assets, Feature Manager Core & Agent Docs Sync Rule

- **Database Migration & Schema Contract (`supabase/migrations/20261207000000_xapi_student_tracking_core.sql` + `run_migrations.js`):**
  - Extended `public.platform_features` category constraint (`'analytics'`), seeded `'student-tracking'` (`is_core = true`, protected from `hidden` by `chk_core_not_hidden`) and `'contacts'`.
  - Added `public.student_study_sessions` (`client_session_id`, `connectivity_mode`: `'online' | 'offline' | 'hybrid'`, `asset_source`, `active_seconds`, `queued_offline`) and `public.student_courseviewer_assets`.
  - Enhanced `public.xapi_statements` (`client_statement_id`, `session_id`, `verb_iri`, `object_iri`, `connectivity_mode`, `asset_source`, `occurred_at`, `synced_at`, `queued_offline`, `context_extensions`), upgraded `xapi_start`/`xapi_end`/`xapi_score`/`xapi_store` RPCs to accept optional `p_user_id`, added `is_parent_of_student()` + Parent RLS policies, enabled `supabase_realtime`, and added `on_student_session_sync_notify_parents`.
  - *(Local machine follow-up required: run `npx tsx run_migrations.js` locally; sandbox has no DNS for `db.okpruwomwojoshrbdewg.supabase.co`.)*
- **Feature Manager Core Governance (`src/features/core/` & Backend Gates):**
  - Registered `'student-tracking'` (`isCore: true`, `category: 'analytics'`) and `'contacts'` in `src/features/core/{types.ts, features.config.ts, resolver.ts}`, `src/features/student-tracking/manifest.ts`, `src/features/index.ts`, and `src/components/SuperAdmin/FeatureControllerTab.tsx`.
  - Enforced `featureGate.require('student-tracking')` on `/api/tracking/*` and `/api/xapi/{start,end,score,store}` in **both** `server.ts` and `api/index.ts`, and on `XAPI_STATEMENT` / `STUDY_SESSION` actions in `api/_lib/offline_sync_router.ts`.
- **xAPI Builder, Offline Queue, Global Boot & Crash-Safe Agent (`src/features/student-tracking/` & `src/App.tsx`):**
  - Built `xapiBuilder.ts`, `trackingQueueStorage.ts` (`lms-student-tracking-db` IndexedDB + `enqueueTrackingItemSync()` `localStorage` fallback + merged reads), `StudentTrackingAgent.ts` (`hydrateUser()`, 30s visibility heartbeats, reconnect auto-flush, `flushActiveSessionOnPageHide()`, asset inventory sync), and `useStudentTrackingAgent.ts`.
  - Mounted global `bindCourseViewer2TrackingBridge(studentTrackingAgent)` + `hydrateUser()` in `src/App.tsx`; enhanced `xapiLite.recordStatement()` in `src/services/xapiService.ts`.
- **CourseViewer2 Asset Connection & Rich Interactive Telemetry:**
  - Added `getCvInventorySummary()` and `COURSEVIEWER_ASSETS_CHANGED_EVENT` (`lms:courseviewer-assets-changed`) in `src/lib/courseviewerStorage.ts`.
  - Added `resolveVerbFromInteraction()` and ref-counted bridge in `courseviewer2Bridge.ts`; instrumented `CourseViewerV2.tsx`, `LessonActivityViewer.tsx`, `LocalClassroomPlayer.tsx`, `LocalPrintedPagesPlayer.tsx`, `ClassroomViewer.tsx`, `HtmlViewer.tsx`, `FlashcardDeck.tsx`, and `LMSQuizEmbed.tsx`.
- **Backend Tracking APIs & Parent/Student Dashboards:**
  - Created `api/_lib/student_tracking_router.ts` (`/api/tracking/{session,events,sync,summary}`, `/api/parent/child-tracking/:studentId`, `reconcileOfflineXpEvent()` via `track_learning_event`, `weeklySeries`, `assetsBreakdown`) and enriched `/api/parent/children-detailed-analytics` in `api/_lib/subscriptions_and_parent_router.ts`.
  - Updated `ParentDashboard.tsx`, `ParentChildAnalytics.tsx`, `ParentActivityStream.tsx` (`مباشر Live` self-contained Realtime stream, online/offline filters, 7-day breakdown chart, downloaded asset chips), `StudentTrackingSummaryCard.tsx`, `ProgressTracker.tsx`, `CourseListV2.tsx`, and `CourseOverview.tsx`.
- **Agent Docs, Governance & Mandatory Post-Change Sync Rule:**
  - Updated/created `AGENT.md`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `PAGES_AND_FEATURES_DOC.md`, `DEVELOPER_GUIDE.md`, `TESTING_AND_MODIFICATION_GUIDE.md`, `.agents/rules/feature_manager_core_policy.md`, `.agents/rules/mandatory_change_tracking_and_docs.md` (workspace-wide always-on rule requiring updates to `PROGRESS_LOG.md`, `HANDOFF.md`, and docs after any change), and `.agents/skills/student-tracking-agent/SKILL.md`.
  - Added `npm run test:tracking` script in `package.json` covering all 8 tracking/governance test suites (`tests/student-tracking-*.test.ts`, `tests/xapi-tracking-queue.test.ts`, `tests/courseviewer2-tracking-integration.test.ts`, `tests/parent-tracking-ui.test.ts`, `tests/student-dashboard-tracking-ui.test.ts`, `tests/feature-manager-governance.test.ts`).
- **Code Review & Security Hardening Fixes (All 19 `/caveman-review` Findings Resolved):**
  - **Security & Auth**: Added Bearer token / `req.user` resolution + `studentId` IDOR check (`403`) and required auth (`401`) on `XAPI_STATEMENT` / `STUDY_SESSION` in `api/_lib/offline_sync_router.ts`, auth token forwarding in `lms-yemen-expo/services/nativeSyncQueue.ts`, and strict `event.origin` verification in `src/components/LMSQuizEmbed.tsx`.
  - **RPC & SQL Alignment**: Removed invalid `p_xp_delta` from `reconcileOfflineXpEvent()`, added `resolveSessionUuid()` for live `/api/tracking/events` and `/api/xapi/*` (`server.ts` + `api/index.ts`), and added `--only=<file>` CLI filter to `run_migrations.js`.
  - **Lifecycle, Signal & UI Fixes**: Serialized `StudentTrackingAgent` lifecycle operations via promise mutex, added `TRACKING_QUEUE_UPDATED_EVENT` + `getPendingTrackingCountSync()`, fixed `FlashcardDeck.tsx` visited-set completion (`resolveFlashcardCompletion`), fixed `LessonActivityViewer.tsx` back-button & >=15s completion threshold, gated `HtmlViewer.tsx` (`cacheChecked`), `ClassroomViewer.tsx` (`hasLocalFallback !== null`), and `LocalPrintedPagesPlayer.tsx` (`lastReportedPageKeyRef`), eliminated duplicate `/api/tracking/summary` fetch in `StudentTrackingSummaryCard.tsx`, queued mid-fetch Realtime refreshes in `ParentDashboard.tsx`, added silent Realtime updates in `ParentActivityStream.tsx`, fixed proportional stacked bars in `ParentChildAnalytics.tsx`, preferred `course_slug` in `ProgressTracker.tsx`, and removed duplicate bridge hook in `CourseViewerV2.tsx`.
- **Verification Results (Observed 2026-12-07 Final):**
  - **`npm run test:tracking` (`35 / 35` passed on merged `Track A + B` including `vercel-bundle-smoke.test.ts`):** all `student-tracking`, `feature-manager`, `CourseViewer2`, Parent/Student UI, and Vercel serverless smoke tests verified; live Supabase tables (`student_study_sessions`, `student_courseviewer_assets`, `platform_features` `student-tracking`) confirmed active via `lms_query_db`.
  - `npm run test:features`: **86 / 86 Passed (`0` failed)**
  - `npx tsx --test tests/android-telemetry-and-offline-sync.test.ts tests/unit-offline-sync.test.ts tests/parent-student-monitoring-android.test.ts`: **31 / 31 Passed (`3` suites, `0` failed)**
  - `npx tsc --noEmit` (web/API) & `cd lms-yemen-expo && npx tsc --noEmit` (Expo): **Passed (`0` errors)**
  - `npm run build:api`: **Passed** (`api/server.mjs`, `535.4kb`)
  - `vite build` (same-drive `TEMP`/`TMP` = `E:\Books\lms_yemen\scratch\esbuild-tmp-web`): **Passed** (`3959` modules, `34.06s`, `dist/sw.js` + `dist/workbox-a2886c29.js` generated)

---

## 2026-12-07 — Session 5: Offline Classroom Download & Sync Fixes + Multi-Agent Handoff Tracking

- **Committed Atomically on `main` (Verified in Clean `git worktree`, Ahead of `origin/main` @ `c969b3b`):**
  - **`6083f62`:** `fix(offline): implement 5-step classroom package pipeline and exact storage verification` (`src/services/courseApi.ts` normalized to 17 functional lines, `src/lib/courseviewerStorage.ts`, `src/services/unitOfflineManager.ts`; `tsc --noEmit` + `20 / 20` offline pipeline/sync tests passed).
  - **`c7490d1`:** `fix(offline,ui): fix fallback verification counts and expose download retry state` (`src/hooks/useDownloadManager.ts`, `src/components/CourseOverview.tsx` retry pill isolated cleanly from concurrent `student-tracking` edits; `tsc --noEmit` + `20 / 20` tests passed).
  - **`099bc07`:** `fix(offline,api): hydrate dialogue, clear missing visuals, and support custom R2 prefix` (`src/modules/local-players/localClassroomResolver.ts`, `src/lib/classroomInventory.ts`, `api/index.ts` sanitized `prefix`, rebuilt `api/server.mjs`; `36 / 36` `classroom-download-pipeline` + `mobile-offline-local-players` tests passed).
  - **`e07b5bd`:** `fix(mobile,sync): guard native HTML error downloads and retry transient offline sync errors` (`lms-yemen-expo/services/nativeOfflineStorage.ts`, isolated `api/_lib/offline_sync_router.ts` returning `503` on transient failures before caching idempotency keys, rebuilt `api/server.mjs`; `32 / 32` mobile & sync tests passed).
  - **`dcd96eb`:** `test(offline): add regression suite and rebuild Expo web bundle` (`tests/classroom-download-pipeline.test.ts` + clean `HEAD` `npm run bundle:expo:local` `9.15 MB`; clean worktree CI: root & Expo `tsc --noEmit` 0 errors, `npm run build:vercel`, `56 / 56` offline/sync tests).
  - **`5156df8`:** `fix(offline,mobile,sync): harden MIME checks, fallback verification, step hydration, and sync errors` (post-`/caveman-review` fixes across `nativeOfflineStorage.ts`, `unitOfflineManager.ts`, `useDownloadManager.ts`, `localClassroomResolver.ts`, `api/index.ts`, `api/_lib/offline_sync_router.ts`, `tests/classroom-download-pipeline.test.ts`, rebuilt `api/server.mjs` `506.5kb` and Expo web bundle `9.15 MB`; clean worktree verified: `tsc --noEmit` root + Expo 0 errors, `npm run build:vercel` `3950` modules, `56 / 56` tests passed across `classroom-download-pipeline`, `mobile-offline-local-players`, `unit-offline-sync`, and `android-telemetry-and-offline-sync`).
  - **`5c6450d`:** `docs(handoff): record verified offline download and sync commits and Track A/B status` (deployed via GitHub Actions `Deploy to Vercel` run `47860769546` in `2m 21s`; live `200 OK` checks passed on `https://lms-yemen.com`).
  - **`5e73ad1`:** `fix(offline,mobile): fix empty-inventory fallback, prefix reuse, online steps/dialogue, and stub writes` (Round 2 `/caveman-review` fixes across `nativeOfflineStorage.ts`, `localClassroomResolver.ts`, `useDownloadManager.ts`, `tests/classroom-download-pipeline.test.ts`, rebuilt Expo web bundle `9.15 MB`; clean worktree CI verified: `tsc --noEmit` root + Expo 0 errors, `npm run build:vercel` `3950` modules, `57 / 57` tests passed across all 4 suites).
  - **`3cdc2c7`:** `docs(handoff): record Round 2 offline review fixes (5e73ad1)` (deployed via GitHub Actions `Deploy to Vercel` run `47864870429` in `2m 34s`; live `200 OK` checks passed).
  - **`43a9392`:** `feat(offline,ui): per-lesson daily offline downloads, declutter list, and unify phone indicator` (removed AI & StudyParty icons from `CourseOverview.tsx` lesson list rows and unit download controls; added `downloadSingleLesson`/`removeLessonOffline` with **1 lesson per course per day / 24h TTL** enforcement in `unitOfflineManager.ts`; removed redundant red offline strip in `lms-yemen-expo/App.tsx`, unified `NativeHeader.tsx`, and suppressed duplicate yellow WebView pill in `OfflineIndicator.tsx`; clean worktree CI: **85 / 85** passed).
  - **`bd0afb8`:** Merged Track B (`student-tracking` + `feature-manager` + `20261207000000_xapi_student_tracking_core.sql` verified live via `lms_query_db`) with Track A in clean worktree (`86 / 86` `test:features`, `35 / 35` `test:tracking`, `85 / 85` offline/mobile, `api/server.mjs` `535.4kb`, Expo web bundle `9.20 MB`).
  - **`fac35be`:** Hotfix removing non-existent `parent_student.relationship_label` from `api/_lib/subscriptions_and_parent_router.ts` & `src/components/ParentDashboard.tsx` and fixing `FeatureDecision` (`isHidden` / `isLocked` / `isEnabled`) checks in `api/_lib/offline_sync_router.ts` (`36 / 36` `test:tracking` + `15 / 15` parent/sync tests; deployed via GitHub Actions `47883529037`).
  - **Mobile App Parity (`lms-yemen-expo/` + Web-Mobile Bridge):** Wired `nativeSyncQueue.setAuthTokenProvider(...)` + post-login `flushQueue()` in `lms-yemen-expo/App.tsx`; synced 24h single-lesson metadata (`singleLesson`, `lessonCode`, `lessonName`, `expiresAt`), auto-expiry pruning, and `DELETE_LESSON_OFFLINE` across `unitOfflineManager.ts`, `mobileBridge.ts`, `nativeOfflineStorage.ts`, and `NativeOfflineSheet.tsx`.
- **Working-Tree Bug Fixed Cleanly for Concurrent Engine:** Resolved `TS2448` TDZ crash in `src/components/LessonActivityViewer.tsx` (`handleLearnerInteraction` moved below `effectiveOfflineStatus` while preserving `student-tracking` calls intact).
- **Multi-Agent Coordination:** Updated [`HANDOFF.md`](file:///E:/Books/lms_yemen/HANDOFF.md) with explicit **Track A (`Offline Classroom Download & Sync`) vs Track B (`student-tracking` + `feature-manager`)** ownership lock map so shared files stay cleanly isolated across engines.

---

## 2026-12-07 — Session 4: Platform-Wide GIF Loader, Parent 6-Digit Controls, Vercel Deploy (`c969b3b`) & Parallel Audits

- **Deployed Live (`c969b3b` -> Vercel `lms_yemen`, No Mobile):**
  - Clean-tree `git worktree` check passed (`npx tsc --noEmit`, `npm run build:vercel` `3949` modules, `18 / 18` API/UI tests) prior to pushing `origin main`.
  - GitHub Actions workflow [`47840240334`](https://github.com/harbypeace/lms_yemen/actions/runs/47840240334) succeeded in `2m 7s` (deploying only Web + API to `https://lms-yemen.com`; `lms-yemen-expo/` & EAS/Google Play left untouched at `v1.0.7` / `13`).
  - Live production smoke checks passed: `200` on `/`, `/splash-anim.gif`, `/api/health`, `/api/v1/config/app_update_control`; `401` on unauthenticated `POST /api/parent/reset-child-password`; Playwright Pixel 7 audit passed **5 / 5** screens (`0px` horizontal overflow).
- **Parallel Verification & Audits (`dispatching-parallel-agents`):**
  - **Classroom Verification Agent (bulk MAIC migration skipped):** **87 / 87** tests passed across `maic-media-migration` (`6/6`), `classroom-download-pipeline` (`4/4`), `mobile-offline-local-players` (`22/22`), `rendering-paths` (`15/15`), `unit-offline-sync` (`16/16`), and `teacher-class-management` (`24/24`).
  - **Unstaged WIP Audit Agent:** Verified `DeepTutor` (`12/12` pass) and `Offline Classroom Download` (`4/4` pass) ready for selective future commit (with line-ending cleanup); flagged `QuestionBank` (`3/3` mock unit tests pass) as unwired/incomplete (`QuestionBankPage` unrouted, `question_bank_router` unmounted).

- **Platform-Wide Animated GIF Loader:**
  - Created [`src/components/GifLoader.tsx`](file:///E:/Books/lms_yemen/src/components/GifLoader.tsx) (`toSafeAssetUrl('/splash-anim.gif')` + CDN + `/logo.png` fallback).
  - Replaced page/section spinners with `<GifLoader />` across app routing (`src/App.tsx`), dashboards (`Dashboard`, `ParentDashboard`, `TeacherDashboard`, `SchoolAdminDashboard`, `SuperAdminDashboard`, `MoeSupervisionDashboard`), courses (`CourseListV2`, `CourseViewer`, `CourseViewerV2`, `CourseOverview`, `CourseSettingsModal`), lessons & quizzes (`ModuleViewer`, `LessonActivityViewer`, `QuizViewer`, `LMSQuizEmbed`, `PublicQuizPage`, `QuestionBankPage`), classrooms (`ClassroomViewer`, `LocalClassroomPlayer`, `LocalPrintedPagesPlayer`, `openmaic/viewer/ClassroomViewer`, `openmaic/viewer/InteractiveScene`, `ClassSessionRoom`), and interactive content viewers (`HtmlViewer`, `SimulationViewer`, `EngyupViewer`, `LessonResourcesWorkspace`).
- **Parent Student Creation, 6-Digit Accounts, Password Control & Real Progress Tracking:**
  - [`api/index.ts`](file:///E:/Books/lms_yemen/api/index.ts): Multi-source parent check (`isAuthorizedParent`), strict 6-digit numeric login (`^\d{6}$`) on `POST /api/students`, deterministic `profiles.upsert(...)`, automatic `'general'` / membership tenant resolution, **`POST /api/parent/reset-child-password`** with parent–child ownership + student-role IDOR guard, and `POST /api/link-student` missing/`00000000` tenant fallback.
  - [`api/_lib/subscriptions_and_parent_router.ts`](file:///E:/Books/lms_yemen/api/_lib/subscriptions_and_parent_router.ts): Replaced synthetic modulo/default analytics in `GET /api/parent/children-detailed-analytics` with live `user_progress`, `activity_progress`, `enrollments`/`modules`/`lessons`, and `user_stats` aggregations; preserved genuine `0` metrics in `POST /api/parent/generate-whatsapp-report`.
  - [`ParentDashboard.tsx`](file:///E:/Books/lms_yemen/src/components/ParentDashboard.tsx), [`ParentChildAnalytics.tsx`](file:///E:/Books/lms_yemen/src/components/ParentChildAnalytics.tsx), [`LinkChildModal.tsx`](file:///E:/Books/lms_yemen/src/components/Parent/LinkChildModal.tsx), [`SetChildGoalsModal.tsx`](file:///E:/Books/lms_yemen/src/components/Parent/SetChildGoalsModal.tsx), [`subscriptionService.ts`](file:///E:/Books/lms_yemen/src/services/subscriptionService.ts): Removed `!activeTenant` blocker, added 6-digit numeric input + generator + copyable banner, added **"تغيير كلمة المرور"** UI modal, removed fake fallback numbers (`150`/`450`/`88`), and applied `toApiUrl()` for Android `file://` compatibility.
- **Classroom Agent & MAIC Migration Status:**
  - Confirmed **all existing classrooms already processed** via `migrate-maic-media-to-r2.ts` (**Skipped** bulk backfill).
  - Created [`.agents/skills/classroom-processor-tester/SKILL.md`](file:///E:/Books/lms_yemen/.agents/skills/classroom-processor-tester/SKILL.md) documenting post-migration classroom verification suites (`npx tsx --test`) and opt-in scoped migration.
- **Verification Results (Observed 2026-12-07):**
  - `npx tsc --noEmit`: **Passed (`0` errors)**
  - `npx tsx --test tests/parent-student-6digit-and-password.test.ts tests/classroom-download-pipeline.test.ts tests/mobile-offline-local-players.test.ts tests/mobile-auth-logo-webview.test.ts`: **36 / 36 Passed (`11` suites, `0` failed, `0` skipped)**
  - `npx tsx --test tests/parent-student-monitoring-android.test.ts tests/security-remediation-phase2.test.ts`: **13 / 13 Passed** (run alongside `parent-student-6digit-and-password` in `18 / 18` pass run)
  - `npm run build:api`: **Passed** (`api/server.mjs` `504.6kb`, `80ms`)
  - `npm run bundle:expo:local`: **Passed** (`9.17 MB`, `courses/` + `.apk`/`.aab`/`.map` stripped)
  - `npm run build` (`vite build`, same-drive temp `E:\Books\lms_yemen\scratch\esbuild-tmp-web`): **Passed** (`3950 modules`, `36.35s`, 20 Workbox entries)

---

## 2026-12-07 — Session 3: Production Vercel API Fix, Single-Project Deploy & Security Hardening (`4e03a23`, `a2fbedc`)

- **ESM Serverless Crash Resolution (`4e03a23`):** Bundled `api/index.ts` -> `api/server.mjs` (`build:api`) to eliminate live `500 FUNCTION_INVOCATION_FAILED` (`ERR_MODULE_NOT_FOUND`), guarded Sentry startup in `api/_lib/sentry.ts`, fixed 8 `TS2339` narrowing errors in `deeptutor_router.ts`, and removed duplicate `lms-yemen` Vercel target in `.github/workflows/deploy-vercel.yml` so GitHub Actions deploys only `lms_yemen` (`https://lms-yemen.com`, run `47740917951`).
- **Live Config Sync:** Updated Supabase `system_app_config.app_update_control.latest_version` to `"1.0.7"`; synced MCP config (`https://mcp.vercel.com`).
- **Query & Filter Hardening (`a2fbedc`):** Added `UUID_RE`, `SAFE_IDENTIFIER_RE`, and `sanitizePostgrestSearch()` across `api/index.ts`, `deeptutor_router.ts`, and `subscriptions_and_parent_router.ts`. Verified via GitHub Actions run `47753784602` (`2m 11s`) and Pixel 7 live audit (`5/5` screens, `0px` horizontal overflow).

---

## 2026-12-07 — Session 2: Android `v1.0.7 (13)` Release, Auth Persistence, Splash GIF & Real Device Sign-In (`8c0b060`)

- Built & released Android `v1.0.7` (`versionCode: 13`) via EAS Build (`3b476dac-3f32-4af8-bd3b-609388a445a7`, `6.4 MB` archive via `.easignore`), submitted to Google Play `alpha` (`4002ccdb-4b78-4e39-b2c7-7b2c93692ac4`) and promoted to `internal` (`14299219065130208994`).
- Implemented persistent Keystore auth (`SecureStore`), offline-safe logos (`toSafeAssetUrl`), native Google Sign-In (`@react-native-google-signin/google-signin` + Custom Tabs PKCE fallback), `WebViewCheckerModule.kt`, and 16-frame transparent `splash-anim.gif`.
- **Real-Device Confirmation:** Verified by user on Android hardware that Google Sign-In and account session persistence work cleanly.

---

## 2026-12-04 — Session 1: Sentry `LMS-YEMEN-1` Clipboard Android Fallback & Play CI

- Resolved unhandled `NotAllowedError: Write permission denied.` inside Android WebView (`file://`) by introducing `copyTextToClipboard()` in [`src/lib/clipboard.ts`](file:///E:/Books/lms_yemen/src/lib/clipboard.ts) across `QuizExamStudioTab.tsx` and 36 sibling files (`tests/clipboard-fallback.test.ts` `2/2` passed).
- Added Play CI/CD automation, tester opt-in APIs/UI, and `LMS-YEMEN-1` remediation on `feat/play-production-and-videos` (later merged into `main`).

---

## Completed One-Off Infrastructure & Content Tasks *(Do Not Re-Run Bulk)*

| Task | Status | Notes |
| --- | --- | --- |
| Bulk MAIC Media Migration (`scripts/migrate-maic-media-to-r2.ts`) | **Completed (All Classrooms)** | Skip bulk migration; use `--only-prefix=<new>` only for future external classroom imports. |
| Dual-Project Vercel Deploy (`lms-yemen`) | **Retired / Simplified** | Single production target **`lms_yemen`** (`https://lms-yemen.com`) in `.github/workflows/deploy-vercel.yml`. |
| iOS Native Release (`ios.buildNumber: 11`) | **Deferred** | Left intentionally for future iOS release cycle. |
