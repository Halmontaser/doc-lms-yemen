import { executeChatWithFailover } from '../provider-adapter';
import { normalizeQuestionHash } from '../curriculum-extractor';
import {
  sanitizeAndFencePrompt,
  validateSkillOutput,
  type RetrievedChunk,
  type ValidatedExamItem,
} from '../guardrails';
import { composeAdaptiveSystemBlocks, type LearnerProfile } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export async function runExamSkill(
  admin: any,
  teacherId: string,
  params: {
    courseSlug: string;
    unitCode?: string;
    lessonCode?: string;
    lessonId?: string;
    title: string;
    numQuestions?: number;
    difficulty?: 'easy' | 'medium' | 'hard';
    course?: ResolvedK12Course | null;
    learner?: LearnerProfile | null;
    chunks: RetrievedChunk[];
    fetchImpl?: typeof fetch;
    env?: Record<string, string | undefined>;
  }
) {
  const count = Math.max(1, Math.min(20, params.numQuestions || 5));
  const adapted = composeAdaptiveSystemBlocks({
    skill: 'exam',
    course: params.course,
    courseInput: { courseSlug: params.courseSlug, title: params.title },
    learner: params.learner,
    persona: 'quizmaster',
  });
  const bundle = sanitizeAndFencePrompt(
    `أنشئ ${count} أسئلة اختبارية لمقرر ${params.courseSlug} (${adapted.course.canonicalArabicTitle}) بعنوان "${params.title}" بمستوى ${params.difficulty || 'medium'}.`,
    params.chunks,
    'teacher'
  );

  const llmRes = await executeChatWithFailover({
    task: 'exam',
    jsonMode: true,
    messages: [
      {
        role: 'system',
        content: [
          `أنت خبير تقويم تربوي. أرجع JSON فقط بصيغة {"questions": [{"question_text": "...", "question_type": "mcq"|"true_false"|"short_answer", "options": ["..."], "correct_answer": "...", "explanation": "...", "difficulty": "easy"|"medium"|"hard"}]}.`,
          adapted.pedagogyBlock,
          bundle.fencedContext,
        ].join('\n\n'),
      },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });

  let parsed: unknown = null;
  try {
    const match = llmRes.text.match(/\{[\s\S]*\}/);
    parsed = match ? JSON.parse(match[0]) : null;
  } catch {
    parsed = null;
  }

  const checked = validateSkillOutput<{ questions: ValidatedExamItem[] }>('exam', parsed);
  const questions: ValidatedExamItem[] = checked.ok
    ? checked.value.questions
    : [
        {
          question_text: `اختر الإجابة الصحيحة حول موضوع ${params.title}`,
          question_type: 'mcq',
          options: ['المفهوم الأساسي في الدرس', 'خيار غير صحيح 1', 'خيار غير صحيح 2', 'خيار غير صحيح 3'],
          correct_answer: 'المفهوم الأساسي في الدرس',
          difficulty: params.difficulty || 'medium',
        },
      ];

  const insertedQuestionIds: string[] = [];
  const gradeMatch = params.courseSlug.match(/(\d{1,2})/);
  const grade = gradeMatch ? Number(gradeMatch[1]) : null;

  if (admin && typeof admin.from === 'function') {
    for (const q of questions) {
      const normalizedHash = normalizeQuestionHash(`${params.courseSlug}:${params.lessonId || params.lessonCode || 'general'}`, q.question_text);
      const upsertBuilder = admin.from('question_bank').upsert(
        {
          grade,
          subject_code: params.courseSlug,
          unit_code: params.unitCode || null,
          lesson_code: params.lessonCode || null,
          lesson_id: params.lessonId || null,
          question_text: q.question_text,
          question_type: q.question_type,
          options: q.options,
          correct_answer: q.correct_answer,
          explanation: q.explanation || null,
          hint: q.hint || null,
          difficulty: q.difficulty || 'medium',
          source: 'deeptutor',
          author_id: teacherId,
          normalized_hash: normalizedHash,
          is_published: false,
        },
        { onConflict: 'dedup_scope_key,normalized_hash', ignoreDuplicates: true }
      );
      const upsertRes = typeof upsertBuilder?.select === 'function'
        ? await upsertBuilder.select('id').maybeSingle()
        : await upsertBuilder;
      if (upsertRes?.error) {
        console.error('[AI Exam] question_bank upsert failed:', upsertRes.error.message || upsertRes.error);
      }
      const qRow = Array.isArray(upsertRes?.data) ? upsertRes.data[0] : upsertRes?.data;
      let questionId = qRow?.id ? String(qRow.id) : null;
      if (!questionId && !upsertRes?.error) {
        const lookupBase = admin.from('question_bank').select('id').eq('normalized_hash', normalizedHash);
        const scopedLookup = params.lessonId
          ? lookupBase.eq('lesson_id', params.lessonId)
          : typeof lookupBase.is === 'function'
          ? lookupBase.is('lesson_id', null)
          : lookupBase;
        const { data: existingQ } = await scopedLookup.maybeSingle();
        if (existingQ?.id) questionId = String(existingQ.id);
      }
      if (questionId) insertedQuestionIds.push(questionId);
    }

    const { data: paperRow } = await admin
      .from('ai_exam_papers')
      .insert({
        teacher_id: teacherId,
        course_slug: params.courseSlug,
        title: params.title,
        question_ids: insertedQuestionIds,
        payload: { questions },
        status: 'draft',
      })
      .select('id, teacher_id, course_slug, title, question_ids, payload, status')
      .maybeSingle();

    return {
      paper: paperRow || {
        id: `draft-exam-${Date.now()}`,
        teacher_id: teacherId,
        course_slug: params.courseSlug,
        title: params.title,
        question_ids: insertedQuestionIds,
        payload: { questions },
        status: 'draft',
      },
      fallbackUsed: Boolean(llmRes.fallbackUsed) || !checked.ok,
      model: llmRes.model,
      tokensIn: llmRes.tokensIn,
      tokensOut: llmRes.tokensOut,
    };
  }

  return {
    paper: {
      id: `draft-exam-${Date.now()}`,
      teacher_id: teacherId,
      course_slug: params.courseSlug,
      title: params.title,
      question_ids: insertedQuestionIds,
      payload: { questions },
      status: 'draft',
    },
    fallbackUsed: Boolean(llmRes.fallbackUsed) || !checked.ok,
    model: llmRes.model,
    tokensIn: llmRes.tokensIn,
    tokensOut: llmRes.tokensOut,
  };
}
