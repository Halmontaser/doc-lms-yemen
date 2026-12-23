import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export interface ValidatedSlide { title: string; points: string[]; notes?: string; }

export async function runPresentationSkill(params: {
  topic: string;
  slides?: number;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const count = Math.max(4, Math.min(12, Number(params.slides) || 6));
  const adapted = composeAdaptiveSystemBlocks({ skill: 'presentation', course: params.course, courseInput: { title: params.topic }, learner: null });
  const query = 'أنشئ عرضاً تقديمياً من ' + count + ' شرائح لموضوع: ' + params.topic;
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'teacher');
  if (bundle.blocked) return { title: params.topic, slides: [], model: 'blocked', provider: 'blocked', fallbackUsed: true, error: bundle.blockReason };
  const llmRes = await executeChatWithFailover({
    task: 'presentation',
    jsonMode: true,
    messages: [
      { role: 'system', content: ['أنت مصمم عروض تعليمية بالعربية. أعد JSON فقط: { title, slides: [{ title, points: [نقاط مختصرة], notes }] }.', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  let parsed: any = null;
  try { const m = llmRes.text.match(/\{[\s\S]*\}/); parsed = m ? JSON.parse(m[0]) : null; } catch { parsed = null; }
  const slides: ValidatedSlide[] = Array.isArray(parsed?.slides) && parsed.slides.length > 0
    ? parsed.slides.map((s: any, i: number) => ({
        title: String(s?.title || 'شريحة ' + (i + 1)).trim(),
        points: Array.isArray(s?.points) ? s.points.map((p: any) => String(p ?? '').trim()).filter(Boolean).slice(0, 6) : [],
        notes: typeof s?.notes === 'string' ? s.notes.trim() : undefined,
      })).filter((s: ValidatedSlide) => s.points.length > 0)
    : [];
  const fallbackSlides: ValidatedSlide[] = Array.from({ length: Math.min(count, 4) }, (_, i) => ({
    title: 'ملخص الجزء ' + (i + 1),
    points: ['النقاط الأساسية لموضوع ' + params.topic],
    notes: '',
  }));
  return {
    title: String(parsed?.title || params.topic).trim(),
    slides: slides.length > 0 ? slides : fallbackSlides,
    model: llmRes.model,
    provider: llmRes.provider,
    fallbackUsed: llmRes.fallbackUsed,
  };
}