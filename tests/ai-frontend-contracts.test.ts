import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { getAllFeatures, getFeatureManifest } from '../src/features';
import { createAiClient } from '../src/services/aiClient';
import { generateSmartLessonPlanWithAI } from '../src/services/lessonPlanGenerator';
import { renderKatexHtml, splitMathSegments } from '../src/components/DeepTutor/katexMath';

test('Feature Manager registers DeepTutorManifest under canonical id deeptutor', () => {
  const manifest = getFeatureManifest('deeptutor');
  assert.ok(manifest, 'DeepTutorManifest must be registered in src/features/index.ts');
  assert.strictEqual(manifest?.id, 'deeptutor');
  assert.strictEqual(manifest?.category, 'ai');
  assert.ok(getAllFeatures().some((f) => f.id === 'deeptutor'));
});

test('geminiService contains zero VITE_GEMINI_API_KEY or @google/genai client secrets', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src', 'services', 'geminiService.ts'), 'utf8');
  assert.strictEqual(src.includes('VITE_GEMINI_API_KEY'), false);
  assert.strictEqual(src.includes('@google/genai'), false);
  assert.match(src, /aiClient/);
});

test('aiClient.streamChat sends idempotent requestId, parses SSE, and queues offline failures', async () => {
  const memoryStore = new Map<string, string>();
  const storageAdapter = {
    get: (k: string) => memoryStore.get(k) ?? null,
    set: (k: string, v: string) => {
      memoryStore.set(k, v);
    },
  };

  let capturedBody: any = null;
  const sseFetch: typeof fetch = async (_u, init) => {
    capturedBody = JSON.parse(String(init?.body || '{}'));
    const body = [
      'data: {"delta":"مرحباً "}\n\n',
      'data: {"delta":"بالطالب"}\n\n',
      'event: done\ndata: {"conversationId":"c-1","creditsCharged":1,"citations":[{"sourceType":"lesson_page","label":"ص1"}]}\n\n',
    ].join('');
    return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };

  const client = createAiClient({
    fetchImpl: sseFetch,
    getAccessToken: async () => 'tok-1',
    storage: storageAdapter,
  });

  const chunks: string[] = [];
  const res = await client.streamChat(
    {
      query: 'اشرح الدرس',
      context: { courseSlug: 'phy10p1', lessonCode: 'l1' },
    },
    (delta) => chunks.push(delta)
  );

  assert.ok(capturedBody.requestId, 'requestId must be generated automatically');
  assert.strictEqual(chunks.join(''), 'مرحباً بالطالب');
  assert.strictEqual(res.conversationId, 'c-1');
  assert.strictEqual(res.creditsCharged, 1);

  // Offline failure queues message for later /api/ai/sync
  const offlineClient = createAiClient({
    fetchImpl: async () => {
      throw new Error('offline');
    },
    getAccessToken: async () => 'tok-1',
    storage: storageAdapter,
  });

  const offRes = await offlineClient.streamChat({
    query: 'سؤال بدون إنترنت',
    context: { courseSlug: 'phy10p1', lessonCode: 'l1' },
  });
  assert.strictEqual(offRes.queuedOffline, true);
  assert.strictEqual(offlineClient.getOfflineQueue().length, 1);
});

test('generateSmartLessonPlanWithAI degrades cleanly when AI endpoint returns 402 or 503', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: 'رصيد غير كافٍ' }), { status: 402 })) as typeof fetch;

  try {
    const out = await generateSmartLessonPlanWithAI({
      lessonName: 'قانون نيوتن الثاني',
      subject: 'الفيزياء',
      grade: '10',
      teachingMode: 'traditional',
    });
    assert.strictEqual(out.usedAI, false);
    assert.strictEqual(out.plan.title, 'قانون نيوتن الثاني');
    assert.ok(out.plan.learning_objectives.length > 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('aiClient flushes trailing SSE event:done without double newline and clears queue on syncOfflineHistory', async () => {
  const memoryStore = new Map<string, string>();
  const storageAdapter = {
    get: (k: string) => memoryStore.get(k) ?? null,
    set: (k: string, v: string) => {
      memoryStore.set(k, v);
    },
  };

  const client = createAiClient({
    fetchImpl: async (url) => {
      if (String(url).endsWith('/api/ai/sync')) {
        return new Response(JSON.stringify({ synced: 1 }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(
        'data: {"delta":"إجابة"}\n\nevent: done\ndata: {"conversationId":"c-tail","creditsCharged":2}',
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
      );
    },
    getAccessToken: async () => 'tok-1',
    storage: storageAdapter,
  });

  const res = await client.streamChat({ query: 'اختبار نهاية التدفق' });
  assert.strictEqual(res.text, 'إجابة');
  assert.strictEqual(res.conversationId, 'c-tail');
  assert.strictEqual(res.creditsCharged, 2);

  storageAdapter.set('lms_ai_offline_queue_v1', JSON.stringify([{ clientMsgId: 'm1', userMessage: 'س', createdAt: 1 }]));
  const syncRes = await client.syncOfflineHistory();
  assert.strictEqual(syncRes.synced, 1);
  assert.strictEqual(client.getOfflineQueue().length, 0);
});

test('vite.config.ts, package.json, and deeptutor-api-client enforce mobile URLs, offline short-circuit, and zero client secrets', () => {
  const viteCfg = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
  const dtClient = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'DeepTutor', 'deeptutor-api-client.ts'), 'utf8');
  assert.strictEqual(viteCfg.includes('GEMINI_API_KEY'), false);
  assert.strictEqual(Boolean(pkg.dependencies?.['@google/genai']), false);
  assert.match(dtClient, /if\s*\(sseRes\.queuedOffline\)/);
  assert.match(dtClient, /toApiUrl\(['"]\/api\/deeptutor\/chat['"]\)/);
});

test('Wave 1 sufficiency: vite proxies /api/ai, RedeemVoucherPage supports ai_credits, Dashboard links /deeptutor, CourseViewerV2 allows teachers', () => {
  const viteCfg = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');
  const redeemPage = fs.readFileSync(path.join(process.cwd(), 'src', 'pages', 'RedeemVoucherPage.tsx'), 'utf8');
  const dashboard = fs.readFileSync(path.join(process.cwd(), 'src', 'pages', 'Dashboard.tsx'), 'utf8');
  const viewerV2 = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'CourseViewerV2.tsx'), 'utf8');

  assert.match(viteCfg, /'\/api\/ai'\s*:/);
  assert.match(redeemPage, /previewCreditVoucher/);
  assert.match(redeemPage, /redeemCreditVoucher/);
  assert.match(dashboard, /handleTabChange\(['"]deeptutor['"]\)/);
  assert.ok(!viewerV2.includes("userRole !== 'teacher' && !isDeepTutorHidden"), 'CourseViewerV2 must allow teachers to open DeepTutorDock');
});

test('Waves 2-4 sufficiency: real BKT practice/mastery/analytics, dynamic notes/mindmap, class insights & classroom publish, and admin ops', () => {
  const practice = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'DeepTutor', 'DeepTutorPractice.tsx'), 'utf8');
  const mastery = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'DeepTutor', 'DeepTutorMasteryPath.tsx'), 'utf8');
  const analytics = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'DeepTutor', 'DeepTutorAnalytics.tsx'), 'utf8');
  const notes = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'DeepTutor', 'DeepTutorNotes.tsx'), 'utf8');
  const plugin = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'DeepTutor', 'DeepTutorPlugin.tsx'), 'utf8');
  const chat = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'DeepTutor', 'DeepTutorChat.tsx'), 'utf8');
  const classTab = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'TeacherDashboard', 'ClassCoursesTab.tsx'), 'utf8');
  const adminDash = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'SuperAdmin', 'SuperAdminDashboard.tsx'), 'utf8');
  const teacherSvc = fs.readFileSync(path.join(process.cwd(), 'src', 'services', 'teacherService.ts'), 'utf8');

  assert.strictEqual(practice.includes('قانون نيوتن الثاني'), false);
  assert.match(practice, /loadLessonPracticeQuestions/);
  assert.match(practice, /gradeMastery/);
  assert.match(mastery, /getMasterySummary/);
  assert.match(analytics, /getMasterySummary/);
  assert.match(notes, /aiClient\.streamChat/);
  assert.match(plugin, /VITE_DEEPTUTOR_LOCAL_DEV/);
  assert.match(chat, /pendingPrompt/);
  assert.match(chat, /listConversations/);
  assert.match(classTab, /publishClassroomDraft/);
  assert.match(classTab, /'groups'/);
  assert.match(classTab, /'schedule'/);
  assert.match(adminDash, /SuperAdminAdministrativePage/);
  assert.match(adminDash, /SuperAdminFinancePage/);
  const adminPage = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'SuperAdmin', 'SuperAdminAdministrativePage.tsx'), 'utf8');
  assert.match(adminPage, /AiOperationsTab/);
  assert.match(adminPage, /FeatureControllerTab/);
  assert.match(teacherSvc, /generated_by_ai/);

  // Regression contracts from caveman-review fixes
  const masteryQuiz = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'DeepTutor', 'DeepTutorMasteryPath.tsx'), 'utf8');
  const redeemPage = fs.readFileSync(path.join(process.cwd(), 'src', 'pages', 'RedeemVoucherPage.tsx'), 'utf8');
  const examTab = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'TeacherDashboard', 'QuizExamStudioTab.tsx'), 'utf8');
  assert.match(plugin, /messagesByLesson/);
  assert.match(plugin, /key=\{lessonKey\}/);
  assert.match(chat, /loadedLessonRef\.current === lessonScopeKey/);
  assert.match(chat, /historyReady && pendingPrompt/);
  assert.match(practice, /resetQuizWith/);
  assert.match(masteryQuiz, /if \(isPassed && isCorrect\)/);
  assert.match(redeemPage, /setPreview\(null\)/);
  assert.match(examTab, /aiClient\.fetchCredits\(\)\.then/);

  // Auto-review offline KaTeX + student feedback + SuperAdmin feedback summary contracts
  const opsTab = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'SuperAdmin', 'AiOperationsTab.tsx'), 'utf8');
  assert.strictEqual(chat.includes('cdn.jsdelivr.net/npm/mathjax'), false, 'External MathJax CDN must not remain');
  assert.match(chat, /katex\/dist\/katex\.min\.css/);
  assert.match(chat, /submitFeedback/);
  assert.match(opsTab, /feedbackSummary/);

  const segs = splitMathSegments('احسب القوة $F = m \\times a$ ثم $$E = mc^2$$ في الفراغ');
  assert.strictEqual(segs.filter((s) => s.type === 'math').length, 2);
  assert.ok(renderKatexHtml('F = m \\times a', false).includes('katex'));
  assert.match(chat, /renderLineWithKatex\(h\)/);
  assert.match(chat, /renderLineWithKatex\(cell\)/);
});
