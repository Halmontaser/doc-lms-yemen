import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export async function runAssessmentSkill(params: {
  question: string;
  answer: string;
  rubric?: string;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const adapted = composeAdaptiveSystemBlocks({ skill: 'assessment', course: params.course, courseInput: { title: params.question }, learner: null });
  const query = ['السؤال: ' + params.question, 'إجابة الطالب: ' + params.answer].join('\n')
    + (params.rubric ? '\nمعيار التصحيح: ' + params.rubric : '');
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'teacher');
  if (bundle.blocked) return { score: 0, feedback: bundle.blockReason, correctPoints: [], model: 'blocked', provider: 'blocked', fallbackUsed: true };
  const llmRes = await executeChatWithFailover({
    task: 'assessment',
    jsonMode: true,
    messages: [
      { role: 'system', content: ['أنت مصحح تربوي. قيم الإجابة المفتوحة بمقياس 0-4 حسب الاستحقاق (قيم المعنى لا التطابق الحرفي). أعد JSON فقط: { score (عدد صحيح 0-4), feedback (تعليق عربي مختصر), correct_points (مصفوفة نقاط صحيحة ذكرها الطالب) }.', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  let parsed: any = null;
  try { const m = llmRes.text.match(/\{[\s\S]*\}/); parsed = m ? JSON.parse(m[0]) : null; } catch { parsed = null; }
  const score = Math.max(0, Math.min(4, Number.isFinite(Number(parsed?.score)) ? Math.round(Number(parsed.score)) : 0));
  return {
    score,
    feedback: String(parsed?.feedback || '').trim(),
    correctPoints: Array.isArray(parsed?.correct_points) ? parsed.correct_points.map((p: any) => String(p ?? '').trim()).filter(Boolean) : [],
    model: llmRes.model,
    provider: llmRes.provider,
    fallbackUsed: llmRes.fallbackUsed,
  };
}