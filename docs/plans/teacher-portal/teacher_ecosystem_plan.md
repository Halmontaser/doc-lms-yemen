# Implementation Plan: Teacher Ecosystem, Workflow & Promotion Portal

Build an end-to-end Teacher Ecosystem in LMS Yemen that empowers educators to manage curriculum courses, create ministerial quizzes/exams, prepare smart lesson plans, host private/public live classroom sessions, share educational resources to SocialHub, invite students via WhatsApp/QR links, and build popularity through a gamified public teacher profile and reputation engine.

---

## User Review Required

> [!IMPORTANT]
> **Key Architectural Decisions for User Approval:**
> 1. **Git Branch**: We propose creating and switching to the new branch: `feat/teacher-ecosystem-portal` (derived from current work).
> 2. **Teacher Role Integration**: We will extend the existing `profiles` role (`teacher`) with a specialized `teacher_profiles` extension table to avoid breaking any existing Supabase schemas or RLS rules.
> 3. **Curriculum Linking**: Teachers will be able to select and link to official Yemeni textbooks (Grade 7 to Grade 12 - Scientific & Literary) from the pre-existing curriculum database without duplicating course records.
> 4. **Dual Session Modes (Public & Private)**:
>    - **Public Sessions**: Open to all Yemeni students on LMS Yemen, boosting teacher popularity and following.
>    - **Private Sessions**: Accessible only via 6-digit access code (e.g. `MATH-7890`) or direct invite link for the teacher's specific class students.
> 5. **Exam Studio & Ministerial Style (الأتمتة الوزارية)**:
>    - Full support for Yemeni high school ministerial automated exams (multiple choice with model answers, explanations, and timers).
> 6. **Student Acquisition & Promotion Engine**:
>    - Teachers get a public page (`/t/:slug` or `/teacher/:id`) with follow buttons, student ratings, WhatsApp contact, and their published quizzes/sessions.
>    - Earn **Reputation Points** and Badges ("🌟 معلم معتمد", "🏆 خبير المنهاج الوزاري") when students engage with their materials.

---

## 1. Goal Description

Currently, LMS Yemen has student-facing courses, an official question bank, parents' analytics, and a 7-line stub for `TeacherDashboard.tsx`. Yemeni teachers need a dedicated digital workspace to:
1. Register seamlessly with their subject specialization and target grades.
2. Browse official courses and curriculum assets (HTML books, PhET simulators, OpenMAIC classrooms).
3. Build custom quizzes, homework, and automated exams for their students.
4. Draft, export, and print standard Yemeni lesson preparation plans (دفتر التحضير).
5. Host live interactive sessions (OpenMAIC virtual classrooms & StudyParty low-bandwidth rooms) with public or private access.
6. Share educational cheat-sheets and summaries directly into the platform's `SocialHub`.
7. Invite students with 1-click WhatsApp templates and QR codes.
8. Build educational popularity and reputation among thousands of Yemeni students.

---

## 2. High-Level Architecture & Workflow

```mermaid
flowchart TD
    subgraph Teacher Journey
        A[Register as Teacher in AuthPage] --> B[Setup Subject, Grades & Bio]
        B --> C[Teacher Portal Dashboard]
    end

    subgraph Core Teacher Workspace
        C --> D1[My Courses & Curriculum Explorer]
        C --> D2[Quiz & Ministerial Exam Studio]
        C --> D3[Smart Lesson Preparation Planner]
        C --> D4[Live Virtual Classrooms & StudyParty Sessions]
        C --> D5[SocialHub Educational Resource Publisher]
        C --> D6[Students & WhatsApp Invite Suite]
        C --> D7[Public Teacher Showcase & Reputation Engine]
    end

    subgraph Student & Public Interaction
        D2 --> E1[Students Take Quizzes & Get Instant Feedback]
        D4 --> E2[Students Join Live Sessions via Code or Link]
        D5 --> E3[Students Benefit from Resources in SocialHub]
        D6 --> E4[Students Enrolled via WhatsApp / QR Links]
        D7 --> E5[Students Follow Teacher, Rate & View Profile]
    end

    E1 & E2 & E3 & E5 --> F[Award Teacher Reputation Points & Badges]
    F --> D7
```

---

## 3. Proposed Changes

### Component 1: Database Migration & Schema

#### [NEW] `supabase/migrations/20260925000000_teacher_ecosystem.sql`
- Creates `teacher_profiles`:
  - `id` (references `profiles(id)`), `specialization`, `grades_taught` (text array), `bio`, `governorate`, `school_name`, `whatsapp_number`, `reputation_points`, `badge_tier`, `is_verified`, `slug` (unique).
- Creates `lesson_plans`:
  - `id`, `teacher_id`, `course_id`, `unit_id`, `lesson_id`, `title`, `grade`, `subject`, `objectives`, `strategies`, `aids`, `lesson_flow` (intro, body, application, closure), `evaluation`, `homework`, `is_public`, `created_at`.
- Creates `teacher_sessions`:
  - `id`, `teacher_id`, `title`, `description`, `course_id`, `subject`, `grade`, `session_type` (`openmaic`, `study_party`, `live_voice`), `is_private`, `access_code`, `share_token`, `scheduled_at`, `status`, `participant_count`.
- Creates `teacher_followers`:
  - `id`, `teacher_id`, `student_id`, `created_at`.
- Creates `teacher_reviews`:
  - `id`, `teacher_id`, `student_id`, `rating`, `review_text`, `created_at`.
- Adds Row-Level Security (RLS) policies allowing public read of verified profiles/public sessions/public quizzes, and full CRUD for the teacher owner.

---

### Component 2: Service Layer & Supabase Queries

#### [NEW] `src/services/teacherService.ts`
- Provides clean, resilient APIs for all teacher features:
  - `getTeacherProfile(userId)` / `updateTeacherProfile(profileData)`
  - `getTeacherCourses(teacherId)` / `linkTeacherCourse(teacherId, courseId)`
  - `getTeacherLessonPlans(teacherId)` / `saveLessonPlan(plan)` / `deleteLessonPlan(id)`
  - `getTeacherQuizzes(teacherId)` / `createTeacherQuiz(quiz, questions)` / `getQuizAnalytics(quizId)`
  - `getTeacherSessions(teacherId)` / `createTeacherSession(sessionData)` / `getSessionByToken(token)`
  - `getTeacherStudents(teacherId)` / `generateStudentInvite(classInfo)`
  - `getPublicTeacherProfile(slugOrId)` / `followTeacher(studentId, teacherId)` / `submitTeacherReview(review)`

---

### Component 3: Registration & Onboarding (`src/pages/AuthPage.tsx`)

#### [MODIFY] `src/pages/AuthPage.tsx`
- Add "معلم" (Teacher) option to role selection tabs (`student` | `parent` | `teacher`).
- When "معلم" is chosen, render specialized teacher onboarding fields:
  - Specialization picker: الرياضيات، الفيزياء، الكيمياء، الأحياء، اللغة العربية، اللغة الإنجليزية، القرآن والتربية الإسلامية، التاريخ والجغرافيا، الفلسفة والمنطق، الحاسوب وتقنية المعلومات.
  - Target Grades multi-select: الصفوف الأساسية (7-9)، الصف العاشر، الصف الحادي عشر، الصف الثاني عشر (علمي/أدبي).
  - Governorate (المحافظة) & School / Center name.
  - WhatsApp Number for classroom broadcasting.
- Post-signup and post-signin role redirection: Automatically directs teachers to `/teacher-dashboard`.

---

### Component 4: Teacher Dashboard & Workspaces (`src/components/TeacherDashboard/`)

Transform the existing stub `src/components/TeacherDashboard.tsx` into a modular suite:

#### [MODIFY] `src/components/TeacherDashboard.tsx` (Root Container)
- Header with teacher reputation badge, avatar, quick stats, and dynamic action buttons.
- Tab Navigation:
  1. `overview` (نظرة عامة والنشاط)
  2. `courses` (المناهج والمقررات)
  3. `quiz-studio` (محرر الاختبارات والأتمتة)
  4. `lesson-planner` (دفتر التحضير الذكي)
  5. `sessions` (الفصول والجلسات المباشرة)
  6. `resources` (مكتبة الموارد والنشر)
  7. `students` (طلابي ودعوة الصف)
  8. `public-profile` (ملفي التعريفي والترويجي)

#### [NEW] `src/components/TeacherDashboard/OverviewTab.tsx`
- Key metrics cards:
  - Total Enrolled Students / Followers
  - Quizzes Published & Completion Rate
  - Live Sessions Hosted & Total Hours
  - Student Rating (⭐ 4.9/5) & Reputation Points (💎)
- Quick launch buttons:
  - "إنشاء اختبار وزاري / تفاعلي جديد"
  - "بدء جلسة أو فصل دراسي مباشر"
  - "تحضير درس جديد"
  - "مشاركة ملخص تعليمي"
- Recent student activities and questions feed.

#### [NEW] `src/components/TeacherDashboard/CoursesCurriculumTab.tsx`
- Displays all official Yemeni curriculum courses filtered by the teacher's selected grades & subjects.
- Quick preview of units, lessons, interactive HTML textbooks, PhET STEM simulations, and official questions.
- Ability to star/pin "المواد النشطة لهذا الفصل".
- Direct action on any lesson: "تحضير هذا الدرس" or "إنشاء اختبار لهذا الدرس".

#### [NEW] `src/components/TeacherDashboard/QuizExamStudioTab.tsx`
- Comprehensive builder for quizzes and ministerial automated exams:
  - Title, course/lesson link, passing score, time limit.
  - Support for **نمط الأتمتة الوزارية اليمني**:
    - Choice of single/multiple option questions.
    - True/False questions.
    - Detailed step-by-step model solution and explanation for students.
  - Settings:
    - Public (published to student course viewer and SocialHub) vs Private (for teacher's enrolled students only).
  - Shareable link generator with 1-click WhatsApp copy.
  - Submissions & Analytics modal: See student scores, average score, most difficult question.

#### [NEW] `src/components/TeacherDashboard/LessonPlannerTab.tsx`
- Digital lesson preparation notebook (دفتر التحضير الإلكتروني):
  - Form matching Yemeni Ministry requirements:
    - الدرس والوحدة، اليوم والتاريخ.
    - الأهداف السلوكية (معرفية، وجدانية، مهارية).
    - الوسائل التعليمية والتقنيات (شاشات ذكية، معامل افتراضية PhET، مجسمات).
    - استراتيجيات التدريس (عصف ذهني، تعلم تعاوني، حل المشكلات).
    - سير الحصة (التمهيد والتهيئة، العرض والأنشطة، الاستنتاج، الغلق).
    - التقويم الصفي والواجب المنزلي.
  - "المساعد الذكي للتحضير": Auto-suggests objectives and activities based on selected lesson content!
  - Print / Export clean A4-ready PDF layout for school inspections.

#### [NEW] `src/components/TeacherDashboard/ClassroomsSessionsTab.tsx`
- Virtual Classrooms & Live Interactive Sessions:
  - Integrates both:
    1. **OpenMAIC Virtual Classroom Player** (Cloudflare Pages iframe)
    2. **StudyParty Live Audio/Video Room** (with Yemen-tailored 2G/3G low-bandwidth optimization)
  - Privacy controls:
    - **Public Session**: Listed in platform-wide live hub; attracts students from all across Yemen, boosting followers.
    - **Private Session**: Requires 6-digit access code (e.g. `BIO-302`); ideal for private school groups or private tutoring.
  - Instant Invite Link (`/session/join/:token` or `/classroom/:id`).
  - Active session manager: Start session, mute/manage participants, present slides or PhET simulations.

#### [NEW] `src/components/TeacherDashboard/ResourceSharingTab.tsx`
- Seamless bridge with `SocialHub`:
  - Publish study sheets, formula summaries, ministerial exam reviews, and PDF worksheets.
  - Posts automatically appear in `SocialHub` with the exclusive badge "💎 محتوى أستاذ معتمد".
  - Tracks student downloads, likes, and comments.

#### [NEW] `src/components/TeacherDashboard/StudentsManagementTab.tsx`
- List of connected students, their grades, attendance, and quiz progress.
- **WhatsApp Student Inviter Suite**:
  - One-click copy & launch WhatsApp message:
    *"السلام عليكم يا أبطال، انضموا إلى صفي التفاعلي مع الأستاذ [الاسم] على منصة مدرستي الذكية لمتابعة الدروس والاختبارات التفاعلية: [الرابط]"*
  - Downloadable & Printable QR Code flyer for posting in the physical classroom.

#### [NEW] `src/components/TeacherDashboard/PublicTeacherProfile.tsx` & Page `/teacher/:slug`
- Standalone, highly polished public profile:
  - Teacher photo, verified badge, academic bio, governorate, and school.
  - Overall student rating and verified student reviews.
  - "متابعة المعلم" (Follow) button so students receive notifications when the teacher posts an exam or starts a live session.
  - Published public quizzes and exam models for practice.
  - Direct WhatsApp button for student questions or private tutoring arrangements.
  - Teacher Popularity Leaderboard recognition.

---

### Component 5: Routing & Public Links

#### [MODIFY] `src/App.tsx`
- Add public route for teacher profile: `<Route path="/teacher/:slug" element={<PublicTeacherProfile />} />` and `<Route path="/t/:slug" element={<PublicTeacherProfile />} />`.
- Add public join route for sessions: `<Route path="/session/join/:token" element={<JoinSessionRedirect />} />`.

#### [MODIFY] `src/pages/Dashboard.tsx`
- Ensure the sidebar highlights `لوحة المعلم` for teachers and routes correctly to `/teacher-dashboard`.
- Display teacher reputation badge and live session notifications.

---

## 4. Verification Plan

### Automated Tests
1. **TypeScript Typecheck**:
   `npm run build` or `npx tsc --noEmit` to verify all components, interfaces, and routes compile cleanly without type errors.
2. **Feature Integration Tests**:
   Create a test script `tests/teacher-ecosystem.test.ts` verifying:
   - Profile creation & role detection for teachers.
   - Lesson plan CRUD operations.
   - Quiz creation and question association.
   - Session generation (public vs private access codes).
   - Follower and review calculation logic.

### Manual Verification Steps
1. **Teacher Registration Flow**:
   - Navigate to `/auth?mode=signup`.
   - Select "معلم" role, enter details (Specialization: الفيزياء, Grades: 10, 11, 12, Governorate: صنعاء).
   - Verify account creation and automatic landing on `/teacher-dashboard`.
2. **Curriculum & Lesson Planner**:
   - In Teacher Dashboard, open "دفتر التحضير" (Lesson Planner).
   - Select Grade 10 Physics -> Unit 1 -> Lesson 1.
   - Use the smart prefill button to generate objectives and strategies.
   - Save and test the clean printable preview.
3. **Quiz & Ministerial Exam Studio**:
   - Create a 5-question ministerial test with options and explanations.
   - Save and copy the shareable link.
   - Open link in student mode or incognito: verify student can answer questions and see immediate score.
4. **Live Sessions & Classroom**:
   - Create a private session with access code `TEST-100`.
   - Create a public session: verify it appears with shareable WhatsApp link.
   - Test opening the interactive classroom viewer / StudyParty room.
5. **Student Inviter & WhatsApp**:
   - Click "دعوة عبر واتساب" and verify generated message text format and link.
   - Verify QR code generator renders crisp scannable QR.
6. **Public Teacher Profile**:
   - Navigate to `/teacher/username`.
   - Verify teacher bio, stats, published quizzes, follow button, and WhatsApp contact button render correctly.
