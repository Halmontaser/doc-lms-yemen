import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks, type LearnerProfile } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export interface PracticeQuestionDraft {
  question: string;
  options: string[];
  correct_index: number;
  hint: string;
  explanation: string;
}

/** Parse the LLM JSON into safe MCQ drafts (drops malformed items). */
export function parsePracticeQuestions(raw: string): PracticeQuestionDraft[] {
  let arr: any[] = [];
  try {
    const text = String(raw || '');
    const m = text.match(/\[[\s\S]*\]/) || text.match(/\{[\s\S]*\}/);
    if (!m) return [];
    const parsed = JSON.parse(m[0]);
    arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.questions) ? parsed.questions : []);
  } catch {
    return [];
  }
  const out: PracticeQuestionDraft[] = [];
  for (const it of arr) {
    const question = String(it?.question || it?.question_text || '').trim();
    const options = Array.isArray(it?.options)
      ? it.options.map((o: any) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
      : [];
    if (!question || options.length < 2) continue;
    const rawIdx = Number(it?.correct_index ?? it?.correctIndex ?? it?.correct);
    if (!Number.isFinite(rawIdx)) continue;
    const ci = Math.round(rawIdx);
    if (ci < 0 || ci >= options.length) continue;
    out.push({
      question,
      options,
      correct_index: ci,
      hint: String(it?.hint || '').trim(),
      explanation: String(it?.explanation || '').trim(),
    });
  }
  return out;
}

/** Generate lesson-grounded MCQ practice questions (used when the question bank is empty). */
export async function runPracticeQuestionsSkill(params: {
  topic: string;
  count?: number;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  learner?: LearnerProfile | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const count = Math.max(3, Math.min(8, Number(params.count) || 5));
  const adapted = composeAdaptiveSystemBlocks({
    skill: 'practice',
    course: params.course,
    courseInput: { title: params.topic },
    learner: params.learner,
  });
  const bundle = sanitizeAndFencePrompt(
    'أنشئ ' + count + ' أسئلة اختيار من متعدد في موضوع: ' + (params.topic || 'الدرس الحالي'),
    params.chunks,
    'student'
  );
  if (bundle.blocked) {
    return { questions: [] as PracticeQuestionDraft[], model: 'blocked', provider: 'blocked', fallbackUsed: true };
  }
  const llmRes = await executeChatWithFailover({
    task: 'practice',
    jsonMode: true,
    messages: [
      {
        role: 'system',
        content: [
          'أنت مصمم أسئلة تقويمية للمنهج اليمني. أنشئ ' + count + ' أسئلة اختيار من متعدد (٤ خيارات، إجابة صحيحة واحدة) من محتوى الدرس المرفق فقط.',
          'لكل سؤال: question (نص السؤال)، options (مصفوفة 4 خيارات)، correct_index (فهرس الخيار الصحيح 0-3)، hint (تلميح قصير)، explanation (شرح سبب صحة الإجابة).',
          'اجعل الأسئلة متدرجة الصعوبة وواضحة وخالية من الخيارات المكررة أو الغامضة، واعتمد على أمثلة الدرس.',
          'أعد JSON فقط بالشكل: {"questions":[{"question":"...","options":["...","...","...","..."],"correct_index":0,"hint":"...","explanation":"..."}]}',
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
  const questions = parsePracticeQuestions(llmRes.text);
  return {
    questions,
    model: llmRes.model,
    provider: llmRes.provider,
    fallbackUsed: Boolean(llmRes.fallbackUsed) || questions.length === 0,
  };
}
