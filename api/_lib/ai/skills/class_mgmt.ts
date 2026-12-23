import { executeChatWithFailover } from '../provider-adapter';
import { sanitizeAndFencePrompt, type RetrievedChunk } from '../guardrails';

export async function runClassMgmtSkill(params: {
  mode: 'summary' | 'groups' | 'schedule';
  courseSlug?: string;
  classSummaryText: string;
  chunks?: RetrievedChunk[];
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const modePrompt: Record<typeof params.mode, string> = {
    summary: 'لخّص أداء الفصل وحدد الفجوات التعليمية وأولويات الدعم.',
    groups: 'اقترح تقسيم الطلاب إلى مجموعات تعلم متوازنة مع أنشطة لكل مجموعة.',
    schedule: 'اقترح جدول مراجعة أسبوعياً متدرجاً للفصل.',
  };

  const bundle = sanitizeAndFencePrompt(
    `${modePrompt[params.mode]}\nبيانات الفصل: ${params.classSummaryText}`,
    params.chunks || [],
    'teacher'
  );

  const res = await executeChatWithFailover({
    task: 'class_mgmt',
    messages: [
      {
        role: 'system',
        content: `أنت مستشار إدارة صفية باللغة العربية. ${bundle.fencedContext}`,
      },
      { role: 'user', content: bundle.safeQuery },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });

  return {
    mode: params.mode,
    output: res.text,
    model: res.model,
    tokensIn: res.tokensIn,
    tokensOut: res.tokensOut,
    fallbackUsed: res.fallbackUsed,
  };
}
