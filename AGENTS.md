# AGENTS.md

Standard multi-agent entrypoint for **LMS Yemen (`المدرسة الرقمية الذكية`)**. For the complete file-by-file map and code recipes, see [`AGENT.md`](./AGENT.md), [`CLAUDE.md`](./CLAUDE.md), [`.agents/rules/feature_manager_core_policy.md`](./.agents/rules/feature_manager_core_policy.md), and [`.agents/skills/student-tracking-agent/SKILL.md`](./.agents/skills/student-tracking-agent/SKILL.md).

## Non-Negotiable Core Rules

1. **Feature Manager Controls Every Feature (`src/features/core/`)**:
   - Every existing and future feature, route, widget, or API group MUST be registered in `src/features/core/types.ts`, `src/features/core/features.config.ts` (`FEATURES_CONFIG` + `PLATFORM_FEATURE_IDS`), `src/features/<id>/manifest.ts`, `src/features/index.ts`, and `public.platform_features`.
   - Protect frontend entry points with `<FeatureGuard feature="<id>">` / `useFeatureAccess('<id>')` and backend routes in **both** `server.ts` and `api/index.ts` with `featureGate.require('<id>')`.
   - Core features (`isCore: true`, including `student-tracking`) can never be set to `'hidden'`.

2. **xAPI Student Tracking (`student-tracking`) & CourseViewer2 Telemetry Are Core**:
   - Route all lesson, quiz, flashcard, exam, and CourseViewer2 (`CourseViewerV2`, `CourseViewerLocalDB`, local/R2 players, trusted `courseviewer.lms-yemen.com` iframes) activity through `StudentTrackingAgent` (`src/features/student-tracking/`) and `xapiService.ts`.
   - Tag every `student_study_sessions` and `xapi_statements` record with `connectivity_mode` (`online` | `offline` | `hybrid`), `asset_source`, and idempotent `client_session_id` / `client_statement_id`.
   - App-wide bridge & user hydration live in `src/App.tsx`; crash-safe synchronous `pagehide` persistence lives in `StudentTrackingAgent.flushActiveSessionOnPageHide()`; offline XP reconciliation runs in `reconcileOfflineXpEvent()` inside `api/_lib/student_tracking_router.ts`.

3. **Language, API Parity, Post-Change Sync & Verification**:
   - All user-facing UI and notifications must be **Arabic RTL (`dir="rtl"`)**.
   - Never call `xapi_*` Postgres RPCs from `supabaseAdmin` without `p_user_id`.
   - **Mandatory Post-Change Sync (Global Workspace Rule)**: After *any* change, always update [`PROGRESS_LOG.md`](./PROGRESS_LOG.md), [`HANDOFF.md`](./HANDOFF.md), and any affected docs (`README.md`, `CLAUDE.md`, `AGENT.md`, `AGENTS.md`, guides/skills) with verified results (see [`.agents/rules/mandatory_change_tracking_and_docs.md`](./.agents/rules/mandatory_change_tracking_and_docs.md)).
   - Before finishing changes, run:
     ```bash
     npm run test:tracking
     npm run test:features
     npm run build:api
     npx tsc --noEmit
     ```
