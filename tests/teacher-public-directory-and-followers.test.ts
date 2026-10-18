import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { 
  teacherService, 
  DEFAULT_CERTIFIED_TEACHERS,
  type TeacherProfile 
} from '../src/services/teacherService';

describe('Public Teacher Profiles & Student Followers Suite', () => {

  describe('1. Database Migration & RLS Schema Integrity', () => {
    test('Migration file exists with is_public and teacher_followers schema', () => {
      const migrationPath = path.resolve(
        process.cwd(), 
        'supabase/migrations/20261018000000_teacher_public_profiles_and_followers.sql'
      );
      assert.ok(fs.existsSync(migrationPath), 'Migration file must exist');
      const sql = fs.readFileSync(migrationPath, 'utf-8');

      // Check column addition & index
      assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT true'), 'Must add is_public column with default true');
      assert.ok(sql.includes('idx_teacher_profiles_is_public'), 'Must create index on is_public');

      // Check teacher_followers table
      assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.teacher_followers'), 'Must create teacher_followers table');
      assert.ok(sql.includes('UNIQUE (teacher_id, student_id)'), 'Must enforce unique follower relationship');

      // Check RLS policies
      assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'), 'Must enable RLS');
      assert.ok(sql.includes('Public can view teacher profiles') || sql.includes('Public teacher profiles are viewable by everyone'), 'Must allow public select on teacher_profiles when is_public = true');
      assert.ok(sql.includes('Students can follow teachers'), 'Must allow authenticated student follow inserts');
      assert.ok(sql.includes('Students can unfollow teachers'), 'Must allow student delete of own follow records');
      assert.ok(sql.includes('Public can view public teacher profiles') || sql.includes('Public can view teachers user profiles'), 'Must allow cross-tenant profile visibility for public teachers');
    });
  });

  describe('2. Public Profiles & Service Filtering Logic', () => {
    test('DEFAULT_CERTIFIED_TEACHERS have is_public enabled by default', () => {
      assert.ok(Array.isArray(DEFAULT_CERTIFIED_TEACHERS));
      assert.ok(DEFAULT_CERTIFIED_TEACHERS.length > 0);
      for (const teacher of DEFAULT_CERTIFIED_TEACHERS) {
        assert.notEqual(teacher.is_public, false, `Teacher ${teacher.full_name} should not be private`);
      }
    });

    test('getPublicTeachers filters out teachers marked as is_public: false', async () => {
      const publicList = await teacherService.getPublicTeachers();
      assert.ok(Array.isArray(publicList), 'Should return array of teachers');
      assert.ok(publicList.length > 0, 'Should return available public teachers');

      for (const t of publicList) {
        assert.notEqual(t.is_public, false, `Returned teacher ${t.full_name} must not be private`);
      }
    });

    test('getPublicTeachers supports filtering by stage tier and search query', async () => {
      const secondaryTeachers = await teacherService.getPublicTeachers({ stage_tier: 'secondary' });
      for (const t of secondaryTeachers) {
        assert.ok(
          t.stage_tier === 'secondary' || t.stage_tier === 'all', 
          `Teacher ${t.full_name} stage must match secondary`
        );
      }

      const searched = await teacherService.getPublicTeachers({ search: 'صنعاء' });
      assert.ok(Array.isArray(searched));
      for (const t of searched) {
        const matches = (t.governorate?.includes('صنعاء')) ||
          (t.school_name?.includes('صنعاء')) ||
          (t.bio?.includes('صنعاء')) ||
          (t.full_name?.includes('صنعاء'));
        assert.ok(matches, 'Teacher must match search query');
      }
    });

    test('getPublicTeachersList also strictly excludes is_public: false teachers', async () => {
      const teachers = await teacherService.getPublicTeachersList();
      for (const t of teachers) {
        assert.notEqual(t.is_public, false, 'getPublicTeachersList must not return private teachers');
      }
    });
  });

  describe('3. Student Follow / Unfollow Service Operations', () => {
    const testStudentId = 'test-student-' + Date.now();
    const testTeacherId = DEFAULT_CERTIFIED_TEACHERS[0].id;

    test('followTeacher records follow and returns updated follower count', async () => {
      const result = await teacherService.followTeacher(testTeacherId, testStudentId);
      assert.ok(result.success, 'Follow action must succeed');
      assert.ok(typeof result.followersCount === 'number', 'Must return numeric followers count');

      const isFollowing = await teacherService.isFollowingTeacher(testTeacherId, testStudentId);
      assert.equal(isFollowing, true, 'isFollowingTeacher must return true after follow');

      const followedIds = await teacherService.getFollowedTeacherIds(testStudentId);
      assert.ok(followedIds.includes(testTeacherId), 'Followed IDs must contain test teacher ID');
    });

    test('unfollowTeacher removes follow and returns decremented count', async () => {
      const result = await teacherService.unfollowTeacher(testTeacherId, testStudentId);
      assert.ok(result.success, 'Unfollow action must succeed');
      assert.ok(typeof result.followersCount === 'number', 'Must return numeric followers count');

      const isFollowing = await teacherService.isFollowingTeacher(testTeacherId, testStudentId);
      assert.equal(isFollowing, false, 'isFollowingTeacher must return false after unfollow');

      const followedIds = await teacherService.getFollowedTeacherIds(testStudentId);
      assert.ok(!followedIds.includes(testTeacherId), 'Followed IDs must no longer contain test teacher ID');
    });

    test('follow operations handle empty inputs gracefully', async () => {
      const followEmpty = await teacherService.followTeacher('', '');
      assert.equal(followEmpty.success, false);

      const unfollowEmpty = await teacherService.unfollowTeacher('', '');
      assert.equal(unfollowEmpty.success, false);

      const isFollowingEmpty = await teacherService.isFollowingTeacher('', '');
      assert.equal(isFollowingEmpty, false);
    });
  });

  describe('4. UI Component Integration & Design System Compliance', () => {
    test('PublicTeacherProfile.tsx incorporates is_public toggle and follow button', () => {
      const filePath = path.resolve(
        process.cwd(), 
        'src/components/TeacherDashboard/PublicTeacherProfile.tsx'
      );
      assert.ok(fs.existsSync(filePath), 'PublicTeacherProfile.tsx must exist');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Check imports of design system components
      assert.ok(content.includes("from '../ui'"), 'Must import Design System primitives');
      assert.ok(content.includes('Button'), 'Must import Button');
      assert.ok(content.includes('Badge'), 'Must import Badge');
      assert.ok(content.includes('Modal'), 'Must import Modal');

      // Check is_public state and toggle in promo modal
      assert.ok(content.includes('promoIsPublic'), 'Must manage promoIsPublic state');
      assert.ok(content.includes('is_public'), 'Must persist is_public on profile update');
      assert.ok(content.includes('الظهور في دليل المعلمين') || content.includes('متاح في دليل المعلمين'), 'Must have user-facing public profile toggle description');

      // Check public visibility badge for teacher owner
      assert.ok(content.includes('🌐 متاح في دليل المعلمين') || content.includes('متاح في دليل المعلمين'), 'Must display public visibility status badge');
      assert.ok(content.includes('🔒 ملف خاص') || content.includes('ملف خاص'), 'Must display private status badge');

      // Check follow button wiring
      assert.ok(content.includes('followTeacher'), 'Must call followTeacher service');
      assert.ok(content.includes('unfollowTeacher'), 'Must call unfollowTeacher service');
      assert.ok(content.includes('followers_count'), 'Must display followers count');
    });

    test('TeachersList.tsx adapts LMS Yemen Design System with Dual Tabs & Follow Button', () => {
      const filePath = path.resolve(
        process.cwd(), 
        'src/components/TeachersDirectory/TeachersList.tsx'
      );
      assert.ok(fs.existsSync(filePath), 'TeachersList.tsx must exist');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Check design system primitives & icons
      assert.ok(content.includes("from '../ui'"), 'Must import Design System primitives');
      assert.ok(content.includes('Button'), 'Must import Button primitive');
      assert.ok(content.includes('Modal'), 'Must import Modal primitive');
      assert.ok(content.includes('useAuth'), 'Must import useAuth hook');

      // Check Dual Tabs for "جميع المعلمين" vs "المعلمون الذين أتابعهم"
      assert.ok(content.includes('جميع المعلمين'), 'Must feature "جميع المعلمين" tab');
      assert.ok(content.includes('المعلمون الذين أتابعهم'), 'Must feature "المعلمون الذين أتابعهم" following tab');
      assert.ok(content.includes("activeTab === 'following'"), 'Must filter by following tab');

      // Check public profile filtering
      assert.ok(content.includes('t.is_public === false'), 'Must filter out non-public teacher profiles');

      // Check interactive follow/unfollow button on TeacherCard
      assert.ok(content.includes('onToggleFollow'), 'TeacherCard must receive onToggleFollow handler');
      assert.ok(content.includes('isFollowing'), 'TeacherCard must receive isFollowing boolean');
      assert.ok(content.includes('✓ تتابع') || content.includes('تتابع'), 'Must display following state label');
      assert.ok(content.includes('+ متابعة') || content.includes('متابعة'), 'Must display unfollowed state label');

      // Check Guest Authentication modal
      assert.ok(content.includes('isGuestModalOpen'), 'Must manage isGuestModalOpen state for unauthorized followers');
    });

    test('TeachersDirectoryPage.tsx re-exports clean unified TeachersList', () => {
      const filePath = path.resolve(
        process.cwd(), 
        'src/pages/TeachersDirectoryPage.tsx'
      );
      assert.ok(fs.existsSync(filePath), 'TeachersDirectoryPage.tsx must exist');
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(content.includes('TeachersList'), 'TeachersDirectoryPage must wrap TeachersList');
    });
  });

});
