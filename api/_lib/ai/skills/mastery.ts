import { selectNextMasteryObjective, upsertSkillMastery, type SkillMasteryRow } from '../bkt';
import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';

export async function runMasteryNextSkill(
  admin: any,
  userId: string,
  courseSlug: string,
  chunks: RetrievedChunk[],
  options: { fetchImpl?: typeof fetch; env?: Record<string, string | undefined> } = {}
) {
  let skills: SkillMasteryRow[] = [];
  if (admin && typeof admin.from === 'function') {
    const { data } = await admin
      .from('ai_skill_mastery')
      .select('skill_code, p_mastery, attempts, misconception_tags')
      .eq('user_id', userId)
      .eq('course_slug', courseSlug);
    if (Array.isArray(data)) skills = data;
  }

  const nextObj = selectNextMasteryObjective(skills);
  const bundle = sanitizeAndFencePrompt(`اختر سؤالاً تعليمياً قصيراً للمهارة: ${nextObj.skillCode || courseSlug}`, chunks, 'student');
  const res = await executeChatWithFailover({
    task: 'mastery',
    messages: [
      {
        role: 'system',
        content: `أنت مصمم مسار إتقان في المنهج اليمني. الإجراء المطلوب: ${nextObj.action}. اعتمد على السياق التالي:\n${bundle.fencedContext}`,
      },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: options.fetchImpl,
    env: options.env,
  });

  return {
    action: nextObj.action,
    skillCode: nextObj.skillCode || `${courseSlug}_core`,
    promptText: res.text,
    model: res.model,
    fallbackUsed: Boolean(res.fallbackUsed),
    tokensIn: res.tokensIn,
    tokensOut: res.tokensOut,
  };
}

export async function runMasteryGradeSkill(
  admin: any,
  userId: string,
  params: {
    courseSlug: string;
    skillCode: string;
    isCorrect: boolean;
    misconceptionTag?: string;
    userAnswer?: string;
  }
) {
  const bkt = await upsertSkillMastery(
    admin,
    userId,
    params.courseSlug,
    params.skillCode,
    params.isCorrect,
    params.misconceptionTag
  );

  return {
    courseSlug: params.courseSlug,
    skillCode: params.skillCode,
    isCorrect: params.isCorrect,
    mastery: bkt.pMastery,
    attempts: bkt.attempts,
    misconceptionTags: bkt.misconceptionTags,
  };
}
