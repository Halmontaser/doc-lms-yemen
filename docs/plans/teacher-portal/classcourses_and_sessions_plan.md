# Implementation Plan: Universal ClassCourses & Interactive Live Sessions

Transition from legacy, tenant-siloed "classroom" concepts to **Universal ClassCourses (فصول المقررات الدراسية)** and **Interactive ClassSessions (جلسات وحصص الفصل التفاعلية)**.

---

## 1. Goal Description & Clarification

### The Core Paradigm Shift
1. **OpenMAIC Classroom vs Teacher ClassCourse**:
   - **OpenMAIC Classroom**: Acts as *generated courseware resources* (interactive slide/activity content rendered via Cloudflare Pages).
   - **ClassCourse (فصل المقرر / شعبة المادة)**: A dynamic, teacher-managed educational cohort anchored to an official curriculum course (e.g. "فيزياء الصف العاشر - شعبة المتفوقين").
2. **Universal, Cross-Tenant Access**:
   - ClassCourses and OpenMAIC are **NOT locked to a single school tenant (`tenant_id`)**.
   - Any student across Yemen (independent or enrolled in different schools) can join a teacher's ClassCourse.
3. **Limited Period / Semester Lifecycle**:
   - Each ClassCourse has an explicit timeframe (e.g., الفصل الدراسي الأول، الفصل الدراسي الثاني، أو دورة مكثفة لـ 3 أشهر) with `start_date` and `end_date`.
4. **Interactive `class_sessions` Built on StudyParty**:
   - Within each ClassCourse, teachers schedule and launch **`class_sessions`**.
   - Sessions leverage the proven **StudyParty infrastructure**:
     - Ultra-low-bandwidth Native Voice Room (2G/3G Yemen network optimization).
     - In-session real-time student interaction, hand raising, and voice moderation.
     - Live Battle Quizzes (حل ومنافسة فورية على أسئلة الأتمتة الوزارية).
     - Curriculum side-dock (display textbook pages, summaries, or PhET labs live).
     - Direct shareable links (public or private with code).

---

## User Review Required

> [!IMPORTANT]
> **Key Architecture Decisions for Approval:**
> 1. **Schema Separation**:
>    - Create `class_courses`, `class_students`, and `class_sessions` tables.
>    - Make `tenant_id` nullable so classes are universal across the entire platform.
> 2. **Session Engine Integration**:
>    - Build `ClassSessionRoom.tsx` by adapting and extending `StudyParty` (Lobby, Native Voice Room, Peer list, Live Chat, and Battle Quiz) with teacher-moderator controls (Mute, Stage speaker, Launch Quiz).
> 3. **Curriculum Linking**:
>    - Every ClassCourse is tied to a specific `subject` and `grade` (e.g. Physics Grade 10) so course textbooks, lesson summaries, and question banks are automatically attached.
> 4. **Routes**:
>    - `/classcourses` (Teacher and student view of enrolled/managed classes).
>    - `/classcourse/:id` (Class hub: sessions, members, materials, quizzes).
>    - `/session/:token` (Direct join link for live interactive session).

---

## 2. Architecture & Data Flow

```mermaid
flowchart TD
    subgraph Teacher Actions
        T[Teacher Dashboard] --> CC[Create ClassCourse]
        CC -->|Sets Subject, Grade, Term & Dates| CC_Data[(class_courses)]
        CC --> SESS[Create ClassSession]
        SESS -->|Sets Date, Mode, Code| SESS_Data[(class_sessions)]
    end

    subgraph Universal Student Access
        S1[Student from Sana'a] -->|Enters Invite Code or Link| JOIN[Join ClassCourse]
        S2[Student from Aden] -->|Enters Invite Code or Link| JOIN
        S3[Independent Learner] -->|Enters Invite Code or Link| JOIN
        JOIN --> STU_Data[(class_students)]
    end

    subgraph Interactive Live Experience
        T -->|Launches Session| ROOM[ClassSessionRoom / StudyParty Engine]
        JOIN -->|Clicks Join Session| ROOM
        ROOM --> V1[2G/3G Low-Bandwidth Voice Room]
        ROOM --> V2[Live Question Battle & Ministerial Exam]
        ROOM --> V3[Curriculum & PhET Lab Side-Dock]
        ROOM --> V4[Live Text & Peer Interaction]
    end
```

---

## 3. Proposed Changes

### Component 1: Database Migration

#### [NEW] `supabase/migrations/20260925010000_classcourses_and_sessions.sql`
- **`class_courses` Table**:
  - `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
  - `teacher_id` UUID REFERENCES profiles(id) ON DELETE CASCADE
  - `course_id` UUID REFERENCES courses(id) ON DELETE SET NULL
  - `title` TEXT NOT NULL (e.g. "فيزياء الأول ثانوي - شعبة النخبة")
  - `subject` TEXT NOT NULL
  - `grade` TEXT NOT NULL
  - `term` TEXT DEFAULT '1'
  - `start_date` DATE NOT NULL DEFAULT CURRENT_DATE
  - `end_date` DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '120 days') -- Limited period!
  - `is_public` BOOLEAN DEFAULT true (cross-tenant, visible across platform)
  - `tenant_id` UUID REFERENCES tenants(id) ON DELETE SET NULL (NULLABLE - no tenant lock-in)
  - `invite_code` TEXT UNIQUE NOT NULL
  - `max_students` INTEGER DEFAULT 60
  - `status` TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived'))
  - `created_at` TIMESTAMPTZ DEFAULT NOW()

- **`class_students` Table**:
  - `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
  - `class_course_id` UUID REFERENCES class_courses(id) ON DELETE CASCADE
  - `student_id` UUID REFERENCES profiles(id) ON DELETE CASCADE
  - `status` TEXT DEFAULT 'enrolled'
  - `enrolled_at` TIMESTAMPTZ DEFAULT NOW()
  - UNIQUE(`class_course_id`, `student_id`)

- **`class_sessions` Table**:
  - `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
  - `class_course_id` UUID REFERENCES class_courses(id) ON DELETE CASCADE
  - `teacher_id` UUID REFERENCES profiles(id) ON DELETE CASCADE
  - `title` TEXT NOT NULL
  - `description` TEXT
  - `scheduled_at` TIMESTAMPTZ DEFAULT NOW()
  - `duration_minutes` INTEGER DEFAULT 60
  - `session_type` TEXT DEFAULT 'study_party' CHECK (session_type IN ('study_party', 'voice_room', 'openmaic_interactive', 'exam_review'))
  - `is_private` BOOLEAN DEFAULT false
  - `access_code` TEXT
  - `share_token` TEXT UNIQUE NOT NULL
  - `network_profile` TEXT DEFAULT '3g_saver' CHECK (network_profile IN ('2g_voice', '3g_saver', 'wifi_standard'))
  - `status` TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled'))
  - `created_at` TIMESTAMPTZ DEFAULT NOW()

---

### Component 2: Service Layer

#### [MODIFY] `src/services/teacherService.ts`
- Add support for:
  - `getClassCourses(teacherId)`: Fetches teacher's active classes, student counts, and date limits.
  - `createClassCourse(data)`: Creates class with start/end date, subject, grade, and unique invite code.
  - `getClassCourseById(id)`: Class details with enrolled students and sessions.
  - `enrollStudentInClass(inviteCode, studentId)`: Universal cross-tenant student enrollment.
  - `getClassSessions(classCourseId)`: Sessions for a class.
  - `createClassSession(data)`: Creates live interactive session.
  - `getSessionByShareToken(token)`: Direct entry point for students joining a session.

---

### Component 3: Live Interactive Session Room (Building on StudyParty)

#### [NEW] `src/components/ClassSession/ClassSessionRoom.tsx`
- Reuses and enhances StudyParty components:
  - **NativeVoiceRoom**: Low-bandwidth voice room optimized for Yemen 2G/3G networks with live ping and bandwidth meter.
  - **Teacher Controls**:
    - Mute all students / grant microphone.
    - Launch instant Ministerial Quiz Battle directly to all students.
    - Share screen or open curriculum textbook / PhET simulation in side dock.
  - **Student Controls**:
    - Raise hand to speak.
    - Live session chat and notes.
    - Answer quiz questions live with peer leaderboard.
  - **Session Sharing**:
    - WhatsApp 1-click share with access code and URL.

---

### Component 4: Teacher Dashboard Updates

#### [MODIFY] `src/components/TeacherDashboard/ClassroomsSessionsTab.tsx`
- Renamed & Refactored to **`ClassCoursesTab.tsx` (فصول المقررات والحصص التفاعلية)**:
  - Lists teacher's ClassCourses with active period indicator (e.g. `متبقي 64 يوماً`).
  - Student enrollment management per class.
  - "إنشاء فصل دراسي جديد": Select subject, grade, semester, duration (3-4 months), and max students.
  - "بدء حصة تفاعلية داخل هذا الفصل": Launches `ClassSessionRoom`.

---

### Component 5: Direct Routes & Student Join

#### [MODIFY] `src/App.tsx`
- Add routes:
  - `<Route path="/session/:token" element={<ClassSessionRoom />} />` (Direct student session link).
  - `<Route path="/join-class/:code" element={<JoinClassCoursePage />} />` (Direct class enrollment link).

---

## 4. Verification Plan

### Automated Tests
1. **TypeScript Typecheck**:
   Ensure `class_courses`, `class_students`, and `class_sessions` interfaces compile cleanly.
2. **Unit / Integration Tests**:
   - Verify class creation with start and end dates.
   - Verify cross-tenant enrollment (two students from different schools join the same ClassCourse).
   - Verify session link generation and token lookup.

### Manual Verification
1. **Create ClassCourse**:
   - Go to Teacher Dashboard -> "فصول المقررات".
   - Create "فيزياء الأول ثانوي - شعبة النور" with duration 4 months.
   - Verify class card shows active period and invite code (e.g. `CLS-1029`).
2. **Student Enrollment**:
   - In another browser tab/incognito, open `/join-class/CLS-1029`.
   - Verify student gets enrolled regardless of tenant.
3. **Launch Interactive Class Session**:
   - Teacher clicks "بدء حصة تفاعلية مباشرة".
   - Verify StudyParty voice room loads, bandwidth is tracked, and peer interaction functions.
   - Launch a live quiz battle inside the session.
