// Setup window & localStorage mock for Node test environment before imports
const mockStorage: Record<string, string> = {};
const mockStorageObj = {
  getItem: (key: string) => mockStorage[key] !== undefined ? mockStorage[key] : null,
  setItem: (key: string, val: string) => { mockStorage[key] = String(val); },
  removeItem: (key: string) => { delete mockStorage[key]; },
  clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
};
(globalThis as any).localStorage = mockStorageObj;
(globalThis as any).window = {
  localStorage: mockStorageObj,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import {
  superAdminService,
  NationalStats,
  NationalSchoolItem,
  NationalBroadcast
} from '../src/services/superAdminService';
import { registerSuperAdminRoutes } from '../api/_lib/super_admin_router';

test('Super Admin: getNationalStats returns complete national indicators and governorates breakdown', async () => {
  const stats = await superAdminService.getNationalStats();

  assert.ok(stats, 'National stats should be returned');
  assert.ok(stats.totalSchools >= 40, 'Total schools should be at least 40');
  assert.ok(stats.accreditedSchools > 0, 'Accredited schools should be positive');
  assert.ok(stats.totalStudents >= 10000, 'Total students should exceed 10,000');
  assert.ok(stats.totalTeachers >= 500, 'Total teachers should exceed 500');
  assert.ok(stats.totalParents >= 5000, 'Total parents should exceed 5,000');
  assert.ok(stats.totalCourses >= 60, 'Total courses should be at least 60');
  assert.ok(stats.totalQuizzesTaken > 100000, 'Quizzes taken should exceed 100,000');
  assert.ok(stats.deeptutorQueriesCount > 50000, 'DeepTutor queries should exceed 50,000');

  // Governorates breakdown
  assert.ok(Array.isArray(stats.governorates), 'Governorates must be an array');
  assert.ok(stats.governorates.length >= 7, 'Should cover at least 7 governorates');

  const sanaa = stats.governorates.find(g => g.name.includes('صنعاء'));
  assert.ok(sanaa, 'Should include Sanaa governorate');
  assert.ok(sanaa.schoolsCount > 0, 'Sanaa should have registered schools');
  assert.ok(sanaa.activeEngagementPercent >= 80, 'Engagement should be high');
});

test('Super Admin: Schools governance - list, filtering, 1-click accreditation, and creation', async () => {
  // 1. Initial list
  const allSchools = await superAdminService.getSchools();
  assert.ok(Array.isArray(allSchools), 'Schools should be an array');
  assert.ok(allSchools.length >= 5, 'Should have multiple default schools');

  // 2. Filter by governorate
  const adenSchools = await superAdminService.getSchools({ governorate: 'عدن' });
  assert.ok(adenSchools.every(s => s.governorate.includes('عدن')), 'All filtered schools should be in Aden');

  // 3. Search by name or slug
  const searchResults = await superAdminService.getSchools({ search: 'al-rowad' });
  assert.ok(searchResults.length >= 1, 'Should find Al-Rowad by slug');
  assert.strictEqual(searchResults[0].slug, 'al-rowad');

  // 4. Create new school
  const newSchool = await superAdminService.createSchool({
    name: 'مدارس المستقبل الذكية',
    slug: 'almustaqbal-smart',
    governorate: 'تعز',
    city: 'صالة',
    manager_name: 'د. حميد الشرجبي',
    manager_phone: '775566778',
    license_number: 'MOE-TAZ-2026-909'
  });
  assert.strictEqual(newSchool.slug, 'almustaqbal-smart');
  assert.strictEqual(newSchool.accreditation_status, 'certified');

  // 5. 1-Click Accreditation Status change
  const suspended = await superAdminService.verifySchool(newSchool.id, 'suspended');
  assert.strictEqual(suspended.accreditation_status, 'suspended');

  const certifiedAgain = await superAdminService.verifySchool(newSchool.id, 'certified');
  assert.strictEqual(certifiedAgain.accreditation_status, 'certified');
});

test('Super Admin: Schools governance - updateSchool and deleteSchool maintain cache and state synchronization', async () => {
  // 1. Create a school to edit and delete
  const testSchool = await superAdminService.createSchool({
    name: 'مدرسة الاختبار للتحديث',
    slug: 'test-school-edit-del',
    governorate: 'صنعاء',
    city: 'السبعين',
    manager_name: 'أحمد القدسي',
    manager_phone: '967770001122'
  });

  assert.strictEqual(testSchool.slug, 'test-school-edit-del');

  // 2. Update school properties
  const updateSuccess = await superAdminService.updateSchool('test-school-edit-del', {
    name: 'مدرسة الاختبار المحدثة بنجاح',
    manager_name: 'د. طلال السقاف',
    manager_phone: '967779998877',
    city: 'حدة',
    governorate: 'أمانة العاصمة / صنعاء'
  });
  assert.strictEqual(updateSuccess, true, 'updateSchool should return true on success');

  // 3. Verify changes reflected in getSchools and in-memory list
  const schoolsAfterUpdate = await superAdminService.getSchools();
  const updatedSchool = schoolsAfterUpdate.find(s => s.slug === 'test-school-edit-del');
  assert.ok(updatedSchool, 'Updated school should be present in schools list');
  assert.strictEqual(updatedSchool.name, 'مدرسة الاختبار المحدثة بنجاح');
  assert.strictEqual(updatedSchool.manager_name, 'د. طلال السقاف');
  assert.strictEqual(updatedSchool.manager_phone, '967779998877');
  assert.strictEqual(updatedSchool.city, 'حدة');
  assert.strictEqual(updatedSchool.governorate, 'أمانة العاصمة / صنعاء');

  // 4. Update with invalid slug returns false
  const invalidUpdate = await superAdminService.updateSchool('non-existent-school-slug-12345', {
    name: 'لا يوجد'
  });
  assert.strictEqual(invalidUpdate, false, 'updateSchool should return false for non-existent slug');

  // 5. Delete school
  const deleteSuccess = await superAdminService.deleteSchool('test-school-edit-del');
  assert.strictEqual(deleteSuccess, true, 'deleteSchool should return true');

  // 6. Verify school is no longer present
  const schoolsAfterDelete = await superAdminService.getSchools();
  const deletedSchool = schoolsAfterDelete.find(s => s.slug === 'test-school-edit-del');
  assert.strictEqual(deletedSchool, undefined, 'Deleted school should not be found in schools list');
});

test('Super Admin: National User Directory - Search by name, email, student code, and Parent Phone ID', async () => {
  // 1. Fetch all users
  const res1 = await superAdminService.getNationalUsers();
  assert.ok(Array.isArray(res1.users), 'Users must be an array');
  assert.ok(res1.total >= 5, 'Total users should be at least 5');

  // 2. Filter by role
  const parentsOnly = await superAdminService.getNationalUsers(undefined, 'parent');
  assert.ok(parentsOnly.users.every(u => u.role === 'parent'), 'All users should be parents');

  // 3. Search by Parent Phone ID (771234567)
  const phoneSearch = await superAdminService.getNationalUsers('771234567');
  assert.ok(phoneSearch.users.length >= 1, 'Should locate user by phone');
  assert.ok(phoneSearch.users.some(u => u.phone === '771234567'));

  // 4. Update role
  const targetUser = res1.users[0];
  const updatedUser = await superAdminService.updateUserRole(targetUser.id, 'school_admin');
  assert.strictEqual(updatedUser.role, 'school_admin');
});

test('Super Admin: Curriculum & Virtual Labs Oversight - Grades 7-12 metrics', async () => {
  const curriculum = await superAdminService.getCurriculumHealth();
  assert.ok(Array.isArray(curriculum), 'Curriculum should be an array');
  assert.strictEqual(curriculum.length, 6, 'Should track exactly 6 academic grades (7 through 12)');

  const grade12 = curriculum.find(c => c.grade === '12');
  assert.ok(grade12, 'Must include Grade 12 (Thanaweya)');
  assert.ok(grade12.quizzes_coverage_percent >= 98, 'Grade 12 quiz coverage should be very high');
  assert.ok(grade12.phet_simulations_count >= 20, 'Should have STEM simulations');
  assert.strictEqual(grade12.status, 'healthy');
});

test('Super Admin: National Broadcast Engine - Dispatch and manage official circulars', async () => {
  const initialBroadcasts = await superAdminService.getNationalBroadcasts();
  assert.ok(Array.isArray(initialBroadcasts), 'Broadcasts should be an array');

  // Send new broadcast
  const newBroadcast = await superAdminService.sendNationalBroadcast({
    title: 'تنويه هام: اختبارات الأتمتة الوزارية التجريبية',
    message: 'تهيب إدارة المنصة بجميع الطلاب بدء تدريبات النماذج المؤتمتة عبر بوابة التدريب.',
    target_audience: 'students',
    priority: 'urgent',
    created_by: 'المشرف العام الوطني',
    is_active: true
  });

  assert.ok(newBroadcast.id.startsWith('nb_'), 'Broadcast ID should start with nb_');
  assert.strictEqual(newBroadcast.title, 'تنويه هام: اختبارات الأتمتة الوزارية التجريبية');
  assert.strictEqual(newBroadcast.is_active, true);

  // Toggle active status
  await superAdminService.toggleBroadcastStatus(newBroadcast.id, false);
  const updatedList = await superAdminService.getNationalBroadcasts();
  const toggled = updatedList.find(b => b.id === newBroadcast.id);
  assert.strictEqual(toggled?.is_active, false);
});

test('Super Admin: Infrastructure & Resilience - Status check and safe CSV export', async () => {
  // Health
  const health = await superAdminService.getInfrastructureStatus();
  assert.ok(health, 'Health should be returned');
  assert.strictEqual(health.supabaseStatus, 'connected');
  assert.strictEqual(health.r2StorageStatus, 'operational');
  assert.ok(health.databaseLatencyMs >= 0, 'Database latency should be a non-negative number');
  assert.ok(health.pwaCacheVersion.includes('yemen'), 'PWA cache version should match resilient tag');

  // CSV Export safe execution in Node
  assert.doesNotThrow(() => {
    superAdminService.exportSchoolsToCSV([], 'test_schools.csv');
  });
});

test('Super Admin: Express Router routes are properly registered and functional', async () => {
  const app = express();
  app.use(express.json());
  registerSuperAdminRoutes(app);

  const routerStack = app._router.stack;
  const adminRoutes: any[] = [];
  routerStack.forEach((layer: any) => {
    if (layer.route && layer.route.path.startsWith('/api/super-admin')) {
      adminRoutes.push(layer.route);
    } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
      layer.handle.stack.forEach((subLayer: any) => {
        if (subLayer.route && subLayer.route.path.startsWith('/api/super-admin')) {
          adminRoutes.push(subLayer.route);
        }
      });
    }
  });

  assert.ok(adminRoutes.length >= 7, `Should register at least 7 super admin endpoints (found ${adminRoutes.length})`);

  const registeredPaths = adminRoutes.map((route: any) => `${Object.keys(route.methods)[0].toUpperCase()} ${route.path}`);
  assert.ok(registeredPaths.some(p => p.includes('GET /api/super-admin/stats')), 'Must have GET /api/super-admin/stats');
  assert.ok(registeredPaths.some(p => p.includes('GET /api/super-admin/schools')), 'Must have GET /api/super-admin/schools');
  assert.ok(registeredPaths.some(p => p.includes('POST /api/super-admin/schools/verify')), 'Must have POST /api/super-admin/schools/verify');
  assert.ok(registeredPaths.some(p => p.includes('GET /api/super-admin/users')), 'Must have GET /api/super-admin/users');
  assert.ok(registeredPaths.some(p => p.includes('POST /api/super-admin/users/role')), 'Must have POST /api/super-admin/users/role');
  assert.ok(registeredPaths.some(p => p.includes('GET /api/super-admin/curriculum/health')), 'Must have GET /api/super-admin/curriculum/health');
  assert.ok(registeredPaths.some(p => p.includes('GET /api/super-admin/broadcasts')), 'Must have GET /api/super-admin/broadcasts');
  assert.ok(registeredPaths.some(p => p.includes('POST /api/super-admin/schools/subscription')), 'Must have POST /api/super-admin/schools/subscription');
  assert.ok(registeredPaths.some(p => p.includes('POST /api/super-admin/vouchers/generate-bulk')), 'Must have POST /api/super-admin/vouchers/generate-bulk');
  assert.ok(registeredPaths.some(p => p.includes('GET /api/super-admin/health')), 'Must have GET /api/super-admin/health');
});

test('Super Admin: School Subscription Provisioning, Bulk Vouchers, and Broadcast Fan-out', async () => {
  // 1. Assign School Subscription
  const subRes = await superAdminService.assignSchoolSubscription('school_alrowad_01', 'school_license', 600, 365);
  assert.strictEqual(subRes.success, true);
  assert.strictEqual(subRes.subscription.max_seats, 600);

  // 2. Generate Bulk Vouchers
  const voucherBatch = await superAdminService.generateBulkSubscriptionVouchers('term_pass', 15, 120, 'LMS-SCH-TEST');
  assert.strictEqual(voucherBatch.success, true);
  assert.strictEqual(voucherBatch.count, 15);
  assert.strictEqual(voucherBatch.codes.length, 15);
  assert.ok(voucherBatch.codes.every(c => c.startsWith('LMS-SCH-TEST-')));

  // 3. Broadcast Fan-out
  const broadcastRes = await superAdminService.sendNationalBroadcast({
    title: 'تنبيه موعد إغلاق فترة تسجيل الامتحانات',
    message: 'يرجى من مدراء المدارس سرعة اعتماد القوائم النهائية.',
    target_audience: 'schools',
    priority: 'urgent',
    created_by: 'المشرف العام',
    is_active: true
  });
  assert.ok(broadcastRes.id.startsWith('nb_'));
  assert.strictEqual(broadcastRes.target_audience, 'schools');
});

test('Super Admin: National User Subscription, Points Control, and Targeted Notifications', async () => {
  // 1. Update user subscription
  const subRes = await superAdminService.updateUserSubscription('usr_test_student_01', 'annual_pro', 180, 'grant');
  assert.strictEqual(subRes.success, true);
  assert.strictEqual(subRes.planId, 'annual_pro');
  assert.ok(subRes.expiresAt);

  // 2. Adjust user points (gems)
  const ptsRes = await superAdminService.adjustUserPoints('usr_test_student_01', 150, 'تكريم لتفوق الطالب في الرياضيات');
  assert.strictEqual(ptsRes.success, true);
  assert.ok(typeof ptsRes.newGems === 'number');

  // 3. Batch grant points
  const batchRes = await superAdminService.batchGrantPoints({
    target: 'students',
    amount: 75,
    note: 'مكافأة بمناسبة التفوق الدراسي'
  });
  assert.strictEqual(batchRes.success, true);
  assert.strictEqual(batchRes.amount, 75);

  // 4. Send targeted direct notification
  const notifRes = await superAdminService.sendDirectNotification({
    userId: 'usr_test_student_01',
    title: 'تنبيه مباشر من المشرف العام',
    message: 'تم مراجعة طلبك والموافقة عليه.',
    type: 'system',
    link: '/dashboard'
  });
  assert.strictEqual(notifRes.success, true);
  assert.strictEqual(notifRes.userId, 'usr_test_student_01');

  // 5. Generate bulk point vouchers
  const ptVouchers = await superAdminService.generateBulkPointVouchers(100, 5, 'PTS-TEST');
  assert.strictEqual(ptVouchers.success, true);
  assert.strictEqual(ptVouchers.count, 5);
  assert.strictEqual(ptVouchers.codes?.length, 5);
  assert.ok(ptVouchers.codes?.every(c => c.startsWith('PTS-TEST-')));

  // 6. Get vouchers registry list
  const registry = await superAdminService.getVouchersList();
  assert.ok(Array.isArray(registry));
  assert.ok(registry.length >= 1);
});

