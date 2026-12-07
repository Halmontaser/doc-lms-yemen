---
name: student-tracking-agent
description: Autonomous runtime and developer agent playbook for LMS Yemen's xAPI-enhanced student activity & session tracking, online/offline CourseViewer2 asset provenance, Feature Manager core gating, and real-time parent/student dashboard synchronization.
---

# Student Tracking Agent Skill (`student-tracking`)

Use this skill whenever modifying learning activities, `CourseViewerV2`, offline downloads, xAPI endpoints, or student/parent analytics.

---

## 1. File Map (Where Everything Lives)

| Purpose | File Path | Key Exports / Responsibilities |
|---|---|---|
| **Runtime Agent** | `src/features/student-tracking/agent/StudentTrackingAgent.ts` | `studentTrackingAgent`, `startSession`, `heartbeat`, `recordXApiActivity`, `endSession`, `flushActiveSessionOnPageHide`, `syncOfflineQueue`, `syncCourseViewerAssets`, `hydrateUser` |
| **React Hook** | `src/features/student-tracking/hooks/useStudentTrackingAgent.ts` | `useStudentTrackingAgent()` (safe outside `AuthProvider` via `useOptionalAuth()`) |
| **xAPI Builder** | `src/features/student-tracking/xapiBuilder.ts` | `buildXApiStatement()`, `XAPI_VERB_IRIS`, `createClientTrackingId()` |
| **Offline Queue** | `src/features/student-tracking/trackingQueueStorage.ts` | IndexedDB `lms-student-tracking-db` + `enqueueTrackingItemSync()` (`localStorage` mirror + merged reads) |
| **CourseViewer2 Bridge** | `src/features/student-tracking/courseviewer2Bridge.ts` | `bindCourseViewer2TrackingBridge()` (ref-counted), `emitCourseViewerAssetEvent()`, `resolveActivityAssetSource()`, `resolveVerbFromInteraction()` |
| **CourseViewerLocalDB** | `src/lib/courseviewerStorage.ts` | `getCvInventorySummary()`, `COURSEVIEWER_ASSETS_CHANGED_EVENT` (`lms:courseviewer-assets-changed`) |
| **Legacy xAPI Wrapper** | `src/services/xapiService.ts` | `xapiLite.recordStatement()` (essential gate + automatic offline queue fallback) |
| **Backend Tracking API** | `api/_lib/student_tracking_router.ts` | `/api/tracking/session`, `/api/tracking/events`, `/api/tracking/sync` (+ `reconcileOfflineXpEvent`), `/api/tracking/summary`, `/api/parent/child-tracking/:studentId`, `buildStudySummaryFromRows` (`weeklySeries`, `assetsBreakdown`) |
| **Offline Event Bridge** | `api/_lib/offline_sync_router.ts` | `POST /api/v1/sync/offline_event` (`XAPI_STATEMENT`, `STUDY_SESSION` with Feature Manager check) |
| **DB Migration** | `supabase/migrations/20261207000000_xapi_student_tracking_core.sql` | `student_study_sessions`, `student_courseviewer_assets`, enhanced `xapi_statements`, `xapi_*` RPCs with `p_user_id`, Parent RLS, `supabase_realtime`, Arabic notification trigger |
| **Dashboards** | `ParentDashboard.tsx`, `ParentChildAnalytics.tsx`, `ParentActivityStream.tsx`, `ProgressTracker.tsx`, `StudentTrackingSummaryCard.tsx` | Live Realtime stream (`مباشر Live`), 7-day online/offline bars, CourseViewer2 downloaded assets, student 1-click offline sync |

---

## 2. Copy-Paste Recipes for Common Tasks

### Recipe A: Track a Local Player or Interactive Asset Event
```ts
import { emitCourseViewerAssetEvent } from '@/features/student-tracking/courseviewer2Bridge';

emitCourseViewerAssetEvent({
  activityType: 'classrooms', // or 'printed' | 'html_file' | 'flashcards' | 'questions' | 'almotahib'
  action: 'completed',        // mapped via resolveVerbFromInteraction()
  subject: courseSlug,
  unit: unitCode,
  lesson: lessonCode,
  classroomId,
  isOfflinePlaying: !navigator.onLine,
  durationSeconds: 120,
});
```

### Recipe B: Track Quiz / Exam Scores Accurately (`passed` / `failed` / `scored`)
Use `resolveVerbFromInteraction(action, detail)` cleanly so scores normalize to `maxScore = 100` and compute `success`:
- `submit_quiz`, `exam_completed`, `quiz_scored` -> `'passed'` (`score/maxScore >= 0.5`) or `'failed'` or `'scored'`
- `flashcard_completed`, `video_completed`, `classroom_completed` -> `'completed'`

### Recipe C: Bind Session Lifecycle in a Study View
```ts
const { startSession, endSession, pendingSyncCount, syncNow } = useStudentTrackingAgent();
```
Note: `src/App.tsx` already calls `bindCourseViewer2TrackingBridge(studentTrackingAgent)` and `studentTrackingAgent.hydrateUser(user?.id)` globally, and `courseviewerStorage.ts` emits `lms:courseviewer-assets-changed` on asset save/delete so `syncCourseViewerAssets()` runs automatically.

---

## 3. Data Contracts & Invariants

- **Connectivity Modes**: `'online' | 'offline' | 'hybrid'`
- **Asset Sources**: `'online_r2' | 'courseviewer2_localdb' | 'cache_storage' | 'cloudflare_iframe' | 'local_bundle' | 'external'`
- **Supported xAPI Verbs**: `'initialized' | 'experienced' | 'interacted' | 'progressed' | 'suspended' | 'resumed' | 'completed' | 'passed' | 'failed' | 'scored' | 'synced' | 'start' | 'end' | 'score' | 'store'`
- **RPC Auth Rule**: Always pass `p_user_id` when invoking `xapi_start`, `xapi_end`, `xapi_score`, or `xapi_store` via Express `supabaseAdmin` (otherwise `auth.uid()` is `NULL`).
- **Feature Gate**: All `/api/tracking/*` and `/api/xapi/*` endpoints in `server.ts` and `api/index.ts` MUST use `featureGate.require('student-tracking')`.

---

## 4. Verification Commands

```bash
npm run test:tracking
npm run test:features
npm run build:api
npx tsc --noEmit
```
*(Run `npx tsx run_migrations.js` on a local machine with internet/DNS access to apply `20261207000000_xapi_student_tracking_core.sql`.)*
