import { executeChatWithFailover } from '../provider-adapter';
import {
  sanitizeAndFencePrompt,
  validateSkillOutput,
  type RetrievedChunk,
  type ValidatedClassroomDsl,
} from '../guardrails';

export async function runClassroomSkill(
  admin: any,
  teacherId: string,
  params: {
    courseSlug: string;
    lessonCode?: string;
    title: string;
    chunks: RetrievedChunk[];
    fetchImpl?: typeof fetch;
    env?: Record<string, string | undefined>;
  }
) {
  const bundle = sanitizeAndFencePrompt(
    `أنشئ عرضاً تفاعلياً بصيغة OpenMAIC DSL (scenes) لدرس "${params.title}" في مقرر ${params.courseSlug}.`,
    params.chunks,
    'teacher'
  );

  const llmRes = await executeChatWithFailover({
    task: 'classroom',
    jsonMode: true,
    messages: [
      {
        role: 'system',
        content: `أنت مصمم فصول افتراضية تفاعلية. أرجع JSON فقط يحتوي {"title":"...","scenes":[{"id":"sc-1","type":"slide","title":"...","content":{"blocks":[{"type":"text","text":"..."}]}}]}. لا تدرج أي روابط صوتية خارجية.\n${bundle.fencedContext}`,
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

  const checked = validateSkillOutput<ValidatedClassroomDsl>('classroom', parsed);
  const dslPayload: ValidatedClassroomDsl = checked.ok
    ? checked.value
    : {
        title: params.title,
        scenes: [
          {
            id: 'sc-1',
            type: 'slide',
            title: params.title,
            content: {
              blocks: [{ type: 'text', text: `مقدمة تفاعلية حول ${params.title}` }],
            },
          },
        ],
      };

  if (admin && typeof admin.from === 'function') {
    const { data: draftRow } = await admin
      .from('ai_classroom_drafts')
      .insert({
        teacher_id: teacherId,
        course_slug: params.courseSlug,
        lesson_code: params.lessonCode || null,
        title: dslPayload.title,
        dsl_payload: dslPayload,
        status: 'draft',
      })
      .select('id, teacher_id, course_slug, lesson_code, title, dsl_payload, status')
      .maybeSingle();

    if (draftRow) {
      return {
        draft: draftRow,
        validated: checked.ok,
        fallbackUsed: Boolean(llmRes.fallbackUsed) || !checked.ok,
        model: llmRes.model,
        tokensIn: llmRes.tokensIn,
        tokensOut: llmRes.tokensOut,
      };
    }
  }

  return {
    draft: {
      id: `draft-classroom-${Date.now()}`,
      teacher_id: teacherId,
      course_slug: params.courseSlug,
      lesson_code: params.lessonCode || null,
      title: dslPayload.title,
      dsl_payload: dslPayload,
      status: 'draft',
    },
    validated: checked.ok,
    fallbackUsed: Boolean(llmRes.fallbackUsed) || !checked.ok,
    model: llmRes.model,
    tokensIn: llmRes.tokensIn,
    tokensOut: llmRes.tokensOut,
  };
}
