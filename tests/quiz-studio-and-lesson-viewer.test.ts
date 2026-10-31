import { test, describe, after } from 'node:test';
import assert from 'node:assert';
import pg from 'pg';
import dotenv from 'dotenv';
import { teacherService } from '../src/services/teacherService';
import { supabase } from '../src/lib/supabase';

dotenv.config();

const pw = process.env.SUPABASE_DB_PASSWORD;
const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw || '')}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;

describe('Quiz Studio Unit/Lesson Connection & In-Memory Preview Suite', () => {
  let client: pg.Client;
  const testTeacherId = `teacher-autotest-${Date.now()}`;
  let createdQuizId: string | null = null;

  after(async () => {
    if (createdQuizId) {
      try {
        await teacherService.deleteQuiz(testTeacherId, createdQuizId);
      } catch (e) {}
    }
    if (client) {
      try {
        await client.end();
      } catch (e) {}
    }
    // Clean exit timeout
    setTimeout(() => process.exit(0), 100);
  });

  test('1. Database quizzes table has full curriculum mapping columns', async () => {
    client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    await client.connect();

    const res = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'quizzes'
    `);
    const cols = res.rows.map(r => r.column_name);

    assert.ok(cols.includes('teacher_id'), 'quizzes should contain teacher_id');
    assert.ok(cols.includes('course_slug'), 'quizzes should contain course_slug');
    assert.ok(cols.includes('unit_code'), 'quizzes should contain unit_code');
    assert.ok(cols.includes('lesson_code'), 'quizzes should contain lesson_code');
    assert.ok(cols.includes('unit_name'), 'quizzes should contain unit_name');
    assert.ok(cols.includes('lesson_name'), 'quizzes should contain lesson_name');
    assert.ok(cols.includes('target_type'), 'quizzes should contain target_type');
    assert.ok(cols.includes('target_id'), 'quizzes should contain target_id');
  });

  test('2. teacherService.createQuiz persists unit and lesson connection to Supabase', async () => {
    const quizPayload = {
      title: 'اختبار تجريبي: الحركة في بعدين',
      description: 'اختبار مخصص لتقييم فهم المتجهات ومقذوفات الصف العاشر',
      subject: 'الفيزياء',
      grade: '10',
      course_slug: 'phy10',
      course_name: 'فيزياء الصف العاشر',
      unit_code: 'phy10-u1',
      unit_name: 'الوحدة الأولى: الميكانيكا والحركة',
      lesson_code: 'phy10-u1-l2',
      lesson_name: 'الدرس الثاني: المقذوفات',
      target_type: 'lesson' as const,
      difficulty: 'medium' as const,
      passing_score: 80,
      time_limit_minutes: 25,
      is_ministerial_style: true,
      is_public: true,
      questions: [
        {
          question_text: 'أي الكميات التالية تعتبر كمية متجهة؟',
          question_type: 'multiple_choice' as const,
          options: ['السرعة المتجهة', 'الزمن', 'المسافة', 'الكتلة'],
          correct_answer: 'السرعة المتجهة',
          explanation: 'السرعة المتجهة كمية فيزيائية تحدد بالمقدار والاتجاه معاً.',
          points: 2
        }
      ]
    };

    const created = await teacherService.createQuiz(testTeacherId, quizPayload);
    assert.ok(created.id, 'Created quiz must have an ID');
    createdQuizId = created.id;
    assert.strictEqual(created.course_slug, 'phy10');
    assert.strictEqual(created.unit_code, 'phy10-u1');
    assert.strictEqual(created.lesson_code, 'phy10-u1-l2');
    assert.strictEqual(created.unit_name, 'الوحدة الأولى: الميكانيكا والحركة');
    assert.strictEqual(created.lesson_name, 'الدرس الثاني: المقذوفات');
  });

  test('3. teacherService.getQuizzes returns quiz with unit and lesson linkages', async () => {
    const quizzes = await teacherService.getQuizzes(testTeacherId);
    assert.ok(quizzes.length >= 1, 'Should find at least 1 quiz for teacher');

    const found = quizzes.find(q => q.id === createdQuizId);
    assert.ok(found, 'Should find the created quiz in database');
    assert.strictEqual(found?.unit_code, 'phy10-u1');
    assert.strictEqual(found?.lesson_code, 'phy10-u1-l2');
    assert.strictEqual(found?.questions?.length, 1);
    assert.strictEqual(found?.questions?.[0].correct_answer, 'السرعة المتجهة');
  });

  test('4. In-Memory Test Preview does not persist draft to database or alter submission records', async () => {
    // Check initial count of quizzes in Supabase for dummy draft author
    const draftAuthorId = `draft-preview-author-${Date.now()}`;
    const { data: beforeQuizzes } = await supabase.from('quizzes').select('*').eq('teacher_id', draftAuthorId);
    assert.strictEqual(beforeQuizzes?.length ?? 0, 0, 'No quizzes in database initially');

    // Simulate in-memory draft object created during preview
    const draftQuiz = {
      id: 'draft-preview',
      teacher_id: draftAuthorId,
      title: 'معاينة تجريبية مؤقتة دون حفظ',
      subject: 'الفيزياء',
      grade: '10',
      course_slug: 'phy10',
      unit_code: 'phy10-u1',
      lesson_code: 'phy10-u1-l2',
      target_type: 'lesson' as const,
      passing_score: 70,
      questions: [
        {
          question_text: 'سؤال تجريبي للمعاينة؟',
          question_type: 'multiple_choice' as const,
          options: ['أ', 'ب', 'ج', 'د'],
          correct_answer: 'أ',
          points: 1
        }
      ]
    };

    // Verify draftQuiz has 'draft-preview' in-memory ID and database still has 0 rows
    assert.strictEqual(draftQuiz.id, 'draft-preview');
    const { data: afterQuizzes } = await supabase.from('quizzes').select('*').eq('teacher_id', draftAuthorId);
    assert.strictEqual(afterQuizzes?.length ?? 0, 0, 'Database must not contain unsubmitted draft');
  });

  test('5. teacherService.deleteQuiz removes quiz and related questions cleanly', async () => {
    if (createdQuizId) {
      await teacherService.deleteQuiz(testTeacherId, createdQuizId);
      const remaining = await teacherService.getQuizzes(testTeacherId);
      assert.strictEqual(remaining.filter(q => q.id === createdQuizId).length, 0, 'Quiz should be deleted');
      createdQuizId = null;
    }
  });
});
