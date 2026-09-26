# 🇾🇪 Teacher Ecosystem & Portal Master Documentation

This directory contains the complete set of architectural plans, design specifications, and implementation blueprints developed for the **Teacher Ecosystem & Portal** (`feat/teacher-ecosystem-portal`) on LMS Yemen.

---

## 📑 Plans & Specifications Index

| # | Plan Document | Scope & Focus |
|---|---|---|
| **01** | [**Teacher Ecosystem Master Plan**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/teacher_ecosystem_plan.md) | Foundational architecture for the teacher workspace, role integration, ministerial quizzes, lesson planner, and public teacher profiles. |
| **02** | [**Universal ClassCourses & Live Sessions**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/classcourses_and_sessions_plan.md) | Universal cross-tenant class cohorts, semester lifecycle, low-bandwidth voice room (StudyParty 2G/3G), and live battle quizzes. |
| **03** | [**Platform Evaluation & Growth Masterplan**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/platform_evaluation_and_growth_plan.md) | Tri-expert synthesis covering resilience, low-latency audio protocols, 4 viral growth engines, points economy, and MoE inspection alignment. |
| **04** | [**Lesson Plan Activity Generator**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/lesson_plan_activity_generator_plan.md) | Automated pedagogical prefill engine synthesizing Bloom triad objectives, textbook pages, PhET simulations, and ministerial question banks. |
| **05** | [**Bulk Lesson Plans & Custom Activities**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/bulk_lesson_plan_and_teacher_activity_integration_plan.md) | Multi-teacher scoping risk analysis, single-batch course-wide synthesis, custom flashcards/questions/YouTube extensions, and A4 print layout. |
| **06** | [**Exam Studio Question Types & Difficulty**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/exam_studio_question_types_and_difficulty_plan.md) | Support for MCQ and True/False questions, dynamic options rendering, emerald styling for correct answers, pedagogical feedback, and 3 difficulty tiers. |
| **07** | [**Teacher Courses Specialization Filter & Studio**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/teacher_curriculum_and_exam_studio_plan.md) | Smart Yemeni curriculum taxonomy mapping subject codes (`phy`, `math`, `chm`, etc.) to teacher specializations, with compound subject support. |
| **08** | [**Teacher Stage Tiers & Assigned Courses Table**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/teacher_stage_assigned_courses_table_plan.md) | Yemeni stage tiers (Secondary 10-12, Middle 7-9, Primary 1-6) and the dedicated assigned courses interactive table with 1-click action links. |
| **09** | [**Teacher Navigation Cleanup**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/remove_deeptutor_studyplan_members_from_teacher_dashboard_plan.md) | Removal of student/admin distractions (`deeptutor`, `study-party`, `members`, `user-management`) from teacher navigation and digital readers. |
| **10** | [**Curriculum vs Assigned Courses Tab Separation**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/teacher_curriculum_and_course_filter_separation_plan.md) | Architectural separation between the unrestricted general curriculum catalog (`tab=curriculum`) and the profile-filtered assigned courses tab (`tab=courses`), persisting stage in settings. |
| **11** | [**Comprehensive Walkthrough & Verification**](file:///E:/Books/lms_yemen/docs/plans/teacher-portal/walkthrough.md) | Step-by-step verification checklist and testing walkthrough for all teacher portal features. |

---

## 🏛️ Architecture Overview

```mermaid
flowchart TD
    subgraph ProfileAndSettings["Teacher Profile & Teaching Settings"]
        TP[Teacher Profile] -->|Stage: Secondary 10-12| SET[Teaching Settings]
        TP -->|Specialization: Physics & Math| SET
    end

    subgraph NavigationAndCatalog["Dual Curriculum Architecture"]
        SET -->|Direct Filter Scope| ACT["مقرراتي المسندة (tab=courses)"]
        ALL["المناهج العامة (tab=curriculum)"] -->|Unrestricted Catalog| BrowseAll[Browse All 140+ Yemeni Textbooks]
    end

    subgraph TeacherTools["Pedagogical & Exam Studios"]
        ACT --> LP[Smart Lesson Planner / دفتر التحضير]
        ACT --> ES[Ministerial Exam Studio / استوديو الاختبارات]
        ACT --> CS[ClassCourses & Live Sessions / فصول المقررات]
    end

    subgraph PublicShowcase["Public Promotion & Community"]
        TP --> PUB[Public Teacher Profile /teacher/:slug]
        PUB --> ShowcaseTable[Assigned Courses Showcase Table]
        ShowcaseTable --> Actions[Browse / Take Quiz / Join Class]
    end
```

---

## 🚀 Branch Context
- **Git Branch**: `feat/teacher-ecosystem-portal`
- **Primary Routes**:
  - `/teacher-dashboard`: Main Teacher Workspace
  - `/teacher/:slug` and `/t/:slug`: Public Teacher Profile & Showcase
  - `/session/:token`: Direct Live Class Session Access
