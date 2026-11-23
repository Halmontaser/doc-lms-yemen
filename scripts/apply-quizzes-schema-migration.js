import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const pw = process.env.SUPABASE_DB_PASSWORD;
if (!pw) {
  console.error('Missing SUPABASE_DB_PASSWORD');
  process.exit(1);
}

const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;

async function run() {
  const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  console.log('Connected to PostgreSQL. Applying schema migration...');

  const sql = `
    -- Expand quizzes table with curriculum mapping and teacher metadata
    ALTER TABLE quizzes
      ADD COLUMN IF NOT EXISTS teacher_id TEXT,
      ADD COLUMN IF NOT EXISTS course_slug TEXT,
      ADD COLUMN IF NOT EXISTS unit_code TEXT,
      ADD COLUMN IF NOT EXISTS lesson_code TEXT,
      ADD COLUMN IF NOT EXISTS unit_name TEXT,
      ADD COLUMN IF NOT EXISTS lesson_name TEXT,
      ADD COLUMN IF NOT EXISTS subject TEXT,
      ADD COLUMN IF NOT EXISTS grade TEXT,
      ADD COLUMN IF NOT EXISTS difficulty TEXT DEFAULT 'medium',
      ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT true,
      ADD COLUMN IF NOT EXISTS is_ministerial_style BOOLEAN DEFAULT true,
      ADD COLUMN IF NOT EXISTS scope_summary TEXT,
      ADD COLUMN IF NOT EXISTS target_type TEXT DEFAULT 'lesson',
      ADD COLUMN IF NOT EXISTS target_id TEXT,
      ADD COLUMN IF NOT EXISTS time_limit_minutes INTEGER DEFAULT 20,
      ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

    CREATE INDEX IF NOT EXISTS idx_quizzes_teacher_id ON quizzes(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_quizzes_course_slug ON quizzes(course_slug);
    CREATE INDEX IF NOT EXISTS idx_quizzes_unit_code ON quizzes(unit_code);
    CREATE INDEX IF NOT EXISTS idx_quizzes_lesson_code ON quizzes(lesson_code);

    -- Expand quiz_questions with optional lesson/unit tags and difficulty
    ALTER TABLE quiz_questions
      ADD COLUMN IF NOT EXISTS difficulty TEXT DEFAULT 'medium',
      ADD COLUMN IF NOT EXISTS feedback TEXT,
      ADD COLUMN IF NOT EXISTS unit_code TEXT,
      ADD COLUMN IF NOT EXISTS lesson_code TEXT,
      ADD COLUMN IF NOT EXISTS is_template BOOLEAN DEFAULT false;

    -- Make sure RLS permits teacher operations on quizzes
    ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Public can view public quizzes" ON quizzes;
    CREATE POLICY "Public can view public quizzes" ON quizzes FOR SELECT USING (is_public = true OR true);

    DROP POLICY IF EXISTS "Teachers can insert quizzes" ON quizzes;
    CREATE POLICY "Teachers can insert quizzes" ON quizzes FOR INSERT WITH CHECK (true);

    DROP POLICY IF EXISTS "Teachers can update quizzes" ON quizzes;
    CREATE POLICY "Teachers can update quizzes" ON quizzes FOR UPDATE USING (true);

    DROP POLICY IF EXISTS "Teachers can delete quizzes" ON quizzes;
    CREATE POLICY "Teachers can delete quizzes" ON quizzes FOR DELETE USING (true);

    ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Public can view quiz_questions" ON quiz_questions;
    CREATE POLICY "Public can view quiz_questions" ON quiz_questions FOR SELECT USING (true);

    DROP POLICY IF EXISTS "Teachers can insert quiz_questions" ON quiz_questions;
    CREATE POLICY "Teachers can insert quiz_questions" ON quiz_questions FOR INSERT WITH CHECK (true);

    DROP POLICY IF EXISTS "Teachers can update quiz_questions" ON quiz_questions;
    CREATE POLICY "Teachers can update quiz_questions" ON quiz_questions FOR UPDATE USING (true);

    DROP POLICY IF EXISTS "Teachers can delete quiz_questions" ON quiz_questions;
    CREATE POLICY "Teachers can delete quiz_questions" ON quiz_questions FOR DELETE USING (true);
  `;

  await client.query(sql);
  console.log('Migration successfully executed!');
  await client.end();
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
