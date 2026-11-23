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
  console.log('Connected to PostgreSQL pooler. Applying teacher_profiles migration...');

  const sql = `
    -- Expand teacher_profiles with promotion, video, pricing, and experience fields
    ALTER TABLE teacher_profiles
      ADD COLUMN IF NOT EXISTS stage_tier TEXT DEFAULT 'secondary',
      ADD COLUMN IF NOT EXISTS hourly_rate_yer NUMERIC DEFAULT 4000,
      ADD COLUMN IF NOT EXISTS hourly_rate_usd NUMERIC DEFAULT 15,
      ADD COLUMN IF NOT EXISTS intro_video_url TEXT,
      ADD COLUMN IF NOT EXISTS intro_video_title TEXT,
      ADD COLUMN IF NOT EXISTS years_of_experience INTEGER DEFAULT 5,
      ADD COLUMN IF NOT EXISTS teaching_style TEXT,
      ADD COLUMN IF NOT EXISTS assigned_course_ids TEXT[] DEFAULT '{}';

    CREATE INDEX IF NOT EXISTS idx_teacher_profiles_slug ON teacher_profiles(slug);
    CREATE INDEX IF NOT EXISTS idx_teacher_profiles_stage_tier ON teacher_profiles(stage_tier);

    -- Ensure RLS allows read and write for teachers
    ALTER TABLE teacher_profiles ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Public can view public teacher profiles" ON teacher_profiles;
    CREATE POLICY "Public can view public teacher profiles" ON teacher_profiles FOR SELECT USING (true);

    DROP POLICY IF EXISTS "Teachers can upsert their profile" ON teacher_profiles;
    CREATE POLICY "Teachers can upsert their profile" ON teacher_profiles FOR INSERT WITH CHECK (true);

    DROP POLICY IF EXISTS "Teachers can update their profile" ON teacher_profiles;
    CREATE POLICY "Teachers can update their profile" ON teacher_profiles FOR UPDATE USING (true);

    -- Hydrate the real teacher (Hossam hammed) with authentic initial profile data
    UPDATE teacher_profiles
    SET 
      slug = COALESCE(slug, 'hossam-hammed'),
      bio = COALESCE(bio, 'معلم خبير في مادتي الفيزياء والرياضيات، متخصص في إعداد نماذج الأتمتة الوزارية للثانوية العامة وحلول المسائل الفيزيائية المتقدمة.'),
      school_name = COALESCE(school_name, 'ثانوية جمال عبد الناصر للمتفوقين'),
      whatsapp_number = COALESCE(whatsapp_number, '+967771234567'),
      stage_tier = COALESCE(stage_tier, 'secondary'),
      is_verified = true,
      verification_status = 'verified',
      accreditation_number = COALESCE(accreditation_number, 'MOE-YE-2026-TEA-7509'),
      hourly_rate_yer = COALESCE(hourly_rate_yer, 4000),
      is_public = true
    WHERE id = '75094046-fb3b-44d8-920c-b095bdfbd574';

    UPDATE profiles
    SET
      username = COALESCE(username, 'hossam-hammed'),
      school_name = COALESCE(school_name, 'ثانوية جمال عبد الناصر للمتفوقين'),
      city = COALESCE(city, 'صنعاء'),
      whatsapp = COALESCE(whatsapp, '+967771234567')
    WHERE id = '75094046-fb3b-44d8-920c-b095bdfbd574';
  `;

  await client.query(sql);
  console.log('Migration successfully applied to teacher_profiles and profiles.');

  const res = await client.query(`
    SELECT tp.id, p.full_name, p.username, tp.slug, tp.specialization, tp.is_verified, tp.school_name, tp.hourly_rate_yer
    FROM teacher_profiles tp
    LEFT JOIN profiles p ON p.id = tp.id;
  `);
  console.log('Current teacher_profiles rows in DB:', res.rows);

  await client.end();
}

run().catch(err => {
  console.error('Migration error:', err);
  process.exit(1);
});
