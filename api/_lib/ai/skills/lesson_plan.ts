import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, validateSkillOutput, type RetrievedChunk, type ValidatedLessonPlanOutput } from '../guardrails';
import { composeAdaptiveSystemBlocks, type LearnerProfile } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export async function runLessonPlanSkill(params: {
  lessonName: string;
  subject: string;
  grade: string;
  courseSlug?: string;
  course?: ResolvedK12Course | null;
  learner?: LearnerProfile | null;
  durationMinutes?: number;
  teachingMode?: 'lms_yemen' | 'traditional';
  chunks: RetrievedChunk[];
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const mode = params.teachingMode === 'traditional' ? 'traditional' : 'lms_yemen';
  const adapted = composeAdaptiveSystemBlocks({
    skill: 'lesson_plan',
    course: params.course,
    courseInput: {
      courseSlug: params.courseSlug,
      subject: params.subject,
      title: params.lessonName,
      explicitGrade: params.grade,
    },
    learner: params.learner,
  });
  const query =
    mode === 'traditional'
      ? `أعد دفتر تحضير صفي تقليدي بدون منصة أو أجهزة لدرس "${params.lessonName}" مادة "${params.subject}" الصف ${adapted.course.grade} مدة ${params.durationMinutes || 45} دقيقة.`
      : `أعد دفتر تحضير ذكي وفق منصة المدرسة الرقمية لدرس "${params.lessonName}" مادة "${params.subject}" الصف ${adapted.course.grade} مدة ${params.durationMinutes || 45} دقيقة.`;

  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'teacher');
  const llmRes = await executeChatWithFailover({
    task: 'lesson_plan',
    jsonMode: true,
    messages: [
      {
        role: 'system',
        content: [
          'أنت موجه تربوي معتمد للمنهج اليمني. أرجع كائن JSON فقط يحتوي المفاتيح: objectives (مصفوفة), strategies (مصفوفة), aids (مصفوفة), intro, activities, summary, evaluation, homework.',
          mode === 'traditional'
            ? 'يُمنع ذكر أي أدوات رقمية أو محاكاة PhET أو منصة إلكترونية؛ اقتصر على الكتاب المدرسي والسبورة.'
            : '',
          adapted.pedagogyBlock,
          bundle.fencedContext,
        ]
          .filter(Boolean)
          .join('\n\n'),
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

  const checked = validateSkillOutput<ValidatedLessonPlanOutput>('lesson_plan', parsed);
  const fallbackPlan: ValidatedLessonPlanOutput = {
    objectives: [`أن يستوعب الطالب المفاهيم الأساسية لدرس "${params.lessonName}".`],
    strategies: ['الحوار والمناقشة', 'العصف الذهني'],
    aids: mode === 'traditional' ? ['الكتاب المدرسي', 'السبورة'] : ['الكتاب المدرسي', 'الأنشطة التفاعلية'],
    intro: `تمهيد ومراجعة لموضوع ${params.lessonName} (5 دقائق).`,
    activities: `شرح وتحليل فقرات ${params.lessonName} وتطبيق الأنشطة (30 دقيقة).`,
    summary: `تلخيص القاعدة الرئيسية لدرس ${params.lessonName} (10 دقائق).`,
    evaluation: `أسئلة تقويمية من درس ${params.lessonName}.`,
    homework: `حل تمارين الكتاب المدرسي لدرس ${params.lessonName}.`,
  };

  return {
    plan: checked.ok ? checked.value : fallbackPlan,
    validated: checked.ok,
    model: llmRes.model,
    tokensIn: llmRes.tokensIn,
    tokensOut: llmRes.tokensOut,
    fallbackUsed: llmRes.fallbackUsed || !checked.ok,
  };
}
