import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

function parseJson(text: string): any | null {
  try { const m = text.match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; } catch { return null; }
}

export async function runRubricSkill(params: {
  question?: string;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const adapted = composeAdaptiveSystemBlocks({ skill: 'rubric', course: params.course, courseInput: { title: params.question }, learner: null });
  const query = 'أنشئ سلم تقدير (روبرك) من 4 مستويات (0-3) للإجابة المفتوحة عن: ' + (params.question ?? 'سؤال الدرس');
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'teacher');
  if (bundle.blocked) return { levels: [], model: 'blocked', provider: 'blocked', fallbackUsed: true, error: bundle.blockReason };
  const llmRes = await executeChatWithFailover({
    task: 'rubric',
    jsonMode: true,
    messages: [
      { role: 'system', content: ['أنت خبير تقويم تربوي. أعد JSON فقط: { levels: [{ score, criteria, description }] } حيث score من 0 إلى 3.', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const parsed = parseJson(llmRes.text);
  const levels = Array.isArray(parsed?.levels)
    ? parsed.levels.map((l: any) => ({
        score: Number.isFinite(Number(l?.score)) ? Math.max(0, Math.min(3, Math.round(Number(l.score)))) : 0,
        criteria: String(l?.criteria || '').trim(),
        description: String(l?.description || '').trim(),
      })).filter((l: any) => l.criteria)
    : [];
  return { levels, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}

export async function runFlashcardsSkill(params: {
  count?: number;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const count = Math.max(4, Math.min(16, Number(params.count) || 8));
  const adapted = composeAdaptiveSystemBlocks({ skill: 'flashcards', course: params.course, courseInput: {}, learner: null });
  const query = 'أنشئ ' + count + ' بطاقات تعليمية لأهم مصطلحات وأفكار الدرس.';
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'teacher');
  if (bundle.blocked) return { flashcards: [], model: 'blocked', provider: 'blocked', fallbackUsed: true, error: bundle.blockReason };
  const llmRes = await executeChatWithFailover({
    task: 'flashcards',
    jsonMode: true,
    messages: [
      { role: 'system', content: ['أنشئ بطاقات تعليمية بالعربية من الدرس. أعد JSON فقط: { flashcards: [{ front, back }] }.', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const parsed = parseJson(llmRes.text);
  const flashcards = Array.isArray(parsed?.flashcards)
    ? parsed.flashcards.map((f: any) => ({ front: String(f?.front || '').trim(), back: String(f?.back || '').trim() })).filter((f: any) => f.front && f.back)
    : [];
  return { flashcards, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}

export async function runWorksheetSkill(params: {
  title?: string;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const adapted = composeAdaptiveSystemBlocks({ skill: 'worksheet', course: params.course, courseInput: { title: params.title }, learner: null });
  const query = 'أنشئ ورقة عمل متمايزة من 3 مستويات (سهل/متوسط/صعب) لدرس: ' + (params.title ?? 'الدرس الحالي');
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'teacher');
  if (bundle.blocked) return { worksheets: [], model: 'blocked', provider: 'blocked', fallbackUsed: true, error: bundle.blockReason };
  const llmRes = await executeChatWithFailover({
    task: 'worksheet',
    jsonMode: true,
    messages: [
      { role: 'system', content: ['أنشئ ورقة عمل متمايزة. أعد JSON فقط: { worksheets: [{ level, title, exercises: [{ question, hint }] }] } حيث level من (سهل/متوسط/صعب).', adapted.pedagogyBlock, bundle.fencedContext].join('\n\n') },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const parsed = parseJson(llmRes.text);
  const worksheets = Array.isArray(parsed?.worksheets)
    ? parsed.worksheets.map((w: any) => ({
        level: String(w?.level || '').trim(),
        title: String(w?.title || '').trim(),
        exercises: Array.isArray(w?.exercises)
          ? w.exercises.map((x: any) => ({ question: String(x?.question || '').trim(), hint: String(x?.hint || '').trim() })).filter((x: any) => x.question)
          : [],
      })).filter((w: any) => w.level && w.exercises.length > 0)
    : [];
  return { worksheets, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}