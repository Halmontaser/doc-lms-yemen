/**
 * Unified Question Bank Router
 * Serves filterable questions from Supabase `question_bank` (with fallback to `lessons.metadata.questions`
 * and optional DeepTutor `/api/v1/questions`), plus teacher/admin CRUD and student attempt scoring.
 */
import crypto from 'crypto';
import { resolveDeepTutorServerUrl } from './deeptutor_router';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionSource = 'official' | 'book' | 'teacher' | 'deeptutor';
export type QuestionType = 'mcq' | 'true_false' | 'short_answer';

export interface QuestionBankItem {
  id: string;
  grade?: number | null;
  subject_code: string;
  subject_name?: string | null;
  unit_code?: string | null;
  unit_name?: string | null;
  lesson_code?: string | null;
  lesson_name?: string | null;
  question_text: string;
  question_type: QuestionType;
  options: string[];
  correct_answer: string;
  explanation?: string | null;
  hint?: string | null;
  difficulty: QuestionDifficulty;
  source: QuestionSource;
  author_id?: string | null;
  is_published: boolean;
  created_at?: string;
}

export interface QuestionBankRouterOptions {
  fetchImpl?: typeof fetch;
  defaultDeepTutorUrl?: string;
}

const VALID_DIFFICULTIES = new Set<QuestionDifficulty>(['easy', 'medium', 'hard']);
const VALID_SOURCES = new Set<QuestionSource>(['official', 'book', 'teacher', 'deeptutor']);
const VALID_TYPES = new Set<QuestionType>(['mcq', 'true_false', 'short_answer']);
const TEACHER_OR_ADMIN_ROLES = new Set(['teacher', 'school_admin', 'super_admin', 'admin']);

export function validateQuestionPayload(body: any): { ok: true; value: Partial<QuestionBankItem> } | { ok: false; reason: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, reason: 'بيانات السؤال غير صالحة.' };
  }
  const questionText = typeof body.question_text === 'string' ? body.question_text.trim() : '';
  const subjectCode = typeof body.subject_code === 'string' ? body.subject_code.trim() : '';
  const correctAnswer = typeof body.correct_answer === 'string' ? body.correct_answer.trim() : '';

  if (!questionText || questionText.length > 2000) {
    return { ok: false, reason: 'نص السؤال مطلوب ويجب ألا يتجاوز 2000 حرف.' };
  }
  if (!subjectCode || subjectCode.length > 64) {
    return { ok: false, reason: 'رمز المادة (subject_code) مطلوب.' };
  }
  if (!correctAnswer || correctAnswer.length > 1000) {
    return { ok: false, reason: 'الإجابة الصحيحة مطلوبة.' };
  }

  const questionType: QuestionType = VALID_TYPES.has(body.question_type) ? body.question_type : 'mcq';
  const difficulty: QuestionDifficulty = VALID_DIFFICULTIES.has(body.difficulty) ? body.difficulty : 'medium';
  const source: QuestionSource = VALID_SOURCES.has(body.source) ? body.source : 'teacher';
  const options: string[] = Array.isArray(body.options)
    ? body.options.map((o: any) => String(o).trim()).filter(Boolean).slice(0, 8)
    : [];

  if (questionType === 'mcq' && options.length < 2) {
    return { ok: false, reason: 'أسئلة الاختيار من متعدد تتطلب خيارين على الأقل.' };
  }

  const grade = body.grade !== undefined && body.grade !== null && body.grade !== ''
    ? Number(body.grade)
    : null;
  if (grade !== null && (!Number.isInteger(grade) || grade < 1 || grade > 12)) {
    return { ok: false, reason: 'الصف الدراسي يجب أن يكون بين 1 و 12.' };
  }

  return {
    ok: true,
    value: {
      grade,
      subject_code: subjectCode,
      subject_name: body.subject_name ? String(body.subject_name).trim() : null,
      unit_code: body.unit_code ? String(body.unit_code).trim() : null,
      unit_name: body.unit_name ? String(body.unit_name).trim() : null,
      lesson_code: body.lesson_code ? String(body.lesson_code).trim() : null,
      lesson_name: body.lesson_name ? String(body.lesson_name).trim() : null,
      question_text: questionText,
      question_type: questionType,
      options,
      correct_answer: correctAnswer,
      explanation: body.explanation ? String(body.explanation).trim() : null,
      hint: body.hint ? String(body.hint).trim() : null,
      difficulty,
      source,
      is_published: body.is_published !== false,
    },
  };
}

export function scoreQuestionAttempt(
  items: Array<{ id: string; correct_answer: string }>,
  answers: Record<string, string>
): { total: number; correct: number; scorePercent: number; xpEarned: number } {
  const total = items.length;
  if (total === 0) return { total: 0, correct: 0, scorePercent: 0, xpEarned: 0 };

  let correct = 0;
  for (const item of items) {
    const userAns = String(answers[item.id] ?? '').trim();
    const expected = String(item.correct_answer ?? '').trim();
    if (userAns && expected && userAns.toLowerCase() === expected.toLowerCase()) {
      correct += 1;
    }
  }
  const scorePercent = Math.round((correct / total) * 100);
  const xpEarned = correct * 10 + (scorePercent >= 80 ? 20 : 0);
  return { total, correct, scorePercent, xpEarned };
}

export function registerQuestionBankRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  authenticateUser: any,
  options: QuestionBankRouterOptions = {}
) {
  const fetchFn = options.fetchImpl || fetch;

  // ── 1. Query Question Bank (supports filters + optional DeepTutor aggregation) ──
  app.get('/api/question-bank', async (req: any, res: any) => {
    const admin = getSupabaseAdmin();
    const subjectCode = String(req.query?.subjectCode || '').trim();
    const unitCode = String(req.query?.unitCode || '').trim();
    const lessonCode = String(req.query?.lessonCode || '').trim();
    const difficulty = String(req.query?.difficulty || '').trim();
    const source = String(req.query?.source || '').trim();
    const search = String(req.query?.search || '').trim();
    const gradeRaw = req.query?.grade;
    const grade = gradeRaw !== undefined && gradeRaw !== '' ? Number(gradeRaw) : null;
    const limit = Math.min(Math.max(Number(req.query?.limit || 30), 1), 100);
    const offset = Math.max(Number(req.query?.offset || 0), 0);

    const items: QuestionBankItem[] = [];

    // 1A. Primary `question_bank` table
    try {
      let query = admin
        .from('question_bank')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (subjectCode) query = query.eq('subject_code', subjectCode);
      if (unitCode) query = query.eq('unit_code', unitCode);
      if (lessonCode) query = query.eq('lesson_code', lessonCode);
      if (grade !== null && Number.isInteger(grade)) query = query.eq('grade', grade);
      if (VALID_DIFFICULTIES.has(difficulty as QuestionDifficulty)) query = query.eq('difficulty', difficulty);
      if (VALID_SOURCES.has(source as QuestionSource)) query = query.eq('source', source);
      if (search) query = query.ilike('question_text', `%${search}%`);

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          items.push({
            ...row,
            options: Array.isArray(row.options) ? row.options : [],
          });
        }
      }
    } catch {
      // Table may not exist yet in some environments; fall back gracefully
    }

    // 1B. Optional DeepTutor AI Question Bank augmentation
    if ((!source || source === 'deeptutor') && items.length < limit) {
      try {
        const dtUrl = resolveDeepTutorServerUrl(req.query?.serverUrl as string | undefined, options.defaultDeepTutorUrl);
        const qs = new URLSearchParams({ limit: String(Math.min(10, limit - items.length)) });
        if (subjectCode) qs.set('book_id', subjectCode);
        if (lessonCode) qs.set('module_id', lessonCode);
        const dtRes = await fetchFn(`${dtUrl}/api/v1/questions?${qs.toString()}`);
        if (dtRes.ok) {
          const dtJson = await dtRes.json();
          if (Array.isArray(dtJson.questions)) {
            for (const q of dtJson.questions) {
              const qText = String(q.question || q.question_text || '').trim();
              if (!qText) continue;
              if (search && !qText.toLowerCase().includes(search.toLowerCase())) continue;
              const opts = Array.isArray(q.options) ? q.options.map((o: any) => String(o)) : [];
              items.push({
                id: String(q.id || `dt-${crypto.randomUUID()}`),
                grade: grade ?? null,
                subject_code: subjectCode || String(q.book_id || 'general'),
                unit_code: unitCode || null,
                lesson_code: lessonCode || String(q.module_id || ''),
                question_text: qText,
                question_type: opts.length > 0 ? 'mcq' : 'short_answer',
                options: opts,
                correct_answer: String(q.expected_answer || q.correct_answer || opts[0] || ''),
                explanation: q.explanation || null,
                hint: q.hint || null,
                difficulty: VALID_DIFFICULTIES.has(q.difficulty) ? q.difficulty : 'medium',
                source: 'deeptutor',
                is_published: true,
              });
            }
          }
        }
      } catch {
        // DeepTutor server offline — silently skip
      }
    }

    return res.json({
      items: items.slice(0, limit),
      total: items.length,
      limit,
      offset,
    });
  });

  // ── 2. Create Question (Teacher / Admin) ──
  app.post('/api/question-bank', authenticateUser, async (req: any, res: any) => {
    const role = String(req.user?.role || req.user?.user_metadata?.role || 'student').toLowerCase();
    if (!TEACHER_OR_ADMIN_ROLES.has(role)) {
      return res.status(403).json({ error: 'إضافة الأسئلة متاحة للمعلمين والمشرفين فقط.' });
    }

    const check = validateQuestionPayload(req.body);
    if ('reason' in check) {
      return res.status(400).json({ error: check.reason });
    }

    const admin = getSupabaseAdmin();
    try {
      const payload = {
        ...check.value,
        author_id: req.user.id,
      };
      const { data, error } = await admin.from('question_bank').insert(payload).select().single();
      if (error) {
        return res.status(500).json({ error: error.message || 'تعذر حفظ السؤال.' });
      }
      return res.status(201).json({ item: data });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'خطأ غير متوقع أثناء الحفظ.' });
    }
  });

  // ── 3. Delete Question (Owner or Admin) ──
  app.delete('/api/question-bank/:id', authenticateUser, async (req: any, res: any) => {
    const id = String(req.params?.id || '').trim();
    if (!id) return res.status(400).json({ error: 'معرف السؤال مطلوب.' });

    const role = String(req.user?.role || req.user?.user_metadata?.role || 'student').toLowerCase();
    if (!TEACHER_OR_ADMIN_ROLES.has(role)) {
      return res.status(403).json({ error: 'حذف الأسئلة متاح للمعلمين والمشرفين فقط.' });
    }

    const admin = getSupabaseAdmin();
    try {
      let query = admin.from('question_bank').delete().eq('id', id);
      if (!['super_admin', 'admin'].includes(role)) {
        query = query.eq('author_id', req.user.id);
      }
      const { error } = await query;
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ deleted: true, id });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'تعذر حذف السؤال.' });
    }
  });

  // ── 4. Score Attempt ──
  app.post('/api/question-bank/attempt', authenticateUser, async (req: any, res: any) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    if (items.length === 0) {
      return res.status(400).json({ error: 'يجب إرسال قائمة الأسئلة لتقييم المحاولة.' });
    }
    const result = scoreQuestionAttempt(items, answers);
    return res.json(result);
  });
}
