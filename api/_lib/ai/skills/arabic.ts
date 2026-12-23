import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks, type LearnerProfile } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export async function runI3rabSkill(params: {
  sentence: string;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  learner?: LearnerProfile | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const adapted = composeAdaptiveSystemBlocks({ skill: 'arabic', course: params.course, courseInput: { subject: 'arabic_language', title: params.sentence }, learner: params.learner });
  const query = 'أعرب الجملة التالية إعراباً تفصيلياً: ' + params.sentence;
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'student');
  if (bundle.blocked) return { i3rab: bundle.blockReason, model: 'blocked', provider: 'blocked', fallbackUsed: true };
  const llmRes = await executeChatWithFailover({
    task: 'arabic',
    jsonMode: false,
    messages: [
      { role: 'system', content: ['أنت نحوي خبير بالمنهج اليمني. أعرب الجملة إعراباً تفصيلياً: نوع الكلمة، علامة الإعراب، الموقع الإعرابي. استشهد بالقاعدة من السياق إن أمكن. أعد الإعراب كقائمة مرتبة.', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const i3rab = (llmRes.text || '').trim() || 'تعذر الإعراب حالياً.';
  return { i3rab, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}

export async function runTashkeelSkill(params: {
  text: string;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const bundle = sanitizeAndFencePrompt(params.text, [], 'student');
  if (bundle.blocked) return { tashkeel: bundle.blockReason, model: 'blocked', provider: 'blocked', fallbackUsed: true };
  const llmRes = await executeChatWithFailover({
    task: 'arabic',
    jsonMode: false,
    messages: [
      { role: 'system', content: 'أنت مدقق لغوي. شكّل النص التالي تشكيلاً كاملاً صحيحاً (الفتحة والضمة والكسرة والسكون والشدة)، وراعِ علامات الإعراب في نهاية الكلمات حسب موقعها الإعرابي. أعد النص مشكولاً فقط دون أي تعليق.' },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const tashkeel = (llmRes.text || '').trim() || 'تعذر التشكيل حالياً.';
  return { tashkeel, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}

export async function runSimplifySkill(params: {
  topic: string;
  grade?: string;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  learner?: LearnerProfile | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const adapted = composeAdaptiveSystemBlocks({ skill: 'arabic', course: params.course, courseInput: { title: params.topic, explicitGrade: params.grade }, learner: params.learner });
  const query = 'بسّط محتوى الدرس لطالب في الصف ' + (params.grade ?? 'الأدنى') + '. الموضوع: ' + params.topic;
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'student');
  if (bundle.blocked) return { simplified: bundle.blockReason, model: 'blocked', provider: 'blocked', fallbackUsed: true };
  const llmRes = await executeChatWithFailover({
    task: 'arabic',
    jsonMode: false,
    messages: [
      { role: 'system', content: ['بسّط محتوى الدرس المرفق بعبارات قصيرة وأمثلة مألوفة، دون فقدان المعنى العلمي. أعد النص المبسط مباشرة.', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const simplified = (llmRes.text || '').trim() || 'تعذر التبسيط حالياً.';
  return { simplified, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}