# Implementation Plan: Teacher Stage Tiers (10-12, 7-9, 1-6) & Assigned Courses Table

## Goal Description
Equip the Teacher Profile and Dashboard with **Educational Stage Tiers (المراحل الدراسية)** and a dedicated **Teacher Assigned Courses Table (جدول المقررات المعتمدة والمسندة للمعلم)**:
1. **Stage Tiers (10-12, 7-9, 1-6)**:
   - **المرحلة الثانوية (Secondary Stage)**: Grades 10 to 12 (`10`, `11`, `12`)
   - **المرحلة الإعدادية / الأساسية العليا (Lower Secondary / Middle Stage)**: Grades 7 to 9 (`7`, `8`, `9`)
   - **المرحلة الابتدائية / الأساسية الأولى (Primary Stage)**: Grades 1 to 6 (`1` to `6`)
   - A teacher can be assigned to one or more stages (e.g. teaching Physics/Math for grades 10 to 12 only, or Math for grades 7 to 9 only, or general subjects for grades 1 to 6 only).
2. **Teacher Assigned Courses Table**:
   - In `PublicTeacherProfile` (and Teacher Dashboard), a prominent tab displays an official interactive table of courses that the teacher is authorized to teach and has access to.
   - Shows: Course Name & Cover, Stage & Grade, Units & Lessons count, PWA/Offline & Interactive indicators, and direct 1-click action links:
     - 📖 **تصفح المنهج** (`/courses-v2/:id`)
     - 📝 **تحضير درس** (Pre-selects course in Lesson Planner)
     - ⚡ **إنشاء اختبار** (Pre-selects course in Quiz Studio)
     - 🎥 **حصة مباشرة** (Pre-selects course in Class Sessions)
3. **Stage-Scoped Access & Filtering**:
   - `CoursesCurriculumTab.tsx` and teacher activities automatically scope default courses according to the teacher's stage tier, so a secondary teacher will only see and access grades 10-12 courses.

---

## User Review Required

> [!IMPORTANT]
> **Stage Tier Access Enforcement**: When a teacher's stage tier is set (e.g. `secondary`: 10-12), their assigned courses table and courses tab will link strictly to that stage's courses. In the dashboard preview mode, the teacher can switch or expand their stage (10-12, 7-9, 1-6, or All) with 1 click.

> [!TIP]
> **Public Teacher Profile Showcase**: When students, parents, or school administrations visit the public teacher profile (e.g., `/teacher/:slug`), they see the official table of courses taught by this teacher with direct badges for ministerial exam preparation, simulations, and lesson notes.

---

## Architecture & Data Flow

```mermaid
flowchart TD
    TP[Teacher Profile] -->|stage_tier: 'secondary' / grades: 10,11,12| CTE[Curriculum Taxonomy Engine]
    CSV[courses_data.csv Cache] --> CTE
    
    subgraph Stage Tier Resolution
        CTE -->|Filter by Specialization AND Stage 10-12| TAC[Teacher Assigned Courses List]
    end

    TAC --> TAB[TeacherAssignedCoursesTable UI]
    TAB -->|Render in| PTP[Public & Dashboard Teacher Profile]
    TAB -->|Render in| CCT[CoursesCurriculumTab]
    
    TAB --> L1[📖 تصفح المنهج]
    TAB --> L2[📝 تحضير درس]
    TAB --> L3[⚡ اختبار مؤتمت]
    TAB --> L4[🎥 حصة مباشرة]
```

### Yemeni Educational Stage Tiers
| Stage ID | Stage Name (Arabic) | Grade Scope | Default Grades | Example Specialization Courses |
|---|---|---|---|---|
| `secondary` | المرحلة الثانوية | الصف العاشر إلى الثالث ثانوي | 10, 11, 12 | الفيزياء، الكيمياء، الأحياء، الرياضيات 10-12 |
| `middle` | المرحلة الإعدادية / الأساسية العليا | الصف السابع إلى التاسع | 7, 8, 9 | العلوم، الرياضيات، اللغة العربية 7-9 |
| `primary` | المرحلة الابتدائية / الأساسية الأولى | الصف الأول إلى السادس | 1 إلى 6 | القرآن الكريم، القراءة، العلوم، الرياضيات 1-6 |
| `all` | جميع المراحل | الصف الأول إلى الثالث ثانوي | 1 إلى 12 | كافة المراحل |

---

## Proposed Changes

### Component 1: Taxonomy & Stage Utilities

#### [MODIFY] `src/utils/curriculumTaxonomy.ts`
- Define `StageTier = 'secondary' | 'middle' | 'primary' | 'all'`.
- Define `STAGE_TIERS` mapping metadata (titles, grades array, grade numbers, badges, icons).
- Add helper `getGradesForStage(stage: StageTier): string[]`.
- Add helper `detectStageFromGrades(grades: string[]): StageTier`.
- Add helper `filterCoursesByStageAndSpecialization(courses, specialization, stageTier)`:
  - Returns only courses matching both the teacher's subject and educational stage.

---

### Component 2: Service & Data Schema

#### [MODIFY] `src/services/teacherService.ts`
- Extend `TeacherProfile`:
  ```ts
  export interface TeacherProfile {
    // ...existing fields
    stage_tier?: 'secondary' | 'middle' | 'primary' | 'all';
    assigned_course_ids?: string[];
  }
  ```
- Set default `stage_tier: 'secondary'` in mock teacher profile (`teacherService.getTeacherProfile`).
- Ensure `updateTeacherProfile` stores and updates `stage_tier` and `assigned_course_ids`.

---

### Component 3: Dedicated Assigned Courses Table Component

#### [NEW] `src/components/TeacherDashboard/TeacherAssignedCoursesTable.tsx`
- Dedicated, reusable table component.
- Props:
  - `profile: TeacherProfile`
  - `isEditable?: boolean` (allows changing stage tier or toggling specific courses)
  - `onStageTierChange?: (stage: StageTier) => void`
  - `onNavigateToCourse?: (courseSlug: string) => void`
- UI Features:
  - **Stage Tier Header Bar**: Displays stage badge (e.g. `🎓 المرحلة الثانوية: صفوف 10 - 12`) and total assigned courses count.
  - **Stage Pills Selector**: When editable (`isPreviewMode`), allows switching between `[ 🎓 الثانوية (10-12) ]`, `[ 🏫 الإعدادية (7-9) ]`, `[ 🎒 الابتدائية (1-6) ]`, `[ 🌐 جميع المراحل ]`.
  - **Table Columns**:
    1. **المقرر الدراسي**: Book icon with gradient, subject title, part/term badge.
    2. **الصف والمرحلة**: Grade badge with stage indicator.
    3. **الوحدات والدروس**: Units count and lessons count.
    4. **الميزات المعتمدة**: PWA offline, ministerial questions, PhET simulation badges.
    5. **الإجراءات والروابط المباشرة**:
       - 📖 تصفح المنهج
       - 📝 تحضير درس
       - ⚡ اختبار مؤتمت
       - 🎥 حصة مباشرة
  - **Mobile Card View**: Responsive card layout for smartphone screens.

---

### Component 4: Integration into Profiles & Curriculum Tab

#### [MODIFY] `src/components/TeacherDashboard/PublicTeacherProfile.tsx`
- Add primary tab: **"المقررات والمناهج المسندة" (`assigned-courses`)**.
- Render `TeacherAssignedCoursesTable` with direct links.
- When `isPreviewMode === true`, allows the teacher to update their stage tier directly from their profile with instant persistence.

#### [MODIFY] `src/components/TeacherDashboard/CoursesCurriculumTab.tsx`
- Add stage tier quick filter buttons (`[ الثانوية 10-12 ]`, `[ الإعدادية 7-9 ]`, `[ الابتدائية 1-6 ]`).
- Automatically pre-select the teacher's profile stage tier so they only see their stage's courses by default.

#### [MODIFY] `src/components/TeacherDashboard/OverviewTab.tsx`
- Display the stage tier badge in the teacher header (e.g., `🎓 أستاذ المرحلة الثانوية (صفوف 10 إلى 12)`).
- Add summary count of assigned courses in the overview stats.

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
1. Open `http://localhost:3000/teacher-dashboard?tab=public-profile`:
   - Verify the new **"المقررات والمناهج المسندة"** tab.
   - Verify the assigned courses table lists courses strictly for the teacher's stage (Secondary: 10-12 for Physics/Math).
   - Click stage pills `[ المرحلة الإعدادية (7 - 9) ]`:
     - Verify table updates immediately to show grades 7, 8, 9 courses (e.g. Mathematics 7, 8, 9).
   - Click `[ المرحلة الابتدائية (1 - 6) ]`:
     - Verify table updates to primary courses.
   - Test action buttons (تصفح المنهج, تحضير درس, اختبار مؤتمت) and verify navigation works.
2. Open `http://localhost:3000/teacher-dashboard?tab=courses`:
   - Verify stage-scoped filtering reflects the teacher's stage tier.
3. Open public link `/teacher/teacher-default`:
   - Verify that students and parents see the assigned courses table with links to browse courses and take quizzes.
