const pg = require('pg');
require('dotenv').config();

const pw = process.env.SUPABASE_DB_PASSWORD;
const client = new pg.Client({
  connectionString: `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  await client.connect();
  console.log('Connected to Postgres.');

  // 1. Courses public read policy
  console.log('Adding courses_public_read policy...');
  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'courses' AND policyname = 'courses_public_read'
      ) THEN
        CREATE POLICY "courses_public_read" ON courses
          FOR SELECT
          USING (status = 'published' OR is_published = true);
      END IF;
    END
    $$;
  `);

  // 2. Modules public read policy
  console.log('Adding modules_public_read policy...');
  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'modules' AND policyname = 'modules_public_read'
      ) THEN
        CREATE POLICY "modules_public_read" ON modules
          FOR SELECT
          USING (
            EXISTS (
              SELECT 1 FROM courses
              WHERE courses.id = modules.course_id
              AND (courses.status = 'published' OR courses.is_published = true)
            )
          );
      END IF;
    END
    $$;
  `);

  // 3. Lessons public read policy
  console.log('Adding lessons_public_read policy...');
  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'lessons' AND policyname = 'lessons_public_read'
      ) THEN
        CREATE POLICY "lessons_public_read" ON lessons
          FOR SELECT
          USING (
            EXISTS (
              SELECT 1 FROM modules
              JOIN courses ON courses.id = modules.course_id
              WHERE modules.id = lessons.module_id
              AND (courses.status = 'published' OR courses.is_published = true)
            )
          );
      END IF;
    END
    $$;
  `);

  console.log('✅ Public read policies applied successfully!');
  await client.end();
}

main().catch(err => {
  console.error('Error applying policies:', err);
  process.exit(1);
});
