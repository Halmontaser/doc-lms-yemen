# Agent Session Handoff (`lms_yemen`)

> **Last Updated:** 2026-12-28 (`lms-yemen-mobile` V2 `0.2.0` / `2` `com.lmsyemen.mobile` visually elevated, wired to live LMS Yemen API/xAPI/Feature Manager, all 26 Expo screens completed & verified in parallel with untouched `lms-yemen-expo` `com.lmsyemen.expo`)  
> **Active Branch:** `mobile-design-shift` (standalone `lms-yemen-mobile/` alongside `lms-yemen-expo/` `1.0.16` / `22`)  
> **Production Web & API:** `https://lms-yemen.com` (Vercel single-project **`lms_yemen`**)  
> **Android Release Target (`com.lmsyemen.expo`):** **`v1.0.16` (`versionCode: 22`) — Expo SDK 54 (`react-native 0.81.5`, `targetSdk 36`, `useLegacyPackaging=false`)** prepared to supersede `v1.0.15` (`21`) for 16 KB memory page compliance; live Google Play store graphics & metadata (`ar` & `en-US`) updated cleanly via Edit `03358217730848029789` (`icon`, clean `featureGraphic`, 6 distinct `phoneScreenshots`, `المدرسة الرقمية الذكية` / `Smart Digital School`, non-government disclaimer & MoE curriculum sources), plus `onRenderProcessGone` crash-loop circuit breaker & `AuthPage` non-government footer landed in source  
> **Full Chronological History:** See [`PROGRESS_LOG.md`](file:///E:/Books/lms_yemen/PROGRESS_LOG.md)

---

## `lms-yemen-mobile` V2 Parallel App Completed (`com.lmsyemen.mobile` `0.2.0` / `2`) *(2026-12-28)*

- **Parallel operation verified:** `lms-yemen-mobile` (`com.lmsyemen.mobile`, scheme `com.lmsyemen.mobile`, launcher `المدرسة الذكية V2`) runs side-by-side with untouched `lms-yemen-expo` (`com.lmsyemen.expo`, scheme `com.lmsyemen.expo`).
- **Completed:** Ocean-glass elevated design system (`tokens.ts`, `ScreenHeader`, `BrandHeader`, `StateView`, upgraded `AppShell`/`BottomNav`/`CourseCard`/`Chip`/`Sheet`/`ProgressRing`), live API/xAPI/Feature services (`apiClient.ts`, `authService.ts` unified `POST /api/auth/login`, `trackingService.ts`, `featureService.ts`, `dataService.ts`, `teacherStorage.ts`), fixed `App.tsx` role-aware More sheet & xAPI navigation telemetry, and polished all 26 screens (core, secondary, and all 7 teacher screens + attendance/quiz/plan persistence).
- **Verified:** `tsc --noEmit` (`0`), `npx expo export --platform android --no-bytecode --output-dir dist-verify-12` (`1028 modules`, `2.55 MB` JS bundle), `agents/run-all-agents.cjs` (`8/8` PASS, UX `100/100`), `DISTINCT_PKG=True DISTINCT_SCHEME=True`.
- **Next build command (when ready for APK):** `cd lms-yemen-mobile && npx eas-cli build -p android --profile preview` (note Expo Free monthly Android quota resets `Fri Jan 01 2027`) or open `lms-yemen-mobile/android` in Android Studio with JDK 17 + Android SDK.

---

## Mobile Sync & Pre-Build Readiness (`v1.0.16` / `22`, No Play Release) *(2026-12-23)*

- **Completed in workspace (`lms-yemen-expo/` + CI):**
  - Updated [`lms-yemen-expo/services/nativeSyncQueue.ts`](file:///E:/Books/lms_yemen/lms-yemen-expo/services/nativeSyncQueue.ts) `ActionType` with `'XAPI_STATEMENT' | 'STUDY_SESSION'`.
  - Re-bundled offline web shell via `npm run bundle:expo:local` -> `lms-yemen-expo/android/app/src/main/assets/web/` (**8.93 MB**, `courses/` stripped).
  - Added [`.github/workflows/build-expo-aab.yml`](file:///E:/Books/lms_yemen/.github/workflows/build-expo-aab.yml) (`eas build --local` on `ubuntu-latest`, builds Expo-keystore-signed `.aab`/`.apk` artifacts with zero EAS quota and zero Google Play submission; requires `EXPO_TOKEN` repo secret), alongside [`.github/workflows/build-expo-apk.yml`](file:///E:/Books/lms_yemen/.github/workflows/build-expo-apk.yml).
  - Verified all mobile/Play readiness suites (`test:mobile:multitest` `47/47`, `test:google-play:e2e` `7/7`, `test:google-play` `8/8`, `test:mobile-qa` PASS, `test:mobile-ui` `5/5` PASS, `play:status` confirms Play Store untouched at `production` `1.0.15` / `21`).
- **EAS Cloud Build Status:**
  - `npx eas-cli build -p android --profile production --non-interactive` blocked by Expo Free plan monthly Android build limit on `lms-yemens-team` (resets **Fri Jan 01 2027**); GitHub Actions CI builds `.apk` (and `.aab` with `EXPO_TOKEN` secret) without touching Google Play Console.

---

## Progress Tracking: Course → Unit → Percentage Grouping *(2026-12-22)*

- **Backward-compatible API + Web UI (Zero Mobile Release Required):**
  - [`api/_lib/student_tracking_router.ts`](file:///E:/Books/lms_yemen/api/_lib/student_tracking_router.ts) exports `buildCourseUnitProgressTree()` & `fetchCourseUnitProgressForUser()` and returns `courseProgress` (grouped **Course → Unit → Percentage**) on `GET /api/tracking/summary` and `GET /api/parent/child-tracking/:studentId`, while enriching `recentSessions` / `recentStatements` with Arabic titles and keeping all legacy keys intact for installed Android APKs.
  - [`src/components/ProgressTracker.tsx`](file:///E:/Books/lms_yemen/src/components/ProgressTracker.tsx) (`/progress`) and [`StudentTrackingSummaryCard.tsx`](file:///E:/Books/lms_yemen/src/features/student-tracking/components/StudentTrackingSummaryCard.tsx) render Course cards with expandable Unit rows, percentages, online/offline minutes, and quiz averages; [`StudentTrackingAgent.ts`](file:///E:/Books/lms_yemen/src/features/student-tracking/agent/StudentTrackingAgent.ts) clears cached summaries on sign-out and guards out-of-order `fetchSummary()` responses.
  - `lms-yemen-expo/` was **not** modified or re-bundled; whenever the next planned Android APK/AAB release runs `npm run bundle:expo:local`, mobile will automatically pick up the new `/progress` UI.
  - **Verified:** `npm run build:api`, `npm run test:tracking` (`45/45`), `npm run test:features` (`91/91`), `npx tsc --noEmit`, `npm run platform -- verify`, and `npm run build`.

---

## Personal Adaptive Planning (PAP) — Core Module Design Plan *(2026-12-16)*

- **New core feature designed (implementation NOT started):** "Personal Adaptive Planning" — FeatureId "personal-planning", isCore: true, category "ai" — AI Smart Planner Wizard (weekly plans), execution tracking via existing xAPI pipeline, parent/teacher verification + weekly Arabic implementation reports, study-party slot attachment, earn-only points, unified notifications (category "planning").
- **Full design package:** [`module-study-planning/`](file:///E:/Books/lms_yemen/module-study-planning/README.md) — 12 docs (vision, architecture, feature-manager governance, data model, AI engine, integrations, API, UI/UX, resilience, monitoring/verification, roadmap).
- **Key decisions:** own tables study_plans/plan_tasks/plan_snapshots/plan_verifications/plan_reports/plan_ai_jobs/plan_feedback/plan_assignments/plan_party_links/plan_profiles; AI gateway DeepSeek→Gemini→Template fallback; xAPI verbs planned/adhered/missed with plan extensions; idempotent offline sync POST /api/planning/sync; points earn-only (+5 task, +15 day, +50 week ≥80%, +10 party slot); dual gating server.ts + api/index.ts with featureGate.require("personal-planning").
- **Next actions (Phase 0 when approved):** register feature in src/features/core/types.ts + features.config.ts + manifest + index.ts; create migration 20261216XXXXXX_personal_adaptive_planning_core.sql (+ run_migrations.js); skeleton api/_lib/planning_router.ts; extend tests/feature-manager-governance.test.ts; then run npm run test:tracking && npm run test:features && npm run build:api && npx tsc --noEmit.

---

## AI Platform — Phase 0 Contracts *(2026-12-14)*

- **Pinned:** DeepSeek = default LLM (`deepseek-chat`); OpenAI `text-embedding-3-small` (1536) = embeddings. Config in [`api/_lib/ai/config.ts`](file:///E:/Books/lms_yemen/api/_lib/ai/config.ts), adapter in [`api/_lib/ai/embedding.ts`](file:///E:/Books/lms_yemen/api/_lib/ai/embedding.ts).
- **Shared vector index:** [`supabase/migrations/20261215000000_ai_curriculum_chunks.sql`](file:///E:/Books/lms_yemen/supabase/migrations/20261215000000_ai_curriculum_chunks.sql) (`ai_curriculum_chunks` + `match_curriculum_chunks` RPC + `curriculum_build_runs`, retires broken `match_lesson_text`), registered in `run_migrations.js`.
- **Plans:** [`docs/plans/ai-module/`](file:///E:/Books/lms_yemen/docs/plans/ai-module/) (Rev 4 master · Plan A · Plan B · Rev 5 architecture review).
- **Pending local:** `npx tsx run_migrations.js --only=20261215` then `npx tsx --test tests/ai-contracts.test.ts`.

---

## 0. Documentation & Tutorial Portal — Cloudflare Pages *(2026-12-10)*

| | |
| --- | --- |
| **Live URL** | **https://lms-yemen-docs.pages.dev** (preview: `https://ee5b096e.lms-yemen-docs.pages.dev`) |
| **Source** | [`marketing/docs-site/`](file:///E:/Books/lms_yemen/marketing/docs-site/README.md) |
| **Cloudflare project** | `lms-yemen-docs` — account `656055b2b0eea86b43dd2fd4853c100f`, production branch `main`, 61 files |
| **Rebuild** | `cd marketing/docs-site && node build.mjs` (25 pages, 44 images / 128 WebP variants, 160 search entries) — run `python tools/optimize_images.py` first if screenshots changed |
| **Deploy** | `npx wrangler pages deploy dist --project-name=lms-yemen-docs --branch=main` (auth: `npx wrangler whoami`) |

- **Stack:** zero-dependency static generator — Markdown content in `content/**/*.md` (front matter: `title`, `navTitle`, `description`, `section`, `order`), compact renderer in `lib/markdown.mjs`, layout/search/sitemap in `build.mjs`, Arabic RTL CSS + vanilla JS (light/dark, `Ctrl+K` search, mobile drawer, scroll-spy TOC).
- **Sections:** `start` (overview, quickstart, roles) · `platform` (feature manager, points economy, xAPI tracking, offline) · `integrations` · `ops` (deployment, API, troubleshooting, FAQ) · **`lab`** (4 hands-on demos) · `tutorials` (student, teacher, parent, admin, developer).
- **Interactive layer:** `assets/js/lab.js` (Feature Manager playground, points calculator, xAPI simulator, 3-phase lesson) + `assets/js/interactive.js` (screenshot tours with numbered pins, 3-question knowledge checks, auto-generated tutorial progress persisted in `localStorage` under `lmsdocs-progress:<path>`). Authored with `<div data-lab="...">`, `<div class="tour" data-tour ...>` and `<div data-quiz>` + one-line JSON — see the docs-site README before editing.
- **Content source of truth:** feature IDs/costs come from `src/features/core/features.config.ts`; screenshots come from `marketing/images/`. Update those first, then rebuild.
- **Verification:** `node verify.mjs` → 25 HTML files, **973/973 internal links resolve**, all pages have `lang="ar"`/`dir="rtl"`, title, description, `h1`. Playwright interaction suite passes with 0 JS errors (feature toggle → nav 9 + 403, points 324→612, offline queue 1→0 on sync, lesson scoring, tour stepping, quiz feedback, progress persisted on reload). Live checks return `200` for `/`, `/lab/`, the four labs, `/tutorials/student/`, `/search-index.json` (158 entries), `interactive.js`, `lab.js`, `interactive.css`, `/sitemap.xml` and images.
- **Media section (2026-12-12):** `/booklet/` renders the 8 illustrated A4 pages as a WebP flipbook (`tools/add_booklet.py` regenerates `booklet-{n}-{480,full}.webp` after changing source pages); `/decks/` lists 9 decks vendored under `assets/decks/` (HTML + `explain-slides.css` + fonts/logos), opened inside `/decks/view/?d=<id>`; PDFs live in `assets/pdf/`. Deck HTML is served through Cloudflare's pretty-URL redirect — harmless, relative CSS/font paths still resolve.
- **Fixed 2026-12-12:** angle-bracketed Markdown link targets used to produce encoded `&lt;...&gt;` hrefs (all PDF links 404). The renderer strips `<>`, and `verify.mjs` now rejects encoded angle brackets in hrefs. Slides mode is focus-trapped and `aria-hidden`-safe; deck viewer bar shows the slide count, not a duplicate title.
- **Quality gates:** `node verify.mjs` (1062 links, 27 HTML files) and `node tools/audit.cjs` (cold-load weight, alt text, heading order, contrast, JSON-LD, mobile targets). Last run: 41–119KB per page, 0 a11y findings, mobile `scrollWidth` 390.
- **Images:** never commit raw PNGs into the site — `tools/optimize_images.py` generates `assets/img/*-{480,960,1440}.webp` + `manifest.json`, and `build.mjs` rewrites every `<img>` to a responsive `srcset` with intrinsic dimensions.
- **Offline:** `manifest.webmanifest`, versioned `sw.js` and `/offline/` are generated at build time; bumping the build id invalidates old caches.
- **Gotcha (sandbox DNS):** `*.pages.dev` returns NXDOMAIN from this machine's resolver (even for the older `courseviewer-cf-pages`), and Chromium is blocked from it. Verify with `curl.exe --resolve lms-yemen-docs.pages.dev:443:104.21.16.1 https://lms-yemen-docs.pages.dev/`, or simply open the URL in a normal browser.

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

- **Parent-Generated Student Auth, Course View, Course Overview, Parent Dashboard & CourseViewer2 Fixes (Verified Locally — Ready to Commit/Push):**
  - Unified `POST /api/auth/login` (`api/_lib/student_auth_helper.ts`, mounted in `api/index.ts` & `server.ts`) resolving parent-generated `STU-XXXX-XXXX`, legacy numeric student usernames/6-digit codes, phone numbers, Arabic/Persian digits, and `@nexus-internal.com` confirmation; wired into [`src/pages/AuthPage.tsx`](file:///E:/Books/lms_yemen/src/pages/AuthPage.tsx) and hardened `createParentStudentAccount` error handling + copy/WhatsApp banner in [`src/components/ParentDashboard.tsx`](file:///E:/Books/lms_yemen/src/components/ParentDashboard.tsx).
  - Sped up [`CourseOverview.tsx`](file:///E:/Books/lms_yemen/src/components/CourseOverview.tsx) / [`CourseViewerV2.tsx`](file:///E:/Books/lms_yemen/src/components/CourseViewerV2.tsx) / [`CourseListV2.tsx`](file:///E:/Books/lms_yemen/src/pages/CourseListV2.tsx) / [`CourseCard.tsx`](file:///E:/Books/lms_yemen/src/components/CourseCard.tsx): slimmed `/api/course-v2/:slug/structure` query via [`courseStructureMapper.ts`](file:///E:/Books/lms_yemen/src/lib/courseStructureMapper.ts) + `s-maxage=300` CDN cache, added 0ms sync cache [`getSyncCachedCourseStructure`](file:///E:/Books/lms_yemen/src/lib/courseStorageCache.ts), stopped eager Lesson 0+1 background fetches and eager `gradeCacheManager` course-structure pre-fetches, made `getLessonMastery` `O(1)` in [`AppContext.tsx`](file:///E:/Books/lms_yemen/src/context/AppContext.tsx), removed grid `motion` stagger / nested `backdrop-blur` layers / inline grid tracking card, restored the minimal `7d4d615` mobile header, streamlined expanded units into 1-line memoized `LessonListRow` items with explicit download state icons (`idle`, `downloading`, `downloaded`, `error`, `quota_locked`), preserved Feature Manager gates (`useFeaturesMap`, `<FeatureGuard>`), and wired xAPI UX interaction telemetry (`studentTrackingAgent.recordXApiActivity`).
  - Removed non-existent `profiles.student_code` queries (`ParentDashboard.tsx`, `subscriptions_and_parent_router.ts`, `api/index.ts`, `server.ts`), aligned `server.ts` `/api/link-student` & `/api/link-parent` parity (including optional `tenantId` + `normalizeLoginIdentifier` + `resolvedTenantId` notification), gated `ParentDashboard` Realtime on `useFeature('student-tracking')`, skipped N+1 `enrollments/lessons` waterfalls when `apiMatch.subjectMastery` exists, and added `useEffect` reset in [`SetChildGoalsModal.tsx`](file:///E:/Books/lms_yemen/src/components/Parent/SetChildGoalsModal.tsx).
  - Optimized CourseViewer2 ([`CourseViewerV2.tsx`](file:///E:/Books/lms_yemen/src/components/CourseViewerV2.tsx), [`CourseSidebar.tsx`](file:///E:/Books/lms_yemen/src/components/CourseSidebar.tsx), [`LessonActivityViewer.tsx`](file:///E:/Books/lms_yemen/src/components/LessonActivityViewer.tsx), [`DeepTutorDock.tsx`](file:///E:/Books/lms_yemen/src/components/DeepTutorDock.tsx)) with lazy-loaded `CourseSidebar`/`LessonActivityViewer`/`DeepTutorDock` + per-renderer `React.lazy` chunks, `useFeatureAccess('deeptutor')` gate, memoized `SidebarLessonRow` + `lms:offline-lesson-deleted` listeners, stripped `motion/react` / heavy blur / pulse animations, and xAPI navigation interactions.
  - **Dynamic Feature/UI Sync, Android Force-Landscape `ClassPlayer`, Declutter & Mobile Speed Overhaul (`task-3456`, Ready to Commit/Push):**
    - Deployed [`20261208000000_feature_ui_config_sync.sql`](file:///E:/Books/lms_yemen/supabase/migrations/20261208000000_feature_ui_config_sync.sql) and built backend/frontend sync ([`feature_config_sync.ts`](file:///E:/Books/lms_yemen/api/_lib/feature_config_sync.ts) with `feature_overrides` ETag stamp + `/api/v1/sync/feature-config`, [`featureConfigSync.ts`](file:///E:/Books/lms_yemen/src/features/core/featureConfigSync.ts), [`useDynamicFeatures.ts`](file:///E:/Books/lms_yemen/src/features/core/useDynamicFeatures.ts), [`UiApprovalControllerSection.tsx`](file:///E:/Books/lms_yemen/src/components/SuperAdmin/UiApprovalControllerSection.tsx), [`UserUiPreferencesCard.tsx`](file:///E:/Books/lms_yemen/src/components/UserUiPreferencesCard.tsx)).
    - Built full-screen forced-landscape [`ClassPlayer.tsx`](file:///E:/Books/lms_yemen/src/components/ClassPlayer/ClassPlayer.tsx) & `/classplayer/:courseSlug/:unitCode/:lessonCode/:classroomId?` ([`ClassPlayerPage.tsx`](file:///E:/Books/lms_yemen/src/pages/ClassPlayerPage.tsx)) backed by native Kotlin orientation & sticky immersive bars ([`WebViewCheckerModule.kt`](file:///E:/Books/lms_yemen/lms-yemen-expo/android/app/src/main/java/com/lmsyemen/expo/WebViewCheckerModule.kt), [`AndroidManifest.xml`](file:///E:/Books/lms_yemen/lms-yemen-expo/android/app/src/main/AndroidManifest.xml), [`nativeOrientation.ts`](file:///E:/Books/lms_yemen/lms-yemen-expo/services/nativeOrientation.ts), [`lms-yemen-expo/App.tsx`](file:///E:/Books/lms_yemen/lms-yemen-expo/App.tsx)) plus container-bounded `ResizeObserver` `16:9` slide fit & `56px` side control rail ([`SlideScene.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/openmaic/viewer/SlideScene.tsx), [`LocalClassroomPlayer.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/LocalClassroomPlayer.tsx)).
    - Removed `الدرس السابق`/`الدرس التالي` steppers & duplicate mobile bars (`CourseViewerV2.tsx`, `LessonActivityViewer.tsx`), eliminated 3× repeated course titles in `CourseOverview.tsx`, restored `.glass-surface` cards with clean copy (`CourseCard.tsx`, `CourseListV2.tsx`), removed `900ms` splash delay / render-blocking fonts & GSI (`index.html`, `src/App.tsx`), deferred `initSentry` (`src/main.tsx`), dropped `vendor-motion` from `Dashboard.tsx`, and added `preloadCourseStructure` hover/touch prefetch.
    - Verified (`task-3456`): `31 / 31` unit tests, `38 / 38` `test:tracking` (child-process [`vercel-bundle-smoke.test.ts`](file:///E:/Books/lms_yemen/tests/vercel-bundle-smoke.test.ts) `4 / 4`), `86 / 86` `test:features`, `5 / 5` `test:mobile-edition`, `26 / 26` `test:yemen-privacy`, `tsc --noEmit` (`0`), `lms-yemen-expo npm run check` (`0`), `api/server.mjs` (`573.7kb`), `vite build` (`37.66s`), and Playwright Desktop/Mobile/Landscape `ClassPlayer` (`fitsInsideViewport: true`, `overlapsToolbar: false`, `overflowPx: 0`). Local host note: Gradle Android native compile requires JDK 17 + Android SDK (`ANDROID_HOME`) or EAS remote build; `npm run bundle:expo:local` should be run before next APK/AAB build.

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

### Platform Core v3 — Phase 0 landed (2026-12-16)

- src/platform/ thin kernel + platform/cli.ts generator are in the repo (AI / security / privacy modules included). Scaffold new features with npm run platform -- create-plugin <id> --wire; doctypes via create-doctype <plugin> <name>; never hand-edit generated artifacts; run npm run platform -- verify before finishing; type-check the CLI with npx tsc -p platform/tsconfig.json.
- Governing plan (outside the workspace): E:\Books\platform-core-framework\PLATFORM_CORE_SUPABASE_FRAPPE_PLAN.md (v3).
