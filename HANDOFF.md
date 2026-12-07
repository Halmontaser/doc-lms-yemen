# Agent Session Handoff (`lms_yemen`)

> **Last Updated:** 2026-12-07  
> **Active Branch:** `main` (HEAD at [`a2fbedc`](https://github.com/harbypeace/lms_yemen/commit/a2fbedc) + uncommitted local session changes ready to review/commit)  
> **Production Web & API:** `https://lms-yemen.com` (Vercel single-project **`lms_yemen`**)  
> **Android Release Live:** `v1.0.7` (`versionCode: 13`) on Google Play **`alpha`** & **`internal`** (real-device Google Sign-In + account session save verified by user)  
> **Full Chronological History:** See [`PROGRESS_LOG.md`](file:///E:/Books/lms_yemen/PROGRESS_LOG.md)

---

## 1. Current Baseline — What Has Already Been Completed

### A. Shipped & Verified Live (Through Commit `a2fbedc`)
- **Mobile Auth Persistence, Logo & Native Google Sign-In (`8c0b060`):**
  - Android Keystore `SecureStore` token persistence (`lms-yemen-expo/services/nativeAuthStorage.ts`) + remembered account selector (`AuthPage.tsx`) + offline-safe `toSafeAssetUrl()` logos.
  - Native `@react-native-google-signin/google-signin` + Chrome Custom Tabs PKCE fallback (`com.lmsyemen.expo://auth-callback`) on Android; iOS hidden per Apple Guideline 4.8.
  - Android System WebView compatibility module (`WebViewCheckerModule.kt`), transparent animated splash (`splash-anim.gif`, 16-frame transparent GIF), Edge-to-Edge safe-area tabs, and Pixel 7 responsive UI polish.
- **Production Vercel ESM API & Single-Project CI (`4e03a23`):**
  - Bundled `api/index.ts` -> `api/server.mjs` via `npm run build:api` (`esbuild`), eliminating live `500 FUNCTION_INVOCATION_FAILED` errors.
  - Simplified `.github/workflows/deploy-vercel.yml` so pushes to `main` deploy strictly to **`lms_yemen`** (`https://lms-yemen.com`).
  - Synced live Supabase `system_app_config.app_update_control.latest_version` = `"1.0.7"`.
- **PostgREST & UUID Query Hardening (`a2fbedc`):**
  - Shared `UUID_RE`, `SAFE_IDENTIFIER_RE`, and `sanitizePostgrestSearch()` helpers protecting `/api/link-student`, `/api/link-parent`, `/api/search/users`, `/api/engyup/embed-token`, and `/api/courses-full/:slug`.
- **MAIC External Media Migration (`migrate-maic-media-to-r2.ts`):**
  - **COMPLETE FOR ALL EXISTING CLASSROOMS — SKIP bulk runs.** All existing `open.maic.chat` assets have already been migrated to Cloudflare R2.

### B. Completed Locally in Current Session (Uncommitted — Verified by Tests & Builds)
1. **Platform-Wide Animated GIF Loader (`<GifLoader />`):**
   - Created [`src/components/GifLoader.tsx`](file:///E:/Books/lms_yemen/src/components/GifLoader.tsx) wrapping `toSafeAssetUrl('/splash-anim.gif')` with CDN and `/logo.png` fallback.
   - Replaced route, course, lesson, classroom, quiz, and dashboard loading placeholders/spinners across:
     - [`src/App.tsx`](file:///E:/Books/lms_yemen/src/App.tsx) (`RouteFallback`), [`src/pages/Dashboard.tsx`](file:///E:/Books/lms_yemen/src/pages/Dashboard.tsx), [`src/pages/CourseListV2.tsx`](file:///E:/Books/lms_yemen/src/pages/CourseListV2.tsx), [`src/pages/PublicQuizPage.tsx`](file:///E:/Books/lms_yemen/src/pages/PublicQuizPage.tsx), [`src/pages/PublicSharedLesson.tsx`](file:///E:/Books/lms_yemen/src/pages/PublicSharedLesson.tsx), [`src/pages/PublicSchoolPage.tsx`](file:///E:/Books/lms_yemen/src/pages/PublicSchoolPage.tsx), [`src/pages/QuestionBankPage.tsx`](file:///E:/Books/lms_yemen/src/pages/QuestionBankPage.tsx)
     - [`src/components/CourseViewer.tsx`](file:///E:/Books/lms_yemen/src/components/CourseViewer.tsx), [`src/components/CourseViewerV2.tsx`](file:///E:/Books/lms_yemen/src/components/CourseViewerV2.tsx), [`src/components/CourseOverview.tsx`](file:///E:/Books/lms_yemen/src/components/CourseOverview.tsx), [`src/components/CourseSettingsModal.tsx`](file:///E:/Books/lms_yemen/src/components/CourseSettingsModal.tsx), [`src/components/ModuleViewer.tsx`](file:///E:/Books/lms_yemen/src/components/ModuleViewer.tsx), [`src/components/LessonActivityViewer.tsx`](file:///E:/Books/lms_yemen/src/components/LessonActivityViewer.tsx), [`src/components/QuizViewer.tsx`](file:///E:/Books/lms_yemen/src/components/QuizViewer.tsx), [`src/components/LMSQuizEmbed.tsx`](file:///E:/Books/lms_yemen/src/components/LMSQuizEmbed.tsx), [`src/components/GlobalLeaderboard.tsx`](file:///E:/Books/lms_yemen/src/components/GlobalLeaderboard.tsx)
     - [`src/components/renderers/ClassroomViewer.tsx`](file:///E:/Books/lms_yemen/src/components/renderers/ClassroomViewer.tsx), [`src/components/renderers/HtmlViewer.tsx`](file:///E:/Books/lms_yemen/src/components/renderers/HtmlViewer.tsx), [`src/components/renderers/SimulationViewer.tsx`](file:///E:/Books/lms_yemen/src/components/renderers/SimulationViewer.tsx), [`src/components/renderers/EngyupViewer.tsx`](file:///E:/Books/lms_yemen/src/components/renderers/EngyupViewer.tsx)
     - [`src/modules/local-players/LocalClassroomPlayer.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/LocalClassroomPlayer.tsx), [`src/modules/local-players/LocalPrintedPagesPlayer.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/LocalPrintedPagesPlayer.tsx), [`src/modules/local-players/openmaic/viewer/ClassroomViewer.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/openmaic/viewer/ClassroomViewer.tsx), [`src/modules/local-players/openmaic/viewer/InteractiveScene.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/openmaic/viewer/InteractiveScene.tsx)
     - [`src/components/ClassSession/ClassSessionRoom.tsx`](file:///E:/Books/lms_yemen/src/components/ClassSession/ClassSessionRoom.tsx), [`src/features/study-party/components/LessonResourcesWorkspace.tsx`](file:///E:/Books/lms_yemen/src/features/study-party/components/LessonResourcesWorkspace.tsx)
     - [`src/components/ParentDashboard.tsx`](file:///E:/Books/lms_yemen/src/components/ParentDashboard.tsx), [`AssignedCoursesTab.tsx`](file:///E:/Books/lms_yemen/src/components/TeacherDashboard/AssignedCoursesTab.tsx), [`ClassCoursesTab.tsx`](file:///E:/Books/lms_yemen/src/components/TeacherDashboard/ClassCoursesTab.tsx), [`CourseRangeSelector.tsx`](file:///E:/Books/lms_yemen/src/components/TeacherDashboard/CourseRangeSelector.tsx), [`PublicTeacherProfile.tsx`](file:///E:/Books/lms_yemen/src/components/TeacherDashboard/PublicTeacherProfile.tsx), [`SchoolAdminDashboard.tsx`](file:///E:/Books/lms_yemen/src/components/SchoolAdmin/SchoolAdminDashboard.tsx), [`SuperAdminDashboard.tsx`](file:///E:/Books/lms_yemen/src/components/SuperAdmin/SuperAdminDashboard.tsx), [`MoeSupervisionDashboard.tsx`](file:///E:/Books/lms_yemen/src/components/MoeSupervision/MoeSupervisionDashboard.tsx)
   - *(Note: `.agents/plugins/data-migration/ui/OfficialQuizViewer.tsx` remains unmodified due to workspace permission boundaries.)*

2. **Parent Controls (6-Digit Student Accounts, Password Control & Real Progress):**
   - [`api/index.ts`](file:///E:/Books/lms_yemen/api/index.ts):
     - Added `isAuthorizedParent()` (accepts `profiles.role === 'parent'`, `user_metadata.role === 'parent'`, or `memberships.role === 'parent'`).
     - Hardened `POST /api/students` to enforce strict **6-digit numeric login IDs (`^\d{6}$`)** (auto-generating collision-checked 6 digits if omitted), `profiles.upsert(...)`, and `'general'` tenant fallback when `tenantId` is null (fixing Google-authenticated/public parents).
     - Added **`POST /api/parent/reset-child-password`** with strict parent–child ownership verification (`parent_student` or `profiles.parent_id`) + `role === 'student'` IDOR check.
     - Fixed `POST /api/link-student` to resolve parent membership / `'general'` tenant when `tenantId` is missing or `00000000-...`.
   - [`api/_lib/subscriptions_and_parent_router.ts`](file:///E:/Books/lms_yemen/api/_lib/subscriptions_and_parent_router.ts):
     - Replaced synthetic fallback progress (`85%`, modulo `subjectMastery`) in `GET /api/parent/children-detailed-analytics` with live queries across `user_progress`, `activity_progress`, `enrollments`, `courses`, `modules`, `lessons`, and `user_stats`.
     - Fixed `POST /api/parent/generate-whatsapp-report` to preserve real `0` metrics instead of fake `90%`/`200` defaults.
   - [`src/components/ParentDashboard.tsx`](file:///E:/Books/lms_yemen/src/components/ParentDashboard.tsx), [`src/components/ParentChildAnalytics.tsx`](file:///E:/Books/lms_yemen/src/components/ParentChildAnalytics.tsx), [`src/components/Parent/LinkChildModal.tsx`](file:///E:/Books/lms_yemen/src/components/Parent/LinkChildModal.tsx), [`src/components/Parent/SetChildGoalsModal.tsx`](file:///E:/Books/lms_yemen/src/components/Parent/SetChildGoalsModal.tsx), [`src/services/subscriptionService.ts`](file:///E:/Books/lms_yemen/src/services/subscriptionService.ts):
     - Removed `!activeTenant` blocker from `handleAddChild`.
     - Replaced free-text username input with numeric **6-digit input (`\d{6}`)** + "توليد" generator + copyable credentials banner.
     - Added **"تغيير كلمة المرور"** button & modal per student card.
     - Removed fake `150` / `450` / `88` / dummy course progress fallbacks.
     - Wrapped `/api/...` calls in `toApiUrl()` for Android `file://` WebView compatibility.

3. **Workspace Classroom Agent Skill:**
   - Created [`.agents/skills/classroom-processor-tester/SKILL.md`](file:///E:/Books/lms_yemen/.agents/skills/classroom-processor-tester/SKILL.md) (explicitly skipping already-completed bulk `migrate-maic-media-to-r2.ts` runs and focusing on `npx tsx --test` classroom/player/offline verification).

4. **Test Coverage Added:**
   - [`tests/parent-student-6digit-and-password.test.ts`](file:///E:/Books/lms_yemen/tests/parent-student-6digit-and-password.test.ts) (**5/5** passing).

---

## 2. Git Staging Rules & Environment Notes

### IMPORTANT — DO NOT run `git add -A`
The working tree contains pre-existing unrelated work and local artifacts that must remain unstaged unless explicitly requested:
- **DO INCLUDE (current session changes):**
  - `api/index.ts`, `api/_lib/subscriptions_and_parent_router.ts`, `api/server.mjs`
  - `src/components/GifLoader.tsx` and the updated `<GifLoader />` / Parent UI / `subscriptionService.ts` files
  - `lms-yemen-expo/android/app/src/main/assets/web/` (rebuilt by `npm run bundle:expo:local`)
  - `.agents/skills/classroom-processor-tester/SKILL.md`
  - `tests/parent-student-6digit-and-password.test.ts`
  - `HANDOFF.md`, `PROGRESS_LOG.md`
- **SKIP / LEAVE UNSTAGED:**
  - Unrelated pre-existing feature files: `src/pages/QuestionBankPage.tsx` (note: check `git status` — only stage approved parts or leave separate feature files out), `src/services/questionBankService.ts`, `src/components/DeepTutor/*`, `src/lib/maicMediaMigration.ts`, `scripts/migrate-maic-media-to-r2.ts`, `supabase/migrations/question_bank_migration.sql`, `tests/question-bank.test.ts`, `tests/deeptutor-ui-logic.test.ts`, `tests/maic-media-migration.test.ts`, `tests/classroom-download-pipeline.test.ts`
  - `marketing/`, `tutorial/`, `mobile-ui-evidence/`, `*.aab`, `*.apk`, `.env*`, root helper `*.js`/`*.cjs`/`*.json` dumps, `supabase/.temp/`

### Windows Vite Build Tip
On Windows, if `vite build` fails with `remove ...\esbuild-*: Access is denied` under `C:\Users\har\AppData\Local\Temp`, point `TEMP` and `TMP` to a temporary directory on the **`E:\` project drive** before running `npm run build` (just like `scripts/bundle-expo-local.ts` does):
```powershell
$wTmp = "E:\Books\lms_yemen\scratch\esbuild-tmp-web"
New-Item -ItemType Directory -Force -Path $wTmp | Out-Null
$env:TEMP = $wTmp; $env:TMP = $wTmp
npm run build
Remove-Item -Recurse -Force $wTmp -ErrorAction SilentlyContinue
```

---

## 3. What's Next (Action Checklist)

1. **Review & Commit Current Session Changes to `main`:**
   - Stage only the approved GIF loader, Parent 6-digit + password + analytics, `toApiUrl`, rebuilt Expo `assets/web`, `classroom-processor-tester` skill, tests, `HANDOFF.md`, and `PROGRESS_LOG.md`.
   - Push to `origin main` -> verify `.github/workflows/deploy-vercel.yml` deploys `lms_yemen` cleanly to `https://lms-yemen.com`.
2. **Real-Device & Live Web Verification:**
   - Confirm `<GifLoader />` displays smoothly while loading routes, courses, lessons, and classrooms.
   - Sign in as a Parent (including Google Sign-In) -> create a **6-digit student account** -> sign in as that student using the 6 digits -> complete 1 lesson -> verify Parent dashboard reflects real progress (`1` lesson, real XP/mastery, no fake numbers) -> change student password via **"تغيير كلمة المرور"** and verify login with new password.
3. **Android Release Bump (`v1.0.8` / `versionCode: 14`) When Ready:**
   - Increment `version` (`"1.0.8"`) and `android.versionCode` (`14`) in `lms-yemen-expo/app.json`, `lms-yemen-expo/package.json`, and `lms-yemen-expo/android/app/build.gradle`.
   - Run `cd lms-yemen-expo && npx eas-cli build -p android --profile production` and submit to Google Play Closed Testing (`alpha`) -> promote to `internal` + update `system_app_config.app_update_control.latest_version`.
4. **Future Scope (Deferred per User):**
   - Second workspace agent (deferred when user skipped it on 2026-12-07).
   - iOS release (`ios.buildNumber` currently `"11"`) left for later.
   - Closed testing 14-day opt-in cohort tracking toward Google Play Production access.
