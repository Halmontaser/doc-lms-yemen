# Agent Session Handoff (`lms_yemen`)

> **Last Updated:** 2026-12-07 (Android `v1.0.8` / `versionCode: 14` Live on Google Play Closed Testing `alpha` Track @ `b9b819d`)  
> **Active Branch:** `main` (Unified Web, API, DB & Mobile Shell)  
> **Production Web & API:** `https://lms-yemen.com` (Vercel single-project **`lms_yemen`**)  
> **Android Release Live:** `v1.0.8` (`versionCode: 14`, release `"14 (1.0.8)"`, `status: "completed"`) on Google Play **`alpha`** (Closed Testing); **`internal`** remains on `v1.0.7` (`13`)  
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
  8. `5e73ad1` — `fix(offline,mobile): fix empty-inventory fallback, prefix reuse, online steps/dialogue, and stub writes` (`fromInventory` non-empty gate, `invJson.prefix` reuse + HTML guard on `manifestCandidates`, `normalizeClassroomForOnlinePlayback` covering `steps`/`dialogue` + `hasClassroomContent`, preventing stub `saveCvLocalLesson` writes; `57 / 57` offline/sync tests)
  9. `3cdc2c7` — `docs(handoff): record Round 2 offline review fixes (5e73ad1)` (deployed to Vercel `lms_yemen` via run `47864870429`)
  10. `43a9392` — `feat(offline,ui): per-lesson daily offline downloads, declutter list, and unify phone indicator` (removed AI & StudyParty icons from lesson list and unit download buttons in `CourseOverview.tsx`; added single-lesson offline download/remove with **1 lesson per course per day / 24h TTL**; unified phone offline indicator in `lms-yemen-expo/App.tsx`, `NativeHeader.tsx`, and `OfflineIndicator.tsx`; **85 / 85** tests passed)

- **Merged Commits Shipped Live (`bd0afb8`, `fac35be` -> `https://lms-yemen.com`):**
  - `bd0afb8` — Merged Track B (`student-tracking` + `feature-manager` + `20261207000000_xapi_student_tracking_core.sql` verified live via `lms_query_db`, agent docs, governance/tracking test suites, rebuilt `api/server.mjs` + Expo bundle); clean worktree CI passed (`86 / 86` `test:features`, `35 / 35` `test:tracking`, `85 / 85` offline/mobile).
  - `fac35be` — Production hotfix removing non-existent `parent_student.relationship_label` queries (`subscriptions_and_parent_router.ts` & `ParentDashboard.tsx`) and fixing `FeatureDecision` (`isHidden` / `isLocked` / `isEnabled`) checks in `offline_sync_router.ts`; Vercel run `47883529037` succeeded (`200 OK` on `/`, `/api/health`, `/api/features/resolved`, `/api/v1/sync/status`).
- **Mobile App Parity Enhancements & Closed Testing Release (`5f74af9`, `b9b819d` -> EAS `.aab` + Google Play `alpha`):**
  - Wired `nativeSyncQueue.setAuthTokenProvider(...)` + post-login `flushQueue()` in [`lms-yemen-expo/App.tsx`](file:///E:/Books/lms_yemen/lms-yemen-expo/App.tsx) so offline `XAPI_STATEMENT` and `STUDY_SESSION` queue syncs send valid Supabase Bearer tokens.
  - Updated [`nativeOfflineStorage.ts`](file:///E:/Books/lms_yemen/lms-yemen-expo/services/nativeOfflineStorage.ts), [`NativeOfflineSheet.tsx`](file:///E:/Books/lms_yemen/lms-yemen-expo/components/NativeOfflineSheet.tsx), [`mobileBridge.ts`](file:///E:/Books/lms_yemen/src/lib/mobileBridge.ts), and [`unitOfflineManager.ts`](file:///E:/Books/lms_yemen/src/services/unitOfflineManager.ts) to register single-lesson 24h offline downloads (`singleLesson: true`, `lessonCode`, `lessonName`, `expiresAt`), auto-prune expired entries, sync per-lesson deletions across WebView and native storage (`DELETE_LESSON_OFFLINE`), and clear `offline_lesson_*` keys cleanly.
  - Bumped release to **`v1.0.8` (`versionCode: 14`)** in [`lms-yemen-expo/app.json`](file:///E:/Books/lms_yemen/lms-yemen-expo/app.json), [`lms-yemen-expo/android/app/build.gradle`](file:///E:/Books/lms_yemen/lms-yemen-expo/android/app/build.gradle), and [`scripts/lib/googlePlayClient.ts`](file:///E:/Books/lms_yemen/scripts/lib/googlePlayClient.ts) (`b9b819d`, embedded web shell `9.23 MB`), built signed EAS production `.aab` [`22afaea1-0f2b-47d5-abc7-99f641760735`](https://expo.dev/accounts/lms-yemens-team/projects/lms-yemen/builds/22afaea1-0f2b-47d5-abc7-99f641760735), and verified **`versionCode 14` (`"14 (1.0.8)"`)** live (`status: "completed"`) on Google Play **`alpha`** track via `npm run play:status`.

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

### Immediate Next Steps
1. Monitor tester uptake and 14-day closed testing readiness for **`v1.0.8` (`versionCode: 14`)** on Google Play **`alpha`** track (`npm run play:status` / `npm run play:production:check`).
2. Keep root unrelated WIP (`DeepTutor`, `QuestionBank`, local artifacts) separate from `main` commits.
