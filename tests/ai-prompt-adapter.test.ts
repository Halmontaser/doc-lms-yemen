import { test } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import {
  buildAdaptiveSuggestions,
  composeAdaptiveSystemBlocks,
  DEFAULT_LEARNER_PROFILE,
} from '../api/_lib/ai/prompt-adapter';
import {
  detectHomeworkCheatingIntent,
  scrubOutputTelemetry,
  shouldRunSelectiveCoVe,
  verifyQuranQuotesAgainstContext,
} from '../api/_lib/ai/guardrails';
import { loadLearnerProfile } from '../api/_lib/ai/context';
import { buildTutorSystemPrompt } from '../api/_lib/ai/skills/chat';
import { resolveK12Course } from '../src/lib/k12CourseResolver';
import { registerAiRoutes } from '../api/_lib/ai/ai_router';
import { createInMemoryCreditStore } from '../api/_lib/ai/credits';

test('composeAdaptiveSystemBlocks adapts across grade bands, subject domains, learning styles, and BKT mastery', () => {
  const earlyQuran = composeAdaptiveSystemBlocks({
    skill: 'tutor_chat',
    courseInput: { courseSlug: 'qrn1p1' },
    learner: { ...DEFAULT_LEARNER_PROFILE, preferredStyle: 'auditory', difficultyLevel: 'beginner' },
    persona: 'socratic',
  });
  assert.match(earlyQuran.pedagogyBlock, /الصفوف 1–3/);
  assert.match(earlyQuran.pedagogyBlock, /ملموساً-صورياً/);
  assert.match(earlyQuran.pedagogyBlock, /يُمنع منعاً باتاً استحضار أو إكمال أي آية قرآنية/);
  assert.match(earlyQuran.pedagogyBlock, /سمعي/);

  const secMathSci = composeAdaptiveSystemBlocks({
    skill: 'tutor_chat',
    courseInput: { courseSlug: 'math12p1' },
    learner: {
      ...DEFAULT_LEARNER_PROFILE,
      preferredStyle: 'visual',
      difficultyLevel: 'advanced',
      avgMastery: 0.85,
      misconceptionTags: ['نسيان إشارة التكامل'],
    },
    persona: 'socratic',
    cheatingIntent: true,
  });
  assert.match(secMathSci.pedagogyBlock, /الصفوف 10–12/);
  assert.match(secMathSci.pedagogyBlock, /المسار العلمي/);
  assert.match(secMathSci.pedagogyBlock, /LaTeX/);
  assert.match(secMathSci.pedagogyBlock, /نسيان إشارة التكامل/);
  assert.match(secMathSci.pedagogyBlock, /كشف طلب حل واجب جاهز/);

  const prepEng = composeAdaptiveSystemBlocks({
    skill: 'exam',
    courseInput: { courseSlug: 'eng9p1' },
    learner: { ...DEFAULT_LEARNER_PROFILE, preferredStyle: 'kinesthetic', avgMastery: 0.25 },
  });
  assert.match(prepEng.pedagogyBlock, /الصفوف 7–9/);
  assert.match(prepEng.pedagogyBlock, /الشهادة الأساسية/);
  assert.match(prepEng.pedagogyBlock, /بالإنجليزية الصحيحة/);
  assert.match(prepEng.pedagogyBlock, /جرّب بنفسك/);
  assert.match(prepEng.pedagogyBlock, /تأسيسي مكثف/);

  const sugsPrimary = buildAdaptiveSuggestions(earlyQuran.course, 'socratic', earlyQuran.learner);
  const sugsSecondary = buildAdaptiveSuggestions(secMathSci.course, 'socratic', secMathSci.learner);
  assert.ok(sugsPrimary.length >= 3);
  assert.ok(sugsSecondary.some((s) => /وزاري|جدول|خطوتي/.test(s)));
});

test('guardrails detect cheating intent, scrub telemetry/PII/tags, and trigger selective CoVe', () => {
  assert.strictEqual(detectHomeworkCheatingIntent('أعطني الإجابة النهائية بدون شرح'), true);
  assert.strictEqual(detectHomeworkCheatingIntent('solve my entire homework directly'), true);
  assert.strictEqual(detectHomeworkCheatingIntent('اشرح لي لماذا تتجاذب الشحنات المختلفة'), false);

  const clean = scrubOutputTelemetry('راسلني على +967771234567 <curriculum_context>نص</curriculum_context>');
  assert.ok(!clean.includes('771234567'));
  assert.ok(!clean.includes('<curriculum_context>'));

  assert.strictEqual(shouldRunSelectiveCoVe('islamic_quran', 5), true);
  assert.strictEqual(shouldRunSelectiveCoVe('stem_quantitative', 1), true);
  assert.strictEqual(shouldRunSelectiveCoVe('stem_quantitative', 4), false);

  const qGrounded = verifyQuranQuotesAgainstContext('قال الله تعالى ﴿قل هو الله أحد﴾ في السورة.', [
    { id: 'c1', content: 'سورة الإخلاص: قل هو الله أحد، الله الصمد', source_kind: 'lesson_text' },
  ]);
  assert.strictEqual(qGrounded.grounded, true);

  const qUngrounded = verifyQuranQuotesAgainstContext('قال الله تعالى ﴿آية غير موجودة في السياق﴾.', [
    { id: 'c1', content: 'سورة الإخلاص: قل هو الله أحد، الله الصمد', source_kind: 'lesson_text' },
  ]);
  assert.strictEqual(qUngrounded.grounded, false);
  assert.strictEqual(qUngrounded.unverifiedQuotes.length, 1);
});

test('loadLearnerProfile aggregates user_learning_preferences, misconception_tags, and profileGrade safely', async () => {
  const mockAdmin = {
    from(table: string) {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        limit() {
          if (table === 'ai_skill_mastery') {
            return Promise.resolve({
              data: [
                { skill_code: 'u1_l1', p_mastery: 0.25, misconception_tags: ['خطأ في المقام', 'طرح الكسور'] },
                { skill_code: 'u1_l2', p_mastery: 0.35, misconception_tags: ['طرح الكسور'] },
              ],
            });
          }
          return Promise.resolve({ data: [] });
        },
        maybeSingle() {
          if (table === 'user_learning_preferences') {
            return Promise.resolve({
              data: { preferred_style: 'kinesthetic', difficulty_level: 'beginner', interests: ['كرة القدم'] },
            });
          }
          if (table === 'profiles') {
            return Promise.resolve({ data: { grade: '5' } });
          }
          return Promise.resolve({ data: null });
        },
      };
    },
  };

  const profile = await loadLearnerProfile(mockAdmin, 'student-1', 'math5p1');
  assert.strictEqual(profile.preferredStyle, 'kinesthetic');
  assert.strictEqual(profile.difficultyLevel, 'beginner');
  assert.strictEqual(profile.profileGrade, 5);
  assert.strictEqual(profile.avgMastery, 0.3);
  assert.deepStrictEqual(profile.misconceptionTags, ['خطأ في المقام', 'طرح الكسور']);
  assert.deepStrictEqual(profile.interests, ['كرة القدم']);

  const prompt = buildTutorSystemPrompt({
    persona: 'socratic',
    lessonContext: { subjectName: 'الرياضيات', unitName: 'الكسور', lessonName: 'طرح الكسور', lessonVersion: 'v1', excerptText: 'طرح الكسور' },
    fencedContext: '<curriculum_context>نص</curriculum_context>',
    course: resolveK12Course({ courseSlug: 'math5p1' }),
    learner: profile,
  });
  assert.match(prompt, /خطأ في المقام/);
  assert.match(prompt, /كرة القدم/);
});

test('POST /api/ai/chat emits adapted K-12 metadata + suggestions and POST /api/ai/feedback stores rating', async () => {
  const store = createInMemoryCreditStore({ 'stu-k12': 25 });
  const feedbackRows: any[] = [];
  const prefUpserts: any[] = [];
  const adminMock = {
    ...store.adminMock,
    from(table: string) {
      if (table === 'user_learning_preferences') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { preferred_style: 'visual', difficulty_level: 'intermediate', interests: [] } }) }) }),
          upsert(payload: any) {
            prefUpserts.push(payload);
            return Promise.resolve({ error: null });
          },
        };
      }
      if (table === 'profiles') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { role: 'student', grade: '12' } }) }) }),
        };
      }
      if (table === 'ai_skill_mastery') {
        return {
          select: () => ({ eq: () => ({ eq: () => ({ limit: () => Promise.resolve({ data: [] }) }) }) }),
        };
      }
      if (table === 'ai_conversations') {
        return {
          select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { id: 'conv-1', user_id: 'stu-k12' } }) }) }) }),
          insert: () => ({ select: () => ({ maybeSingle: () => Promise.resolve({ data: { id: 'conv-1' } }) }) }),
          upsert: () => ({ select: () => ({ single: () => Promise.resolve({ data: { id: 'conv-1' } }) }) }),
          update: () => ({ eq: () => Promise.resolve({ error: null }) }),
        };
      }
      if (table === 'ai_messages') {
        return {
          select: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [] }) }) }) }),
          insert: () => Promise.resolve({ error: null }),
        };
      }
      if (table === 'lessons' || table === 'lesson_texts') {
        const chain: any = {
          select: () => chain,
          eq: () => chain,
          ilike: () => chain,
          or: () => chain,
          limit: () => chain,
          maybeSingle: () => Promise.resolve({ data: null }),
          then: (resolve: any) => resolve({ data: [], error: null }),
        };
        return chain;
      }
      if (table === 'system_config_audit_log') {
        return {
          insert(payload: any) {
            feedbackRows.push(payload);
            return Promise.resolve({ error: null });
          },
        };
      }
      return store.adminMock.from(table);
    },
  };

  const app = express();
  app.use(express.json());
  registerAiRoutes(
    app,
    () => adminMock,
    (req: any, _res: any, next: any) => {
      req.user = { id: 'stu-k12', role: 'student' };
      next();
    },
    { env: { AI_DEMO_MODE: 'true' } }
  );

  const server = app.listen(0);
  const port = (server.address() as any).port;
  try {
    const chatRes = await fetch(`http://127.0.0.1:${port}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'اشرح درس المنطق',
        persona: 'explainer',
        context: { courseSlug: 'log12p1', subjectCode: 'log12p1' },
      }),
    });
    assert.strictEqual(chatRes.status, 200);
    const sseText = await chatRes.text();
    assert.ok(sseText.includes('event: done'), sseText);
    assert.ok(sseText.includes('"grade":12'));
    assert.ok(sseText.includes('"suggestions"'));

    const fbRes = await fetch(`http://127.0.0.1:${port}/api/ai/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: 'too_hard', courseSlug: 'log12p1', recalibrate: true, note: 'صعب قليلاً' }),
    });
    assert.strictEqual(fbRes.status, 200);
    const fbJson = await fbRes.json();
    assert.strictEqual(fbJson.ok, true);
    assert.strictEqual(fbJson.grade, 12);
    assert.strictEqual(fbJson.newDifficulty, 'beginner');
    assert.strictEqual(feedbackRows.length, 1);
    assert.strictEqual(prefUpserts.length, 1);
    assert.strictEqual(prefUpserts[0].difficulty_level, 'beginner');
  } finally {
    server.close();
  }
});
