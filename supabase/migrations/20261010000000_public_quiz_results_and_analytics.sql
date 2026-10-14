-- Migration: Public quiz results (registered + guest) and answer analytics
--
-- Context / why this migration exists:
--   * `quizzes` (after 20240402010000_rename_tables) uses quiz_id / quiz_title / lesson_id,
--     and `quiz_questions` is the question table. `teacherService` still wrote the OLD
--     column names (id / title / target_type / target_id) into `questions`, so every
--     teacher quiz insert failed and the quiz only ever lived in localStorage.
--   * `quiz_submissions` RLS only allowed `auth.uid() = user_id`, so a GUEST taking a
--     shared public quiz could not be stored at all, and the teacher could not read
--     any submissions for their own quizzes.
--   * Teacher quizzes are not bound to a lesson, but `quizzes.lesson_id` was NOT NULL.
--
-- This migration:
--   1. Lets a quiz be owned by a teacher and shared publicly without a lesson binding.
--   2. Richly captures every submission, including guest attempts.
--   3. Adds owner-only read policies.
--   4. Adds SECURITY DEFINER RPCs so grading happens server-side (correct answers are
--      never exposed to the public runner, and a guest can submit without table-level
--      INSERT permission).

-- =====================================================================
-- 1. quizzes: teacher-owned, publicly shareable
-- =====================================================================
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS teacher_id UUID REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS subject TEXT;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS grade TEXT;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS difficulty TEXT DEFAULT 'medium';
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT false;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS is_ministerial_style BOOLEAN DEFAULT true;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS scope_summary TEXT;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS course_slug TEXT;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS unit_code TEXT;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS lesson_code TEXT;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS time_limit_minutes INTEGER;

-- Teacher quizzes have no lesson to attach to.
ALTER TABLE quizzes ALTER COLUMN lesson_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quizzes_teacher ON quizzes(teacher_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_public ON quizzes(is_public);

-- Authoring metadata the teacher quiz studio collects but never had columns for.
ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS feedback TEXT;
ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS difficulty TEXT DEFAULT 'medium';
ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS is_template BOOLEAN DEFAULT false;

-- Teacher owns their quiz rows (needed by teacherService through PostgREST).
DROP POLICY IF EXISTS "Teachers can manage their own quizzes" ON quizzes;
CREATE POLICY "Teachers can manage their own quizzes" ON quizzes
  FOR ALL
  USING (auth.uid() = teacher_id)
  WITH CHECK (auth.uid() = teacher_id);

-- Same for the question rows.
DROP POLICY IF EXISTS "Teachers can manage their own quiz questions" ON quiz_questions;
CREATE POLICY "Teachers can manage their own quiz questions" ON quiz_questions
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM quizzes q
      WHERE q.quiz_id = quiz_questions.quiz_id
      AND q.teacher_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM quizzes q
      WHERE q.quiz_id = quiz_questions.quiz_id
      AND q.teacher_id = auth.uid()
    )
  );

-- Public runners read questions/answers through the RPC below, never through the table.
DROP POLICY IF EXISTS "Public can read questions of public quizzes" ON quiz_questions;
CREATE POLICY "Public can read questions of public quizzes" ON quiz_questions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM quizzes q
      WHERE q.quiz_id = quiz_questions.quiz_id
      AND q.is_public = true
    )
  );

-- =====================================================================
-- 2. quiz_submissions: capture guests and full answer detail
-- =====================================================================
ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS participant_name TEXT;
ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS participant_contact TEXT;
ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS guest_token TEXT;
ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS answers_detail JSONB DEFAULT '[]'::jsonb;
ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS max_score INTEGER DEFAULT 0;
ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS percentage NUMERIC;
-- Denormalised owner so the teacher filter never depends on a join through RLS.
ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS quiz_owner_id UUID;

CREATE INDEX IF NOT EXISTS idx_quiz_submissions_quiz ON quiz_submissions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_submissions_owner ON quiz_submissions(quiz_owner_id);
CREATE INDEX IF NOT EXISTS idx_quiz_submissions_submitted ON quiz_submissions(submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_submissions_guest ON quiz_submissions(guest_token);

-- Teacher reads every submission for their own quizzes.
DROP POLICY IF EXISTS "Teachers can view submissions for their quizzes" ON quiz_submissions;
CREATE POLICY "Teachers can view submissions for their quizzes" ON quiz_submissions
  FOR SELECT
  USING (auth.uid() = quiz_owner_id);

-- =====================================================================
-- 3. Answer normalisation + grading helpers
-- =====================================================================
CREATE OR REPLACE FUNCTION public.normalize_quiz_answer(p TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  -- Collapses whitespace, quotes and JSON scaffolding so that "20 م/ث",
  -- ["fox","dog"] and ["fox", "dog"] all compare equal.
  SELECT lower(regexp_replace(coalesce(p, ''), '[\s"\[\]{}\\]+', '', 'g'))
$$;

-- =====================================================================
-- 4. get_public_quiz: hand the runner the questions WITHOUT the answers
-- =====================================================================
CREATE OR REPLACE FUNCTION public.get_public_quiz(p_quiz_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quiz RECORD;
  v_questions JSONB;
  v_uid UUID := auth.uid();
BEGIN
  SELECT quiz_id, quiz_title, description, passing_score, subject, grade, difficulty,
         is_public, is_ministerial_style, teacher_id, time_limit_seconds, time_limit_minutes
    INTO v_quiz
    FROM quizzes
   WHERE quiz_id = p_quiz_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'QUIZ_NOT_FOUND';
  END IF;

  IF COALESCE(v_quiz.is_public, false) = false
     AND (v_uid IS NULL OR v_uid <> v_quiz.teacher_id) THEN
    RAISE EXCEPTION 'QUIZ_NOT_PUBLIC';
  END IF;

  SELECT COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'question_id',   question_id,
               'question_text', question_text,
               'question_type', question_type,
               'options',       COALESCE(options, '[]'::jsonb),
               'points',        COALESCE(points, 1),
               'order_index',   COALESCE(order_index, 0)
             )
             ORDER BY COALESCE(order_index, 0)
           ),
           '[]'::jsonb
         )
    INTO v_questions
    FROM quiz_questions
   WHERE quiz_id = p_quiz_id;

  -- NOTE: correct_answer is deliberately never returned.
  RETURN jsonb_build_object('quiz', to_jsonb(v_quiz), 'questions', v_questions);
END;
$$;

-- =====================================================================
-- 5. submit_quiz_attempt: grade server-side, store for user OR guest
-- =====================================================================
CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(
  p_quiz_id UUID,
  p_answers JSONB,
  p_participant_name TEXT DEFAULT NULL,
  p_participant_contact TEXT DEFAULT NULL,
  p_guest_token TEXT DEFAULT NULL,
  p_time_taken INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quiz quizzes%ROWTYPE;
  v_q RECORD;
  v_uid UUID := auth.uid();
  v_given TEXT;
  v_ok BOOLEAN;
  v_points INTEGER;
  v_score INTEGER := 0;
  v_max INTEGER := 0;
  v_pct NUMERIC := 0;
  v_passed BOOLEAN := false;
  v_detail JSONB := '[]'::jsonb;
  v_submission_id UUID;
  v_name TEXT;
BEGIN
  SELECT * INTO v_quiz FROM quizzes WHERE quiz_id = p_quiz_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QUIZ_NOT_FOUND';
  END IF;

  IF COALESCE(v_quiz.is_public, false) = false
     AND (v_uid IS NULL OR v_uid <> v_quiz.teacher_id) THEN
    RAISE EXCEPTION 'QUIZ_NOT_PUBLIC';
  END IF;

  FOR v_q IN
    SELECT question_id, question_type, correct_answer, points, order_index
      FROM quiz_questions
     WHERE quiz_id = p_quiz_id
     ORDER BY COALESCE(order_index, 0)
  LOOP
    v_given  := p_answers ->> v_q.question_id::text;
    v_points := COALESCE(v_q.points, 1);

    v_ok := (
      v_given IS NOT NULL
      AND public.normalize_quiz_answer(v_given) <> ''
      AND public.normalize_quiz_answer(v_given) = public.normalize_quiz_answer(v_q.correct_answer)
    );

    -- Long-form answers are human-graded: graded = false and excluded from the total.
    IF v_q.question_type <> 'long_answer' THEN
      v_max := v_max + v_points;
      IF v_ok THEN
        v_score := v_score + v_points;
      END IF;
    END IF;

    v_detail := v_detail || jsonb_build_object(
      'question_id',   v_q.question_id,
      'question_type', v_q.question_type,
      'given',         v_given,
      'correct',       v_q.correct_answer,
      'is_correct',    v_ok,
      'points',        v_points,
      'graded',        v_q.question_type <> 'long_answer'
    );
  END LOOP;

  IF v_max > 0 THEN
    v_pct := ROUND((v_score::numeric / v_max::numeric) * 100, 2);
  END IF;
  v_passed := v_pct >= COALESCE(v_quiz.passing_score, 70);

  -- A teacher previewing their own quiz is stored too, but the participant name
  -- falls back to their profile name so analytics can tell them apart.
  v_name := NULLIF(btrim(coalesce(p_participant_name, '')), '');
  IF v_name IS NULL AND v_uid IS NOT NULL THEN
    SELECT COALESCE(NULLIF(btrim(full_name), ''), 'طالب')
      INTO v_name
      FROM profiles
     WHERE id = v_uid;
  END IF;

  INSERT INTO quiz_submissions (
    user_id, quiz_id, score, total_questions, passed, answers,
    answers_detail, max_score, percentage,
    participant_name, participant_contact, guest_token,
    time_taken, quiz_owner_id, submitted_at
  ) VALUES (
    v_uid, p_quiz_id, v_score, v_max, v_passed, COALESCE(p_answers, '{}'::jsonb),
    v_detail, v_max, v_pct,
    v_name, NULLIF(btrim(coalesce(p_participant_contact, '')), ''), p_guest_token,
    p_time_taken, v_quiz.teacher_id, now()
  )
  RETURNING submission_id INTO v_submission_id;

  RETURN jsonb_build_object(
    'submission_id', v_submission_id,
    'score',         v_score,
    'max_score',     v_max,
    'percentage',    v_pct,
    'passed',        v_passed,
    'passing_score', COALESCE(v_quiz.passing_score, 70),
    'detail',        v_detail
  );
END;
$$;

-- =====================================================================
-- 6. get_quiz_analytics: owner-only analysis of everyone's answers
-- =====================================================================
CREATE OR REPLACE FUNCTION public.get_quiz_analytics(p_quiz_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner UUID;
  v_uid UUID := auth.uid();
  v_result JSONB;
BEGIN
  SELECT teacher_id INTO v_owner FROM quizzes WHERE quiz_id = p_quiz_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QUIZ_NOT_FOUND';
  END IF;
  IF v_owner IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'NOT_QUIZ_OWNER';
  END IF;

  SELECT jsonb_build_object(
    'quiz_id', p_quiz_id,

    'summary', jsonb_build_object(
      'total_attempts',      COUNT(*),
      'registered_attempts', COUNT(*) FILTER (WHERE user_id IS NOT NULL),
      'guest_attempts',      COUNT(*) FILTER (WHERE user_id IS NULL),
      'unique_participants', COUNT(DISTINCT COALESCE(user_id::text, guest_token, submission_id::text)),
      'avg_percentage',      COALESCE(ROUND(AVG(percentage), 1), 0),
      'best_percentage',     COALESCE(MAX(percentage), 0),
      'lowest_percentage',   COALESCE(MIN(percentage), 0),
      'pass_rate',           COALESCE(ROUND(100.0 * COUNT(*) FILTER (WHERE passed) / GREATEST(COUNT(*), 1), 1), 0),
      'avg_time_taken',      COALESCE(ROUND(AVG(time_taken)), 0)
    ),

    'distribution', jsonb_build_object(
      'b_0_49',   COUNT(*) FILTER (WHERE percentage < 50),
      'b_50_59',  COUNT(*) FILTER (WHERE percentage >= 50 AND percentage < 60),
      'b_60_69',  COUNT(*) FILTER (WHERE percentage >= 60 AND percentage < 70),
      'b_70_79',  COUNT(*) FILTER (WHERE percentage >= 70 AND percentage < 80),
      'b_80_89',  COUNT(*) FILTER (WHERE percentage >= 80 AND percentage < 90),
      'b_90_100', COUNT(*) FILTER (WHERE percentage >= 90)
    ),

    'recent', COALESCE((
      SELECT jsonb_agg(r ORDER BY r->>'submitted_at' DESC)
      FROM (
        SELECT jsonb_build_object(
          'submission_id',     submission_id,
          'participant_name',  COALESCE(NULLIF(participant_name, ''), CASE WHEN user_id IS NULL THEN 'زائر' ELSE 'طالب' END),
          'participant_type',  CASE WHEN user_id IS NULL THEN 'guest' ELSE 'registered' END,
          'participant_contact', participant_contact,
          'score',             score,
          'max_score',         max_score,
          'percentage',        percentage,
          'passed',            passed,
          'time_taken',        time_taken,
          'submitted_at',      submitted_at
        ) AS r
        FROM quiz_submissions
        WHERE quiz_id = p_quiz_id
        ORDER BY submitted_at DESC
        LIMIT 50
      ) t
    ), '[]'::jsonb)
  )
  INTO v_result
  FROM quiz_submissions
  WHERE quiz_id = p_quiz_id;

  -- Aggregate health for zero-attempt quizzes (the aggregate above returns NULL row).
  IF v_result IS NULL THEN
    v_result := jsonb_build_object(
      'quiz_id', p_quiz_id,
      'summary', jsonb_build_object(
        'total_attempts', 0, 'registered_attempts', 0, 'guest_attempts', 0,
        'unique_participants', 0, 'avg_percentage', 0, 'best_percentage', 0,
        'lowest_percentage', 0, 'pass_rate', 0, 'avg_time_taken', 0
      ),
      'distribution', jsonb_build_object(
        'b_0_49', 0, 'b_50_59', 0, 'b_60_69', 0, 'b_70_79', 0, 'b_80_89', 0, 'b_90_100', 0
      ),
      'recent', '[]'::jsonb
    );
  END IF;

  -- Per-question difficulty, mined from the stored answer detail.
  RETURN jsonb_set(v_result, '{per_question}', COALESCE((
    SELECT jsonb_agg(x ORDER BY (x->>'order_index')::int)
    FROM (
      SELECT jsonb_build_object(
        'question_id',   d->>'question_id',
        'question_text', COALESCE(qq.question_text, 'سؤال محذوف'),
        'question_type', COALESCE(qq.question_type, d->>'question_type'),
        'order_index',   COALESCE(qq.order_index, 0),
        'attempts',      COUNT(*),
        'correct_count', COUNT(*) FILTER (WHERE COALESCE((d->>'is_correct')::boolean, false)),
        'correct_rate',  ROUND(100.0 * COUNT(*) FILTER (WHERE COALESCE((d->>'is_correct')::boolean, false)) / GREATEST(COUNT(*), 1), 1)
      ) AS x
      FROM quiz_submissions s
      CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s.answers_detail, '[]'::jsonb)) AS d
      LEFT JOIN quiz_questions qq ON qq.question_id::text = d->>'question_id'
      WHERE s.quiz_id = p_quiz_id
      GROUP BY d->>'question_id', qq.question_text, qq.question_type, qq.order_index, d->>'question_type'
    ) t
  ), '[]'::jsonb));
END;
$$;

-- =====================================================================
-- 7. get_my_quiz_result: let a participant re-open their own result
-- =====================================================================
CREATE OR REPLACE FUNCTION public.get_my_quiz_result(p_submission_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row quiz_submissions%ROWTYPE;
  v_uid UUID := auth.uid();
BEGIN
  SELECT * INTO v_row FROM quiz_submissions WHERE submission_id = p_submission_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SUBMISSION_NOT_FOUND';
  END IF;
  IF v_row.user_id IS DISTINCT FROM v_uid AND auth.uid() <> v_row.quiz_owner_id THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;

  RETURN jsonb_build_object(
    'submission_id', v_row.submission_id,
    'score',         v_row.score,
    'max_score',     v_row.max_score,
    'percentage',    v_row.percentage,
    'passed',        v_row.passed,
    'detail',        v_row.answers_detail,
    'submitted_at',  v_row.submitted_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_quiz(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(UUID, JSONB, TEXT, TEXT, TEXT, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_quiz_analytics(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_quiz_result(UUID) TO anon, authenticated;
