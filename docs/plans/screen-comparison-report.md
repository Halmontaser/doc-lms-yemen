# Screen-by-Screen Comparison Report

> Evaluated by the agent suite (`agents/run-all-agents.cjs`) plus manual route mapping.
> Responsive shell now supports small phones (360px), large phones (430px), tablet (768px), and desktop (1280px). Small phone remains the priority.

## 1. Template screens — what is present vs what is missing

| Screen | Has (present) | Missing / next improvement | Output quality |
| --- | --- | --- | --- |
| Student Home `screen-home` | Greeting, points chip, suggestion card, quick actions, continue-learning cards | Real streak, real continue data, announcements preview | ✅ high |
| Courses `screen-courses` | Search, grade chips, subject chips, course cards | Real course list from API, empty/error states on filter | ✅ high |
| Course Detail `screen-course` | Hero, progress, continue CTA, real units/lessons | Enroll button, share, offline status per lesson | ✅ high |
| Lesson `screen-lesson` | 3 phases, 17 activity cards, lock/hide support, support tools | Real activity availability per lesson, teacher preview mode | ✅ high |
| Activity `screen-activity` | 17 functional renderers incl. real video, PhET, pages, quiz, exam, classroom, DeepTutor, Study Party | Server-rendered PDF for exams, offline classroom | ✅ high |
| Progress `screen-progress` | Ring, streak, medals, points, weekly bars | Real xAPI data, per-course drill-in, certificates | ✅ high |
| Profile `screen-profile` | Profile card, settings rows, More sheet | Real account edit, learning style, security tabs | ✅ good |
| Teacher Home `screen-thome` | Today session, quick actions, stats, class cards | Real timetable, alerts, shortcut personalization | ✅ high |
| Teacher Classes `screen-tclasses` | Search, grade chips, class cards | Roster, attendance, session scheduling | 🧩 partial |
| Teacher Prep `screen-tprep` | Lesson-plan cards with status, new-plan CTA | Saved plans list, reuse, A4 print | ✅ high |
| Teacher Quizzes `screen-tquizzes` | Quiz cards with status, new-quiz CTA | Published quiz results, question bank | ✅ high |
| Lesson Plan Studio `screen-tlessonplan` | Subject/grade chips, objectives, strategies, activities, assessment, save, A4 preview | Server A4 PDF, plan history, edit/delete | ✅ high |
| Quiz Studio `screen-tquizstudio` | Title, question editor, 4 options, correct answer, add, publish | Question bank, reuse, PDF print | ✅ high |
| Live Classes `screen-tlive` | Upcoming sessions, live room, timer, mic/cam, share, chat, end summary | Real attendance API, recording, network indicator | ✅ high |
| Reports `screen-treports` | Class filter, KPIs, student rows, CSV export, print | Real aggregates, per-student drill-in, date range | ✅ high |
| Points & Features `screen-points` | Balance, earn/spend rules, feature states, premium toggle | Real balance, real feature flags, redeem flow | ✅ high |
| Platform `screen-platform` | 7 capability rows, notifications list, announcement card | Deep links to each capability | ✅ high |
| UI States `screen-states` | Skeleton, empty, error, offline, success | Disabled states, loading progress states | ✅ high |
| More Sheet | Student + teacher actions, studios, reports, points, platform, states | Role-aware ordering, recent actions | ✅ high |

## 2. Expo screens vs template

| Expo screen | Status | Notes |
| --- | --- | --- |
| HomeScreen / CoursesScreen / CourseDetailScreen / LessonScreen / ActivityScreen | ✅ | Mirrors template; ActivityScreen supports real lessonId for R2/OpenMAIC/HTML |
| ProgressScreen / ProfileScreen | ✅ | Mock data; ready for real services |
| TeacherHomeScreen / TeacherClassesScreen / TeacherPrepScreen / TeacherQuizzesScreen | ✅ | Wired to studios/live/reports |
| TeacherLessonPlanScreen / TeacherQuizStudioScreen / TeacherLiveScreen / TeacherReportsScreen | ✅ | Functional wizards with save/preview/publish |
| PointsFeaturesScreen / PlatformFeaturesScreen | ✅ | Feature + points + notifications/announcements support |
| Missing Expo screens | ❌ | TeachersDirectory, Bookings, SocialHub, Chat, ParentDashboard, PublicPages |

## 3. Responsive evaluation

| Viewport | Width | Overflow | Result |
| --- | --- | --- | --- |
| Small phone | 360px | 0 | ✅ |
| Large phone | 430px | 0 | ✅ |
| Tablet | 768px | 0 | ✅ frame 744px |
| Desktop | 1280px | 0 | ✅ frame 980px |

The shell scales to tablet/desktop via `@media (min-width: 768px)` and `(min-width: 1024px)` breakpoints. Small phone remains the primary layout.

## 4. Agent verification

| Agent | Result |
| --- | --- |
| 01 Route coverage | ✅ 18/18 template screens, 17 Expo screens |
| 02 Feature readiness | ✅ 9/9 |
| 03 UX quality | ✅ 100/100 |
| 04 Build readiness | ✅ deps OK · tsc OK |
| 05 Icon registry | ✅ 17/17 |
| 06 Responsive | ✅ 4 viewports, no overflow |

## 5. What needs to be designed next (priority)

1. Teacher directory + reservations (both sides) — the biggest visible gap.
2. Social hub, chat, study party full pages.
3. Parent dashboard and public pages.
4. Real Supabase/auth integration and dynamic course list.
5. Server-side A4 PDF renderer for all teacher outputs.
6. Push notifications + read-state sync.

