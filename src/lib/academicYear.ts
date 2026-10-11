/**
 * Academic-Year resolution helpers (shared by the dev server and the serverless API).
 *
 * CONTRACT
 *   • The active year is stored in `academic_years.is_active` (exactly one row).
 *   • Requests may override it with `?year=2027` or the `x-academic-year` header.
 *   • Every helper FAILS OPEN: if the versioning migration has not been applied
 *     yet, or the lookup fails, we return the fallback year and the app behaves
 *     exactly as it did before versioning existed. Nothing is ever hard-broken by
 *     a missing table.
 *
 * NOTE: `courses.academic_year` is the ORIGIN year of a row. The set of years a
 * course actually serves lives in `course_year_map`. Do not use
 * `courses.academic_year` for filtering — use the map / the helpers here.
 */

/** Year used before any `academic_years` row exists. */
export const DEFAULT_ACADEMIC_YEAR = 2026;

/** How long a resolved "active year" is cached, in ms. */
const ACTIVE_YEAR_TTL_MS = 60_000;

let _activeYearCache: { value: number; at: number } | null = null;

/**
 * Extract an explicitly requested year from a request, if any.
 * Accepts `?year=2027`, `?academic_year=2027`, or the `x-academic-year` header.
 * Returns `null` when the caller did not ask for a specific year.
 */
export function parseYearParam(req: any): number | null {
  const raw =
    req?.query?.year ??
    req?.query?.academic_year ??
    req?.query?.year_id ??
    req?.headers?.['x-academic-year'];

  if (raw === undefined || raw === null || raw === '') return null;
  const n = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n) || n < 1900 || n > 2999) return null;
  return n;
}

/** Truthy when the caller explicitly pinned a year (i.e. browsing an archive). */
export function isYearExplicit(req: any): boolean {
  return parseYearParam(req) !== null;
}

/**
 * Resolve the year to serve for this request.
 *
 * @param req     express request (may be undefined)
 * @param supabase admin client. When omitted, only the fallback is used.
 */
export async function resolveAcademicYear(
  req: any,
  supabase?: any,
  fallback: number = DEFAULT_ACADEMIC_YEAR
): Promise<number> {
  const explicit = parseYearParam(req);
  if (explicit !== null) return explicit;

  // Cache the active-year lookup — it changes at most once a year.
  const now = Date.now();
  if (_activeYearCache && now - _activeYearCache.at < ACTIVE_YEAR_TTL_MS) {
    return _activeYearCache.value;
  }

  if (!supabase) return fallback;

  try {
    const { data, error } = await supabase
      .from('academic_years')
      .select('id')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (!error && data?.id) {
      const value = Number(data.id);
      _activeYearCache = { value, at: now };
      return value;
    }

    // No active row flagged — fall back to the newest year available.
    const { data: latest } = await supabase
      .from('academic_years')
      .select('id')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latest?.id) {
      const value = Number(latest.id);
      _activeYearCache = { value, at: now };
      return value;
    }
  } catch {
    // Table missing / network issue → pre-versioning behaviour.
  }

  return fallback;
}

/** Force the next `resolveAcademicYear` to re-read the DB (after activating a year). */
export function invalidateActiveYearCache(): void {
  _activeYearCache = null;
}

/**
 * Return the year to serve plus whether it was explicitly requested.
 * Convenience wrapper used by route handlers.
 */
export async function resolveYearContext(
  req: any,
  supabase?: any
): Promise<{ year: number; explicit: boolean }> {
  const explicit = isYearExplicit(req);
  const year = await resolveAcademicYear(req, supabase);
  return { year, explicit };
}

/**
 * Resolve a course slug to the course row that serves `year`.
 *
 * Mirrors the SQL function `public.resolve_course_for_year`:
 *   1. `course_year_map` current row for (year, slug)
 *   2. fallback: a `courses` row with that slug (legacy / un-backfilled)
 *
 * Returns `null` when nothing matches.
 */
export async function resolveCourseForYear(
  supabase: any,
  slug: string,
  year: number,
  select = 'id, title, subject, slug, is_global, img_url, metadata, academic_year'
): Promise<{ course: any; source: 'course_year_map' | 'legacy_slug' } | null> {
  if (!slug) return null;

  // 1. Explicit mapping for this year.
  //    NOTE: deliberately TWO queries rather than one embedded select.
  //    `course_year_map` has TWO foreign keys to `courses` (`course_id` and
  //    `forked_from`), so a PostgREST `courses!inner(...)` embed is ambiguous and
  //    fails — silently degrading every lookup to the legacy fallback.
  try {
    const { data: mapRow, error } = await supabase
      .from('course_year_map')
      .select('course_id, is_fork')
      .eq('year_id', year)
      .eq('course_slug', slug)
      .eq('is_current', true)
      .neq('status', 'withdrawn')
      .limit(1)
      .maybeSingle();

    if (!error && mapRow?.course_id) {
      const { data: course } = await supabase
        .from('courses')
        .select(select)
        .eq('id', mapRow.course_id)
        .limit(1)
        .maybeSingle();

      if (course) return { course, source: 'course_year_map' };
    }
  } catch {
    // Table missing (pre-migration) → fall through.
  }

  // 2. Legacy fallback: any row with this slug.
  try {
    const { data: course } = await supabase
      .from('courses')
      .select(select)
      .eq('slug', slug)
      .order('academic_year', { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();

    if (course) return { course, source: 'legacy_slug' };
  } catch {
    /* ignore */
  }

  return null;
}

/**
 * All course rows serving `year` (used to aggregate a master course's children).
 * Falls back to an empty list when the map is unavailable.
 */
export async function listCoursesForYear(
  supabase: any,
  year: number,
  select = 'id, title, subject, slug, is_global, img_url, metadata'
): Promise<{ courses: any[]; source: 'course_year_map' | 'legacy' }> {
  try {
    // Two-step for the same FK-ambiguity reason as resolveCourseForYear.
    const { data: rows, error } = await supabase
      .from('course_year_map')
      .select('course_id')
      .eq('year_id', year)
      .eq('is_current', true)
      .neq('status', 'withdrawn');

    if (!error && Array.isArray(rows) && rows.length > 0) {
      const ids = rows.map((r: any) => r.course_id).filter(Boolean);
      const { data: courses } = await supabase
        .from('courses')
        .select(select)
        .in('id', ids);
      if (Array.isArray(courses) && courses.length > 0) {
        return { courses, source: 'course_year_map' };
      }
    }
  } catch {
    /* fall through */
  }
  return { courses: [], source: 'legacy' };
}

/**
 * Years available for the version switcher (latest first).
 * Returns `[]` when the versioning tables are absent.
 */
export async function listAvailableYears(supabase: any): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .from('academic_years')
      .select('id, label_ar, is_active, is_archived, status, starts_on, ends_on')
      .order('id', { ascending: false });
    if (!error && Array.isArray(data)) return data;
  } catch {
    /* ignore */
  }
  return [];
}

/** Course versions across years for the switcher. */
export async function listCourseVersions(supabase: any, slug: string): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .rpc('course_versions', { p_slug: slug });
    if (!error && Array.isArray(data)) return data;
  } catch {
    /* ignore */
  }
  return [];
}
