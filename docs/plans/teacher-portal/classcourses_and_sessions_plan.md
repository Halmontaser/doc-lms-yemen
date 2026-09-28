# Implementation Plan: Universal ClassCourses & Interactive Live Sessions (Enriched Edition)

Transition from legacy, tenant-siloed "classroom" concepts to **Universal ClassCourses (فصول المقررات الدراسية)**, **Teacher Student Batches (دفعات وشُعب الطلاب)**, **Dual Enrollment Mechanisms (التسجيل المزدوج: تلقائي ورابط)**, and **Interactive ClassSessions (جلسات وحصص الفصل التفاعلية)**.

---

## 1. Goal Description & Clarification

### The Core Paradigm Shift
1. **OpenMAIC Classroom vs Teacher ClassCourse**:
   - **OpenMAIC Classroom**: Acts as *generated courseware resources* (interactive slide/activity content rendered via Cloudflare Pages).
   - **ClassCourse (فصل المقرر / شعبة المادة)**: A dynamic, teacher-managed educational cohort anchored to an official curriculum course (e.g. "فيزياء الصف العاشر - شعبة المتفوقين").
2. **Teacher Student Batches (دفعات وشُعب الطلاب)**:
   - Teachers manage student cohorts (e.g., شعبة 10/أ، شعبة 10/ب، أو دفعة النخبة للأتمتة الوزارية) at the teacher profile level.
   - A batch can be assigned to multiple courses across terms in **one click** without re-entering student rosters.
3. **Dual Enrollment System (التسجيل المزدوج: التلقائي والانضمام بالرابط)**:
   - **Track 1: Automatic Addition (إضافة تلقائية بالدفعة أو الكشف)**:
     - 1-click batch enrollment into any ClassCourse.
     - Direct multi-select from the teacher's connected school roster.
     - Bulk phone number / CSV list parser for immediate enrollment.
   - **Track 2: Self-Join (انضمام ذاتي بالرابط وكود الدعوة)**:
     - Shareable link `/join-class/:code`, WhatsApp/Telegram 1-click invite, and printable A4 classroom poster with offline-capable QR code.
4. **Deep Curriculum Course Linking Filtered by Teacher Courses (ربط بالمناهج وتصفية بمقررات المعلم)**:
   - Every ClassCourse is bound to an official curriculum course (`courses` and `courses-cache` via `course_slug` and `course_id`).
   - The course selection is filtered by the teacher's specialization and educational stage (`curriculumTaxonomy.ts`).
   - Class courses automatically inherit textbook PDFs, ministerial automation question banks, and PhET simulations into live sessions.
   - Quick-filter toolbar at the top of the ClassCourses dashboard to filter classes by assigned teacher courses.
5. **Universal, Cross-Tenant Access**:
   - ClassCourses are **NOT locked to a single school tenant (`tenant_id`)**.
   - Any student across Yemen (independent or enrolled in different schools) can join a teacher's ClassCourse.
6. **Limited Period / Semester Lifecycle**:
   - Each ClassCourse has an explicit timeframe (e.g. الفصل الدراسي الأول 4 أشهر، أو دورة مكثفة لـ 3 أشهر) with `start_date`, `end_date`, and days remaining counter.
7. **Interactive `class_sessions` Built on StudyParty**:
   - Within each ClassCourse, teachers schedule and launch **`class_sessions`**:
     - Ultra-low-bandwidth Native Voice Room (2G/3G Yemen network optimization).
     - In-session real-time student interaction, hand raising, and voice moderation.
     - Live Battle Quizzes (حل ومنافسة فورية على أسئلة الأتمتة الوزارية المربوطة بالمقرر).
     - Curriculum side-dock (textbook pages, summaries, or PhET labs).
     - Student batch indicator on peer avatars and batch-grouped leaderboards.

---

## 2. User Review Required

> [!IMPORTANT]
> **Key Architecture Decisions:**
> 1. **Batch Architecture (`student_batches` & `batch_students`)**:
>    - Create `student_batches` table tied to `teacher_id` so batches are reusable across classes, subjects, and academic years.
>    - In `class_students`, record `batch_id`, `enrollment_type` (`'batch_auto' | 'roster_select' | 'csv_import' | 'link' | 'code'`), and `enrolled_by`.
> 2. **Course Binding & Specialization Filtering**:
>    - `class_courses` table includes `course_slug TEXT` and `course_title TEXT` alongside `course_id UUID`.
>    - Course selection defaults to **"مقرراتي المسندة" (My Assigned Courses)** using `filterCoursesByStageAndSpecialization()`, with an option to toggle to all curricula.
> 3. **Dual Enrollment Suite**:
>    - Teachers have both direct automatic roster control and viral link/QR sharing.
> 4. **Resilience & Security**:
>    - PostgreSQL RLS policy on `class_students` updated with `WITH CHECK` for teacher inserts.
>    - Capacity check on `max_students`.
>    - Offline SVG QR code generator to ensure classroom posters work without external API internet access.

---

## 3. Architecture & Data Flow

```mermaid
flowchart TD
    subgraph CurriculumBinding ["1. Curriculum Course Binding & Filter"]
        TP[Teacher Profile] --> Filter["filterCoursesByStageAndSpecialization()"]
        Filter --> AssignedCourses["مقرراتي المسندة (My Assigned Courses)"]
        AssignedCourses -->|Select Course e.g. phy10p1| CreateCC["Create ClassCourse Modal"]
        CreateCC --> CC_Data[("class_courses: course_id, course_slug, title, dates")]
    end

    subgraph BatchSystem ["2. Teacher Student Batches"]
        T_Roster["School / Teacher Roster"] --> CreateBatch["Create Batch (شعبة أ / دفعة النخبة)"]
        CreateBatch --> Batches_Data[("student_batches & batch_students")]
    end

    subgraph DualEnrollment ["3. Dual Enrollment Engine"]
        Batches_Data & T_Roster --> AutoEnroll["Track A: Auto-Enrollment (1-Click Batch / Roster Select / CSV)"]
        AutoEnroll --> STU_Data[("class_students: batch_id, enrollment_type='batch_auto'")]

        CC_Data --> LinkShare["Track B: Self-Join (Invite Link / WhatsApp / QR Flyer)"]
        LinkShare --> STU_Data
    end

    subgraph LiveSessions ["4. Interactive Live Sessions (StudyParty Engine)"]
        CC_Data --> SESS_Data[("class_sessions")]
        SESS_Data & STU_Data --> ROOM["ClassSessionRoom"]
        ROOM --> V1["2G/3G Voice Room with Hand Raising"]
        ROOM --> V2["Ministerial Quiz Battle (Auto-loaded via course_slug)"]
        ROOM --> V3["Textbook & Simulation Side-Dock"]
        ROOM --> V4["Batch Badges & Section Leaderboard"]
    end
```

---

## 4. Proposed Changes

### Component 1: Database Migrations

#### [NEW] `supabase/migrations/20260925020000_classcourses_batches_and_enrichment.sql`
- **`student_batches` Table**:
  - `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
  - `teacher_id` UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE
  - `name` TEXT NOT NULL (e.g. "شعبة أ - ثانوية جمال عبد الناصر")
  - `grade` TEXT NOT NULL DEFAULT '10'
  - `school_name` TEXT
  - `academic_year` TEXT DEFAULT '2026-2027'
  - `description` TEXT
  - `created_at` TIMESTAMPTZ DEFAULT NOW()
  - `updated_at` TIMESTAMPTZ DEFAULT NOW()

- **`batch_students` Pivot Table**:
  - `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
  - `batch_id` UUID NOT NULL REFERENCES student_batches(id) ON DELETE CASCADE
  - `student_id` UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE
  - `student_name` TEXT
  - `student_phone` TEXT
  - `added_at` TIMESTAMPTZ DEFAULT NOW()
  - UNIQUE(`batch_id`, `student_id`)

- **`class_courses` Table Enhancements**:
  - Add `course_slug TEXT`
  - Add `course_title TEXT`
  - Index on `course_slug`

- **`class_students` Table Enhancements**:
  - Add `batch_id UUID REFERENCES student_batches(id) ON DELETE SET NULL`
  - Add `enrollment_type TEXT DEFAULT 'link' CHECK (enrollment_type IN ('link', 'code', 'batch_auto', 'roster_select', 'csv_import'))`
  - Add `enrolled_by UUID REFERENCES profiles(id) ON DELETE SET NULL`
  - Index on `batch_id` and `enrollment_type`

- **Hardened RLS Policies**:
  - `student_batches`: Teacher can manage their own batches.
  - `batch_students`: Teacher can manage batch students.
  - `class_students`: Updated with `WITH CHECK` clause allowing teachers to auto-enroll students into their own classes.

---

### Component 2: Service Layer (`src/services/teacherService.ts`)

#### [MODIFY] `src/services/teacherService.ts`
- Add TypeScript interfaces:
  - `StudentBatch`: ID, teacher_id, name, grade, school_name, academic_year, students_count.
  - `BatchStudentItem`: ID, batch_id, student_id, student_name, student_phone, school_name.
  - Update `ClassCourse` with `course_slug?: string; course_title?: string; batch_count?: number`.
  - Update `ClassStudent` with `batch_id?: string; batch_name?: string; enrollment_type?: string`.
- Fix existing bugs & fallbacks:
  - Persist `course_id` and `course_slug` on `createClassCourse`.
  - Replace `|| 24` and `|| 3` fallbacks with exact `?? 0`.
  - Normalize `invite_code` to uppercase.
  - Add capacity check (`max_students`).
- Add Batch methods:
  - `getTeacherBatches(teacherId)`: Fetches teacher's saved batches with student counts.
  - `createStudentBatch(teacherId, data)`: Creates new batch.
  - `deleteStudentBatch(teacherId, batchId)`: Removes batch.
  - `getBatchStudents(batchId)`: Lists students in a batch.
  - `addStudentsToBatch(batchId, studentIds)`: Links students to batch.
- Add Auto-Enrollment methods:
  - `enrollBatchInClassCourse(classCourseId, batchId, teacherId)`: 1-click auto-enrollment of batch into class.
  - `autoEnrollStudentsInClass(classCourseId, studentIds, teacherId, batchId)`: Multi-select roster addition.
  - `bulkImportStudentsFromText(classCourseId, textList, teacherId, batchId)`: Bulk phone/name import.
  - `getClassCourseEnrolledStudents(classCourseId)`: Fetches students with batch names and enrollment types.

---

### Component 3: UI Layer (`ClassCoursesTab.tsx` & Modals)

#### [MODIFY] `src/components/TeacherDashboard/ClassCoursesTab.tsx`
- **Smart Course Selector**:
  - Integrates with `loadCsvCache()` / `getCsvCacheSync()`.
  - Filters courses by teacher specialization and stage (`filterCoursesByStageAndSpecialization`).
  - Auto-selects course if `courseSlug` is present in query parameters.
  - Pre-populates course title, subject, grade, and term upon selection.
- **Course Filter Toolbar**:
  - Filter class cards by assigned teacher course (e.g. "الكل", "فيزياء 10", "فيزياء 12").
- **Student & Batch Management Modal (`isManagingStudents`)**:
  - **Tab 1: الطلاب المسجلون (Enrolled Roster)**: Table with search, displaying student name, school, batch tag, and enrollment badge.
  - **Tab 2: إضافة دفعة كاملة (Auto-Enroll Batch)**: Dropdown of teacher's batches with 1-click enroll button.
  - **Tab 3: إضافة من قائمتي المدرسية (Roster Selection)**: Checkboxes to select and auto-add multiple connected students.
  - **Tab 4: استيراد كشف أرقام / أسماء (Bulk Import)**: Fast paste text/CSV import for phone numbers and student names.
  - **Tab 5: رابط وكود الدعوة (Share Link & QR Flyer)**: WhatsApp 1-click invite, copy link with fallback, and offline SVG QR Code.

#### [NEW] `src/components/TeacherDashboard/BatchManagementModal.tsx`
- Dedicated modal for creating and managing reusable student batches (شُعب ومجموعات الطلاب).
- Available from both `ClassCoursesTab` and `StudentsManagementTab`.

#### [MODIFY] `src/components/TeacherDashboard/TeacherAssignedCoursesTable.tsx`
- Ensure the "حصة" button deep-links to `/teacher-dashboard?tab=classes&courseSlug=${course.subject_code}`.

---

### Component 4: Interactive Live Session Room

#### [MODIFY] `src/components/ClassSession/ClassSessionRoom.tsx`
- Auto-load textbook PDF and unit questions for `classCourse.course_slug` into the side-dock.
- Display student batch badges (e.g. `[شعبة أ]`) on peer avatars in voice room and chat.
- Live Quiz Battle leaderboard: filter scores by batch (e.g. منافسة بين شعبة أ وشعبة ب).

---

## 5. Verification Plan

### Automated Tests
1. `npx tsc --noEmit`: Ensure clean compilation with zero TypeScript errors.
2. `npm run build`: Verify production bundle builds cleanly.

### Manual Verification
1. **Teacher Course Picker**:
   - Open Teacher Dashboard -> "فصول المقررات والحصص" -> "إنشاء فصل مقرر جديد".
   - Verify course picker lists teacher's assigned courses matching their specialization.
   - Selecting a course auto-fills `course_slug`, title, subject, grade, and term.
2. **Deep-Link from Courses Table**:
   - In "مقرراتي المسندة", click "حصة" on a course.
   - Verify navigation to `tab=classes&courseSlug=...` opens the creation modal pre-filled.
3. **Batch Creation & One-Click Auto-Enroll**:
   - Create a batch (e.g. "شعبة أ - الصف العاشر") and add students.
   - In a ClassCourse, click "إدارة الطلاب والشُعب" -> "إضافة دفعة كاملة" -> select the batch -> click "إضافة".
   - Verify all students are enrolled with `enrollment_type = 'batch_auto'`.
4. **Dual Enrollment (Self-Join vs Auto-Add)**:
   - Copy invite link and join from an incognito tab.
   - Verify student list shows both auto-enrolled and link-joined students with appropriate badges.
5. **Course Filter Toolbar**:
   - Filter classes by course and verify correct cards are displayed.
