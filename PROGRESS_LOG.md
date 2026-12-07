# Engineering Progress Tracking Log (`lms_yemen`)

> Chronological ledger of shipped fixes, production releases, verified test runs, and completed one-off migrations.
> For active handoff context and next actions, see [`HANDOFF.md`](file:///E:/Books/lms_yemen/HANDOFF.md).

---

## 2026-12-07 — Session 4: Platform-Wide GIF Loader, Parent 6-Digit Controls & Classroom Agent *(Ready for Commit)*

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
