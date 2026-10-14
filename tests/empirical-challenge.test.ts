// Setup window & localStorage mock for Node test environment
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
import {
  schoolAdminService,
  AdmissionInquiry,
  SchoolStudent
} from '../src/services/schoolAdminService';

// Replicate the exact tab resolution logic from SchoolAdminDashboard.tsx (lines 53-87)
const validTabsConfig: Record<string, 'overview' | 'wizard' | 'teachers' | 'students' | 'enrollments' | 'parents' | 'inquiries' | 'print-center' | 'settings'> = {
  overview: 'overview',
  wizard: 'wizard',
  teachers: 'teachers',
  students: 'students',
  enrollments: 'enrollments',
  parents: 'parents',
  inquiries: 'inquiries',
  'print-center': 'print-center',
  print: 'print-center',
  settings: 'settings'
};

function resolveInitialTab(tabParam: string | null): string {
  return (tabParam && validTabsConfig[tabParam]) || 'overview';
}

function resolveTabOnUrlChange(
  currentActiveTab: string,
  newTabParam: string | null
): string {
  if (newTabParam && validTabsConfig[newTabParam] && validTabsConfig[newTabParam] !== currentActiveTab) {
    return validTabsConfig[newTabParam];
  } else if (!newTabParam && currentActiveTab !== 'overview') {
    return 'overview';
  }
  return currentActiveTab;
}

// ─────────────────────────────────────────────────────────────────────────────
// CHALLENGE 1: TAB RESOLUTION IN SchoolAdminDashboard.tsx
// ─────────────────────────────────────────────────────────────────────────────

test('CHALLENGE 1.1: All 9 valid tabs resolve correctly on initial load and navigation', () => {
  const allNineTabs = [
    'overview',
    'inquiries',
    'teachers',
    'students',
    'enrollments',
    'parents',
    'print-center',
    'wizard',
    'settings'
  ];

  for (const tab of allNineTabs) {
    // 1. Initial page load with ?tab=<tab>
    const resolvedInitial = resolveInitialTab(tab);
    assert.strictEqual(resolvedInitial, tab, `Tab "${tab}" must resolve to "${tab}" on initial load`);

    // 2. Navigation from overview to ?tab=<tab>
    const resolvedFromOverview = resolveTabOnUrlChange('overview', tab);
    assert.strictEqual(resolvedFromOverview, tab, `Navigation from overview to "${tab}" must update active tab to "${tab}"`);

    // 3. Navigation from another tab (e.g. settings) to ?tab=<tab>
    const initialFrom = tab === 'settings' ? 'wizard' : 'settings';
    const resolvedFromOther = resolveTabOnUrlChange(initialFrom, tab);
    assert.strictEqual(resolvedFromOther, tab, `Navigation from "${initialFrom}" to "${tab}" must update active tab to "${tab}"`);
  }
});

test('CHALLENGE 1.2: Tab alias "print" resolves to canonical "print-center"', () => {
  // Initial load with ?tab=print
  const resolvedInitial = resolveInitialTab('print');
  assert.strictEqual(resolvedInitial, 'print-center', 'Alias ?tab=print must resolve to print-center on initial load');

  // Navigation from overview to ?tab=print
  const resolvedNav = resolveTabOnUrlChange('overview', 'print');
  assert.strictEqual(resolvedNav, 'print-center', 'Navigation to ?tab=print must switch active tab to print-center');

  // Navigation from teachers to ?tab=print
  const resolvedFromTeachers = resolveTabOnUrlChange('teachers', 'print');
  assert.strictEqual(resolvedFromTeachers, 'print-center', 'Navigation from teachers to ?tab=print must switch to print-center');
});

test('CHALLENGE 1.3: Invalid tabs fallback and boundary behavior', () => {
  const invalidTabInputs = [
    'invalid_tab_xyz',
    'unknown',
    'null',
    'undefined',
    '12345',
    'print_center', // underscore instead of hyphen
    'PRINT-CENTER', // uppercase
    '../secret',
    'tab<script>',
    ' '
  ];

  for (const invalid of invalidTabInputs) {
    // 1. Initial page load with invalid tab must safely fallback to 'overview'
    const resolvedInitial = resolveInitialTab(invalid);
    assert.strictEqual(
      resolvedInitial,
      'overview',
      `Invalid tab "${invalid}" on initial page load must fall back safely to "overview"`
    );
  }

  // 2. Dynamic URL update from 'students' to invalid tab:
  // Observe whether the current implementation keeps current tab or falls back
  const currentTab = 'students';
  const resolvedDynamic = resolveTabOnUrlChange(currentTab, 'invalid_tab_xyz');
  // In SchoolAdminDashboard.tsx:
  // if (tabParam && validTabs[tabParam] ...) => false
  // else if (!tabParam && activeTab !== 'overview') => false (since tabParam is truthy string)
  // Hence it returns currentActiveTab ('students')
  assert.strictEqual(
    resolvedDynamic,
    'students',
    'Current implementation retains current tab when an unrecognized tab param is dynamically navigated to'
  );
});

test('CHALLENGE 1.4: Empty ?tab= and missing tab on back navigation', () => {
  const tabsToTest = ['teachers', 'students', 'enrollments', 'parents', 'inquiries', 'print-center', 'wizard', 'settings'];

  for (const currentTab of tabsToTest) {
    // 1. Back button removes tab parameter completely (tabParam becomes null)
    const backResolvedNull = resolveTabOnUrlChange(currentTab, null);
    assert.strictEqual(
      backResolvedNull,
      'overview',
      `Browser back button (tab=null) from "${currentTab}" must reset active tab to "overview"`
    );

    // 2. URL parameter is empty string: ?tab=
    const backResolvedEmpty = resolveTabOnUrlChange(currentTab, '');
    assert.strictEqual(
      backResolvedEmpty,
      'overview',
      `Empty parameter (tab="") from "${currentTab}" must reset active tab to "overview"`
    );
  }

  // 3. When already on 'overview', back navigation with null/empty remains on 'overview'
  assert.strictEqual(resolveTabOnUrlChange('overview', null), 'overview');
  assert.strictEqual(resolveTabOnUrlChange('overview', ''), 'overview');
});

// ─────────────────────────────────────────────────────────────────────────────
// CHALLENGE 2: MULTI-TENANT ISOLATION AND LEAD CONVERSION
// ─────────────────────────────────────────────────────────────────────────────

test('CHALLENGE 2.1: Multi-tenant inquiry isolation between School A (al-rowad) and School B (alamal)', async () => {
  mockStorageObj.clear();

  const schoolA = 'al-rowad';
  const schoolB = 'alamal';

  // Seed School A with inquiry
  const inquiryA = await schoolAdminService.submitPublicInquiry(schoolA, {
    student_name: 'حسام فؤاد الأهدل',
    grade: '11',
    parent_name: 'فؤاد الأهدل',
    parent_phone: '771122334',
    notes: 'طلب التحاق بمدرسة الرواد - المسار العلمي'
  });

  // Seed School B with inquiry
  const inquiryB = await schoolAdminService.submitPublicInquiry(schoolB, {
    student_name: 'ياسمين نبيل الشامي',
    grade: '10',
    parent_name: 'نبيل الشامي',
    parent_phone: '733445566',
    notes: 'طلب التحاق بمدرسة الأمل - الصف الأول الثانوي'
  });

  // Fetch inquiries for School A
  const inquiriesA = await schoolAdminService.getInquiries(schoolA);
  const foundAInA = inquiriesA.find(i => i.id === inquiryA.id);
  const foundBInA = inquiriesA.find(i => i.id === inquiryB.id);

  assert.ok(foundAInA, 'School A inquiry must exist in School A store');
  assert.strictEqual(foundAInA.student_name, 'حسام فؤاد الأهدل');
  assert.strictEqual(foundBInA, undefined, 'CRITICAL ISOLATION: School B inquiry must NOT appear in School A store');

  // Fetch inquiries for School B
  const inquiriesB = await schoolAdminService.getInquiries(schoolB);
  const foundBInB = inquiriesB.find(i => i.id === inquiryB.id);
  const foundAInB = inquiriesB.find(i => i.id === inquiryA.id);

  assert.ok(foundBInB, 'School B inquiry must exist in School B store');
  assert.strictEqual(foundBInB.student_name, 'ياسمين نبيل الشامي');
  assert.strictEqual(foundAInB, undefined, 'CRITICAL ISOLATION: School A inquiry must NOT appear in School B store');
});

test('CHALLENGE 2.2: Converting inquiry in School A marks ONLY School A inquiry and generates Phone ID', async () => {
  mockStorageObj.clear();

  const schoolA = 'al-rowad';
  const schoolB = 'alamal';

  // 1. Create inquiries for both schools
  const inquiryA = await schoolAdminService.submitPublicInquiry(schoolA, {
    student_name: 'ماجد عبد الله الحكيمي',
    grade: '12',
    parent_name: 'عبد الله الحكيمي',
    parent_phone: '0772345678', // with leading zero
    notes: 'تحويل للثانوية العامة'
  });

  const inquiryB = await schoolAdminService.submitPublicInquiry(schoolB, {
    student_name: 'أروى منير القادري',
    grade: '11',
    parent_name: 'منير القادري',
    parent_phone: '+967 733 889900', // international format
    notes: 'قيد جديد'
  });

  assert.strictEqual(inquiryA.status, 'pending');
  assert.strictEqual(inquiryB.status, 'pending');

  // 2. Perform 1-click conversion on School A's inquiry (simulating SchoolInquiriesTab.tsx handleConvertLead)
  const admittedStudentA = await schoolAdminService.admitStudent(schoolA, {
    fullName: inquiryA.student_name,
    grade: inquiryA.grade,
    parentPhone: inquiryA.parent_phone,
    parentName: inquiryA.parent_name,
    userNote: inquiryA.notes,
    autoEnrollGrade: true
  });

  // Verify student credentials & Phone ID for Student A
  assert.ok(admittedStudentA.student_id.startsWith('std_'), 'Student ID must start with std_');
  assert.strictEqual(admittedStudentA.full_name, 'ماجد عبد الله الحكيمي');
  assert.strictEqual(admittedStudentA.parent_phone, '967772345678', 'Parent Phone ID must be normalized to 967772345678');

  // Convert and link
  await schoolAdminService.convertInquiryToStudent(inquiryA.id, admittedStudentA.student_id);

  // 3. Verify School A's inquiry store
  const inquiriesAAfter = await schoolAdminService.getInquiries(schoolA);
  const targetA = inquiriesAAfter.find(i => i.id === inquiryA.id);
  assert.ok(targetA, 'Inquiry A must exist in School A store');
  assert.strictEqual(targetA.status, 'converted', 'School A inquiry must now have status "converted"');

  // 4. Verify School B's inquiry store is completely UNTOUCHED
  const inquiriesBAfter = await schoolAdminService.getInquiries(schoolB);
  const targetB = inquiriesBAfter.find(i => i.id === inquiryB.id);
  assert.ok(targetB, 'Inquiry B must exist in School B store');
  assert.strictEqual(targetB.status, 'pending', 'CRITICAL ISOLATION: School B inquiry must REMAIN "pending"');

  // 5. Verify Parent Directory in School A
  const parentsA = await schoolAdminService.getParents(schoolA);
  const parentRecA = parentsA.find(p => p.phone === '967772345678' || p.phone_id === '967772345678');
  assert.ok(parentRecA, 'Parent directory in School A must have new parent entry');
  assert.strictEqual(parentRecA.full_name, 'عبد الله الحكيمي');
  assert.ok(parentRecA.children_names.includes('ماجد عبد الله الحكيمي'), 'Parent record must list admitted child');

  // 6. Verify Parent Directory in School B does NOT have School A's parent
  const parentsB = await schoolAdminService.getParents(schoolB);
  const leakedParentInB = parentsB.find(p => p.phone === '967772345678' || p.phone_id === '967772345678');
  assert.strictEqual(leakedParentInB, undefined, 'CRITICAL ISOLATION: Parent from School A must not appear in School B');
});

test('CHALLENGE 2.3: Yemeni Phone ID normalization permutations', () => {
  const cases = [
    { input: '771234567', expectedPhoneId: '967771234567' },
    { input: '0771234567', expectedPhoneId: '967771234567' },
    { input: '967771234567', expectedPhoneId: '967771234567' },
    { input: '00967771234567', expectedPhoneId: '967771234567' },
    { input: '+967 771 234 567', expectedPhoneId: '967771234567' },
    { input: '+967-733-990-011', expectedPhoneId: '967733990011' },
    { input: '711 223 344', expectedPhoneId: '967711223344' }
  ];

  for (const c of cases) {
    const creds = schoolAdminService.generateParentCredentials(c.input);
    assert.strictEqual(
      creds.phoneId,
      c.expectedPhoneId,
      `Phone input "${c.input}" must normalize to "${c.expectedPhoneId}"`
    );
    assert.strictEqual(
      creds.authEmail,
      `parent_${c.expectedPhoneId}@lms-yemen.com`,
      `Auth email must match parent_${c.expectedPhoneId}@lms-yemen.com`
    );
    assert.ok(
      creds.whatsappDispatchUrl.includes(c.expectedPhoneId),
      `WhatsApp URL must target ${c.expectedPhoneId}`
    );
  }
});

test('CHALLENGE 2.4: Dual signatures and idempotency of convertInquiryToStudent', async () => {
  mockStorageObj.clear();
  const tenantId = 'school_alamal_01';

  // Signature 1: (inquiryId, studentId)
  const inq1 = await schoolAdminService.submitPublicInquiry(tenantId, {
    student_name: 'طالب توقيع أول',
    grade: '10',
    parent_name: 'ولي أمر 1',
    parent_phone: '770011223'
  });
  const res1 = await schoolAdminService.convertInquiryToStudent(inq1.id, 'std_custom_001');
  assert.ok(res1);
  const refreshed1 = await schoolAdminService.getInquiries(tenantId);
  assert.strictEqual(refreshed1.find(i => i.id === inq1.id)?.status, 'converted');

  // Signature 2: (tenantId, inquiryId)
  const inq2 = await schoolAdminService.submitPublicInquiry(tenantId, {
    student_name: 'طالب توقيع ثاني',
    grade: '11',
    parent_name: 'ولي أمر 2',
    parent_phone: '770022334'
  });
  const res2 = await schoolAdminService.convertInquiryToStudent(tenantId, inq2.id);
  assert.ok(res2);
  const refreshed2 = await schoolAdminService.getInquiries(tenantId);
  assert.strictEqual(refreshed2.find(i => i.id === inq2.id)?.status, 'converted');
});
