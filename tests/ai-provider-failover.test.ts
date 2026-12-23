import { test } from 'node:test';
import assert from 'node:assert';
import {
  resolveProviderChain,
  executeChatWithFailover,
  streamChatWithFailover,
} from '../api/_lib/ai/provider-adapter';

test('resolveProviderChain routes tutor_chat and exam DeepSeek-first (DeepSeek-first routing), with Gemini as failover', () => {
  const withBoth = {
    GEMINI_API_KEY: 'gem-key',
    DEEPSEEK_API_KEY: 'ds-key',
    OPENAI_API_KEY: 'oai-key',
  };

  const tutorChain = resolveProviderChain('tutor_chat', withBoth);
  assert.strictEqual(tutorChain[0].provider, 'deepseek');
  assert.strictEqual(tutorChain[1].provider, 'gemini');

  const examChain = resolveProviderChain('exam', withBoth);
  assert.strictEqual(examChain[0].provider, 'deepseek');
  assert.strictEqual(examChain[1].provider, 'gemini');

  const deepseekOnly = resolveProviderChain('tutor_chat', { DEEPSEEK_API_KEY: 'ds-key' });
  assert.strictEqual(deepseekOnly[0].provider, 'deepseek');
});

test('executeChatWithFailover retries transient 503 and fails over to secondary provider when primary fails', async () => {
  const env = { DEEPSEEK_API_KEY: 'ds-key', GEMINI_API_KEY: 'gem-key' };
  const calls: string[] = [];

  const fakeFetch: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('deepseek')) {
      return new Response('upstream overloaded', { status: 503 });
    }
    return new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: 'شرح من Gemini' }] } }],
        usageMetadata: { promptTokenCount: 18, candidatesTokenCount: 9 },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const res = await executeChatWithFailover({
    task: 'exam',
    messages: [{ role: 'user', content: 'اشرح قانون نيوتن' }],
    env,
    fetchImpl: fakeFetch,
    maxRetries: 1,
    baseDelayMs: 1,
  });

  assert.strictEqual(calls.filter((u) => u.includes('deepseek')).length, 2);
  assert.strictEqual(calls.filter((u) => u.includes('generativelanguage')).length, 1);
  assert.strictEqual(res.provider, 'gemini');
  assert.strictEqual(res.text, 'شرح من Gemini');
  assert.strictEqual(res.tokensIn, 18);
  assert.strictEqual(res.tokensOut, 9);
  assert.strictEqual(res.fallbackUsed, false);
});

test('executeChatWithFailover degrades to deterministic Arabic offline-fallback when all live providers fail', async () => {
  const failingFetch: typeof fetch = async () => new Response('down', { status: 500 });

  const res = await executeChatWithFailover({
    task: 'tutor_chat',
    messages: [{ role: 'user', content: 'ما هو التسارع؟' }],
    persona: 'socratic',
    lessonName: 'الحركة والتسارع',
    env: { GEMINI_API_KEY: 'gem-key', DEEPSEEK_API_KEY: 'ds-key' },
    fetchImpl: failingFetch,
    maxRetries: 0,
    baseDelayMs: 1,
  });

  assert.strictEqual(res.provider, 'offline-fallback');
  assert.strictEqual(res.fallbackUsed, true);
  assert.ok(res.text.trim().length > 10);
});

test('streamChatWithFailover yields streamed deltas from OpenAI-compatible SSE', async () => {
  const sseBody = [
    'data: {"choices":[{"delta":{"content":"مرحباً "}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"بك"}}],"usage":{"prompt_tokens":12,"completion_tokens":4}}\n\n',
    'data: [DONE]\n\n',
  ].join('');

  const fakeFetch: typeof fetch = async () =>
    new Response(sseBody, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    });

  const chunks: string[] = [];
  let finalTokens = { in: 0, out: 0 };
  for await (const ch of streamChatWithFailover({
    task: 'exam',
    messages: [{ role: 'user', content: 'اختبار' }],
    env: { DEEPSEEK_API_KEY: 'ds-key' },
    fetchImpl: fakeFetch,
    maxRetries: 0,
  })) {
    if (ch.delta) chunks.push(ch.delta);
    if (ch.done) {
      finalTokens = { in: ch.tokensIn ?? 0, out: ch.tokensOut ?? 0 };
    }
  }

  assert.strictEqual(chunks.join(''), 'مرحباً بك');
  assert.strictEqual(finalTokens.in, 12);
  assert.strictEqual(finalTokens.out, 4);
});

test('demo-* key or AI_DEMO_MODE=true produces curriculum-grounded Arabic stream and schema-valid skills without live HTTP calls', async () => {
  const sysMsg = [
    'المادة: الرياضيات | الوحدة: المنطق الرياضي | الدرس: القضية المنطقية ونفيها',
    '<curriculum_context>',
    '[lesson_text#701] إذا بدأنا بالقضية أ فتكون القضية ~أ نفي القضية أ ونعبر عنها بالرمز ~أ.',
    '[question#2] القاهرة ليست عاصمة العراق\nالإجابة: القضية خاطئة ونفيها قضية صائبة',
    '</curriculum_context>',
  ].join('\n');

  const chunks: string[] = [];
  let modelUsed = '';
  for await (const ch of streamChatWithFailover({
    task: 'tutor_chat',
    persona: 'socratic',
    messages: [
      { role: 'system', content: sysMsg },
      { role: 'user', content: 'كيف ننفي القضية أ؟' },
    ],
    env: { DEEPSEEK_API_KEY: 'demo-test-key' },
  })) {
    if (ch.delta) chunks.push(ch.delta);
    if (ch.done) modelUsed = ch.model || '';
  }

  const chatText = chunks.join('');
  assert.strictEqual(modelUsed, 'demo-grounded-v1');
  assert.ok(chatText.includes('~أ') || chatText.includes('القضية'));

  const examRes = await executeChatWithFailover({
    task: 'exam',
    messages: [
      { role: 'system', content: sysMsg },
      { role: 'user', content: 'أنشئ اختباراً' },
    ],
    env: { AI_DEMO_MODE: 'true' },
  });
  assert.strictEqual(examRes.provider, 'demo');
  assert.strictEqual(examRes.fallbackUsed, false);
  const parsedExam = JSON.parse(examRes.text);
  assert.ok(Array.isArray(parsedExam.questions) && parsedExam.questions.length >= 2);
});
