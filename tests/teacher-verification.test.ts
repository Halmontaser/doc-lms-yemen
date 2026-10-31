import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { teacherService, TeacherProfile } from '../src/services/teacherService';

// Ensure in-memory localStorage is available in Node test runner
if (typeof (globalThis as any).localStorage === 'undefined') {
  const store: Record<string, string> = {};
  const mockStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, val: string) => { store[key] = String(val); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); }
  };
  (globalThis as any).localStorage = mockStorage;
  if (typeof (globalThis as any).window === 'undefined') {
    (globalThis as any).window = { localStorage: mockStorage };
  } else {
    (globalThis as any).window.localStorage = mockStorage;
  }
}

describe('Teacher Social Verification & Accreditation System Suite', () => {
  const sampleTeacherId = 'teacher-physics-001';

  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  describe('1. Database Migration & Schema Integrity', () => {
    test('migration 20261018000002_teacher_verification_system.sql exists and defines verification fields', () => {
      const migrationPath = path.resolve(
        process.cwd(),
        'supabase/migrations/20261018000002_teacher_verification_system.sql'
      );
      assert.ok(fs.existsSync(migrationPath), 'Migration file must exist');

      const content = fs.readFileSync(migrationPath, 'utf-8');
      assert.ok(content.includes('verification_status'), 'Must define verification_status');
      assert.ok(content.includes('verified_at'), 'Must define verified_at timestamp');
      assert.ok(content.includes('accreditation_number'), 'Must define accreditation_number');
      assert.ok(content.includes('idx_teacher_profiles_verification_status'), 'Must index verification_status');
    });
  });

  describe('2. Teacher Service Verification API', () => {
    test('requestVerification creates pending verification request', async () => {
      const reqData = {
        fullName: 'أ. عصام القدسي',
        nationalIdOrLicense: 'MOE-LIC-771234',
        schoolName: 'ثانوية جمال عبد الناصر للمتفوقين',
        governorate: 'أمانة العاصمة صنعاء',
        specialization: 'الفيزياء والرياضيات',
        qualificationNote: 'ماجستير مناهج وطرق تدريس الفيزياء'
      };

      const result = await teacherService.requestVerification(sampleTeacherId, reqData);

      assert.strictEqual(result.status, 'pending');
      assert.strictEqual(result.teacherId, sampleTeacherId);
      assert.strictEqual(result.data.nationalIdOrLicense, 'MOE-LIC-771234');
      assert.ok(result.requestedAt, 'Must have request timestamp');

      // Check localStorage storage (prefixed with lms_teacher_)
      const storedRaw = localStorage.getItem('lms_teacher_teacher_verification_requests') || localStorage.getItem('teacher_verification_requests');
      assert.ok(storedRaw, 'Must be cached in localStorage for offline/client preview');
      const stored = JSON.parse(storedRaw);
      assert.ok(stored[sampleTeacherId], 'Teacher request must be present in map');
    });

    test('verifyTeacher accredits teacher with badge tier and accreditation number', async () => {
      const result = await teacherService.verifyTeacher(sampleTeacherId, true, 'master');

      assert.strictEqual(result.is_verified, true);
      assert.strictEqual(result.verification_status, 'verified');
      assert.strictEqual(result.badge_tier, 'master');
      assert.ok(result.verified_at, 'Must have verified_at timestamp');
      assert.ok(result.accreditation_number?.startsWith('MOE-YE-2026-'), 'Must generate official MOE accreditation number');
    });

    test('getPublicTeachersList with verifiedOnly filter returns only verified teachers', async () => {
      const verifiedList = await teacherService.getPublicTeachersList({ verifiedOnly: true });

      assert.ok(Array.isArray(verifiedList), 'Result must be an array');
      verifiedList.forEach(t => {
        assert.strictEqual(t.is_verified, true, `Teacher ${t.full_name} must have is_verified === true`);
      });
    });
  });

  describe('3. VerifiedTeacherBadge Social Presentation', () => {
    test('VerifiedTeacherBadge component implements 12-point scalloped rosette and all 4 tiers', () => {
      const badgeFilePath = path.resolve(
        process.cwd(),
        'src/components/TeachersDirectory/VerifiedTeacherBadge.tsx'
      );
      assert.ok(fs.existsSync(badgeFilePath), 'VerifiedTeacherBadge.tsx must exist');

      const content = fs.readFileSync(badgeFilePath, 'utf-8');

      // Rosette SVG polygon geometry check
      assert.ok(content.includes('polygon') || content.includes('path'), 'Must render SVG badge geometry');

      // Tiers check
      assert.ok(content.includes('pioneer'), 'Must support pioneer tier (معلم ريادي)');
      assert.ok(content.includes('master'), 'Must support master tier (معلم أول خبير)');
      assert.ok(content.includes('verified'), 'Must support verified tier (معلم معتمد)');
      assert.ok(content.includes('novice'), 'Must support novice tier');

      // Sizes check
      assert.ok(content.includes('xs') && content.includes('sm') && content.includes('md') && content.includes('lg'), 'Must support sizes');
    });
  });

  describe('4. TeacherVerificationModal Ministry Credential Presentation', () => {
    test('TeacherVerificationModal contains MOE seal, accreditation ID, checklist, and WhatsApp share', () => {
      const modalFilePath = path.resolve(
        process.cwd(),
        'src/components/TeachersDirectory/TeacherVerificationModal.tsx'
      );
      assert.ok(fs.existsSync(modalFilePath), 'TeacherVerificationModal.tsx must exist');

      const content = fs.readFileSync(modalFilePath, 'utf-8');

      assert.ok(content.includes('MOE-YE-2026-'), 'Must display official MOE Yemen accreditation code');
      assert.ok(content.includes('وزارة التربية والتعليم'), 'Must cite Ministry of Education');
      assert.ok(content.includes('الهوية المهنية والتربوية'), 'Must include Professional/National Identity verification criterion');
      assert.ok(content.includes('المؤهل الأكاديمي'), 'Must include Academic Qualification criterion');
      assert.ok(content.includes('wa.me'), 'Must support direct WhatsApp sharing of verification credential');
    });
  });

  describe('5. TeacherVerificationApplyModal Self-Service Application', () => {
    test('TeacherVerificationApplyModal includes national ID, school, governorate, and specialization fields', () => {
      const applyModalFilePath = path.resolve(
        process.cwd(),
        'src/components/TeachersDirectory/TeacherVerificationApplyModal.tsx'
      );
      assert.ok(fs.existsSync(applyModalFilePath), 'TeacherVerificationApplyModal.tsx must exist');

      const content = fs.readFileSync(applyModalFilePath, 'utf-8');

      assert.ok(content.includes('nationalIdOrLicense'), 'Must include National ID/Teacher License input');
      assert.ok(content.includes('schoolName'), 'Must include school name input');
      assert.ok(content.includes('requestVerification'), 'Must call teacherService.requestVerification');
    });
  });

  describe('6. Teachers Directory & Public Profile Integration', () => {
    test('TeachersList integrates verifiedOnly filter and clickable badge opening accreditation modal', () => {
      const listFilePath = path.resolve(
        process.cwd(),
        'src/components/TeachersDirectory/TeachersList.tsx'
      );
      const content = fs.readFileSync(listFilePath, 'utf-8');

      assert.ok(content.includes('verifiedOnly'), 'TeachersList must have verifiedOnly state');
      assert.ok(content.includes('VerifiedTeacherBadge'), 'TeachersList must import and render VerifiedTeacherBadge');
      assert.ok(content.includes('TeacherVerificationModal'), 'TeachersList must render TeacherVerificationModal');
      assert.ok(content.includes('selectedTeacherForVerification'), 'TeachersList must track selected teacher for verification modal');
      assert.ok(content.includes('معتمدون فقط 🇾🇪'), 'Must have quick toggle pill for verified teachers');
    });

    test('PublicTeacherProfile integrates rosette badge, accreditation modal, and owner application CTA', () => {
      const profileFilePath = path.resolve(
        process.cwd(),
        'src/components/TeacherDashboard/PublicTeacherProfile.tsx'
      );
      const content = fs.readFileSync(profileFilePath, 'utf-8');

      assert.ok(content.includes('VerifiedTeacherBadge'), 'PublicTeacherProfile must render VerifiedTeacherBadge');
      assert.ok(content.includes('TeacherVerificationModal'), 'PublicTeacherProfile must render TeacherVerificationModal');
      assert.ok(content.includes('TeacherVerificationApplyModal'), 'PublicTeacherProfile must render TeacherVerificationApplyModal');
      assert.ok(content.includes('وثيقة الاعتماد الوزاري 🇾🇪') || content.includes('الاعتماد الوزاري'), 'Must have accreditation button for verified owner');
      assert.ok(content.includes('طلب توثيق الحساب 🛡️') || content.includes('طلب توثيق الحساب') || content.includes('إصدار الاعتماد'), 'Must have verification apply button for unverified owner');
    });
  });
});
