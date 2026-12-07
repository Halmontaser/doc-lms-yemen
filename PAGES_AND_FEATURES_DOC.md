# Detailed Pages and Features Documentation

This document provides a systematic breakdown of every page and feature within the Nexus Adaptive Learning Platform.

---

## 1. Authentication and Onboarding

### 1.1 Auth Hub
- **Location**: `src/pages/AuthPage.tsx`
- **Features**: 
  - Login/Register toggle.
  - Multi-tenant aware: Users can belong to multiple schools.
  - Grade-based registration for students.
  - Role-based redirection after login.

### 1.2 Student Onboarding
- **Location**: `src/components/StudentOnboarding.tsx`
- **Features**:
  - Interactive walkthrough for new students.
  - Avatar selection and profile setup.
  - Initial assessment/interest mapping (optional).

---

## 2. Learning Experience

### 2.1 Course Directory (`/courses`)
- **Location**: `src/components/CourseList.tsx`
- **Features**:
  - Browse available courses.
  - Search and filter by Grade and Subject.
  - Enroll in courses.
  - **AI Architect Button**: Triggers AI generation for admins/teachers.

### 2.2 Course Player (`/courses/:slug`)
- **Location**: `src/components/CourseViewer.tsx`
- **Features**:
  - **Distraction-Free Mode**: Automatically hides dashboard navigation when entering learning mode.
  - **Tabbed Navigation**: Switch between **Curriculum (Syllabus)** and **Course Leaderboard** within the context of the course.
  - Multi-module and multi-lesson navigation.
  - Progress persistence.
  - **LearningContent.tsx**: Dynamic activity renderer.
    - **HTML Content**: Rich text and diagrams.
    - **Video**: Embedded YouTube/Vimeo support.
    - **Quiz**: Integrated assessment engine with scoring.

### 2.3 Adaptive Engine
- **Service**: `src/services/adaptiveEngine.ts`
- **Features**:
  - Analyzes student performance in real-time.
  - **Branching Logic**: If a student fails a quiz, the engine suggests/forces a remedial module or a different learning path based on pre-defined teacher rules.

---

## 3. AI Capabilities

### 3.1 AI Course Generator (AI Architect)
- **Component**: `src/components/AICourseGenerator.tsx`
- **Service**: `src/services/geminiService.ts`
- **Features**:
  - User enters a topic, optional **Grade**, and optional **Subject**.
  - Google Gemini generates a full curriculum tailored to the specific grade and subject: Modules -> Lessons -> Actual HTML Content & Quizzes.
  - One-click deployment to the database.

---

## 4. Gamification and Social Features

### 4.1 Gamification Engine
- **Components**: `GamificationWidget.tsx`, `GamificationOverlay.tsx`
- **Features**:
  - **XP & Levels**: Earned via activity completion.
  - **Hearts (Lives)**: Depleted on quiz errors, regrow over time or via Gems.
  - **Gems (Currency)**: Earned for streaks and achievements.
  - **Badges**: Milestone-based rewards.
  - **Student Progress Tracker**: Visual overview of XP, hearts, and gems on the main dashboard.

### 4.2 ملتقى الطلاب — Social Hub (`/social`)
- **Component**: `src/components/SocialHub.tsx`
- **Features**:
  - School announcements and news.
  - Interactive student social wall.
  - Discussion forums for specific lessons.

### 4.3 Leaderboards
- **Components**: `CourseLeaderboard.tsx`
- **Features**:
  - **Contextual Rankings**: Leaderboards are now integrated directly into course pages, showing rankings relative to students in the same course.
  - XP-based rankings.
  - League system (Bronze, Silver, Gold).

---

## 5. Teacher Portal & Smart Classroom Management (`/teacher-dashboard`)

Detailed user manual available at: **[TEACHER_PORTAL_GUIDE.md](./TEACHER_PORTAL_GUIDE.md)**
Marketing and broadcast guide available at: **[TEACHER_MARKETING_PLAYBOOK.md](./TEACHER_MARKETING_PLAYBOOK.md)**

### 5.1 Teacher Hub Architecture
- **Component**: `src/components/TeacherDashboard.tsx`
- **Role**: Teacher (`teacher`), School Admin, Super Admin.
- **Modules**:
  1. **Overview (`OverviewTab.tsx`)**: High-level KPI widgets (active students, live sessions, quiz catalog, average completion rate), quick action bar, and upcoming interactive classes.
  2. **Assigned Courses & Curriculum (`AssignedCoursesTab.tsx`)**:
     - Global filter modal (`CourseFilterModal.tsx`) for filtering by Stage Tier (Secondary, Middle/Preparatory, Primary), Subject Specialization, and Scope (`assigned` vs `all`).
     - Course listing with Table and Card views (`TeacherAssignedCoursesTable.tsx`).
     - One-click actions: Browse curriculum, prepare lesson, launch quiz, or open a new class course.
  3. **Official Class Courses & Live Sessions (`ClassCoursesTab.tsx`)**:
     - Term-based class setup with joining code, direct link, and printable QR code poster.
     - Fast batch roster import (`Batches`): copy-paste plain text student names from WhatsApp/Excel without CSV formatting hassles.
     - Live interactive sessions and study focus rooms (`StudyParty` / غرف المذاكرة والتركيز).
  4. **Ministerial Quiz Studio (`QuizStudioTab.tsx`)**:
     - Tailored for Yemeni automated examinations (*نظام الأتمتة الوزاري*).
     - Multiple-choice and True/False questions, difficulty weighting, correct answer mapping, and scientific explanations.
     - Instant auto-grading and grade roster exporting.
  5. **Ministry-Compliant Lesson Planner (`LessonPlannerTab.tsx`)**:
     - Follows the official Yemeni Ministry of Education template (behavioral goals, teaching strategies, aids, setup, flow, evaluation, and homework).
     - AI full-curriculum generator: generates preparation for an entire course in one click.
     - Direct A4 and PDF print export ready for inspection and signatures.
  6. **Student Performance Tracking (`StudentsManagementTab.tsx`)**:
     - Roster analysis, completion rates, average scores, and low-performing student alerts.
     - Instant WhatsApp/Telegram invitation links and QR codes.
  7. **Public Teacher Profile & Social Wall (`PublicTeacherProfile.tsx`)**:
     - Public profile (`/t/:slug`) for parents and students with reviews, bio, credentials, and direct WhatsApp contact.
     - Interactive Educational Resources Wall (`resources` tab) for sharing study guides, past exams, and notes with likes, direct downloads, and WhatsApp sharing.

---

## 6. Management & Administration

### 6.1 School Management (`/schools`)
- **Component**: `src/components/SchoolManagement.tsx`
- **Role**: Super Admin Only.
- **Features**:
  - Create new tenants (Schools).
  - Manage school status (Active/Pending).
  - Subscription tier assignments.

### 6.2 User Management (`/user-management`)
- **Component**: `src/components/UserManagement.tsx`
- **Role**: Admin / Teacher.
- **Features**:
  - Invite new members.
  - Role assignment (Teacher, Student, School Admin).
  - Student performance overview.

### 6.3 Bulk Import (`/bulk-import`)
- **Component**: `src/components/BulkImport.tsx`
- **Features**:
  - Import students/users via CSV/JSON.
  - Batch course creation.

### 6.4 School Settings (`/school-settings`)
- **Component**: `src/components/SchoolSettings.tsx`
- **Features**:
  - Rename school.
  - Customize URL slug.
  - Branding configuration.

---

## 7. Parent & Guardian Tools

### 7.1 Parent Dashboard (`/children`)
- **Component**: `src/components/ParentDashboard.tsx` & `ManagedUsers.tsx`
- **Features**:
  - Linked student accounts.
  - Real-time progress monitoring for children.
  - Subscription management for children's accounts.

---

## 8. Integrations & Technical Tools

### 8.1 Integration Manager (`/integrations`)
- **Component**: `src/components/IntegrationManager.tsx`
- **Features**:
  - Webhook configurations.
  - Sync triggers for external LMS.
  - **xAPI / LRS Support**: `src/services/xapiService.ts` + core agent engine in `src/features/student-tracking/`.

### 8.2 Permissions Debugger
- **Component**: `src/components/PermissionsDebugger.tsx`
- **Features**:
  - Development tool to see exactly what role permissions are active for the current user in the current tenant.

---

## 9. Core Platform Systems (Feature Manager & xAPI Student Tracking)

### 9.1 Feature Manager Controller (`src/features/core/` & SuperAdmin)
- **Components**: `FeatureControllerTab.tsx`, `FeatureGuard.tsx`, `src/features/core/features.config.ts`, `api/_lib/feature_controller_router.ts`
- **Features**:
  - Mandatory tri-state control (`enabled`, `locked`, `hidden`) across global, plan, tenant, role, and user tiers for **all** current and future features.
  - Core platform features (`isCore: true`, such as `student-tracking`) are protected against hiding (`chk_core_not_hidden`).

### 9.2 CourseViewerV2 (`/courses-v2`), Offline Assets & Student Progress (`/progress`)
- **Components**: `CourseViewerV2.tsx`, `LessonActivityViewer.tsx`, `src/lib/courseviewerStorage.ts`, `StudentTrackingSummaryCard.tsx`, `ProgressTracker.tsx`
- **Features**:
  - Tracks online, offline (`CourseViewerLocalDB`), and hybrid study sessions via xAPI (`xapi_statements`, `student_study_sessions`, `student_courseviewer_assets`).
  - Automatic offline queuing (`lms-student-tracking-db` + `localStorage` crash-safe `pagehide` flush) and reconnect sync with idempotent XP reconciliation.

### 9.3 Live Parent Analytics & Activity Stream (`/children`)
- **Components**: `ParentDashboard.tsx`, `ParentChildAnalytics.tsx`, `ParentActivityStream.tsx`
- **Features**:
  - Real-time Supabase subscriptions (`مباشر Live`) showing daily/weekly online vs. offline study minutes, downloaded CourseViewer2 asset readiness, and Arabic parent notifications on completed offline/online sessions.
