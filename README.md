# Adaptive Learning Platform (LMS Yemen)

Welcome to the Adaptive Learning Platform repository (`المدرسة الرقمية الذكية`). This is a multi-tenant React application built with an Express backend, using Supabase (PostgreSQL) and the Gemini API to deliver curriculum-grounded courses (`CourseViewerV2`), gamification mechanics, and adaptive learning experiences.

## Tech Stack & Core Pillars
- **Frontend**: React 19, Vite, Tailwind CSS (`dir="rtl"` Arabic-first)
- **Backend**: Express (running via `server.ts` + `api/index.ts` serverless bundle)
- **Database**: Supabase (PostgreSQL + RLS + Realtime)
- **Core Feature Manager (`src/features/core/`)**: Single controller governing all current and future platform features (`FEATURES_CONFIG`, `<FeatureGuard>`, `featureGate.require()`)
- **Core xAPI Student Tracking (`src/features/student-tracking/`)**: Online/offline study session & activity tracking synced with `CourseViewerV2`, `CourseViewerLocalDB`, and real-time Parent/Student dashboards
- **AI**: Google Gemini API for curriculum & DeepTutor assistance
- **Gamification**: XP system, Hearts (lives), Gems, and global student progress tracking

## Quick Start & Verification
1. Ensure your `.env` is configured with Supabase and Gemini keys (refer to `.env.example`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run migrations on your local machine to initialize your database schema:
   ```bash
   npx tsx run_migrations.js
   ```
4. Start the application or run core checks:
   ```bash
   npm run dev            # Dev server (http://localhost:3000)
   npm run test:tracking  # xAPI student tracking, CourseViewer2 & governance tests
   npm run test:features  # Feature Manager, SuperAdmin & UI tests
   npm run build:api      # Express serverless bundle
   ```

## Documentation Hub

- **[Live Documentation & Tutorial Portal](https://lms-yemen-docs.pages.dev)** ([source: `marketing/docs-site/`](./marketing/docs-site/README.md)): Arabic RTL docs site published on Cloudflare Pages — 12 technical docs + 5 interactive labs + 6 screenshot-driven tutorials (student, teacher, parent, admin, developer), with guided screenshot tours, knowledge checks, per-tutorial progress, Arabic search, responsive WebP screenshots, a lightbox, and offline support (PWA). Rebuild: `cd marketing/docs-site && node build.mjs`.
- **[Agent Playbook (`AGENT.md`)](./AGENT.md)** & **[`AGENTS.md`](./AGENTS.md)**: Core architecture rules, Feature Manager 7-step checklist, and xAPI Student Tracking quick-reference.
- **[AI Instructions (`CLAUDE.md`)](./CLAUDE.md)**: Repo commands, core pillars, integrations, and operational gotchas.
- **[Engineering Progress Log (`PROGRESS_LOG.md`)](./PROGRESS_LOG.md)** & **[Session Handoff (`HANDOFF.md`)](./HANDOFF.md)**: Chronological changelog, active workspace status, and handoff state (updated after every change).
- **[Teacher Portal User Guide (دليل بوابة المعلم)](./TEACHER_PORTAL_GUIDE.md)**: Comprehensive manual for Yemeni teachers covering course filtering, automated ministerial quizzes, AI lesson planner, class rosters, and resources wall.
- **[Teacher Marketing Playbook (الحقيبة التسويقية)](./TEACHER_MARKETING_PLAYBOOK.md)**: Strategic marketing handbook, ready-to-copy WhatsApp/Telegram templates, and social media scripts tailored for Yemen.
- **[Pages & Features Breakdown](./PAGES_AND_FEATURES_DOC.md)**: Systematic guide to every module (AI, Gamification, Admin, Teacher, Student/Parent views, Feature Manager, Tracking).
- **[Testing & Modification Guide](./TESTING_AND_MODIFICATION_GUIDE.md)**: How to test roles, modify features safely via Feature Manager, and validate paths.
- **[Developer Component Guide](./DEVELOPER_GUIDE.md)**: Low-level architecture details for extending activity types.
