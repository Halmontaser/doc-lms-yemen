import { executeChatWithFailover } from '../provider-adapter';

export interface ParentSignals {
  lessonsCompleted?: number;
  streak?: number;
  xp?: number;
  passed?: number;
  failed?: number;
  quizScores?: Array<{ subject: string; score: number }>;
  weakConcepts?: string[];
  recentActivity?: string[];
}

export async function runParentSkill(params: {
  childName?: string;
  grade?: string;
  question: string;
  signals?: ParentSignals;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}) {
  const s = params.signals ?? {};
  const lines: string[] = [];
  if (params.childName) lines.push('اسم الطالب: ' + params.childName);
  if (params.grade) lines.push('الصف: ' + params.grade);
  if (s.lessonsCompleted !== undefined) lines.push('دروس مكتملة: ' + s.lessonsCompleted);
  if (s.streak !== undefined) lines.push('أيام المذاكرة المتتالية: ' + s.streak);
  if (s.xp !== undefined) lines.push('نقاط الخبرة: ' + s.xp);
  if (s.passed !== undefined || s.failed !== undefined) lines.push('اختبارات ناجحة: ' + (s.passed ?? 0) + '، غير ناجحة: ' + (s.failed ?? 0));
  if (Array.isArray(s.quizScores) && s.quizScores.length) lines.push('نتائج الاختبارات: ' + s.quizScores.map((q) => q.subject + ': ' + q.score + '%').join('، '));
  if (Array.isArray(s.weakConcepts) && s.weakConcepts.length) lines.push('نقاط الضعف: ' + s.weakConcepts.join('، '));
  if (Array.isArray(s.recentActivity) && s.recentActivity.length) lines.push('أحدث الأنشطة: ' + s.recentActivity.slice(0, 10).join('، '));
  const llmRes = await executeChatWithFailover({
    task: 'parent',
    jsonMode: false,
    messages: [
      { role: 'system', content: 'أنت مساعد ولي أمر لطيف ومشجع لمنصة المدرسة الرقمية الذكية. أجب بالعربية الفصحى البسيطة وركّز على: ملخص المستوى، نقاط القوة، نقاط الضعف، ونصائح عملية للمتابعة المنزلية. لا تخترع أرقاماً غير مذكورة.' },
      { role: 'user', content: 'بيانات الطالب:\n' + lines.join('\n') + '\n\nسؤال ولي الأمر: ' + params.question },
    ],
    fetchImpl: params.fetchImpl,
    env: params.env,
  });
  const answer = (llmRes.text || '').trim() || 'لم يتوفر ملخص حالياً.';
  return { answer, model: llmRes.model, provider: llmRes.provider, fallbackUsed: llmRes.fallbackUsed };
}