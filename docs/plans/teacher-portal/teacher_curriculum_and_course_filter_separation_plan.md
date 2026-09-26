# Implementation Plan: Separate Unfiltered Curriculum Tab & Profile-Filtered Course Tab

## Goal Description
Fulfill the user requirement:
> *"the curriculum tab need to remove the filter this filter state should be save in the profile setting while the course tab will be filter and should"*

Currently, the Teacher Dashboard combined curriculum and courses into a single tab (`CoursesCurriculumTab.tsx`) with forced specialization and stage filters. We will separate these into two distinct tabs:
1. **المناهج العامة (General Curriculum Tab - `tab=curriculum`)**: Remove the forced specialization and stage filter so teachers can freely explore, search, and access **all** official Ministry of Education textbooks and curricula across all grades (1 to 12) and subjects without restrictions.
2. **مقرراتي المسندة (My Assigned Courses Tab - `tab=courses`)**: Strictly **filtered** by the teacher's assigned specialization and stage tier (`10-12`, `7-9`, or `1-6`).
3. **Profile Settings Stage Persistence (`tab=public-profile`)**: The filter state (stage tier: 10-12, 7-9, 1-6, or all, plus specialization) is configured and persistently saved in the **Teacher Profile Settings** (`teacher_profiles` table in Supabase & local storage), automatically driving the filtered Course tab.

---

## User Review Required

> [!IMPORTANT]
> **Two Dedicated Tabs in Teacher Navigation**:
> - **مقرراتي المسندة (`tab=courses`)**: Shows only the courses this teacher is authorized/assigned to teach (e.g. Grade 10-12 Physics) based on their saved profile setting.
> - **المناهج العامة (`tab=curriculum`)**: Unrestricted catalog of all Yemeni curriculum across all 12 grades and subjects for free exploration, with quick search and optional grade pills.

> [!TIP]
> **Persistent Profile State**:
> Changing the stage tier (e.g. from Secondary 10-12 to Middle 7-9) in the Teacher Profile Settings (`tab=public-profile`) automatically saves to the database and immediately updates the Course tab without requiring manual re-filtering every session.

---

## Architecture & Data Flow

```mermaid
flowchart TD
    subgraph ProfileSettings ["Teacher Profile Settings (ملفي وإعدادات التدريس)"]
        StageSelector["Stage Tier Selector (10-12 / 7-9 / 1-6 / All)"]
        SpecInput["Specialization (e.g. الفيزياء والرياضيات)"]
        SaveBtn["Save to DB (teacher_profiles)"]
        StageSelector --> SaveBtn
        SpecInput --> SaveBtn
    end

    subgraph StateManagement ["Global & Local State Sync"]
        SaveBtn --> DB[(Supabase teacher_profiles)]
        SaveBtn --> LocalCache["localStorage profile cache"]
        DB --> ProfileState["teacherProfile in TeacherDashboard"]
        LocalCache --> ProfileState
    end

    subgraph CourseTab ["Course Tab: مقرراتي المسندة (tab=courses)"]
        ProfileState --> FilterLogic["filterCoursesByStageAndSpecialization()"]
        FilterLogic --> AssignedCoursesList["Assigned Courses (Strictly Filtered to Stage & Subject)"]
        AssignedCoursesList --> Actions["تصفح المنهج | تحضير درس | اختبار مؤتمت | حصة مباشرة"]
    end

    subgraph CurriculumTab ["Curriculum Tab: المناهج العامة (tab=curriculum)"]
        AllCurriculum["All Official Yemen Curriculum (Grades 1-12)"]
        NoFilter["Filter REMOVED: Free Search & Browse Across All Subjects"]
        AllCurriculum --> NoFilter
    end
```

---

## Proposed Changes

### Component 1: Teacher Service & Persistence

#### [MODIFY] `src/services/teacherService.ts`
- Ensure `stage_tier` is explicitly saved to `teacher_profiles` table during upsert and restored during fetch.

```typescript
// In updateTeacherProfile:
await supabase.from('teacher_profiles').upsert({
  id: userId,
  specialization: data.specialization,
  grades_taught: data.grades_taught,
  stage_tier: data.stage_tier, // <-- Persisted stage tier
  bio: data.bio,
  governorate: data.governorate,
  school_name: data.school_name,
  whatsapp_number: data.whatsapp_number,
  slug: data.slug,
  updated_at: new Date().toISOString()
});
```

---

### Component 2: Remove Forced Filter from Curriculum Tab

#### [MODIFY] `src/components/TeacherDashboard/CoursesCurriculumTab.tsx`
- **Remove** forced `filterMode === 'specialization'` and its forced hiding of courses.
- **Remove** forced stage tier filtering that defaulted to secondary and hid other grades.
- Render the complete official curriculum across all Yemeni grades (1 to 12) and all subjects:
  - Header: `"المناهج والمقررات الدراسية الرسمية 🇾🇪"` - `"تصفح كافة الكتب والمقررات المعتمدة لوزارة التربية والتعليم في اليمن"`.
  - Full-text search by book title, subject, or lesson name.
  - Optional Grade pills (`الكل`, `12`, `11`, `10`, `9`, `8`, `7`, `6`, `5`, `4`, `3`, `2`, `1`).
  - Term pills (`الكل`, `الفصل الأول`, `الفصل الثاني`).
  - Direct 1-click action buttons on every course card (تصفح، تحضير، اختبار، حصة).

---

### Component 3: Strictly Filtered Course Tab ("مقرراتي المسندة")

#### [NEW] `src/components/TeacherDashboard/AssignedCoursesTab.tsx`
*(or enhanced integration of `TeacherAssignedCoursesTable.tsx` into `tab=courses`)*
- Directly reads `teacherProfile.specialization` and `teacherProfile.stage_tier`.
- Strictly filters courses via `filterCoursesByStageAndSpecialization(courses, profile.specialization, profile.stage_tier)`.
- Renders:
  1. **Active Teaching Scope Banner**:
     - Current Active Stage badge: `🎓 المرحلة الثانوية (الصفوف 10 - 12)` (or Middle `7-9` / Primary `1-6`).
     - Specialization badge: `مادة الفيزياء`.
     - Count badge: `(4 مقررات مسندة)`.
     - Quick shortcut link: `[⚙️ تغيير المرحلة والتخصص في إعدادات الملف الشخصي]` (navigates to `?tab=public-profile`).
  2. **View Mode Switcher**:
     - **عرض الجدول (Table View)**: Detailed ministerial list with unit counts, lessons, and direct action buttons.
     - **عرض البطاقات (Grid View)**: Visual course cards with covers, term badges, and actions.
  3. **1-Click Action Buttons for each course**:
     - 📖 **تصفح المنهج**: Links directly to the digital textbook reader (`/courses-v2/:code`).
     - 📝 **تحضير درس**: Pre-selects this course in the lesson planner.
     - ⚡ **اختبار مؤتمت**: Pre-selects this course in the exam studio.
     - 🎥 **حصة مباشرة**: Launches live classroom session.

---

### Component 4: Save Stage & Filter State in Profile Settings

#### [MODIFY] `src/components/TeacherDashboard/PublicTeacherProfile.tsx`
- Enhance the Teaching Settings section:
  - Add interactive Stage Tier Selector:
    - 🎓 **المرحلة الثانوية**: الصفوف 10 إلى 12
    - 🏫 **المرحلة الإعدادية**: الصفوف 7 إلى 9
    - 🎒 **المرحلة الابتدائية**: الصفوف 1 إلى 6
    - 🌐 **جميع المراحل**: الصفوف 1 إلى 12
  - Add Specialization selector/input (e.g. `الفيزياء والرياضيات`, `الكيمياء`, `اللغة العربية`).
- On stage/specialization change:
  - Automatically save to database via `teacherService.updateTeacherProfile`.
  - Update `localStorage` cache.
  - Call `onProfileUpdate(updatedProfile)` to update parent `TeacherDashboard` state immediately.
  - Display confirmation badge/toast: `✓ تم حفظ إعدادات المرحلة والتخصص بنجاح`.

---

### Component 5: Navigation & Tab Structure

#### [MODIFY] `src/components/TeacherDashboard.tsx`
- Add `curriculum` tab alongside `courses` in `tabsConfig`:
  ```typescript
  const tabsConfig = [
    { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'courses', label: 'مقرراتي المسندة', icon: BookOpen },       // Filtered by profile
    { id: 'curriculum', label: 'المناهج العامة', icon: Library },      // Unfiltered all curriculum
    { id: 'quiz-studio', label: 'استوديو الاختبارات', icon: Sparkles },
    { id: 'lesson-planner', label: 'دفتر التحضير', icon: FileText },
    { id: 'classes', label: 'فصول المقررات والحصص', icon: Video },
    { id: 'resources', label: 'الموارد التعليمية', icon: Share2 },
    { id: 'students', label: 'طلابي ودعوة الصف', icon: Users },
    { id: 'public-profile', label: 'ملفي وإعدادات التدريس', icon: User }
  ];
  ```
- Render `AssignedCoursesTab` for `activeTab === 'courses'`.
- Render `CoursesCurriculumTab` (unfiltered) for `activeTab === 'curriculum'`.
- Pass `onProfileUpdate={(updated) => setTeacherProfile(updated)}` to `PublicTeacherProfile`.

#### [MODIFY] `src/pages/Dashboard.tsx`
- In the dedicated teacher sidebar:
  ```typescript
  <SidebarItem 
    icon={BookOpen} 
    label="مقرراتي المسندة" 
    active={activeTab === 'teacher-dashboard' && location.search.includes('tab=courses')} 
    onClick={() => navigate('/teacher-dashboard?tab=courses')}
  />
  <SidebarItem 
    icon={Library} 
    label="المناهج العامة" 
    active={activeTab === 'teacher-dashboard' && location.search.includes('tab=curriculum')} 
    onClick={() => navigate('/teacher-dashboard?tab=curriculum')}
  />
  ```

---

## Verification Plan

### Automated Tests
1. **TypeScript Typecheck**:
   `npx tsc --noEmit`
   *(Must exit with 0 errors)*
2. **Production Build**:
   `npm run build`
   *(Must compile and bundle cleanly with 0 errors)*

### Manual Verification
1. **Verify Curriculum Tab (Unfiltered)**:
   - Go to `http://localhost:3000/teacher-dashboard?tab=curriculum`.
   - Verify: No forced specialization filter or stage hiding! Courses from all subjects (Arabic, Math, Science, English, etc.) and all grades (1 to 12) are visible and searchable.
2. **Verify Profile Settings Stage Persistence**:
   - Go to `http://localhost:3000/teacher-dashboard?tab=public-profile`.
   - Change stage from `المرحلة الثانوية (10-12)` to `المرحلة الإعدادية (7-9)`.
   - Verify: Notification confirms settings saved.
3. **Verify Course Tab (Filtered by Profile)**:
   - Click `مقرراتي المسندة` (`http://localhost:3000/teacher-dashboard?tab=courses`).
   - Verify: Courses are now strictly filtered to Middle School (7-9) courses matching the teacher's subject!
   - Go back to Profile, switch to `المرحلة الثانوية (10-12)`.
   - Reopen `مقرراتي المسندة`: Immediately reflects Grades 10-12 physics/math courses!
4. **Action Links in Course Tab**:
   - Test clicking **تصفح**, **تحضير**, **اختبار**, and **حصة** for an assigned course.
