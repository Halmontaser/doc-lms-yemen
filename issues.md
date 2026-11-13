# LMS Yemen Issue Tracking & Resolutions

## 1. Course Listing & Filters [FIXED & VERIFIED]
- [x] **Filter Courses:** Fixed stage vs. grade contradiction where selecting a stage when `selectedGrade` was set caused all courses to disappear.
- [x] **Misassigned to Grade 1:** Cleaned up 153 empty duplicate courses in Supabase that shadowed populated courses; corrected corrupted rows in `courses_data.csv`; added automatic grade/part inference in `courses-cache.ts` and `CourseListV2.tsx` to prevent any course from defaulting to Grade 1 when its slug clearly indicates grades 2–12.

## 2. Course Structure Missing for Specific Courses [FIXED & VERIFIED]
- [x] **Courses Verified (17/17):** `qrn12p1`, `math12p1`, `qrn11p1`, `phy11p1`, `bio11p1`, `nahw10p2`, `chm10p1`, `bio10p1`, `geo10p1`, `sci9p2`, `qrn9p2`, `geo9p1`, `ar8p2`, `ar8p1`, `qrn7p1`, `math7p1`, `ar7p1`.
- [x] **Aliasing Support:** Handled legacy slugs (e.g. `nahw10p2` -> `nhw10p2`, `qrn9p2` -> `qrn9p1`).
- [x] **Subcourse Unit Resolution:** Server and client now search across all subcourses to return the populated units rather than empty initial subcourses.
- [x] **Seeded Missing Units/Lessons:** Course `math7p1` seeded with 7 units and 51 lessons in Supabase.

## 3. Course Names & Scientific vs. Art Section Differentiation [FIXED & VERIFIED]
- [x] **Mathematics Scientific Section:** `math11p1`, `math11p2`, `math12p1` are accurately named `الرياضيات (القسم العلمي)` with subject `الرياضيات (علمي)`.
- [x] **Mathematics Art / Literary Section:** `mathl11p1`, `mathl12p1` are accurately named `الرياضيات (القسم الأدبي)` with subject `الرياضيات (أدبي)`.
- [x] **Grades 1–10 Mathematics:** Preserved as general `الرياضيات` without scientific/art differentiation.
- [x] **Arabic Names for Placeholder Slugs:** Courses like `qrn4p1`, `qrn1p1`, `qrn3p1` display as `القرآن الكريم`, `math4p1`/`math7p1` as `الرياضيات`, `eng10p1`–`eng9p1` as `اللغة الإنجليزية`, `islm4p1`/`islm7p1` as `التربية الإسلامية`, `sci6p1`/`sci6p2`/`sci7p1` as `العلوم`, and `hst11p2` as `تاريخ`.
- [x] **Filter Integration:** Filtering by `الرياضيات` includes both scientific and literary math while displaying distinct badges. Added `اللغة الإنجليزية` to `subjectCategories`.

## 4. Navigation [FIXED & VERIFIED]
- [x] **CourseViewerV2 -> CourseOverview:** Clicking the back button (top nav bar, sidebar back chevron, or browser back button) navigates directly back to `/courses-v2/:courseSlug` (`CourseOverview`) without trapping the user inside lesson sub-routes.

## 5. Master Courses (Virtual Composite Courses) & Content Alignment [FIXED & VERIFIED]
- [x] **Virtual Master Courses Created:**
  - **Social Studies (`soc7-9px`):** Created `soc7p1`, `soc7p2`, `soc8p1`, `soc8p2`, `soc9p1`, `soc9p2` in Supabase as virtual master courses combining Geography, History, and National Education (`ne`). Reset `is_master: false` on child courses (`geo7p1`, `hst7p1`, `ne7p1`, `hst7p2`, etc.) so only the master courses appear in the main course list.
  - **Arabic Language (`ar10-12`):** Created `ar10p1`, `ar10p2`, `ar11p1`, `ar11p2`, `ar12p1` as master courses containing child courses for Grammar (`nhw`), Literature & Texts (`adb`), and Reading (`rd`).
  - **Islamic Studies (`islm10-12`):** Created `islm10p1`, `islm10p2`, `islm11p1`, `islm11p2`, `islm12p1` as master courses containing child courses for Quran (`qrn`), Faith (`iman`), Jurisprudence (`fkh`), Prophet's Biography (`sra`), and Hadith (`hdth`).
- [x] **National Education 7 (`ne7p1`):** Seeded 4 modules and 18 lessons into Supabase mapped to `public/courses/ne7p0/` HTML files. Updated `COURSE_FOLDERS` in `server.ts` to map `ne7p1` and `ne7p0` to `ne7p0`.
- [x] **Structure API for Master Courses:** Updated `/api/course-v2/:slug/structure` to aggregate all child branches, compute units/lessons counts for each branch, and default to the first populated child branch when the virtual parent container has no direct units.
- [x] **CourseOverview Master Course Viewer:**
  - Added dedicated **Master Course Child Branches Bar / Grid** (`فروع ومقررات المنهج الدراسي`) in the "الوحدات والدروس" (Units & Lessons) tab with progress metrics for each child branch.
  - Added combined aggregate metrics (total branches, combined units, combined lessons, and overall mastery across all branches).
  - Added empty-state recovery card with cache clearance (`clearCourseStructureCache`) and quick shortcuts to populated branches.
- [x] **CourseCard & CourseListV2 Badges:** Added a distinct `منهج شامل (فروع)` badge for master courses, and fixed `isChildCourse` so child courses only render within their master container.

## 6. Grade 1 Metadata Corruption Resolution [FIXED & VERIFIED]
- [x] **Database Clean-up:** Corrected `metadata.grade`, `metadata.part`, and `grade` in Supabase for misassigned courses:
  - English courses (`eng7p1` through `eng12p1`) corrected to Grades 7, 8, 9, 10, 11, 12.
  - Mathematics (`math2p2`, `math3p1`, `math3p2`, `math4p1`) corrected to Grades 2, 3, 4.
  - Arabic (`arabic5p1`) corrected to Grade 5.
  - Islamic Studies & Quran (`qrn4p1`, `islm4p1`) corrected to Grade 4.
  - History (`hst11p2`) corrected to Grade 11.
- [x] **Safeguard in Client & CSV Cache:** Updated `CourseListV2.tsx` and `courses-cache.ts` so `fallbackGrade` derived from the slug (e.g. `eng11p1` -> 11) strictly overrides any dirty `grade = 1` metadata. Regenerated `public/courses_data.csv` with 169 accurate rows. Filtering by Grade 1 now strictly displays only authentic Grade 1 subjects. 


## for teacher branch 
- [x] **DONE**: for quiz studio you need to assign the unit and lesson connect to this test (Database schema migrated: `quizzes` updated with `teacher_id`, `course_slug`, `unit_code`, `unit_name`, `lesson_code`, `lesson_name`, `target_type`, `target_id`. Fully integrated with course structure picker, searchable dropdowns, and interactive quiz list filter).
- [x] **DONE**: i need to show preview for test , the exam should not added to (In-memory interactive test preview simulator: practice mode with instant feedback + ministerial exam simulation with countdown timer without writing to DB or altering records).
- [x] **DONE**: fix and develop the exam studio suitable for mobile and pc and test preview (Portaled all studio modals to `document.body` with `z-[9999]`, added `pb-28 md:pb-12` bottom padding and `safe-area-bottom` so mobile bottom bar never obscures buttons).
- [x] **DONE**: on lesson viewer you need to show on mobile on the teacher role , view as teacher and view as student (Added dedicated mobile teacher role toggle `[عرض كمعلم 👨‍🏫 / عرض كطالب 🎓]` on `LessonActivityViewer` with instant perspective switching and floating return banner).
on print of test plan ,
- i need to create quizstudio feature of multiselect with hairachy for  lessons and units similar this will be
  in the modal called course range selecter  DONE
- [x] **DONE**: genarate lessons plan in bulk should not show for the teacher instead just for superadmin (Guarded bulk generation button and modal strictly behind `isSuperAdmin` role check in `LessonPlannerTab.tsx`).
- [x] **DONE**: on lesson plan generate dialoge should link the lesson whether the lesson plan in context on lesson activity view as dropdown or on teacher dashboard (Integrated context-aware auto-linking for course, unit, and lesson codes in both `LessonActivityViewer.tsx` and `LessonPlannerTab.tsx`).
- [x] **DONE**: you need to differntiate between the my profile and promation profile so the data should be update form on edit will update the public pages and so on (Added dual sub-tabs in `TeacherDashboard.tsx`: 'الملف الترويجي للطلاب (المظهر العام)' with live public showcase + 'بيانات الحساب والملف الشخصي (الملف الخاص)' with official credentials and direct Supabase sync across `profiles` and `teacher_profiles`).
- on lesson activity i need to create view on the teacher mode as attractive which allow to view and combine and custimize the lesson it should be the functional and handy and attractive , in teacher role can view the student role but the stuent should not view the teacher mode , it should be render 

-


- homework assignment to add to platform and show on the view
- create printed exam for studnet with contnet off month end of the term end of year to etc 
- generate the questions for all lessons  

## enhence the ui for teacher leasson views 

## i need to crete api and update the question answer for quiz in the teacher views and store the data in table 

# make the course structure and material support versions based on years so the teacher and course should be attached to years and lastest verson will be the active . IMPORTANT 
- [x] **APPLIED to the current bench and verified.** Design + implementation complete. Branch: `feat/academic-year-versioning` (commits `0ffe616`, `27ebb98`).
  - Model (product decision): **hybrid reuse** — a *changed* course gets a new forked version for the target year; an *unchanged* course keeps its single row and is merely **linked** to the new year (no duplication) via `course_year_map`.
  - Year key format: numeric (`2026`, `2027`). Student progress is **fresh each year**. Archives: teachers read-only, students only years they were enrolled in.
  - Migration: `supabase/migrations/20261008000000_academic_year_versioning.sql` (`academic_years`, `course_year_map`, `academic_year` columns, `(slug, academic_year)` uniqueness, `fork_course_for_year` / `rollover_academic_year` / `resolve_course_for_year`).
  - CLI: `scripts/academic-years.ts` → `migrate | status | backfill | rollover | fork | activate | verify`.
  - Server: year-aware `/api/course-v2/:slug/structure` + `/lessons/:id`, new `/api/academic-years*` routes — mirrored in **both** `server.ts` and `api/index.ts` (Vercel).
  - Client: year-namespaced caches (`courseStorageCache` v4), `AppContext.activeAcademicYear`, year selector + archive badge in `CourseListV2` / `FilterBar` / `CourseViewerV2` / `CourseOverview`.
  - Docs: `docs/ACADEMIC_YEAR_CONTRACT.md` (frozen interface), `docs/ACADEMIC_YEAR_VERSIONING_PLAN.md`.
  - **Bench state:** `academic_years` has year **2026 active**; **175/175 courses, 828/828 modules, 4403/4403 lessons tagged 100%**; `course_year_map` has 175 current rows for 2026, 0 forks. `verify --year 2026` passes.
  - **Verified:** content fingerprints of courses/modules/lessons are byte-identical before vs after the migration; 22/22 SQL function assertions and 22/22 client-helper assertions pass; `tsc --noEmit` clean.
  - **Two bugs found and fixed by applying to the bench:** (1) `fork_course_for_year` violated `uniq_course_year_map_current` when the target year already had a mapping — now demotes the old current row first; (2) the PostgREST `courses!inner(...)` embed was ambiguous because `course_year_map` has two FKs to `courses`, silently degrading every lookup to the legacy path — now uses two unambiguous queries.
  - **Still to do:** run `npm run build` and `npm run test` on a machine without the sandbox `spawn EPERM` restriction; build the admin UI for year management / "fork a new version" (backend routes + CLI exist); decide how to handle editing a *shared* row (it intentionally affects every year mapped to it).


# downloaded protections trackers offline protections  
  - i neeed to develop the protections layers for not coping download and create app based on the offline content downloaded no sniff and scrapp the app
  - not allowed to donwload more than one unit in one week 
  - create solution without effect the preformence like encriptkey or similar to this 

  **Status [in-progress — code implemented, infra pending]**: anti-scraping + encrypted offline units implemented in-repo behind `CONTENT_SIGNING_MODE` (off by default). Includes server-side signed URLs, device-bound content keys (ECDH P-256 + AES-GCM), weekly 1-unit download quota (`unit_download_licenses` + `content_download_quota` RPC), access audit, rate limiting on public content endpoints, iframe content JWT, and encrypted-at-rest offline downloads. Remaining: Cloudflare R2 privatisation + Worker token enforcement (infra), and offline playback renderer wiring. See `docs/plans/content-protection-and-offline-units-plan.md`. 


# for tutoring and teacherlist and booking and session management problems
  - [x] **DONE**: when i select the teacher in table which is real in db on open is not show teacher name and data (Resolved prefix, slug, and UUID lookup so clicking teacher cards opens their authentic Supabase profile without fallback degradation).
  - [x] **DONE**: instead of the dummy data for teacher you can convert to dynamic data and restore form database (Migrated `teacher_profiles` table with promotion fields, linked with `profiles` table, and hydrated live data dynamically). 
  - enhence ui and dashboard of the studnet and parent and teacher to accomodate the new features 
  - in student and parent you need to show list of the my booking status, 
  - need to develop the teacher portal to deal tutoring and booking and payment 
  - need to review this system to make it workflow ui ux.
  - [x] **DONE**: some issue on render on the phone on render the quiz and studio plan pages  the is hide some funcitons and buttons under the botton bar in footer for so on small screen like phone when the tab in footer should be test as ui , also on render the exam is the same problems this need to be solve in urgent. (Portaled modals with z-[9999] directly to document.body, added pb-28 and safe-area-bottom padding across QuizExamStudioTab, LessonPlannerTab, and CourseRangeSelector so bottom navigation footer bar never covers action buttons). 
  - the teacher profile responsive and clean 
  - update the marketting with documents for teacher tutoring and teacher portal details 
  - manage the notification between the studnet and teacher in prefect way 

# privacy policy create and enhence from legal and add to auth for user to approve the agremment
- [x] **DONE**: Full 5-section legal charter created (`privacyPolicyContent.ts`), centralized activity copyright registry (`copyrightManager.ts`), standalone routes `/copyright`, `/privacy`, `/terms`, interactive modal (`CopyrightPolicyModal.tsx`), and mandatory consent checkbox with audit timestamp on signup in `AuthPage.tsx`.
- [x] **DONE**: MoE Yemen textbook copyright banner on PDF extracted pages (`PrintedPagesViewer.tsx`), platform logo watermark and accreditation footer strip on all A4 printables (`PrintableLessonPlan`, `PrintableQuizPaper`, `PrintableClassRoster`, `PrintableStudentCards`, `PrintableMoeInspectionReport`).

# the student less than grade 7 should be created only by parents 
- [x] **DONE**: Child protection guardrail for Grades 1–6 implemented in `AuthPage.tsx` with warning banner and blocking direct registration for `< Grade 7` unless registered under parental supervision. 









# i need to associalte the user wtih devices to make security check to ensure that user is not work from two devices , 

# i need to create user for supervisor which request the the modification for activiity or lesson this allow to authority to ask for review and modify the the content this , create announcement , 
## create vedios list  of educational channal which can run make it under construction which is similar to youtube vedio 

# smart filter based on the context should consider in the teacher and student , list of the courses and also list of the lesson should be aware of the context0 [sovled]


# improve the control for superadmin: controler access panal which grant permission to course related and users roles , for subscription, and hide or lock feature so i need to make comperhansive the control panal with control everything first do by backend when is doing greate in backend i need to make work in the frontend, reconstruct the database amd make the code cleaner 

# 