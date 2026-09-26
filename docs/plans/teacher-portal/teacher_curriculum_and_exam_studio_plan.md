# Implementation Plan: Teacher Courses Specialization Filter & Exam Studio Enhancements

## Goal Description
1. **Teacher Courses Tab Specialization Filter**: Update the **"المناهج والمقررات" (Courses & Curriculum)** tab (`CoursesCurriculumTab.tsx`) so it **strictly lists only the courses and curriculum related to the teacher's specialization** (e.g. Physics, Mathematics, Arabic, Chemistry, etc., or combined specializations like "الفيزياء والرياضيات"), while providing a smart toggle to switch between "🎯 مقررات تخصصي فقط" (default) and "🌐 جميع المناهج والمقررات".
2. **Exam Studio Upgrades**: Complete the Exam Studio enhancements (`QuizExamStudioTab.tsx`) to support True/False and MCQ question types, dynamic interactive option rendering, model feedback/explanations, and a 3-tier difficulty level selector.

---

## User Review Required

> [!IMPORTANT]
> **Default Behavior for Courses Tab**: When a teacher opens the "المناهج والمقررات" tab, it will automatically show **only** the ministerial textbooks and courses matching their specialization (e.g. for "أ. عبد الله الحميري" who specializes in "الفيزياء والرياضيات", only Physics and Math courses are shown). A toggle button allows switching to view all subjects if the teacher wishes to browse other grades/subjects.

> [!TIP]
> **Combined Specialization Support**: Many Yemeni educators teach dual subjects (e.g., "الفيزياء والرياضيات" or "الكيمياء والأحياء" or "القرآن والتربية الإسلامية"). The matching taxonomy splits multi-subject strings and displays all relevant courses with sub-subject filter pills.

---

## Architecture & Taxonomy Mapping

```mermaid
flowchart TD
    TP[Teacher Profile] -->|specialization: 'الفيزياء والرياضيات'| CT[Curriculum Taxonomy Engine]
    CSV[courses_data.csv / Cache] --> CT
    
    subgraph Taxonomy Matching
        CT -->|Extract Categories| CATS["['phy', 'math']"]
        CATS -->|Filter Courses| FC[Specialized Courses: 28 courses]
    end

    FC --> UI[CoursesCurriculumTab View]
    UI -->|Default: Active| T1["🎯 مقررات تخصصي فقط (28)"]
    UI -->|Optional Toggle| T2["🌐 جميع المناهج (142)"]
    
    UI --> QA[Quick Actions]
    QA -->|تحضير درس| LP[Lesson Planner]
    QA -->|إنشاء اختبار| ES[Exam Studio]
    QA -->|جلسة مباشرة| CR[Live Session Room]
```

### Yemeni Curriculum Subject Prefix & Keyword Taxonomy
| Category ID | Subject Name (Arabic) | Code Prefixes | Title / Subject Keywords |
|---|---|---|---|
| `phy` | الفيزياء (Physics) | `phy`, `ph` | فيزياء, physics |
| `math` | الرياضيات (Mathematics) | `math`, `mathl`, `log` | رياضيات, حساب, جبر, هندسة, math |
| `chem` | الكيمياء (Chemistry) | `chm` | كيمياء, chemistry |
| `bio` | الأحياء وعلم الأرض (Biology & Earth) | `bio` | احياء, جيولوجيا, ارض, bio |
| `sci` | العلوم العامة (General Science) | `sci` | علوم, science |
| `ar` | اللغة العربية (Arabic) | `ar`, `arabic`, `rd` | لغة عربية, نحو, صرف, ادب, بلاغة, لغتي |
| `eng` | اللغة الإنجليزية (English) | `eng` | لغة انجليزية, انجليزي, english |
| `islm` | الدراسات الإسلامية والقرآن (Islamic & Quran) | `islm`, `islamic`, `qrn` | قرآن, فقه, حديث, سيرة, ايمان, اسلامية |
| `soc` | الدراسات الاجتماعية (Social Studies) | `soc`, `geo`, `hst`, `ne`, `map`, `ysoc` | اجتماعيات, تاريخ, جغرافيا, وطنية |
| `comp` | الحاسوب والتقنية (Computer Science) | `comp`, `tech` | حاسوب, تقنية, برمجة, كمبيوتر |
| `humanities` | الفلسفة والعلوم الإنسانية (Humanities) | `phs`, `psy`, `eco` | فلسفة, علم نفس, اقتصاد |

---

## Proposed Changes

### Component 1: Taxonomy & Matching Engine

#### [NEW] `src/utils/curriculumTaxonomy.ts`
- Normalizes Arabic strings (stripping diacritics, unifying alef/taa marbuta/yaa).
- Extracts subject categories from any teacher specialization string (single or compound).
- Provides `isCourseMatchingSpecialization(course, specialization)`:
  - Checks course code prefix against matched category prefixes.
  - Checks course title and subject against category keywords.
- Provides `getSpecializationCategoryBreakdown(specialization)` to extract sub-subjects (e.g. for "الفيزياء والرياضيات", yields sub-tabs `الفيزياء` and `الرياضيات`).

---

### Component 2: Courses & Curriculum Tab

#### [MODIFY] `src/components/TeacherDashboard/CoursesCurriculumTab.tsx`
- **Import taxonomy engine**: Use `isCourseMatchingSpecialization` and `getSpecializationCategoryBreakdown`.
- **New States**:
  - `viewMode`: `'specialization' | 'all'` (defaults to `'specialization'`).
  - `activeSubCategory`: `'all' | string` (for teachers with compound specializations).
- **Banner & Badges**:
  - Top banner displays: `🎯 مقررات تخصصك المعتمدة: [specialization]` with total course count.
  - Sub-pills to filter by specific sub-subject (e.g., `[ الكل في تخصصك ]`, `[ الفيزياء (3) ]`, `[ الرياضيات (25) ]`).
  - Toggle pill to view all platform curriculum: `[ 🌐 جميع المناهج والمقررات ]`.
- **Filter logic**:
  - Automatically filters by teacher specialization in default view mode.
  - Allows filtering by grade and search query simultaneously.
  - Removes hardcoded `.slice(0, 18)` truncation so teachers can see all courses in their specialization.
- **Empty state**:
  - Friendly notice if no course is found in a selected grade for their specialization, with 1-click button to reset or switch to all courses.

---

### Component 3: Exam Studio & Question Engine

#### [MODIFY] `src/services/teacherService.ts`
- Added `difficulty?: 'easy' | 'medium' | 'hard'` and `feedback?: string` to `TeacherQuizQuestion` and `TeacherQuiz`.
- Ensure `createQuiz` persists `difficulty` and `feedback`.

#### [MODIFY] `src/components/TeacherDashboard/QuizExamStudioTab.tsx`
- **Question Types (TF vs MCQ)**:
  - Add question type switcher toggle on each question card: `[ 🔘 اختيار من متعدد ]` vs `[ 🔘 صح أو خطأ ]`.
  - When switching to True/False: options reset to `['صح', 'خطأ']`, default answer to `'صح'`, points suggest 1.
  - When switching to MCQ: options reset to 4 choices, lettered `أ`, `ب`, `ج`, `د`.
- **Dynamic Option Rendering**:
  - True/False: 2 clickable cards with check/cross icons and emerald selected state.
  - MCQ: 4 lettered inputs with radio selection, emerald highlight on correct answer, and checkmark.
- **Model Answer Feedback & Explanation**:
  - Dedicated inputs for solution steps (`explanation`) and pedagogical guidance/hint (`feedback`).
- **Difficulty Selector**:
  - 3-tier selector for questions and quiz: 🟢 سهل (1 pt), 🟡 متوسط (2 pts), 🔴 صعب (3 pts).
- **Quiz Cards in List**:
  - Display difficulty badge and breakdown of question types (e.g. `2 اختيار من متعدد • 1 صح أو خطأ`).

---

## Verification Plan

### Automated Tests
1. **TypeScript Typecheck**:
   `npx tsc --noEmit`
   *(Must pass with 0 errors)*
2. **Production Build**:
   `npm run build`
   *(Must build cleanly with Vite PWA)*

### Manual Verification
1. Open `http://localhost:3000/teacher-dashboard?tab=courses`:
   - Verify that **only** courses related to the teacher's specialization (Physics & Math for default profile) are displayed.
   - Verify the top banner displays `🎯 مقررات تخصصك: الفيزياء والرياضيات`.
   - Test the sub-subject pills (`الفيزياء` vs `الرياضيات`).
   - Click `🌐 جميع المناهج والمقررات` and verify all courses appear.
   - Click `🎯 مقررات تخصصي فقط` to verify it switches back instantly.
2. Open `http://localhost:3000/teacher-dashboard?tab=quiz-studio`:
   - Click "إنشاء اختبار تفاعلي جديد".
   - Switch question type between "اختيار من متعدد" and "صح أو خطأ" and verify option rendering updates immediately.
   - Click True/False options and verify emerald correct answer selection.
   - Select difficulty (🟢 سهل / 🟡 متوسط / 🔴 صعب) and verify points adjust.
   - Enter model explanation and feedback.
   - Save quiz and verify the new quiz card appears with difficulty badge and question type breakdown.
