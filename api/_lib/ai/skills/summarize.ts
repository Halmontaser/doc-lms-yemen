import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks, type LearnerProfile } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

const LENGTH_GUIDE: Record<string, string> = {
  short: '3 نقاط مختصرة',
  medium: '5-7 نقاط مع جملة ختامية',
  long: 'فقرتين تفصيليتين',
};

export async function runSummarizeSkill(params: {
  topic: string;
  length?: 'short' | 'medium' | 'long';
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  learner?: LearnerProfile | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const guide = LENGTH_GUIDE[params.length ?? 'medium'] ?? LENGTH_GUIDE.medium;
  const adapted = composeAdaptiveSystemBlocks({ skill: 'summarize', course: params.course, courseInput: { title: params.topic }, learner: params.learner });
  const query = 'لخّص محتوى الدرس المرفق (' + guide + '). الموضوع: ' + params.topic;
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'student');
  if (bundle.blocked) return { summary: bundle.blockReason, model: 'blocked', provider: 'blocked', fallbackUsed: true };
  const llmRes = await executeChatWithFailover({
    task: 'summarize',
    jsonMode: false,
    messages: [
      { role: 'system', content: ['أنت ملخّص تعليمي. لخّص محتوى المنهج المرفق بالعربية الفصحى. أعد الملخص مباشرة بدون مقدمات.', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const summary = (llmRes.text || '').trim() || 'ملخص غير متوفر حالياً لموضوع ' + params.topic + '.';
  return { summary, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}