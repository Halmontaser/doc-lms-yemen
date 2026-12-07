# Agent Session Handoff (`lms_yemen`)

> **Last Updated:** 2026-12-07 (Track A Verified @ `5e73ad1`; Track B Isolated in Working Tree)  
> **Active Branch:** `main` (`origin/main` updated with `5e73ad1`; pushing final docs commit)    
> **Production Web & API:** `https://lms-yemen.com` (Vercel single-project **`lms_yemen`**)  
> **Android Release Live:** `v1.0.7` (`versionCode: 13`) on Google Play **`alpha`** & **`internal`** (EAS/Google Play paused while Web + Offline fixes run)  
> **Full Chronological History:** See [`PROGRESS_LOG.md`](file:///E:/Books/lms_yemen/PROGRESS_LOG.md)

---

## 1. Multi-Agent Workspace Ownership & Status *(CRITICAL — Read Before Touching Files)*

Two separate workstreams are currently active in `E:\Books\lms_yemen`. **Keep edits and `git` staging strictly separated** so neither agent clobbers the other's work or commits half-wired cross-dependencies:

### Track A — Antigravity Agent (`Offline Classroom Download & Sync` + Deployed Web/API)
- **Live on `origin/main` (`c969b3b`, GitHub Actions run `47840240334`):**
  - Platform-wide [`GifLoader.tsx`](file:///E:/Books/lms_yemen/src/components/GifLoader.tsx) across routes, courses, lessons, classrooms, quizzes, and dashboards.
  - Parent 6-digit student accounts (`^\d{6}$`), `POST /api/parent/reset-child-password` + modal UI, genuine `user_progress`/`enrollments` analytics (zero fake fallbacks), and `toApiUrl('/api/...')` mobile WebView fixes.
  - [`.agents/skills/classroom-processor-tester/SKILL.md`](file:///E:/Books/lms_yemen/.agents/skills/classroom-processor-tester/SKILL.md) (bulk `migrate-maic-media-to-r2.ts` already **DONE / SKIP**).
- **Committed on `main` (Verified in Clean `git worktree`):**
  1. `6083f62` — `fix(offline): implement 5-step classroom package pipeline and exact storage verification` (`src/services/courseApi.ts`, `src/lib/courseviewerStorage.ts`, `src/services/unitOfflineManager.ts`)
  2. `c7490d1` — `fix(offline,ui): fix fallback verification counts and expose download retry state` (`src/hooks/useDownloadManager.ts`, `src/components/CourseOverview.tsx` retry pill only)
  3. `099bc07` — `fix(offline,api): hydrate dialogue, clear missing visuals, and support custom R2 prefix` (`src/modules/local-players/localClassroomResolver.ts`, `src/lib/classroomInventory.ts`, `api/index.ts` `prefix` whitelist, rebuilt `api/server.mjs`)
  4. `e07b5bd` — `fix(mobile,sync): guard native HTML error downloads and retry transient offline sync errors` ([`nativeOfflineStorage.ts`](file:///E:/Books/lms_yemen/lms-yemen-expo/services/nativeOfflineStorage.ts), clean [`offline_sync_router.ts`](file:///E:/Books/lms_yemen/api/_lib/offline_sync_router.ts) returning `503` on transient failures, rebuilt `api/server.mjs`)
  5. `dcd96eb` — `test(offline): add regression suite and rebuild Expo web bundle` ([`tests/classroom-download-pipeline.test.ts`](file:///E:/Books/lms_yemen/tests/classroom-download-pipeline.test.ts), clean-worktree `npm run bundle:expo:local` `9.15 MB`)
  6. `5156df8` — `fix(offline,mobile,sync): harden MIME checks, fallback verification, step hydration, and sync errors` (shared `downloadBinaryChecked`, `expectedRelativeMap`, `assetGroups` batching, `steps` hydration, non-binary MIME guards, `basePrefix` fallback, `prefix` dot/double-slash validation, Postgres constraint vs `503` sync check)
  7. `5c6450d` — `docs(handoff): record verified offline download and sync commits and Track A/B status` (deployed to Vercel `lms_yemen` via run `47860769546`)
  8. `5e73ad1` — `fix(offline,mobile): fix empty-inventory fallback, prefix reuse, online steps/dialogue, and stub writes` (`fromInventory` non-empty gate, `invJson.prefix` reuse + HTML guard on `manifestCandidates`, `normalizeClassroomForOnlinePlayback` covering `steps`/`dialogue` + `hasClassroomContent`, preventing stub `saveCvLocalLesson` writes; clean worktree CI: root & Expo `tsc --noEmit` 0 errors, `npm run bundle:expo:local` `9.15 MB`, `npm run build:vercel` `506.5kb` API + `3950` modules, `57 / 57` offline/sync tests)
- **Shipping Next:** Commit updated handoff docs -> push `main` -> verify live Vercel deployment on `https://lms-yemen.com`.

### Track B — Completed (`student-tracking` + `feature-manager` + Agent Docs & Sync Rule)
> **LOCK NOTICE:** Track A does **NOT** modify, revert, or stage Track B's files below. Track B uses surgical git staging when committing alongside Track A's `099bc07` work.
- **Status:** Core implementation, 19 code-review & security fixes, global post-change rule (`.agents/rules/mandatory_change_tracking_and_docs.md`), agent docs (`AGENT.md`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `.agents/skills/student-tracking-agent/SKILL.md`), builds (`build:api`, `vite build`, `tsc --noEmit`), and all verification suites (**32/32** `test:tracking`, **86/86** `test:features`, **31/31** Android/offline/parent tests) **completed & verified** (awaiting local `npx tsx run_migrations.js --only=20261207000000` + staged commit).
- **New Untracked Track B Files (`??`):**
  - `AGENT.md`, `AGENTS.md`, `.agents/rules/feature_manager_core_policy.md`, `.agents/rules/mandatory_change_tracking_and_docs.md`, `.agents/skills/student-tracking-agent/SKILL.md`
  - `src/features/student-tracking/**` (`StudentTrackingAgent.ts`, `useStudentTrackingAgent.ts`, `xapiBuilder.ts`, `trackingQueueStorage.ts`, `courseviewer2Bridge.ts`, `StudentTrackingSummaryCard.tsx`, `manifest.ts`, `types.ts`, `index.ts`)
  - `api/_lib/student_tracking_router.ts`, `supabase/migrations/20261207000000_xapi_student_tracking_core.sql`
  - Test suites (`npm run test:tracking`): `tests/courseviewer2-tracking-integration.test.ts`, `tests/feature-manager-governance.test.ts`, `tests/parent-tracking-ui.test.ts`, `tests/student-dashboard-tracking-ui.test.ts`, `tests/student-tracking-agent.test.ts`, `tests/student-tracking-api.test.ts`, `tests/student-tracking-migration.test.ts`, `tests/xapi-tracking-queue.test.ts`
- **Modified Shared Files Carrying Track B Changes (`M` in Working Tree):**
  - Backend & Scripts: `api/index.ts`, `api/_lib/offline_sync_router.ts`, `api/_lib/subscriptions_and_parent_router.ts`, `server.ts`, `run_migrations.js`, `package.json`, `api/server.mjs` (rebuilt), `lms-yemen-expo/services/nativeSyncQueue.ts`
  - Core Features & Services: `src/features/core/{features.config.ts, resolver.ts, types.ts}`, `src/features/index.ts`, `src/lib/courseviewerStorage.ts`, `src/services/xapiService.ts`, `tests/features-plugin.test.ts`
  - Docs & Guides: `CLAUDE.md`, `README.md`, `PROGRESS_LOG.md`, `HANDOFF.md`, `PAGES_AND_FEATURES_DOC.md`, `DEVELOPER_GUIDE.md`, `TESTING_AND_MODIFICATION_GUIDE.md`
  - UI Integration: `src/App.tsx`, `src/components/CourseOverview.tsx`, `src/components/LessonActivityViewer.tsx`, `src/components/CourseViewerV2.tsx`, `src/components/LMSQuizEmbed.tsx`, `src/components/renderers/{FlashcardDeck.tsx, ClassroomViewer.tsx, HtmlViewer.tsx}`, `src/modules/local-players/{LocalClassroomPlayer.tsx, LocalPrintedPagesPlayer.tsx}`, `src/components/ParentDashboard.tsx`, `src/components/ParentActivityStream.tsx`, `src/components/ParentChildAnalytics.tsx`, `src/components/ProgressTracker.tsx`, `src/components/SuperAdmin/FeatureControllerTab.tsx`, `src/pages/CourseListV2.tsx`

### Pre-Existing Audited WIP Tracks (Hold / Separate)
- **DeepTutor (`12 / 12` tests pass):** `src/pages/DeepTutorPage.tsx`, `src/components/DeepTutor/*`, `tests/deeptutor-ui-logic.test.ts` — ready for selective cleanup/commit when requested.
- **QuestionBank (`3 / 3` mock router unit tests pass — HOLD):** `src/pages/QuestionBankPage.tsx`, `src/services/questionBankService.ts`, `api/_lib/question_bank_router.ts`, `supabase/migrations/question_bank_migration.sql` — unrouted in UI and unmounted in `api/index.ts`.
- **Do Not Commit / Local Artifacts:** `marketing/`, `tutorial/`, `mobile-ui-evidence/`, `*.aab`, `*.apk`, `.env*`, root helper `*.js`/`*.cjs`/`*.json` dumps, `supabase/.temp/`.

---

## 2. Shared Rules & Build Gotchas

1. **NEVER run `git add -A` or `git checkout -- .`** — Track A and Track B share files in the working tree.
2. **Never commit partial imports of untracked Track B files (`student_tracking_router`, `src/features/student-tracking`)** into `main` until Track B is ready to ship together — always verify `HEAD` in an isolated clean `git worktree` before `git push origin main`.
3. **Bulk MAIC Media Migration (`scripts/migrate-maic-media-to-r2.ts`):** Already completed for all existing classrooms — **SKIP**.
4. **Windows `vite build` Temp Directory Workaround:** Default `C:\Users\har\AppData\Local\Temp` hits `esbuild Access is denied`. Set `TEMP`/`TMP` to `E:\Books\lms_yemen\scratch\esbuild-tmp-web` (same drive) during `npm run build`.
5. **Mandatory Post-Change Sync Rule (`.agents/rules/mandatory_change_tracking_and_docs.md`):** After any code, schema, API, or build change, always update `PROGRESS_LOG.md`, `HANDOFF.md`, and affected docs (`README.md`, `CLAUDE.md`, `AGENT.md`, `AGENTS.md`, guides/skills) with exact verified outputs.

---

## 3. Immediate Next Steps

### For Track A (Antigravity — Verified & Shipped to `main` -> Vercel)
1. Push `5e73ad1` + docs update to `origin main` -> monitor GitHub Actions `deploy-vercel.yml` (`lms_yemen`) -> verify live `https://lms-yemen.com`.
2. Track B (`student-tracking` + `feature-manager`) working-tree edits remain completely untouched and isolated.

### For Track B (`student-tracking` + `feature-manager` + Docs)
1. Run `npx tsx run_migrations.js --only=20261207000000` on a local machine with Postgres DNS access to apply `20261207000000_xapi_student_tracking_core.sql`.
2. Before staging/pushing alongside Track A, run `npm run test:tracking`, `npm run test:features`, `npx tsc --noEmit`, `npm run build:api`, and `npm run build` (using same-drive `TEMP`/`TMP`).
3. Verify offline/online CourseViewerV2 tracking & realtime Parent Dashboard updates in the browser against the migrated Supabase DB.
