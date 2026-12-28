# Next Version — Route Integration & Backend Readiness Report

> Scope: every student and teacher dashboard route in the old platform, mapped against the new `lms-yemen-mobile` template.
> Evaluation agent: `lms-yemen-mobile/ux-evaluation-agent.cjs` — scored **100/100** across **19 key screens** (report at `preview-screens/ux-agent-report.json`).

---

## 1. Route inventory — Student dashboard

| Route | Old behavior | New template status | Next-version action |
| --- | --- | --- | --- |
| `/` · `/dashboard` | Student home / redirect | ✅ `screen-home` | Wire real user greeting, streak, continue-learning |
| `/courses-v2/*` | Course directory | ✅ `screen-courses` | Dynamic course list from Supabase instead of mock |
| `/courses-v2/:slug` | Course overview | ✅ `screen-course` (Physics 10) | Render any course; units/lessons from real API |
| Lesson viewer | 3-phase lesson + activity renderers | ✅ `screen-lesson` + 17 activity views | Real `activity_data` per lesson; lock/hide by feature |
| `/progress` | Student progress | ✅ `screen-progress` | Real xAPI progress, mastery, streak |
| `/settings` | Profile/settings | ✅ `screen-profile` | Account, academic, learning style, security tabs |
| `/teachers` | Teacher directory | ❌ missing | Add directory with filters, verified badges, booking CTA |
| `/my-bookings` | Student reservations | ❌ missing | Add bookings list, cancel/reschedule, join session |
| `/bookings` | Parent/teacher bookings | ❌ missing | Reuse bookings module |
| `/deeptutor` | DeepTutor page | 🧩 partial (activity tool) | Full page: mastery path, notes, analytics, partners |
| `/simulators` | Simulator lab | 🧩 partial (PhET activity) | Full simulator lab with subject filters + favorites |
| `/social` | Social hub | ❌ missing | Feed, posts, comments, resource sharing |
| `/study-party` | Study rooms | 🧩 partial (activity tool) | Full rooms, pomodoro, voice |
| `/chat/*` | Chat & contacts | ❌ missing | Contacts, conversations, unread badges |
| `/subscriptions` | Plans & billing | 🧩 partial (points screen) | Plans, payments, vouchers, grace period banner |
| `/members` · `/user-management` | Admin user management | ❌ excluded mobile | Keep admin on web only (feature-managed) |
| `/children` | Parent dashboard | ❌ missing | Parent mode: child switcher, activity, rewards |
| Public pages | auth, share, quiz, teacher profile, school page | 🧩 partial (not in template) | Add public route screens with same shell |

## 2. Route inventory — Teacher dashboard

| Route / tab | Old behavior | New template status | Next-version action |
| --- | --- | --- | --- |
| `/teacher-dashboard` overview | Overview, today, quick actions | ✅ `TeacherHomeScreen` | Real next class, counts, notifications |
| `?tab=courses` | Courses & lessons | 🧩 `TeacherClassesScreen` list only | Add course/lesson browser + filters |
| `?tab=classes` | Class courses & sessions | 🧩 `TeacherClassesScreen` list only | Add class details, student roster, session scheduling |
| `?tab=quiz-studio` | Quiz studio | ✅ `TeacherQuizStudioScreen` | Save/publish real quizzes; question bank; print A4 |
| `?tab=lesson-planner` | Lesson planner | ✅ `TeacherLessonPlanScreen` | Save plans; A4 print; reuse templates |
| `?tab=tutoring` | Tutoring & bookings | ❌ missing | Teacher reservations manager: confirm, reject, WhatsApp |
| `?tab=public-profile` | Public teacher profile | ❌ missing | Profile editor, verified badge, resources, reviews |
| Live classroom | Start class/session | ✅ `TeacherLiveScreen` | Real OpenMAIC class route; attendance; session end summary |
| Reports | Student progress / results | ✅ `TeacherReportsScreen` | Real xAPI aggregates, per-student drill-in |
| Teacher V2 home | Today workspace | ✅ aligned | Merge V1/V2 into one experience |
| Teacher directory | `src/components/TeachersDirectory/*` | ❌ missing | Add directory, search, booking modal |

## 3. Page-by-page enhancement plan (process one by one, connected)

1. **Unified course/lesson context** — pass `courseSlug`, `unitCode`, `lessonCode`, `activityType` through every screen so back/forward, download, and tracking work everywhere. Add a `RouteContext` in the new app (or React Navigation state) that persists the current lesson across course → lesson → activity → progress → settings.
2. **Every activity supports edit/delete/track** — activity cards render an overflow menu (`⋯`) with: edit, hide, lock, delete, report. Lock/hide updates feature state; delete is soft-delete; tracking logs `open`, `complete`, `exit`.
3. **Professional output for teachers** — lesson plan, quiz paper, class roster, and reports use the A4 print spec and print preview. Add PDF/print confirmation and saved-document list per teacher.
4. **Directory & reservations** — teachers directory uses the old `TeachersDirectory` components: verified badge, subject filters, availability, booking modal. Student bookings show upcoming/past with cancel, reschedule, join-session, WhatsApp. Teacher tutoring tab shows the same records from the teacher side with confirm/reject actions.
5. **Social, chat, study party** — integrate the existing feature modules as native screens using the same WebView strategy (chat/social as WebView routes of the old app) until native screens are built.
6. **Parent mode** — add child switcher, activity stream, goals/rewards, and link-child flow using the old parent components.
7. **Public pages** — auth, share lesson, public quiz, teacher profile, school page, redeem, join-class should use the new shell and brand tokens.

## 4. Proposed backend features (new)

| # | Backend feature | Why | Proposed API |
| --- | --- | --- | --- |
| B1 | **Unified activity registry** | One source of truth for every lesson activity, renderer, and lock state | `GET /api/courses/{slug}/units/{unit}/lessons/{lesson}/activities` |
| B2 | **Feature & entitlement service** | Per-tenant feature flags, lock/hide overrides, schedules, subscriptions | `GET /api/features`, `PATCH /api/features/{id}`, `POST /api/features/audit` |
| B3 | **Activity lock/hide scheduling** | Teachers/ministry can unlock by date, group, or points | `PATCH /api/activities/{id}/access` |
| B4 | **Soft delete + audit trail** | Edit/delete without losing quality; rollback | `DELETE /api/activities/{id}` (soft), `GET /api/activities/{id}/history` |
| B5 | **Tracking & progress aggregate** | Real xAPI statements plus teacher-authorized aggregates | `POST /api/xapi/statements`, `GET /api/progress/class/{classId}` |
| B6 | **Enrollment & seats** | License/seat validation, transfer, parent linking | `POST /api/enrollments`, `GET /api/classes/{id}/roster` |
| B7 | **Notification center** | In-app, push, announcements with read state and targeting | `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `POST /api/announcements` |
| B8 | **Reservation lifecycle** | Booking states (requested/confirmed/cancelled/completed), WhatsApp/email triggers | `POST /api/bookings`, `PATCH /api/bookings/{id}`, `GET /api/teacher/{id}/slots` |
| B9 | **Professional document renderer** | Server-side A4 PDF generation for lesson plans, quizzes, rosters, reports | `POST /api/print/{type}` returns PDF URL |
| B10 | **Context recommendation** | Next-best action for home screen and lesson suggestions | `GET /api/recommendations?role=student` |
| B11 | **Offline package builder** | Generate per-lesson offline packages (HTML + pages + manifest) for reliable download | `GET /api/lessons/{id}/offline-package` |

## 5. Next-version task list (render & integrate easily)

### P0 — core integration
- [ ] Add React Navigation (or stable stack) with typed route params for course/lesson/activity/bookings/chat/social/public pages.
- [ ] Replace `mockCourse.ts` with `courseApi` fetch + cache (memory/AsyncStorage) and a loading skeleton/error/empty state on every list screen.
- [ ] Wire real activity data into lesson/activity screens from B1; render the existing players (OpenMAIC, printed pages, HTML, video, PhET, flashcards, quiz) by `activityType`.
- [ ] Wire Supabase auth (email/phone/Google) and role switch; persist session in AsyncStorage/SecureStore.
- [ ] Connect feature service to B2; enforce lock/hide on activities and routes.

### P1 — teacher experience
- [ ] Teacher classes: class details, student roster, session scheduling, attendance.
- [ ] Tutoring/reservations: teacher slots, booking list, confirm/reject/cancel, WhatsApp/email triggers.
- [ ] Teacher public profile: verified badge, subjects, availability, resources, reviews; directory screen for students.
- [ ] Student bookings screen: upcoming/past, cancel/reschedule, join-session.
- [ ] Reports center: real aggregates from B5, per-student drill-in, export CSV/PDF.

### P2 — social, parent, public
- [ ] Social hub feed and resource sharing (reuse old feature module via WebView or port).
- [ ] Chat & contacts with unread badges and deep links.
- [ ] Study party rooms and pomodoro from the existing feature module.
- [ ] Parent mode: child switcher, activity stream, goals/rewards, link child.
- [ ] Public pages: auth, share lesson, public quiz, teacher profile, school page, redeem, join-class.

### P3 — professional output & polish
- [ ] Server-side PDF/A4 renderer (B9) with print preview on all teacher studios.
- [ ] Notification center with push + announcements (B7).
- [ ] Offline package builder (B11) and full offline players for HTML/pages/classroom.
- [ ] Recommendation API (B10) for home and lesson suggestions.
- [ ] Audit trail UI for edit/delete/history (B4).

## 6. Report — what is missing / what backend must add

### Missing in the new template today
- Teacher directory and reservations (both sides).
- Social hub, chat, study-party full pages, parent mode, public pages.
- Real auth/session and real Supabase data on every screen (template still uses mock data).
- Server-side professional document rendering (A4 PDF) — current preview is client-side HTML.
- Push notification plumbing and read-state sync.
- Teacher class roster/attendance and student-progress drill-in with real data.

### Backend must add (priority order)
1. **B1 unified activity registry** — all screens depend on it.
2. **B2 feature & entitlement service** — lock/hide/feature management depends on it.
3. **B5 tracking & progress aggregates** — reports and progress depend on it.
4. **B7 notification center + announcements** — engagement and communication.
5. **B6 enrollment & seats** — roster, parent linking, licensing.
6. **B8 reservation lifecycle** — directory/bookings/tutoring.
7. **B9 professional PDF renderer** — teacher output quality.
8. **B11 offline package builder** — reliable offline players.
9. **B10 recommendations** — smarter home and lesson flow.
10. **B4 soft delete + audit trail** — edit/delete without losing quality.

## 7. Evaluation agent

- Script: `lms-yemen-mobile/ux-evaluation-agent.cjs`.
- It opens **19 key screens**, checks RTL, overflow, touch targets, font floors, contrast, console errors, and writes `preview-screens/ux-agent-report.json`.
- Current score: **100/100** (19 screens, 0 console errors).
- Run: `node lms-yemen-mobile/ux-evaluation-agent.cjs`.

