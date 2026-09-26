# 🇾🇪 Automated Lesson Plan Generation from Platform Activities

## Goal Description
Transform the **Teacher Lesson Planner (*دفتر التحضير*)** from a manual or generic text prefill into a **dynamically grounded pedagogical generator** that auto-populates the complete Ministry-standard preparation notebook directly from the real, structured **lesson activities** already in the platform:
1. **Printed Textbook Pages** (`start_page` to `end_page`).
2. **STEM Virtual Labs & PhET Simulations** (`simulations` titles and topics).
3. **Smart Flashcards** (`flashcards` vocabulary and concepts).
4. **Official Question Bank & Ministerial Exam Items** (`questions` and automated MCQs).
5. **Interactive HTML Courseware** (`html_file` and reading sections).

This saves Yemeni teachers 5+ hours weekly, provides rigorous alignment with Ministry supervisory guidelines, and drives active student usage of the platform's multimedia tools.

---

## Architecture: From Platform Activities to MoE Preparation Notebook

```mermaid
flowchart TD
    subgraph CurriculumPicker["1. Lesson Selector"]
        Course["Select Course (e.g. فيزياء 10)"]
        Unit["Select Unit (e.g. u1 الحركة الدائرية)"]
        Lesson["Select Lesson (e.g. l2 الجاذبية الكونية)"]
        Course --> Unit --> Lesson
    end

    subgraph ActivityExtraction["2. Activity Inspector (courseApi.fetchLessonData)"]
        Pages["Printed Pages (ص 34 - 41)"]
        Sim["PhET Sim (جاذبية المدارات)"]
        Flash["Flashcards (ثابت الجذب، السرعة المدارية)"]
        Questions["Ministerial Bank (8 أسئلة أتمتة)"]
    end

    subgraph AutoPlannerEngine["3. Pedagogical Generator (lessonPlanGenerator.ts)"]
        Obj["Behavioral Objectives (Bloom Triad: معرفي / مهاري / وجداني)"]
        Aids["Teaching Aids (معمل PhET + الكتاب المدرسي ص 34)"]
        Flow["Lesson Flow: التهيئة (البطاقات) -> العرض (المحاكاة) -> التقويم (بنك الأسئلة)"]
        HW["Homework: تكليف برابط أسئلة الأتمتة الوزارية للدرس ص 41"]
    end

    subgraph OutputSurfaces["4. Teacher Output Surfaces"]
        PrintA4["Official A4 Printout (ختم الإدارة والتوجيه)"]
        ClassSessionLink["1-Click Launch ClassSession"]
        ClassCourseHW["Assign to ClassCourse Students"]
    end

    CurriculumPicker --> ActivityExtraction
    ActivityExtraction --> AutoPlannerEngine
    AutoPlannerEngine --> OutputSurfaces
```

---

## User Review Required

> [!IMPORTANT]
> **Dynamic Fallback for Lessons Without Rich Multimedia**:
> Some humanities or early-grade lessons may lack PhET simulations. The generator will intelligently adapt:
> - If **PhET simulation** is present: Used as the core of *العرض والأنشطة*.
> - If only **Textbook pages & HTML** are present: Focuses on text discovery, active reading strategies, and concept mapping.
> - If **Question Bank** is present: Injects real ministerial question counts and sample questions into *التقويم الصفي*.

> [!TIP]
> **Teacher Editable Before Save**:
> The generated plan is placed into the editable form inputs so the teacher can customize, add personal notes, or tweak times before saving and printing.

---

## Proposed Changes

### Component 1: Generator Utility & Service Layer
#### [NEW] `src/services/lessonPlanGenerator.ts`
- Implements `generatePlanFromActivities(lessonData: LessonActivityData, options?: PlanGenOptions): Partial<LessonPlan>`.
- Generates:
  - **Cognitive Objective (المعرفي)**: Derived from lesson title and unit context.
  - **Skill Objective (المهاري)**: Derived from the simulator/HTML activity (e.g. "أن يستخدم محاكاة PhET لحساب المتغيرات").
  - **Affective Objective (الوجداني)**: Derived from subject domain (appreciation of physical order, linguistic beauty, scientific ethics).
  - **Teaching Aids (الوسائل)**: Automatically aggregates the lesson's real resources:
    - `"الكتاب المدرسي (ص ${data.start_page} إلى ${data.end_page})"`
    - `"محاكاة PhET التفاعلية: ${sim.title}"`
    - `"بطاقات الاسترجاع الذكية لمصطلحات الدرس"`
    - `"بنك الأسئلة الوزارية المؤتمتة (${questions.length} سؤال)"`
  - **Lesson Flow (سير الحصة)**:
    - **التهيئة (5-7 د)**: Hook linking to prior concepts and flashcards.
    - **العرض والأنشطة (25 د)**: Guided discovery using the specific simulator or interactive text sections.
    - **التقويم الصفي والختامي (10 د)**: Solving specific questions from the lesson's question bank.
    - **الواجب المنزلي**: Homework tied to the lesson's textbook page range and platform quiz.

---

### Component 2: Teacher Dashboard Lesson Planner UI
#### [MODIFY] `src/components/TeacherDashboard/LessonPlannerTab.tsx`
- Replace hardcoded `handleSmartPrefill` with an interactive **"توليد الخطة بالأنشطة الذكية" (Generate from Activities)** modal/toolbar.
- Add a 3-step dropdown inside the creation modal:
  1. **المقرر الدراسي** (Select Course).
  2. **الوحدة الدراسية** (Select Unit).
  3. **الدرس** (Select Lesson).
- Add a prominent button: **✨ توليد الخطة تلقائياً من أنشطة هذا الدرس**.
- Clicking it calls `fetchLessonData(lessonId)` -> `generatePlanFromActivities(data)` -> populates all form fields in 0.5s.
- Supports instant A4 printing and saving.

---

### Component 3: Curriculum Explorer Direct Link
#### [MODIFY] `src/components/TeacherDashboard/CoursesCurriculumTab.tsx`
- When a teacher clicks **"تحضير درس"** on any course card in `CoursesCurriculumTab`, pass the selected course slug into `LessonPlannerTab`.
- Automatically open the Lesson Planner with that course pre-selected!

---

## Verification Plan

### Automated Verification
```bash
# 1. Type check
npx tsc --noEmit

# 2. Production build
npm run build
```

### Manual Verification
1. Open Teacher Dashboard -> Navigate to **دفتر التحضير** (`/teacher-dashboard?tab=lesson-planner`).
2. Click **تحضير درس جديد**.
3. Select Course: *الفيزياء - الصف العاشر* -> Unit 1 -> Lesson 2.
4. Click **توليد الخطة تلقائياً من أنشطة هذا الدرس**.
5. Verify that:
   - Textbook page range (e.g. ص 12 إلى 18) appears in the aids and homework.
   - Real PhET simulation name appears in the aids and activities.
   - Ministerial questions count appears in evaluation.
   - Objectives follow Bloom's cognitive, skill, and affective triad.
6. Click **معاينة وطباعة A4** and verify the official MoE printable layout renders the data perfectly.
