import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks, type LearnerProfile } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export async function runMindmapSkill(params: {
  topic: string;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  learner?: LearnerProfile | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const adapted = composeAdaptiveSystemBlocks({ skill: 'mindmap', course: params.course, courseInput: { title: params.topic }, learner: params.learner });
  const query = 'أنشئ خريطة مفاهيم لموضوع: ' + params.topic;
  const bundle = sanitizeAndFencePrompt(query, params.chunks, 'student');
  if (bundle.blocked) return { topic: params.topic, nodes: [], edges: [], model: 'blocked', provider: 'blocked', fallbackUsed: true, error: bundle.blockReason };
  const llmRes = await executeChatWithFailover({
    task: 'mindmap',
    jsonMode: true,
    messages: [
      {
        role: 'system',
        content: [
          'أنشئ خريطة مفاهيم بالعربية من محتوى الدرس المرفق. أعد JSON فقط بالشكل: {"topic":"...","nodes":[{"id":"...","label":"...","description":"..."}],"edges":[{"from":"...","to":"..."}]}.',
          'قواعد: label قصير جداً (٢-٥ كلمات كمفهوم أو عنوان لا جملة كاملة)؛ description جملة قصيرة (≤ 20 كلمة) تشرح المفهوم؛ 6-12 عقدة؛ اجعل عقدة واحدة محوراً رئيسياً واربط الباقي بها هرمياً؛ وكل from/to يشير إلى id موجود.',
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
  let parsed: any = null;
  try { const m = llmRes.text.match(/\{[\s\S]*\}/); parsed = m ? JSON.parse(m[0]) : null; } catch { parsed = null; }
  const nodes = Array.isArray(parsed?.nodes)
    ? parsed.nodes
        .map((n: any) => ({
          id: String(n?.id || '').trim(),
          label: String(n?.label || '').trim(),
          description: String(n?.description || n?.desc || n?.note || '').trim().slice(0, 300),
        }))
        .filter((n: any) => n.id && n.label)
    : [];
  const nodeIds = new Set(nodes.map((n: any) => n.id));
  const edges = Array.isArray(parsed?.edges)
    ? parsed.edges.map((e: any) => ({ from: String(e?.from || '').trim(), to: String(e?.to || '').trim() })).filter((e: any) => nodeIds.has(e.from) && nodeIds.has(e.to))
    : [];
  return { topic: String(parsed?.topic || params.topic).trim(), nodes, edges, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}