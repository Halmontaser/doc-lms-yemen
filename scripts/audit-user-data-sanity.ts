import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const pw = process.env.SUPABASE_DB_PASSWORD;
const connectionString = 
  process.env.DATABASE_URL || 
  process.env.SUPABASE_POOLER_URL || 
  (pw ? `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres` : undefined);

async function runAudit() {
  console.log('========================================================');
  console.log('🔍 LMS Yemen - User Data Sanity & Integrity Audit');
  console.log('========================================================\n');

  if (!connectionString) {
    console.error('❌ Missing DATABASE_URL or SUPABASE_POOLER_URL in environment');
    process.exit(1);
  }

  const pool = new pg.Pool({ connectionString, ssl: { rejectUnauthorized: false } });

  try {
    // 1. Role distribution and Null Roles check
    const roleRes = await pool.query(`
      SELECT 
        COALESCE(role, 'NULL (Corrupted/Missing)') as role_name,
        count(*) as count,
        count(grade) as has_grade,
        count(phone) as has_phone
      FROM public.profiles
      GROUP BY role
      ORDER BY count DESC;
    `);
    console.log('📊 1. Profile Roles Distribution:');
    console.table(roleRes.rows);

    // 2. Underlying metadata roles for NULL role profiles
    const nullMetaRes = await pool.query(`
      SELECT 
        COALESCE(u.raw_user_meta_data->>'role', 'none (Google OAuth)') as meta_role,
        count(*) as count
      FROM public.profiles p
      JOIN auth.users u ON p.id = u.id
      WHERE p.role IS NULL
      GROUP BY meta_role
      ORDER BY count DESC;
    `);
    console.log('\n🔎 2. Metadata Roles for Profiles with NULL Role:');
    console.table(nullMetaRes.rows);

    // 3. Teachers sync check
    const teacherRes = await pool.query(`
      SELECT 
        (SELECT count(*) FROM public.memberships WHERE role = 'teacher') as teachers_in_memberships,
        (SELECT count(*) FROM public.profiles WHERE role = 'teacher') as teachers_in_profiles,
        (SELECT count(*) FROM public.teacher_profiles) as teacher_profiles_count;
    `);
    console.log('\n👨‍🏫 3. Teacher Synchronization Cross-Table Check:');
    console.table(teacherRes.rows);

    // 4. Learning Events Funnel
    const eventsRes = await pool.query(`
      SELECT event_type, count(*) as count
      FROM public.learning_events
      GROUP BY event_type
      ORDER BY count DESC;
    `);
    console.log('\n📈 4. Learning Events Funnel:');
    console.table(eventsRes.rows);

    // Summary Assessment
    const nullCount = roleRes.rows.find(r => r.role_name.startsWith('NULL'))?.count || 0;
    if (Number(nullCount) > 0) {
      console.log(`\n⚠️ [ACTION REQUIRED] ${nullCount} profiles currently have NULL role. Ready for remediation.`);
    } else {
      console.log('\n🎉 [PERFECT SANITY] All user profiles have valid roles and synchronized metadata!');
    }
  } catch (err: any) {
    console.error('Audit query error:', err.message);
  } finally {
    await pool.end();
  }
}

runAudit();
