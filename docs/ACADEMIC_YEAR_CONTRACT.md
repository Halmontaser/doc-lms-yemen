# Academic-Year Versioning — Frozen Integration Contract

> **Status: FROZEN.** This is the interface every workstream codes against.
> Do not change a signature here without updating all three consumers
> (`server.ts`, `api/index.ts`, `src/`).

## 1. Model in one paragraph

Unchanged courses are **not** duplicated: one `courses` row (plus its `modules`/`lessons`)
is mapped to several years through `course_year_map`. A course that actually changed gets a
**forked** course row (status `draft`) for that year only, flagged `is_fork = true`.
`academic_years.is_active` marks the year students see. `courses.academic_year` is the
**origin** year of a row and must **never** be used as a filter — use `course_year_map`.

## 2. Database objects

| Object | Purpose |
|---|---|
| `academic_years(id INT PK, label_ar, is_active, is_archived, status, sort_order)` | year registry; exactly one `is_active` |
| `course_year_map(year_id, course_id, course_slug, is_current, is_fork, forked_from, status)` | which course row serves which year; unique current row per `(year, slug)` |
| `courses.academic_year` / `modules.academic_year` / `lessons.academic_year` | origin year (auto-derived on insert) |
| `user_progress.academic_year`, `enrollments.academic_year`, `user_course_gamification.academic_year`, `learning_events.academic_year` | per-year progress (**fresh each year**) |
| `public.active_academic_year()` | active year id |
| `public.resolve_course_for_year(slug, year)` | → `(course_id, year_id, is_fork, resolved_from)` |
| `public.course_versions(slug)` | all versions of a logical course, latest first |
| `public.create_academic_year(year, label?, starts?, ends?)` | upsert a year |
| `public.activate_academic_year(year)` | make a year active (demotes the previous) |
| `public.map_course_to_year(slug, year, course_id?)` | reuse a course row in a year (no copy) |
| `public.rollover_academic_year(from, to, only_slugs?, activate?)` | seed a year by reuse; returns mapping count |
| `public.fork_course_for_year(slug, year, version?, future_years?, created_by?)` | copy course→units→lessons→activities/quizzes; returns new course id |

## 3. HTTP contract

### 3.1 Request inputs (all course endpoints)

- `?year=2027` (**preferred**), or `?academic_year=2027`, or header `x-academic-year: 2027`
- Absent → resolve the **active** year.
- Invalid / out of range `1900..2999` → treated as absent.
- **Fail-open:** if `academic_years` does not exist (migration not applied) every endpoint
  must behave exactly as before versioning. Never throw because of year resolution.

### 3.2 `GET /api/course-v2/:slug/structure` (modified)

Existing shape is preserved; these fields are **added**:

```jsonc
{
  "success": true,
  "course": { /* as before */ },
  "academic_year": 2026,      // NEW — year actually served
  "year_explicit": false,     // NEW — true when the caller pinned ?year=
  "sub_courses": [ /* as before */ ],
  "units": [ /* as before */ ],
  "raw_subcourses": [ /* as before; each entry now also carries academic_year */ ]
}
```

Filtering rule: `raw_subcourses` must only contain courses that
`course_year_map` marks current for `academic_year` (plus the requested course itself).
When `course_year_map` is empty/absent, no filtering happens (legacy behaviour).

### 3.3 `GET /api/course-v2/lessons/:id` (modified)

Existing shape preserved; **added** inside `lesson`:

```jsonc
{
  "academic_year": 2026,   // NEW — the lesson's origin year (null when untagged)
  "year_to_serve": 2026    // NEW — academic_year, else the requested year
}
```

A lesson id belongs to exactly one year. An id from an archived year is still served
(ids are unambiguous); it is never 404'd for a year mismatch.

### 3.4 New endpoints

| Method | Path | Body / Query | Response |
|---|---|---|---|
| `GET` | `/api/academic-years` | — | `{ success, active_year, years: [{id,label_ar,is_active,is_archived,status,...}] }` (latest first) |
| `GET` | `/api/course-v2/:slug/years` | — | `{ success, slug, versions: [{year_id,label_ar,is_active,course_id,course_title,is_fork,units_count,lessons_count}], source }` |
| `POST` | `/api/academic-years` | `{year, label_ar?, starts_on?, ends_on?}` | `{ success, year }` |
| `POST` | `/api/academic-years/:year/activate` | — | `{ success, active_year }` |
| `POST` | `/api/academic-years/rollover` | `{from, to, only_slugs?, activate?}` | `{ success, from, to, mapped_courses }` |
| `POST` | `/api/course-v2/:slug/fork` | `{year, version?, future_years?}` | `{ success, slug, year, new_course_id, status:'draft' }` |

All `POST`s require `authenticateUser`. Missing versioning tables → `500` with a clear
message is acceptable for the **write** endpoints (they are new); reads must fail open.

## 4. Client contract

### 4.1 `src/lib/academicYear.ts` (exists — do not duplicate)

```ts
DEFAULT_ACADEMIC_YEAR: number                  // 2026
parseYearParam(req): number | null
isYearExplicit(req): boolean
resolveAcademicYear(req, supabase?, fallback?): Promise<number>
resolveYearContext(req, supabase?): Promise<{year: number, explicit: boolean}>
invalidateActiveYearCache(): void
resolveCourseForYear(supabase, slug, year, select?): Promise<{course, source} | null>
listCoursesForYear(supabase, year, select?): Promise<{courses, source}>
listAvailableYears(supabase): Promise<any[]>
listCourseVersions(supabase, slug): Promise<any[]>
```

Both `server.ts` and `api/index.ts` import from `./src/lib/academicYear` /
`../src/lib/academicYear` respectively. **One implementation, no copies.**

### 4.2 `AppContext` additions

```ts
activeAcademicYear: number;                    // currently selected year
setActiveAcademicYear: (year: number) => void; // persists to localStorage
availableYears: Array<{ id: number; label_ar: string; is_active: boolean }>;
isArchiveView: boolean;                        // selected year !== the active year
refreshAcademicYears: () => Promise<void>;
```
`localStorage` key: `activeAcademicYear`.

### 4.3 Cache keys — **mandatory**

Every persistent-cache key that stores course structure or lesson data **must** include
the academic year, otherwise a version from one year can be served in another.
Key format: `` `${year}:${slug}` `` and `` `${year}:${lessonId}` `` respectively.

Affected: `src/lib/courseStorageCache.ts`, `courseApi.lessonCache` (`src/services/courseApi.ts`).

### 4.4 `src/services/courseApi.ts` signatures

```ts
fetchCourseStructure(courseSlug: string, academicYear?: number): Promise<CourseStructureData>
fetchLessonData(lessonId: string, context?, academicYear?: number): Promise<LessonActivityData>
preloadLessonData(lessonId: string, context?, academicYear?: number): void
clearLessonCache(academicYear?: number): void   // omit = clear all
```
`CourseStructureData` gains `academic_year?: number`.

## 5. Acceptance criteria

1. With the migration **not** applied, every endpoint and screen behaves exactly as before.
2. `GET /api/course-v2/math10p1/structure` (no `?year`) returns the active year's tree and `academic_year`.
3. `?year=<past>` returns that year's tree; unchanged courses resolve to the **same** `course.id` row.
4. A forked course has a different `course.id`, its own lesson ids, and shares **no** lesson row with the source year.
5. Editing a shared course row affects every year it is mapped to — the app must therefore
   warn/refuse on direct edits of a shared row and offer "fork a new version".
6. Adding a year never modifies existing years' rows (no UPDATE/DELETE on prior-year content).
7. `npm run lint` (tsc) introduces **no new** errors beyond the pre-existing
   `CourseListV2.tsx` / `Dashboard.tsx` ones.
