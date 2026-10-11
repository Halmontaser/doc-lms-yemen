-- ═══════════════════════════════════════════════════════════════════════════════
-- Migration: Academic-Year Versioning for Course Structure & Material
-- Date: 2026-10-08
--
-- Goal (issues.md):
--   "make the course structure and material support versions based on years so the
--    teacher and course should be attached to years and latest version will be the active"
--
-- Model: HYBRID REUSE  (decided by product owner)
--   • Unchanged courses are NOT duplicated. A single `courses` row (its modules and
--     lessons) is mapped to 2+ academic years through `course_year_map`.
--   • Only courses that actually changed get a NEW version row for the target year.
--   • A year's "active" structure = the set of `course_year_map` rows flagged
--     `is_current = true` for that year.
--
-- Consequences:
--   • Editing a shared (unchanged) course row affects every year it is mapped to.
--     That is the intended meaning of "unchanged"; the app must therefore refuse
--     direct edits on a shared row and offer "fork a new version" instead.
--   • `courses.academic_year` = ORIGIN year (where the row was created). It is NOT
--     the list of years the course serves — that is `course_year_map`.
--
-- Idempotent: safe to re-run.  Does NOT delete or rewrite any existing content.
-- ═══════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Academic years registry
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS academic_years (
  id          INTEGER PRIMARY KEY,                       -- 2026, 2027, 2028 ...
  label_ar    TEXT NOT NULL,                             -- 'العام الدراسي ٢٠٢٦'
  starts_on   DATE,
  ends_on     DATE,
  is_active   BOOLEAN NOT NULL DEFAULT FALSE,            -- exactly one TRUE
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,            -- frozen: read-only
  status      TEXT NOT NULL DEFAULT 'draft'
              CHECK (status IN ('draft', 'active', 'archived')),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  note        TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Exactly one active year at any moment.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_academic_year_active
  ON academic_years ((is_active)) WHERE is_active;

CREATE INDEX IF NOT EXISTS idx_academic_years_sort ON academic_years (sort_order DESC);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Origin-year column on the content tree
--    Kept NULLable so the migration never breaks INSERTs that do not know the
--    year yet; application code + backfill populate it. A trigger defaults it to
--    the active year when omitted.
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE courses ADD COLUMN IF NOT EXISTS academic_year INTEGER;
ALTER TABLE modules ADD COLUMN IF NOT EXISTS academic_year INTEGER;
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS academic_year INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_academic_year_fkey') THEN
    ALTER TABLE courses
      ADD CONSTRAINT courses_academic_year_fkey
      FOREIGN KEY (academic_year) REFERENCES academic_years(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'modules_academic_year_fkey') THEN
    ALTER TABLE modules
      ADD CONSTRAINT modules_academic_year_fkey
      FOREIGN KEY (academic_year) REFERENCES academic_years(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lessons_academic_year_fkey') THEN
    ALTER TABLE lessons
      ADD CONSTRAINT lessons_academic_year_fkey
      FOREIGN KEY (academic_year) REFERENCES academic_years(id) ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_courses_academic_year ON courses (academic_year);
CREATE INDEX IF NOT EXISTS idx_modules_academic_year ON modules (academic_year);
CREATE INDEX IF NOT EXISTS idx_lessons_academic_year ON lessons (academic_year);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Slug uniqueness → scoped per year
--    The logical course identity is (slug, academic_year): the SAME slug recurs
--    in later years only when a course was forked. Unchanged (shared) courses keep
--    exactly one row, so they never collide.
--    Existing single-column unique constraints must be replaced.
-- ─────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  c record;
BEGIN
  -- Drop any single-column unique constraint/index on slug for these tables.
  FOR c IN
    SELECT conrelid::regclass AS tbl, conname
    FROM pg_constraint
    WHERE contype = 'u'
      AND conrelid::regclass::text IN ('courses', 'modules', 'lessons')
      AND pg_get_constraintdef(oid) ILIKE '%(slug)%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', c.tbl, c.conname);
    RAISE NOTICE 'dropped unique constraint %.%', c.tbl, c.conname;
  END LOOP;

  FOR c IN
    SELECT indexrelid::regclass AS idx, indrelid::regclass AS tbl
    FROM pg_index
    WHERE indrelid::regclass::text IN ('courses', 'modules', 'lessons')
      AND indisunique
      AND NOT indisprimary
      AND pg_get_indexdef(indexrelid) ILIKE '%(slug)%'
      AND pg_get_indexdef(indexrelid) NOT ILIKE '%academic_year%'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS %s', c.idx);
    RAISE NOTICE 'dropped unique index % on %', c.idx, c.tbl;
  END LOOP;
END $$;

-- Composite uniqueness keyed on (slug, academic_year).
-- NULL academic_year rows do not collide in Postgres, which is deliberate:
-- legacy/un-backfilled rows stay insertable until the backfill runs.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_courses_slug_year   ON courses (slug, academic_year);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_modules_slug_year   ON modules (slug, academic_year);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_lessons_slug_year   ON lessons (slug, academic_year);

-- Non-unique lookups by slug alone (the common resolution path).
CREATE INDEX IF NOT EXISTS idx_courses_slug      ON courses (slug);
CREATE INDEX IF NOT EXISTS idx_modules_slug      ON modules (slug);
CREATE INDEX IF NOT EXISTS idx_lessons_slug      ON lessons (slug);

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Course ↔ Year mapping  (the heart of the hybrid model)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS course_year_map (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  year_id     INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  course_id   UUID    NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  is_current  BOOLEAN NOT NULL DEFAULT TRUE,   -- the row served for this year
  is_fork     BOOLEAN NOT NULL DEFAULT FALSE,  -- TRUE when this year got a new version
  forked_from UUID REFERENCES courses(id) ON DELETE SET NULL,
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'draft', 'withdrawn')),
  note        TEXT,
  created_by  UUID,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT course_year_map_unique UNIQUE (year_id, course_id)
);

-- At most ONE current course row per (year, slug).
-- Requires a denormalised slug so the constraint can see through the FK.
ALTER TABLE course_year_map ADD COLUMN IF NOT EXISTS course_slug TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_course_year_map_current
  ON course_year_map (year_id, course_slug) WHERE is_current;

CREATE INDEX IF NOT EXISTS idx_course_year_map_year    ON course_year_map (year_id);
CREATE INDEX IF NOT EXISTS idx_course_year_map_course  ON course_year_map (course_id);
CREATE INDEX IF NOT EXISTS idx_course_year_map_slug    ON course_year_map (course_slug);

-- Keep course_slug in sync with the referenced course.
CREATE OR REPLACE FUNCTION public.sync_course_year_map_slug()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.course_slug IS NULL OR NEW.course_slug = ''
     OR NOT EXISTS (SELECT 1 FROM courses c WHERE c.id = NEW.course_id AND c.slug = NEW.course_slug) THEN
    SELECT c.slug INTO NEW.course_slug FROM courses c WHERE c.id = NEW.course_id;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_course_year_map_slug') THEN
    CREATE TRIGGER trg_course_year_map_slug
      BEFORE INSERT OR UPDATE ON course_year_map
      FOR EACH ROW EXECUTE FUNCTION public.sync_course_year_map_slug();
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Derive modules/lessons academic_year from their parent (guards against
--    orphaned or contradictory rows).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.default_academic_year()
RETURNS INTEGER AS $$
DECLARE v INTEGER;
BEGIN
  SELECT id INTO v FROM academic_years WHERE is_active LIMIT 1;
  RETURN v;   -- NULL when no active year exists yet (pre-backfill)
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION public.derive_academic_year()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_TABLE_NAME = 'courses' THEN
    IF NEW.academic_year IS NULL THEN NEW.academic_year := public.default_academic_year(); END IF;
  ELSIF TG_TABLE_NAME = 'modules' THEN
    IF NEW.academic_year IS NULL THEN
      SELECT COALESCE(c.academic_year, public.default_academic_year())
        INTO NEW.academic_year FROM courses c WHERE c.id = NEW.course_id;
    END IF;
  ELSIF TG_TABLE_NAME = 'lessons' THEN
    IF NEW.academic_year IS NULL THEN
      SELECT COALESCE(m.academic_year, public.default_academic_year())
        INTO NEW.academic_year FROM modules m WHERE m.id = NEW.module_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_courses_derive_year') THEN
    CREATE TRIGGER trg_courses_derive_year
      BEFORE INSERT ON courses FOR EACH ROW EXECUTE FUNCTION public.derive_academic_year();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_modules_derive_year') THEN
    CREATE TRIGGER trg_modules_derive_year
      BEFORE INSERT ON modules FOR EACH ROW EXECUTE FUNCTION public.derive_academic_year();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_lessons_derive_year') THEN
    CREATE TRIGGER trg_lessons_derive_year
      BEFORE INSERT ON lessons FOR EACH ROW EXECUTE FUNCTION public.derive_academic_year();
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Progress / enrollment / gamification become year-scoped
--    (Product decision: progress is FRESH each year.)
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE user_progress             ADD COLUMN IF NOT EXISTS academic_year INTEGER;
ALTER TABLE enrollments               ADD COLUMN IF NOT EXISTS academic_year INTEGER;
ALTER TABLE user_course_gamification  ADD COLUMN IF NOT EXISTS academic_year INTEGER;
ALTER TABLE learning_events           ADD COLUMN IF NOT EXISTS academic_year INTEGER;

CREATE INDEX IF NOT EXISTS idx_user_progress_year     ON user_progress (academic_year);
CREATE INDEX IF NOT EXISTS idx_enrollments_year       ON enrollments (academic_year);
CREATE INDEX IF NOT EXISTS idx_ucg_year               ON user_course_gamification (academic_year);

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. RLS
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE academic_years  ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_year_map ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'academic_years' AND policyname = 'academic_years_public_read') THEN
    CREATE POLICY academic_years_public_read ON academic_years FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'academic_years' AND policyname = 'academic_years_admin_write') THEN
    CREATE POLICY academic_years_admin_write ON academic_years FOR ALL USING (
      EXISTS (SELECT 1 FROM memberships WHERE user_id = auth.uid()
              AND role IN ('super_admin', 'school_admin'))
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'course_year_map' AND policyname = 'course_year_map_public_read') THEN
    CREATE POLICY course_year_map_public_read ON course_year_map FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'course_year_map' AND policyname = 'course_year_map_admin_write') THEN
    CREATE POLICY course_year_map_admin_write ON course_year_map FOR ALL USING (
      EXISTS (SELECT 1 FROM memberships WHERE user_id = auth.uid()
              AND role IN ('super_admin', 'school_admin', 'teacher'))
    );
  END IF;
END $$;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 8. Resolution helpers
-- ═══════════════════════════════════════════════════════════════════════════════

-- The active year id (latest activated year; falls back to MAX(id)).
CREATE OR REPLACE FUNCTION public.active_academic_year()
RETURNS INTEGER AS $$
DECLARE v INTEGER;
BEGIN
  SELECT id INTO v FROM academic_years WHERE is_active LIMIT 1;
  IF v IS NULL THEN SELECT MAX(id) INTO v FROM academic_years; END IF;
  RETURN v;
END;
$$ LANGUAGE plpgsql STABLE;

-- Resolve a course slug to the course row to serve for a given year.
-- Falls back to: any row with that slug → NULL.
CREATE OR REPLACE FUNCTION public.resolve_course_for_year(
  p_slug TEXT,
  p_year INTEGER DEFAULT NULL
) RETURNS TABLE (course_id UUID, year_id INTEGER, is_fork BOOLEAN, resolved_from TEXT) AS $$
DECLARE v_year INTEGER := COALESCE(p_year, public.active_academic_year());
BEGIN
  RETURN QUERY
    SELECT m.course_id, m.year_id, m.is_fork, 'course_year_map'::TEXT
    FROM course_year_map m
    WHERE m.year_id = v_year
      AND m.course_slug = p_slug
      AND m.is_current
      AND m.status <> 'withdrawn'
    LIMIT 1;

  IF FOUND THEN RETURN; END IF;

  -- Fallback: no mapping yet (pre-backfill / brand-new year) → unique slug row.
  RETURN QUERY
    SELECT c.id, COALESCE(c.academic_year, v_year), FALSE, 'legacy_slug'::TEXT
    FROM courses c
    WHERE c.slug = p_slug
    ORDER BY c.academic_year DESC NULLS LAST, c.created_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE;

-- All versions of a logical course across years (for the version switcher).
CREATE OR REPLACE FUNCTION public.course_versions(p_slug TEXT)
RETURNS TABLE (
  year_id INTEGER, label_ar TEXT, is_active BOOLEAN, is_archived BOOLEAN,
  course_id UUID, course_title TEXT, is_fork BOOLEAN, map_status TEXT,
  units_count BIGINT, lessons_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT y.id, y.label_ar, y.is_active, y.is_archived,
         c.id, c.title, m.is_fork, m.status,
         (SELECT COUNT(*) FROM modules mo WHERE mo.course_id = c.id),
         (SELECT COUNT(*) FROM lessons l JOIN modules mo2 ON l.module_id = mo2.id WHERE mo2.course_id = c.id)
  FROM course_year_map m
  JOIN academic_years y ON y.id = m.year_id
  JOIN courses c       ON c.id = m.course_id
  WHERE m.course_slug = p_slug AND m.is_current
  ORDER BY y.sort_order DESC, y.id DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 9. Year administration
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.create_academic_year(
  p_year INTEGER,
  p_label_ar TEXT DEFAULT NULL,
  p_starts_on DATE DEFAULT NULL,
  p_ends_on DATE DEFAULT NULL
) RETURNS INTEGER AS $$
BEGIN
  INSERT INTO academic_years (id, label_ar, starts_on, ends_on, sort_order)
  VALUES (p_year,
          COALESCE(p_label_ar, 'العام الدراسي ' || p_year),
          p_starts_on, p_ends_on, p_year)
  ON CONFLICT (id) DO UPDATE
    SET label_ar = COALESCE(EXCLUDED.label_ar, academic_years.label_ar),
        starts_on = COALESCE(EXCLUDED.starts_on, academic_years.starts_on),
        ends_on   = COALESCE(EXCLUDED.ends_on,   academic_years.ends_on),
        updated_at = NOW();
  RETURN p_year;
END;
$$ LANGUAGE plpgsql;

-- Activate a year. Latest year wins by default; this makes it explicit.
CREATE OR REPLACE FUNCTION public.activate_academic_year(p_year INTEGER)
RETURNS INTEGER AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM academic_years WHERE id = p_year) THEN
    RAISE EXCEPTION 'academic year % does not exist', p_year;
  END IF;
  -- Demote the previous active year (also satisfies the partial unique index).
  UPDATE academic_years
     SET is_active = FALSE,
         status = CASE WHEN status = 'active' THEN 'archived' ELSE status END,
         is_archived = CASE WHEN status = 'active' THEN TRUE ELSE is_archived END,
         updated_at = NOW()
   WHERE is_active AND id <> p_year;

  UPDATE academic_years
     SET is_active = TRUE, is_archived = FALSE, status = 'active', updated_at = NOW()
   WHERE id = p_year;

  RETURN p_year;
END;
$$ LANGUAGE plpgsql;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 10. Rollover: seed a new year
--     Unchanged courses are REUSED (mapped to their current row, no copy).
--     Nothing is duplicated here — forks are created explicitly per course.
-- ═══════════════════════════════════════════════════════════════════════════════

-- Map an existing course row into a target year without copying it.
-- Returns the course_id that now serves that year.
CREATE OR REPLACE FUNCTION public.map_course_to_year(
  p_slug   TEXT,
  p_year   INTEGER,
  p_source_course_id UUID DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  v_course_id UUID := p_source_course_id;
  v_slug TEXT;
BEGIN
  IF v_course_id IS NULL THEN
    SELECT course_id FROM public.resolve_course_for_year(p_slug, p_year) INTO v_course_id;
  END IF;
  IF v_course_id IS NULL THEN
    RAISE EXCEPTION 'no course row found for slug %', p_slug;
  END IF;

  SELECT slug INTO v_slug FROM courses WHERE id = v_course_id;

  INSERT INTO course_year_map (year_id, course_id, course_slug, is_current, is_fork, status)
  VALUES (p_year, v_course_id, v_slug, TRUE, FALSE, 'active')
  ON CONFLICT (year_id, course_id) DO UPDATE
    SET is_current = TRUE, updated_at = NOW();

  RETURN v_course_id;
END;
$$ LANGUAGE plpgsql;

-- Seed a whole new year by reusing the previous year's current mapping.
-- p_only_slugs: optional whitelist; NULL = every course in the source year.
-- Returns the number of course mappings created.
CREATE OR REPLACE FUNCTION public.rollover_academic_year(
  p_from_year INTEGER,
  p_to_year   INTEGER,
  p_only_slugs TEXT[] DEFAULT NULL,
  p_activate  BOOLEAN DEFAULT TRUE
) RETURNS INTEGER AS $$
DECLARE n INTEGER := 0; r record;
BEGIN
  PERFORM public.create_academic_year(p_to_year);

  FOR r IN
    SELECT m.course_id, m.course_slug
    FROM course_year_map m
    WHERE m.year_id = p_from_year
      AND m.is_current
      AND m.status <> 'withdrawn'
      AND (p_only_slugs IS NULL OR m.course_slug = ANY(p_only_slugs))
  LOOP
    INSERT INTO course_year_map (year_id, course_id, course_slug, is_current, is_fork, status)
    VALUES (p_to_year, r.course_id, r.course_slug, TRUE, FALSE, 'active')
    ON CONFLICT (year_id, course_id) DO NOTHING;
    n := n + 1;
  END LOOP;

  IF p_activate THEN
    PERFORM public.activate_academic_year(p_to_year);
  END IF;

  RETURN n;
END;
$$ LANGUAGE plpgsql;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 11. Fork a course into a new version for a target year
--     Copies course → modules → lessons → activities / quizzes / quiz_questions /
--     lesson_simulations / lesson_texts.
--
--     p_future_years: when TRUE, every later year that currently reuses the
--     source course is re-pointed to the new fork (a "real" curriculum change).
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.fork_course_for_year(
  p_slug         TEXT,
  p_target_year  INTEGER,
  p_new_version  TEXT DEFAULT NULL,     -- stored in courses.metadata.version
  p_future_years BOOLEAN DEFAULT FALSE,
  p_created_by   UUID DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  v_src        courses%ROWTYPE;
  v_new_id     UUID := gen_random_uuid();
  v_mod        record;
  v_new_mod_id UUID;
  v_les        record;
  v_new_les_id UUID;
  v_act        record;
  v_quiz       record;
  v_new_quiz_id UUID;
  v_suffix     TEXT := COALESCE(p_new_version, p_target_year::TEXT);
  v_has_lesson_sims BOOLEAN := FALSE;
BEGIN
  -- lesson_simulations uses (lesson_id, simulation_id); only copy when present.
  SELECT (to_regclass('public.lesson_simulations') IS NOT NULL
          AND EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema = 'public'
                        AND table_name = 'lesson_simulations'
                        AND column_name = 'simulation_id'))
    INTO v_has_lesson_sims;

  SELECT * INTO v_src
  FROM courses c
  WHERE c.id = (SELECT course_id FROM public.resolve_course_for_year(p_slug, p_target_year) LIMIT 1);

  IF v_src.id IS NULL THEN
    RAISE EXCEPTION 'source course not found for slug %', p_slug;
  END IF;

  -- A fork for the same year+slug must not already exist.
  IF EXISTS (SELECT 1 FROM course_year_map
             WHERE year_id = p_target_year AND course_slug = p_slug AND is_fork) THEN
    RAISE EXCEPTION 'a forked version of % already exists for year %', p_slug, p_target_year;
  END IF;

  -- 1. Copy the course row.
  INSERT INTO courses (
    id, tenant_id, title, description, is_global, prerequisites, img_url,
    slug, metadata, grade, subject, status, is_published, academic_year
  ) VALUES (
    v_new_id, v_src.tenant_id, v_src.title, v_src.description, v_src.is_global,
    v_src.prerequisites, v_src.img_url,
    -- Keep the same logical slug: (slug, academic_year) is unique.
    v_src.slug,
    COALESCE(v_src.metadata, '{}'::jsonb)
      || jsonb_build_object('version', v_suffix, 'forked_from', v_src.id, 'forked_at', NOW()),
    v_src.grade, v_src.subject,
    'draft',                    -- new versions start as drafts
    FALSE,
    p_target_year
  );

  -- 2. Copy units (modules) and lessons.
  FOR v_mod IN SELECT * FROM modules WHERE course_id = v_src.id ORDER BY order_index LOOP
    v_new_mod_id := gen_random_uuid();
    INSERT INTO modules (id, course_id, title, order_index, img_url, slug, metadata, sub_course_id, academic_year)
    VALUES (v_new_mod_id, v_new_id, v_mod.title, v_mod.order_index, v_mod.img_url,
            v_mod.slug, v_mod.metadata, v_mod.sub_course_id, p_target_year);

    FOR v_les IN SELECT * FROM lessons WHERE module_id = v_mod.id ORDER BY order_index LOOP
      v_new_les_id := gen_random_uuid();
      INSERT INTO lessons (id, module_id, title, order_index, img_url, slug, metadata, academic_year)
      VALUES (v_new_les_id, v_new_mod_id, v_les.title, v_les.order_index, v_les.img_url,
              v_les.slug, v_les.metadata, p_target_year);

      -- 2a. Activities attached to the lesson.
      FOR v_act IN
        SELECT * FROM activities WHERE parent_type = 'lesson' AND parent_id = v_les.id
      LOOP
        -- activities.id is UUID; generate a fresh one.
        INSERT INTO activities (id, type_id, title, data, parent_type, parent_id,
                                order_index, is_published, is_required,
                                xp_reward, time_estimate_minutes)
        VALUES (gen_random_uuid(), v_act.type_id, v_act.title, v_act.data, 'lesson',
                v_new_les_id, v_act.order_index, v_act.is_published, v_act.is_required,
                v_act.xp_reward, v_act.time_estimate_minutes);
      END LOOP;

      -- 2b. Quizzes + their questions.
      FOR v_quiz IN SELECT * FROM quizzes WHERE lesson_id = v_les.id LOOP
        v_new_quiz_id := gen_random_uuid();
        INSERT INTO quizzes (quiz_id, tenant_id, quiz_title, description, lesson_id,
                             passing_score, time_limit_seconds)
        VALUES (v_new_quiz_id, v_quiz.tenant_id, v_quiz.quiz_title, v_quiz.description,
                v_new_les_id, v_quiz.passing_score, v_quiz.time_limit_seconds);

        INSERT INTO quiz_questions (question_id, quiz_id, question_text, question_type,
                                    options, correct_answer, explanation, order_index, points)
        SELECT gen_random_uuid(), v_new_quiz_id, q.question_text, q.question_type,
               q.options, q.correct_answer, q.explanation, q.order_index, q.points
        FROM quiz_questions q WHERE q.quiz_id = v_quiz.quiz_id;
      END LOOP;

      -- 2c. Linked simulations (lesson_simulations is keyed by lesson_id + simulation_id).
      IF v_has_lesson_sims THEN
        INSERT INTO lesson_simulations (lesson_id, simulation_id, order_index)
        SELECT v_new_les_id, ls.simulation_id, ls.order_index
        FROM lesson_simulations ls
        WHERE ls.lesson_id = v_les.id;
      END IF;
    END LOOP;
  END LOOP;

  -- 3. Register the fork as the current version for the target year.
  --    The target year usually already has a CURRENT mapping (e.g. created by
  --    rollover_academic_year, pointing at the shared/reused course row). Only one
  --    current row per (year, slug) is allowed, so demote the existing one FIRST.
  --    It is kept (is_current = FALSE) so earlier years and the audit trail survive.
  UPDATE course_year_map
     SET is_current = FALSE, updated_at = NOW()
   WHERE year_id = p_target_year
     AND course_slug = v_src.slug
     AND is_current;

  INSERT INTO course_year_map (year_id, course_id, course_slug, is_current, is_fork,
                               forked_from, status, created_by)
  VALUES (p_target_year, v_new_id, v_src.slug, TRUE, TRUE, v_src.id, 'active', p_created_by)
  ON CONFLICT (year_id, course_id) DO UPDATE
    SET is_current = TRUE, is_fork = TRUE, updated_at = NOW();

  -- 4. Re-point later years that reused the source row.
  --    Guarded so a year that already has its own fork of this slug is never
  --    given a second current row (which would violate uniq_course_year_map_current).
  IF p_future_years THEN
    UPDATE course_year_map m
       SET course_id = v_new_id, is_fork = TRUE, forked_from = v_src.id, updated_at = NOW()
     WHERE m.course_slug = v_src.slug
       AND m.year_id > p_target_year
       AND m.course_id = v_src.id
       AND NOT EXISTS (
         SELECT 1 FROM course_year_map x
         WHERE x.year_id = m.year_id
           AND x.course_slug = v_src.slug
           AND x.is_current
           AND x.id <> m.id
       );
  END IF;

  RETURN v_new_id;
END;
$$ LANGUAGE plpgsql;

COMMIT;

-- ═══════════════════════════════════════════════════════════════════════════════
-- POST-MIGRATION (run separately, see scripts/backfill-academic-years.ts):
--   1. create_academic_year(2026, 'العام الدراسي 2026')
--   2. activate_academic_year(2026)
--   3. backfill courses/modules/lessons.academic_year = 2026
--   4. map every course into course_year_map(2026)
-- ═══════════════════════════════════════════════════════════════════════════════
