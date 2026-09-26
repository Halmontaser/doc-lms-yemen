# Implementation Plan: Clean Teacher Workspace (Remove DeepTutor, StudyPlan, Members, UserManagement)

## Goal Description
Streamline the **Teacher Dashboard** and navigation by removing irrelevant student/admin items (`DeepTutor`, `StudyPlan`/`StudyParty`, `Members`, and `UserManagement`) when logged in or operating under the **Teacher** role. Replace them with dedicated, first-class teacher tools (Assigned Curriculum, Lesson Planner, Quiz Studio, Live Classes, and Students).

---

## User Review Required

> [!IMPORTANT]
> **Dedicated Teacher Navigation**: Currently, the dashboard sidebar falls back to an admin/generic menu for teachers, which renders `DeepTutor`, `Study Party`, `Members`, and `User Management`. We will introduce a dedicated `activeRole === 'teacher'` sidebar and mobile bottom navigation specifically tailored for teachers.

> [!TIP]
> **Route Guards**: If a teacher manually enters `/deeptutor`, `/study-party`, `/members`, or `/user-management`, they will be automatically redirected to `/teacher-dashboard` to keep their workspace focused and secure.

---

## Proposed Navigation Comparison

| Item | Student | Super/School Admin | Teacher (New Clean Experience) |
|---|:---:|:---:|:---:|
| **لوحة المعلم / استوديو المعلم** | ❌ | ❌ (or preview) | **✅ Primary Home** |
| **المناهج والمقررات المعتمدة** | ✅ | ✅ | **✅ Stage & Subject Filtered** |
| **استوديو الاختبارات والأتمتة** | ❌ | ❌ | **✅ Active** |
| **دفتر تحضير الدروس** | ❌ | ❌ | **✅ Active** |
| **فصول المقررات والحصص** | ❌ | ❌ | **✅ Active** |
| **طلابي ودعوة الصف** | ❌ | ❌ | **✅ Active** |
| **الموارد التعليمية** | ❌ | ❌ | **✅ Active** |
| **ملفي الترويجي المعتمد** | ❌ | ❌ | **✅ Active** |
| **المعلم الذكي (DeepTutor)** | ✅ | ✅ | **❌ Removed for Teacher** |
| **جلسة المذاكرة والتحدي (StudyParty/StudyPlan)** | ✅ | ✅ | **❌ Removed for Teacher** |
| **أعضاء المدرسة (Members)** | ❌ | ✅ | **❌ Removed for Teacher** |
| **إدارة المستخدمين (User Management)** | ❌ | ✅ | **❌ Removed for Teacher** |

---

## Proposed Changes

### Component 1: Dashboard Layout & Navigation

#### [MODIFY] `src/pages/Dashboard.tsx`
1. **Sidebar Navigation**:
   - Add explicit `activeRole === 'teacher'` branch in sidebar items.
   - Strictly include teacher-specific tools:
     - `لوحة المعلم` (`teacher-dashboard`)
     - `المناهج والمقررات` (`/teacher-dashboard?tab=courses`)
     - `استوديو الاختبارات` (`/teacher-dashboard?tab=quiz-studio`)
     - `دفتر التحضير` (`/teacher-dashboard?tab=lesson-planner`)
     - `فصول المقررات والحصص` (`/teacher-dashboard?tab=classes`)
     - `طلابي ودعوة الصف` (`/teacher-dashboard?tab=students`)
     - `الموارد التعليمية` (`/teacher-dashboard?tab=resources`)
     - `ملفي الترويجي` (`/teacher-dashboard?tab=public-profile`)
     - `الإعدادات` (`settings`)
   - Exclude `deeptutor`, `study-party`, `members`, and `user-management` for teachers.
2. **Mobile Bottom Navigation**:
   - For `activeRole === 'teacher'`, replace `deeptutor` with `المقررات` and `study-party` with `الاختبارات`.
3. **Route Redirection & Guard**:
   - In `useEffect` route handler, if `activeRole === 'teacher'` and path starts with `/deeptutor`, `/study-party`, `/members`, or `/user-management`, redirect to `/teacher-dashboard`.

---

### Component 2: Course Viewer Cleanup

#### [MODIFY] `src/components/CourseViewerV2.tsx`
- Conditionally render `<DeepTutorDock />` only when `userRole !== 'teacher'`.
- Teachers navigating lessons or textbooks will see their clean `TeacherLessonActionBar` without the floating student AI tutor dock.

---

## Verification Plan

### Automated Tests
1. **TypeScript Typecheck**:
   `npx tsc --noEmit`
   *(Must pass with 0 errors)*
2. **Production Build**:
   `npm run build`
   *(Must build cleanly)*

### Manual Verification
1. Login or view dashboard as **Teacher** (`http://localhost:3000/teacher-dashboard`):
   - Check the sidebar:
     - **Verify**: `المعلم الذكي DeepTutor` is **GONE**.
     - **Verify**: `جلسة المذاكرة والتحدي (study-party)` is **GONE**.
     - **Verify**: `الأعضاء (members)` is **GONE**.
     - **Verify**: `إدارة المستخدمين (user-management)` is **GONE**.
     - **Verify**: Sidebar displays only Teacher ecosystem tools (`لوحة المعلم`, `المناهج والمقررات`, `استوديو الاختبارات`, `دفتر التحضير`, `فصول المقررات`, `طلابي`, `الموارد`, `ملفي الترويجي`).
2. Test URL navigation:
   - Try navigating to `http://localhost:3000/deeptutor` as teacher ➔ automatically redirects to `/teacher-dashboard`.
   - Try navigating to `http://localhost:3000/members` as teacher ➔ automatically redirects to `/teacher-dashboard`.
   - Try navigating to `http://localhost:3000/user-management` as teacher ➔ automatically redirects to `/teacher-dashboard`.
3. Open a course in reader (`/courses-v2/phy10p1`):
   - Verify `DeepTutorDock` floating robot is hidden for teachers.
