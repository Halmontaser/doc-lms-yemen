import { selectNextMasteryObjective, upsertSkillMastery, type SkillMasteryRow } from '../bkt';
import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';
import { composeAdaptiveSystemBlocks, type LearnerProfile } from '../prompt-adapter';
import type { ResolvedK12Course } from '../../../../src/lib/k12CourseResolver';

export async function runMasteryNextSkill(
  admin: any,
  userId: string,
  courseSlug: string,
  chunks: RetrievedChunk[],
  options: {
    course?: ResolvedK12Course | null;
    learner?: LearnerProfile | null;
    fetchImpl?: typeof fetch;
    env?: Record<string, string | undefined>;
  } = {}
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
  const adapted = composeAdaptiveSystemBlocks({
    skill: 'mastery',
    course: options.course,
    courseInput: { courseSlug },
    learner: options.learner,
    persona: 'quizmaster',
  });
  const bundle = sanitizeAndFencePrompt(`اختر سؤالاً تعليمياً قصيراً للمهارة: ${nextObj.skillCode || courseSlug}`, chunks, 'student');
  const res = await executeChatWithFailover({
    task: 'mastery',
    messages: [
      {
        role: 'system',
        content: [
          `أنت مصمم مسار إتقان في المنهج اليمني. الإجراء المطلوب: ${nextObj.action}. اعتمد على السياق التالي:`,
          adapted.pedagogyBlock,
          bundle.fencedContext,
        ]
          .filter(Boolean)
          .join('\n\n'),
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

/** AI-generated 4-stage mastery study plan for a lesson (replaces the keyword template). */
export async function runMasteryPlanSkill(params: {
  topic: string;
  chunks: RetrievedChunk[];
  course?: ResolvedK12Course | null;
  learner?: LearnerProfile | null;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const adapted = composeAdaptiveSystemBlocks({
    skill: 'mastery',
    course: params.course,
    courseInput: { title: params.topic },
    learner: params.learner,
  });
  const bundle = sanitizeAndFencePrompt('أنشئ خطة إتقان من 4 مراحل لدرس: ' + params.topic, params.chunks, 'student');
  if (bundle.blocked) {
    return { intro: '', steps: [], model: 'blocked', provider: 'blocked', fallbackUsed: true };
  }

  const llmRes = await executeChatWithFailover({
    task: 'mastery',
    jsonMode: true,
    maxTokens: 4000,
    messages: [
      {
        role: 'system',
        content: [
          'أنت مصمم مسار إتقان في المنهج اليمني. أنشئ خطة إتقان من ٤ مراحل متدرجة لدرس محدد اعتماداً على السياق المرفق.',
          'أعد JSON فقط بالشكل: {"intro":"جملة توجيهية قصيرة","steps":[{"title":"...","subtitle":"...","content":"...","gate_question":{"text":"...","options":["...","...","...","..."],"correct_index":0,"hint":"...","explanation":"..."}}]}',
          'قواعد: title قصير (٣-٨ كلمات) مثل «مرحلة ١: ...»؛ subtitle جملة قصيرة؛ content شرح مركّز من ٢-٤ أسطر من محتوى الدرس؛ gate_question سؤال اختيار من متعدد بـ٤ خيارات يقيس إتقان المرحلة؛ correct_index فهرس الإجابة الصحيحة (0-3)؛ hint تلميح قصير؛ explanation شرح سبب الإجابة؛ اجعل المراحل متدرجة: استيعاب ← تحليل ← تطبيق ← بوابة إتقان نهائية.',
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
  try {
    const m = llmRes.text.match(/\{[\s\S]*\}/);
    parsed = m ? JSON.parse(m[0]) : null;
  } catch {
    parsed = null;
  }

  const steps = Array.isArray(parsed?.steps)
    ? parsed.steps
        .map((s: any) => {
          const g = s?.gate_question || s?.gateQuestion || {};
          const opts = Array.isArray(g?.options)
            ? g.options.map((o: any) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
            : [];
          const ci = Math.round(Number(g?.correct_index ?? g?.correctIndex ?? 0));
          const gate =
            g?.text && opts.length >= 2
              ? {
                  text: String(g.text).trim(),
                  options: opts,
                  correct_index: ci >= 0 && ci < opts.length ? ci : 0,
                  hint: String(g?.hint || '').trim(),
                  explanation: String(g?.explanation || '').trim(),
                }
              : null;
          return {
            title: String(s?.title || '').trim(),
            subtitle: String(s?.subtitle || '').trim(),
            content: String(s?.content || '').trim(),
            gate_question: gate,
          };
        })
        .filter((s: any) => s.title && s.content)
    : [];

  if (steps.length === 0) {
    console.error('[masteryPlan] parse produced 0 steps. raw head:', String(llmRes.text || '').slice(0, 800));
  }
  return {
    intro: String(parsed?.intro || '').trim(),
    steps,
    model: llmRes.model,
    provider: llmRes.provider,
    fallbackUsed: Boolean(llmRes.fallbackUsed) || steps.length === 0,
  };
}
