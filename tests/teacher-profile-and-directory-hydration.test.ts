import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

import { teacherService } from '../src/services/teacherService';

const pw = process.env.SUPABASE_DB_PASSWORD;
const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw || '')}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;

test('Teacher Profile Differentiation, DB Hydration & Directory Suite', async (t) => {
  let pool: pg.Pool | null = null;
  if (pw) {
    pool = new pg.Pool({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  }

  await t.test('1. Database teacher_profiles has promotion & pricing columns', async () => {
    if (!pool) return;
    const res = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'teacher_profiles'
      AND column_name IN ('hourly_rate_yer', 'hourly_rate_usd', 'intro_video_url', 'stage_tier', 'years_of_experience', 'teaching_style');
    `);
    const cols = res.rows.map(r => r.column_name);
    assert.ok(cols.includes('hourly_rate_yer'), 'hourly_rate_yer column exists');
    assert.ok(cols.includes('hourly_rate_usd'), 'hourly_rate_usd column exists');
    assert.ok(cols.includes('intro_video_url'), 'intro_video_url column exists');
    assert.ok(cols.includes('stage_tier'), 'stage_tier column exists');
    assert.ok(cols.includes('years_of_experience'), 'years_of_experience column exists');
  });

  await t.test('2. teacherService.getTeacherProfile hydrides authentic name and data from database', async () => {
    const realTeacherId = '75094046-fb3b-44d8-920c-b095bdfbd574';
    const profile = await teacherService.getTeacherProfile(realTeacherId);

    assert.equal(profile.id, realTeacherId, 'Profile id matches target UUID');
    assert.match(profile.full_name || '', /hossam hammed/i, 'Hydrated real full_name from Supabase profiles table');
    assert.equal(profile.specialization, 'الفيزياء والرياضيات', 'Hydrated specialization');
    assert.equal(profile.is_verified, true, 'Hydrated verified accreditation status');
    assert.ok(Number(profile.hourly_rate_yer) >= 1000, 'Hydrated valid hourly rate');
  });

  await t.test('3. teacherService.getTeacherProfile resolves via slug seamlessly', async () => {
    const profile = await teacherService.getTeacherProfile('hossam-hammed');
    assert.match(profile.full_name || '', /hossam hammed/i, 'Resolved profile by slug to authentic name');
    assert.equal(profile.id, '75094046-fb3b-44d8-920c-b095bdfbd574', 'Matched real UUID');
  });

  await t.test('4. teacherService.updateTeacherProfile updates both profiles and teacher_profiles', async () => {
    const realTeacherId = '75094046-fb3b-44d8-920c-b095bdfbd574';
    const updated = await teacherService.updateTeacherProfile(realTeacherId, {
      bio: 'معلم خبير معتمد في الفيزياء والرياضيات والأتمتة الوزارية الحديثة.',
      hourly_rate_yer: 4500,
      years_of_experience: 8
    });

    assert.equal(updated.hourly_rate_yer, 4500, 'Local profile state updated');
    assert.equal(updated.years_of_experience, 8, 'Years of experience updated');

    if (pool) {
      const res = await pool.query('SELECT hourly_rate_yer, years_of_experience FROM teacher_profiles WHERE id = $1', [realTeacherId]);
      assert.equal(Number(res.rows[0].hourly_rate_yer), 4500, 'Supabase DB verified for hourly_rate_yer');
      assert.equal(Number(res.rows[0].years_of_experience), 8, 'Supabase DB verified for years_of_experience');
    }
  });

  await t.test('5. teacherService.getPublicTeachersList returns real teacher in directory', async () => {
    const list = await teacherService.getPublicTeachersList();
    const realTeacher = list.find(t => t.id === '75094046-fb3b-44d8-920c-b095bdfbd574');
    assert.ok(realTeacher, 'Real teacher present in directory');
    assert.match(realTeacher.full_name || '', /hossam hammed/i, 'Real teacher shows authentic name in directory');
    assert.equal(realTeacher.is_verified, true, 'Real teacher shows verification badge in directory');
  });

  if (pool) {
    await pool.end();
  }
});
