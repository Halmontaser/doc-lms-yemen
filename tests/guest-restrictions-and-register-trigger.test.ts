import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { teacherService } from '../src/services/teacherService';
import { GUEST_USER_ID } from '../src/context/AuthContext';

describe('Guest User Restrictions & Register Account Trigger Suite', () => {
  const testTeacherId = 'teacher-physics-test-001';

  describe('1. Service Layer Guest Protection (Defense in Depth)', () => {
    test('followTeacher rejects guest-student-session ID', async () => {
      const res = await teacherService.followTeacher(testTeacherId, GUEST_USER_ID);
      assert.equal(res.success, false, 'Guest session cannot follow any teacher');
      assert.equal(res.followersCount, 0);
    });

    test('followTeacher rejects synthetic guest IDs', async () => {
      const res = await teacherService.followTeacher(testTeacherId, 'guest-123456');
      assert.equal(res.success, false, 'Prefix guest ID cannot follow any teacher');
      assert.equal(res.followersCount, 0);
    });

    test('unfollowTeacher rejects guest IDs', async () => {
      const res = await teacherService.unfollowTeacher(testTeacherId, GUEST_USER_ID);
      assert.equal(res.success, false, 'Guest session cannot unfollow');
      assert.equal(res.followersCount, 0);
    });

    test('getFollowedTeacherIds returns empty list for guest user IDs', async () => {
      const ids = await teacherService.getFollowedTeacherIds(GUEST_USER_ID);
      assert.deepEqual(ids, [], 'Guest student must have empty followed list');
    });
  });

  describe('2. TeachersList Component Guest Gating & Register Trigger', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/TeachersDirectory/TeachersList.tsx');

    test('TeachersList imports and uses isGuest & GUEST_USER_ID', () => {
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(content.includes('GUEST_USER_ID'), 'Must import GUEST_USER_ID');
      assert.ok(content.includes('isGuest'), 'Must destructure isGuest from useAuth');
    });

    test('handleToggleFollow blocks guest and opens isGuestModalOpen', () => {
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(
        content.includes('if (!user || isGuest || user.id === GUEST_USER_ID'),
        'handleToggleFollow must check isGuest and GUEST_USER_ID'
      );
      assert.ok(content.includes('setIsGuestModalOpen(true)'), 'Must trigger guest modal');
    });

    test('Following tab button blocks guest and opens isGuestModalOpen', () => {
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(
        content.includes('user?.id === GUEST_USER_ID') && content.includes("setActiveTab('following')"),
        'Following tab must guard against guest and GUEST_USER_ID'
      );
    });

    test('Guest Modal offers free account registration with redirect param', () => {
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(content.includes('mode=signup'), 'Modal CTA must link to signup mode');
      assert.ok(content.includes('redirect='), 'Modal CTA must include redirect parameter');
    });
  });

  describe('3. PublicTeacherProfile Component Guest Gating & Register Trigger', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/PublicTeacherProfile.tsx');

    test('PublicTeacherProfile checks guest status for followTeacher', () => {
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(
        content.includes('user.id === GUEST_USER_ID'),
        'Follow action must verify guest ID'
      );
      assert.ok(content.includes('setIsGuestAuthModalOpen(true)'), 'Must open guest auth modal');
    });

    test('handleSubmitReview blocks guest users and triggers register prompt', () => {
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(
        content.includes('if (!user || isGuest || user?.id === GUEST_USER_ID)'),
        'handleSubmitReview must block guest users'
      );
      assert.ok(
        content.includes('تقييم وشكر الأستاذ') && content.includes('متاح للطلاب المسجلين'),
        'Must display guest locked notice banner for unauthenticated reviews'
      );
    });

    test('Tutoring session booking & entry gated for guests', () => {
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(
        content.includes('onOpenBooking={(offering) => {') &&
        content.includes('setIsGuestAuthModalOpen(true)'),
        'Booking tutoring offering must trigger guest auth modal for guest'
      );
      assert.ok(
        content.includes('دخول قاعة الجلسة التفاعلية') &&
        content.includes('setIsGuestAuthModalOpen(true)'),
        'Entering session must trigger guest auth modal for guest'
      );
    });

    test('Guest Auth Modal contains register CTA with redirect', () => {
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(content.includes('mode=signup&redirect='), 'Auth modal CTA must link to signup with redirect');
    });
  });

  describe('4. TeacherBookingModal & CourseViewerV2 Guest Gating', () => {
    test('TeacherBookingModal blocks guest order creation and prompts signup', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/TeachersDirectory/TeacherBookingModal.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(content.includes('GUEST_USER_ID'), 'TeacherBookingModal must check GUEST_USER_ID');
      assert.ok(content.includes('isGuest'), 'TeacherBookingModal must check isGuest');
      assert.ok(content.includes('mode=signup&redirect='), 'Must redirect guest to signup');
    });

    test('CourseViewerV2 intercepts Study Party button for guests', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/CourseViewerV2.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(content.includes('غرف المذاكرة والتركيز متاحة للطلاب المسجلين'), 'Must intercept Study Party for guests');
      assert.ok(content.includes('setGuestLockModal'), 'Must trigger GuestLockModal');
    });

    test('AuthPage handles both mode=signup and mode=register seamlessly', () => {
      const filePath = path.resolve(process.cwd(), 'src/pages/AuthPage.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(
        content.includes("initialMode !== 'signup' && initialMode !== 'register'"),
        'AuthPage must recognize mode=register as signup view'
      );
    });
  });
});
