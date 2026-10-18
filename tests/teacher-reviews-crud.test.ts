import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { teacherService, TeacherReview } from '../src/services/teacherService';

describe('Teacher Reviews & Student Comments CRUD Suite', () => {
  const testTeacherId = 'teacher-physics-test-001';
  const testStudentId1 = 'student-test-uuid-001';
  const testStudentId2 = 'student-test-uuid-002';

  // Clear localStorage before each test
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  describe('1. Create (C): submitReview', () => {
    test('submits a new student review with rating and text', async () => {
      const reviewPayload = {
        teacher_id: testTeacherId,
        student_id: testStudentId1,
        student_name: 'أصيل اليماني (طالب ثالث ثانوي)',
        student_avatar: 'https://images.unsplash.com/student1.webp',
        rating: 5,
        review_text: 'شرح متميز جداً للميكانيكا والفيزياء الذرية، شكراً أستاذ!'
      };

      const result = await teacherService.submitReview(reviewPayload);

      assert.ok(result.id, 'Created review must have an id');
      assert.strictEqual(result.teacher_id, testTeacherId);
      assert.strictEqual(result.student_id, testStudentId1);
      assert.strictEqual(result.rating, 5);
      assert.strictEqual(result.review_text, reviewPayload.review_text);
      assert.strictEqual(result.student_name, reviewPayload.student_name);
      assert.ok(result.created_at, 'Created review must have created_at timestamp');
    });

    test('upserts/replaces existing review if student submits again', async () => {
      const initial = await teacherService.submitReview({
        teacher_id: testTeacherId,
        student_id: testStudentId1,
        student_name: 'أصيل اليماني',
        rating: 4,
        review_text: 'شرح جيد'
      });

      const updated = await teacherService.submitReview({
        id: initial.id,
        teacher_id: testTeacherId,
        student_id: testStudentId1,
        student_name: 'أصيل اليماني',
        rating: 5,
        review_text: 'بعد متابعة بقية الفصول، الشرح ممتاز جداً ومستوفي كافة أسئلة الأتمتة'
      });

      const all = await teacherService.getReviews(testTeacherId);
      const studentReviews = all.filter(r => r.student_id === testStudentId1);

      assert.strictEqual(studentReviews.length, 1, 'Student should only have 1 active review per teacher');
      assert.strictEqual(studentReviews[0].rating, 5);
      assert.strictEqual(studentReviews[0].review_text, updated.review_text);
    });
  });

  describe('2. Read (R): getReviews & Rating Aggregation', () => {
    test('fetches all reviews for a teacher including seed fallbacks when storage is empty', async () => {
      const reviews = await teacherService.getReviews('unknown-teacher-fallback-test');
      assert.ok(Array.isArray(reviews), 'getReviews must return an array');
      assert.ok(reviews.length >= 2, 'Fallback should provide default verified seed reviews');
      assert.ok(reviews[0].review_text, 'Each review must have review_text');
      assert.ok(reviews[0].rating >= 1 && reviews[0].rating <= 5, 'Rating must be between 1 and 5');
    });

    test('calculates correct teacher rating statistics from reviews', () => {
      const testReviews: TeacherReview[] = [
        {
          id: 'r1',
          teacher_id: testTeacherId,
          student_id: 's1',
          rating: 5,
          review_text: 'ممتاز',
          created_at: new Date().toISOString()
        },
        {
          id: 'r2',
          teacher_id: testTeacherId,
          student_id: 's2',
          rating: 4,
          review_text: 'جيد جدا',
          created_at: new Date().toISOString()
        },
        {
          id: 'r3',
          teacher_id: testTeacherId,
          student_id: 's3',
          rating: 5,
          review_text: 'رائع',
          created_at: new Date().toISOString()
        }
      ];

      const stats = teacherService.calculateTeacherRating(testReviews);
      // (5 + 4 + 5) / 3 = 14 / 3 = 4.666... => 4.7
      assert.strictEqual(stats.rating, 4.7);
      assert.strictEqual(stats.reviews_count, 3);
    });

    test('handles empty reviews list gracefully with fallback 5.0 and 0 count', () => {
      const stats = teacherService.calculateTeacherRating([]);
      assert.strictEqual(stats.rating, 5.0);
      assert.strictEqual(stats.reviews_count, 0);
    });
  });

  describe('3. Update (U): updateReview', () => {
    test('updates review rating, text, and sets updated_at timestamp', async () => {
      const created = await teacherService.submitReview({
        teacher_id: testTeacherId,
        student_id: testStudentId2,
        student_name: 'ريم صنعاء (طالبة ثاني ثانوي)',
        rating: 3,
        review_text: 'الشرح يحتاج مزيد من الأمثلة'
      });

      const updated = await teacherService.updateReview(
        created.id,
        {
          rating: 5,
          review_text: 'تمت إضافة أمثلة تطبيقية ممتازة في الحصص المباشرة، تقييمي الآن 5 نجوم!'
        },
        testStudentId2,
        testTeacherId
      );

      assert.ok(updated, 'updateReview must return updated review');
      assert.strictEqual(updated.id, created.id);
      assert.strictEqual(updated.rating, 5);
      assert.strictEqual(updated.review_text, 'تمت إضافة أمثلة تطبيقية ممتازة في الحصص المباشرة، تقييمي الآن 5 نجوم!');
      assert.ok(updated.updated_at, 'updated_at timestamp must be set');

      // Verify persistence in getReviews
      const all = await teacherService.getReviews(testTeacherId);
      const target = all.find(r => r.id === created.id);
      assert.ok(target, 'Updated review must exist in getReviews');
      assert.strictEqual(target.rating, 5);
      assert.ok(target.updated_at);
    });
  });

  describe('4. Delete (D): deleteReview', () => {
    test('deletes review and removes from cached reviews list', async () => {
      const created = await teacherService.submitReview({
        teacher_id: testTeacherId,
        student_id: 'student-to-delete',
        student_name: 'طالب سيتم حذف تعليقه',
        rating: 1,
        review_text: 'تعليق غير لائق سيتم حذفه'
      });

      const initialList = await teacherService.getReviews(testTeacherId);
      assert.ok(initialList.some(r => r.id === created.id), 'Review must be present initially');

      const success = await teacherService.deleteReview(created.id, 'student-to-delete', testTeacherId);
      assert.strictEqual(success, true, 'deleteReview must return true');

      const afterList = await teacherService.getReviews(testTeacherId);
      assert.ok(!afterList.some(r => r.id === created.id), 'Review must be removed after deletion');
    });
  });

  describe('5. UI Architecture & CRUD Integration in PublicTeacherProfile.tsx', () => {
    const profilePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/PublicTeacherProfile.tsx');
    const content = fs.readFileSync(profilePath, 'utf-8');

    test('implements rating distribution analytics and star breakdown', () => {
      assert.ok(content.includes('ratingStats = useMemo('), 'Must compute ratingStats');
      assert.ok(content.includes('selectedStarFilter'), 'Must manage selectedStarFilter state');
      assert.ok(content.includes('displayedReviews = useMemo('), 'Must filter reviews by selected star rating');
      assert.ok(content.includes('بناءً على'), 'Must show total reviews count description');
    });

    test('detects existing student review and shows "تقييمك المنشور لهذا المعلم" card', () => {
      assert.ok(content.includes('existingStudentReview = useMemo('), 'Must detect if student already has a review');
      assert.ok(content.includes('تقييمك المنشور لهذا المعلم'), 'Must render existing review highlight banner');
      assert.ok(content.includes('handleStartEdit'), 'Must wire up Edit button');
      assert.ok(content.includes('handleStartDelete'), 'Must wire up Delete button');
    });

    test('supports Edit Mode with pre-filled inputs and cancel option', () => {
      assert.ok(content.includes('editingReview'), 'Must manage editingReview state');
      assert.ok(content.includes('handleCancelEdit'), 'Must provide cancel edit option');
      assert.ok(content.includes('حفظ التعديلات'), 'Must have Save Changes button in edit mode');
    });

    test('implements safe Delete confirmation modal', () => {
      assert.ok(content.includes('deleteConfirmReview'), 'Must manage deleteConfirmReview state');
      assert.ok(content.includes('handleConfirmDelete'), 'Must implement handleConfirmDelete');
      assert.ok(content.includes('تأكيد حذف التقييم'), 'Must render Delete confirmation modal');
    });

    test('displays student avatar, "تقييمي" tag, and "معدل" indicator on review cards', () => {
      assert.ok(content.includes('studentInitial'), 'Must compute student initials for fallback avatar');
      assert.ok(content.includes('تقييمي'), 'Must render "تقييمي" tag for author');
      assert.ok(content.includes('(معدل)') || content.includes('تم التعديل'), 'Must indicate edited reviews');
      assert.ok(content.includes('isAuthor || isOwner'), 'Must allow deletion by author or teacher owner');
    });

    test('recalculates teacher rating dynamically upon review mutations', () => {
      assert.ok(
        content.includes('teacherService.calculateTeacherRating('),
        'Must recalculate profile rating using calculateTeacherRating'
      );
    });
  });

  describe('6. Database Migration File Integrity', () => {
    const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/20261018000001_teacher_reviews_crud.sql');

    test('migration file exists and configures updated_at and RLS policies', () => {
      assert.ok(fs.existsSync(migrationPath), 'Migration file must exist');
      const sql = fs.readFileSync(migrationPath, 'utf-8');

      assert.ok(sql.includes('updated_at TIMESTAMPTZ'), 'Must add updated_at column');
      assert.ok(sql.includes('student_name TEXT'), 'Must add student_name column');
      assert.ok(sql.includes('student_avatar TEXT'), 'Must add student_avatar column');
      assert.ok(sql.includes('FOR UPDATE'), 'Must include RLS UPDATE policy');
      assert.ok(sql.includes('FOR DELETE'), 'Must include RLS DELETE policy');
      assert.ok(sql.includes('auth.uid() = teacher_id'), 'Must permit teacher owner moderation');
    });
  });
});
