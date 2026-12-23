import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks, type LearnerProfile } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export async function runSolveSkill(params: {
  problem: string;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  learner?: LearnerProfile | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const adapted = composeAdaptiveSystemBlocks({ skill: 'solve', course: params.course, courseInput: { subject: 'math', title: params.problem }, learner: params.learner });
  const query = 'المسألة: ' + params.problem;
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'student');
  if (bundle.blocked) return { steps: bundle.blockReason, model: 'blocked', provider: 'blocked', fallbackUsed: true };
  const llmRes = await executeChatWithFailover({
    task: 'solve',
    jsonMode: false,
    messages: [
      { role: 'system', content: ['أنت معلم رياضيات. حل المسألة خطوة بخطوة بأسلوب سقراطي: ابدأ بسؤال توجيهي، أعطِ خطوة واحدة ثم سؤالاً، ولا تكشف الإجابة النهائية دفعة واحدة. استخدم القوانين من السياق المرفق فقط.', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const steps = (llmRes.text || '').trim() || 'تعذر الحل حالياً.';
  return { steps, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}