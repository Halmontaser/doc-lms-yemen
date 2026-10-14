# CLAUDE.md

Guidance for AI agents working in this repository.

## Project

**المدرسة الرقمية الذكية / Adaptive Learning Platform** — a multi-tenant Arabic (RTL) LMS for the Yemen curriculum (grades 7–12). React SPA + Express backend, Supabase (Postgres + RLS + Auth), Cloudflare R2 for static assets.

## Stack

- Frontend: React 19, Vite, TypeScript, Tailwind CSS, `motion` (framer-motion), `lucide-react`
- Backend: Express via `server.ts` (Vite middleware), `api/` (Vercel serverless entry)
- DB: Supabase (`okpruwomwojoshrbdewg`), `supabase/` migrations, `pg` for local migration scripts
- Storage: Cloudflare R2 (public buckets + presigned URLs), Cloudflare Pages player
- AI: Google Gemini (curriculum/quiz/slide generation)

## Commands

```bash
npm run dev          # tsx server.ts → http://localhost:3000
npm run build        # vite build
npm run lint         # tsc --noEmit (has pre-existing errors in CourseListV2.tsx / Dashboard.tsx — ignore those)
npx tsx run_migrations.js            # apply migrations (local machine only — see Gotchas)
npx tsx scripts/seed-simulations.ts  # create simulations tables + seed 118 PhET sims
npx tsx scripts/map-simulations.ts   # link sims → lessons + create activities rows
```

## Architecture

- `src/components/` — UI. `ActivityRenderers.tsx` holds the lesson activity renderers (printed pages, HTML, videos, flashcards, questions, classrooms, **simulations**).
- `src/components/LessonActivityViewer.tsx` — the 3-phase lesson view (learn / practice / apply) that dispatches activities.
- `src/services/courseApi.ts` — `fetchCourseStructure` + `fetchLessonData` (lazy lesson data with in-memory cache).
- `src/lib/utils.ts` — URL generators (`generateClassroomUrl`, `generateCloudflareClassroomUrl`, page-image helpers, `R2_*` constants).
- `src/lib/r2.ts` — `resolveUrl` / `resolveR2DirectUrl` (path → R2 URL).
- `server.ts` / `api/` — Express backend + Vercel serverless functions.
- `scripts/` — one-off data/migration scripts (`.ts` run via `npx tsx`).

### Key DB tables

- `courses`, `modules`, `lessons` (each `lesson.metadata.activity_data` holds the lesson's rich content).
- `activity_types` + `activities` — polymorphic activity system. Types include `external_simulator` (iframe to a `url`), `internal_simulator` (inline `js_code`/`js_url`).
- `simulations` + `lesson_simulations` — simulations catalog (Arabic-first single-language fields) and many-to-many lesson linking.

## Points Economy & Content Entitlements Policy (Cross-Cutting Concern)

- **Mandatory Policy**: Every learning activity, quiz, simulator, and shared resource is linked to the student Points Economy.
- **Earning Points Matrix**:
  - Lessons completed: +10 to +25 points
  - Quizzes completed (score >= 80%): +30 to +50 points
  - Interactive Simulator sessions: +20 points
  - Resource/Material shared on wall: +20 points
  - Friend invitation (both inviter and invitee): +100 points
- **Spending Points Matrix**:
  - Gated lessons: 15–25 points
  - Almotahib ministerial exams: 50 points
  - Virtual Classrooms: 100 points
  - Book solution reveals: 30 points
- **4-Month Launch Grace Period Rule**:
  - All content gating (`canAccessLesson`, `canAccessClassroom`, `canAccessAlmotahib`, `canAccessBookSolutions`) checks `isGracePeriodActive()`.
  - During the first 4 months of platform launch, students NEVER get locked out or blocked from educational materials.
  - Points are still actively awarded and accumulated as early achievements.
- **Reference**: See `.agents/skills/points-economy-access/SKILL.md` and `.agents/rules/points_economy_policy.md`.

## Simulations feature (recent)

Renders interactive HTML5 simulations (PhET) as a lesson activity, with docs.

- **Source**: PhET official metadata API. `simulations-seed.json` = 118 STEM sims (physics/chemistry/biology/math), Arabic titles + `_ar.html` URLs. Re-fetch: `https://phet.colorado.edu/services/metadata/1.3/simulations?format=json&locale=ar&type=html` (en: `locale=en`).
- **Component**: `SimulationViewer` in `ActivityRenderers.tsx` — iframe viewer with sim switcher, subject/grade badges, docs panel (description + learning goals + teacher-guide link, shown only if present), load-failure fallback, fullscreen (locks landscape on mobile).
- **Schema fields** (single-language, no `_en`/`_ar` duplication): `sim_key`, `source` (`phet|bucket|external`), `title`, `description`, `subject`, `grade_low/high`, `url`, `bucket_path`, `doc_url`, `learning_goals`.
- **Wiring**: `LessonActivityViewer` → `case 'simulations'` renders `<SimulationViewer simulations={data.simulations} />`; `courseApi.fetchLessonData` loads sims via `lesson_simulations → simulations(*)`.
- **Mapping** (`scripts/map-simulations.ts`): curated layer (`simulators.csv` Arabic title → lesson name) + keyword-overlap fallback (subject + Arabic tokens). Subject routing: general-science (`sci`, grades 7–9) matches physics/chem/bio/earth-space sims; biology (`bioearth`, grades 10–12) matches biology + earth-space; physics/chem/math match exactly. Emits `lesson_simulations` + `activities` (type `external_simulator`) rows.

## Integrations

### Engyup (English courses)

The LMS is a **partner app** of the external `engyup` project (interactive English learning, 21 activity types), rendered as a lesson activity through an `<iframe>` bridge.

- **engyup project**: WSL `Ubuntu-24.04` at `/home/harby/projects/engyup` (`npm run dev` → `tsx server.ts`). Partner record `lms-yemen-com` (api key `477afd4d…` = `.env` `ENGYUP_API_KEY`) is registered in engyup's Supabase `partner_apps` table.
- **Env**: `ENGYUP_URL` (`https://engy-up.vercel.app` in production; local dev `http://localhost:3001` — WSL2 forwards `localhost` Windows↔WSL). engyup exposes `POST /api/partner/embed-token` and `GET /api/partner/lessons/:id/activities`, both `X-API-Key` authenticated. Media is resolved via `ENGYUP_MEDIA_CDN` (default `https://pub-97a5f93c54924fc18c9d3cbedfd29066.r2.dev`).
- **Flow**: `LessonActivityViewer` → `case 'engyup'` → `EngyupLesson` → `POST /api/engyup/embed-token` (backend in `server.ts` + `api/index.ts`). Backend resolves `lessons.metadata.engyup_lesson_id` → fetches embed token + activities from engyup → returns `{ embed_url (absolute), activities (ActivityNode[]) }`. `EngyupLesson` loads the iframe and posts `ENGYUP_INIT` `{ context, data:{activities} }`, listening for `ENGYUP_READY`/`ENGYUP_ACTIVITY_COMPLETE`/`ENGYUP_COMPLETED`/`ENGYUP_EXIT`.
- **Lesson mapping**: `scripts/map-engyup-lessons.cjs` maps English lessons (grade → `Grade N`, module `order_index`, lesson title) to engyup lesson UUIDs, writing `metadata.engyup_lesson_id`. Dry-run by default; `node scripts/map-engyup-lessons.cjs --apply` to write (478/627 map; the rest are engyup content gaps — vocab lists, reviews, unit openers). Reads `english-activities-export.json` from the engyup project via WSL UNC path.
- **Activity shape**: engyup returns raw `activities` rows (`activity_type`/`content`/`activity_id`); the backend reshapes them to the player's `ActivityNode` shape (`type`/`data`/`id`) mirroring engyup's own `db.ts` mapping.
- **Media**: engyup `content` uses relative `/media/…` paths; the backend strips `/media` and prefixes `ENGYUP_MEDIA_CDN` (the R2 layout has no `/media` segment). engyup's own `getMediaUrl` keeps `/media` (→404), so don't rely on it for partner embeds.
- **Production deploy (engyup)**: requires `SUPABASE_SERVICE_ROLE_KEY` set in Vercel (else partner API 401s — `partner_apps` is RLS service-role-only) and framing allowed (`Content-Security-Policy: frame-ancestors *` in engyup's `vercel.json`, NOT `X-Frame-Options: deny`).

- **Almotahib**: Integration for final exams (specifically for grades 9 and 12).

## Conventions

- All UI text is Arabic, RTL (`dir="rtl"`). Keep new UI text Arabic.
- Activity renderers live in `ActivityRenderers.tsx` and are dispatched from `LessonActivityViewer.tsx`'s `renderActivityContent()` switch.
- Storage URLs go through `resolveUrl`/`resolveR2DirectUrl`; external `http(s)` sims/iframes are loaded directly.
- Migrations are timestamped `supabase/migrations/YYYYMMDDHHMMSS_name.sql`.

## MoE Official Printable Documents Architecture (A4 Standard)

All printable sheets, lesson preparation documents, certificates, and supervisory forms must conform to the official Republic of Yemen Ministry of Education (MoE) standard:
- **Auto-Portal**: Components must use `createPortal(..., document.body)` so hiding `#root` during print never blanks the document.
- **Symmetrical 3-Column Header**: Top-right `/yemen-emblem.svg` (Coat of Arms), Center Basmala + Document Title, Top-left `/moe-yemen-logo.png` (Ministry Seal).
- **3-Tier Flex Frame (`min-h-[272mm]` & `mt-auto`)**: The page fills standard A4 printable height (`272mm`). The middle dynamic content has `flex-1`, and the footer has `mt-auto shrink-0`, guaranteeing the footer remains pinned to the bottom border regardless of content length.
- **Fixed-Position Approval & Inspection Footer**:
  - Column 1: Teacher preparation & signature + date.
  - Column 2: Supervisor review with evaluation checkmarks + date.
  - Column 3: Official Ministerial Approval Stamp (`★ مــُعــتــَمــَد رسميــاً ★`) + administration signature + date.
  - Verification strip at the bottom (`MOE-YE-2026-APPRV`).
- **Indivisible Sections**: All boxes and tables must have `break-inside-avoid`.
- **Reference**: See `.agents/rules/moe_printable_documents_standard.md` and `.agents/skills/moe-print-architecture/SKILL.md`.

## Gotchas

- **DB host only resolves on the dev's machine.** `db.okpruwomwojoshrbdewg.supabase.co` has no DNS record from sandboxed/CI environments; the HTTP REST endpoint (`https://okpruwomwojoshrbdewg.supabase.co/rest/v1`) works but PostgREST can't run DDL. Run migrations/seeds locally, not in a sandbox.
- `tsc --noEmit` will always report pre-existing errors in `src/pages/CourseListV2.tsx` and `src/pages/Dashboard.tsx` — not caused by new code.
- `bucket_path` sims (`E:\simularors`-style local folders) need a static serve route before `resolveUrl` can reach them — they are not seeded.
