import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import http from 'http';
import {
  registerDeepTutorRoutes,
  sanitizeLessonText,
  validateDeepTutorContext,
  validateLearnerSignals,
  resolveDeepTutorServerUrl,
} from '../api/_lib/deeptutor_router';

function createMockSupabase(config: {
  role?: string;
  isPioneer?: boolean;
  hasActiveSub?: boolean;
  subExpired?: boolean;
  isLocked?: boolean;
  unlocks?: Array<{ feature_type: string; target_id: string }>;
}) {
  return {
    from: (table: string) => {
      const chain: any = {
        _filters: {} as Record<string, any>,
        select: () => chain,
        eq: (col: string, val: any) => {
          chain._filters[col] = val;
          return chain;
        },
        or: () => chain,
        limit: () => chain,
        maybeSingle: async () => {
          if (table === 'profiles') {
            return { data: { role: config.role || 'student', is_pioneer: !!config.isPioneer, tenant_id: null }, error: null };
          }
          if (table === 'subscriptions') {
            if (!config.hasActiveSub) return { data: null, error: null };
            return {
              data: {
                id: 'sub-1',
                status: 'active',
                end_date: config.subExpired ? '2020-01-01T00:00:00Z' : '2099-01-01T00:00:00Z',
              },
              error: null,
            };
          }
          if (table === 'lessons') {
            return {
              data: {
                id: 'les-1',
                slug: 'phy10p1_u1_l1',
                title: 'قانون نيوتن الثاني',
                academic_year: 2026,
                metadata: {
                  is_locked: !!config.isLocked,
                  subject_name: 'الفيزياء',
                  unit_name: 'الحركة والقوة',
                  content_pages: [
                    {
                      page_number: 12,
                      text: '<script>alert(1)</script><p>ينص القانون على أن <b>القوة</b> تساوي الكتلة في التسارع.</p> https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/phy10/page12.webp /courses/phy10/u1l1.html',
                    },
                  ],
                  questions: [{ question_text: 'احسب القوة إذا كانت الكتلة 2 كجم والتسارع 3 م/ث²', question_type: 'short' }],
                },
              },
              error: null,
            };
          }
          return { data: null, error: null };
        },
        then: (resolve: any) => {
          if (table === 'feature_point_unlocks') {
            return Promise.resolve({ data: config.unlocks || [], error: null }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return chain;
    },
  };
}

async function withTestApp(
  supabaseMock: any,
  opts: Parameters<typeof registerDeepTutorRoutes>[3],
  fn: (baseUrl: string) => Promise<void>
) {
  const app = express();
  app.use(express.json());
  const mockAuth = (req: any, _res: any, next: any) => {
    const role = String(req.headers['x-test-role'] || 'student');
    const userId = String(req.headers['x-test-user'] || 'user-1');
    req.user = { id: userId, role, user_metadata: { role } };
    next();
  };
  registerDeepTutorRoutes(app, () => supabaseMock, mockAuth, opts);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as any;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('DeepTutor Contract: sanitizer strips HTML tags and raw R2/course bucket paths', () => {
  const dirty = '<div onclick="x()">نص <script>bad()</script> الدرس</div> https://pub-abc.r2.dev/secret.webp /courses/phy10/u1l1.html';
  const clean = sanitizeLessonText(dirty);
  assert.strictEqual(clean.includes('<script>'), false);
  assert.strictEqual(clean.includes('<div>'), false);
  assert.strictEqual(clean.includes('r2.dev'), false);
  assert.strictEqual(clean.includes('/courses/phy10/u1l1.html'), false);
  assert.ok(clean.includes('نص الدرس'));
});

test('DeepTutor Contract: context and learner signal validators reject incomplete and malformed payloads', () => {
  assert.strictEqual(validateDeepTutorContext(undefined).ok, false);
  assert.strictEqual(validateDeepTutorContext({}).ok, false);
  assert.strictEqual(validateDeepTutorContext({ lessonCode: 'l1', sourceVersion: 'bad version!' }).ok, false);
  assert.strictEqual(validateDeepTutorContext({ lessonCode: 'l1', sourceVersion: '2026' }).ok, true);

  assert.strictEqual(validateLearnerSignals('bad').ok, false);
  assert.strictEqual(validateLearnerSignals({ quizScore: 150 }).ok, false);
  assert.strictEqual(validateLearnerSignals({ videoRating: 0 }).ok, false);
  assert.strictEqual(validateLearnerSignals({ completedLessons: -1 }).ok, false);
  assert.strictEqual(validateLearnerSignals({ completedLessons: 3, quizScore: 85, videoRating: 5 }).ok, true);
});

test('DeepTutor Contract: resolveDeepTutorServerUrl defaults to localhost:8001 and blocks SSRF overrides', () => {
  assert.strictEqual(resolveDeepTutorServerUrl(undefined), 'http://localhost:8001');
  assert.strictEqual(resolveDeepTutorServerUrl('http://localhost:8001/'), 'http://localhost:8001');
  assert.strictEqual(resolveDeepTutorServerUrl('http://169.254.169.254/latest'), 'http://localhost:8001');
});

test('DeepTutor Contract: missing context returns 400 with structured unavailable payload', async () => {
  const logs: any[] = [];
  await withTestApp(
    createMockSupabase({}),
    { onLog: (e) => logs.push(e) },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/deeptutor/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'اشرح الدرس' }),
      });
      assert.strictEqual(res.status, 400);
      const json = await res.json();
      assert.strictEqual(json.status, 'unavailable');
      assert.strictEqual(json.errorCode, 'INCOMPLETE_CONTEXT');
      assert.ok(json.requestId);
    }
  );
  assert.ok(logs.some((l) => l.status === 'invalid_context'));
});

test('DeepTutor Contract: malformed learnerSignals returns 400 MALFORMED_SIGNALS', async () => {
  await withTestApp(
    createMockSupabase({}),
    { onLog: () => {} },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/deeptutor/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'اشرح الدرس',
          context: { courseSlug: 'phy10p1', lessonCode: 'l1' },
          learnerSignals: { quizScore: 999 },
        }),
      });
      assert.strictEqual(res.status, 400);
      const json = await res.json();
      assert.strictEqual(json.errorCode, 'MALFORMED_SIGNALS');
    }
  );
});

test('DeepTutor Contract: locked lesson, guest access, and expired promotion return 403', async () => {
  // 1. Guest denied
  await withTestApp(
    createMockSupabase({}),
    { enforceSubscription: () => false, onLog: () => {} },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/deeptutor/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-role': 'guest' },
        body: JSON.stringify({
          query: 'مرحبا',
          context: { courseSlug: 'phy10p1', lessonId: 'les-1' },
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.errorCode, 'GUEST_FORBIDDEN');
    }
  );

  // 2. Locked lesson denied even in grace period
  await withTestApp(
    createMockSupabase({ isLocked: true }),
    { enforceSubscription: () => false, onLog: () => {} },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/deeptutor/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'مرحبا',
          context: { courseSlug: 'phy10p1', lessonId: 'les-1' },
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.errorCode, 'LESSON_ACCESS_DENIED');
    }
  );

  // 3. Expired promotion + expired subscription denied for student
  await withTestApp(
    createMockSupabase({ hasActiveSub: true, subExpired: true }),
    { enforceSubscription: () => true, onLog: () => {} },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/deeptutor/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'مرحبا',
          context: { courseSlug: 'phy10p1', lessonId: 'les-1' },
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.errorCode, 'LESSON_ACCESS_DENIED');
    }
  );
});

test('DeepTutor Contract: successful tutor turn strips HTML/bucket paths, returns citations & observability', async () => {
  let capturedPrompt = '';
  let capturedServerUrl = '';
  const logs: any[] = [];

  await withTestApp(
    createMockSupabase({ isPioneer: true }),
    {
      enforceSubscription: () => true,
      onLog: (e) => logs.push(e),
      wsTurnRunner: async ({ serverUrl, prompt }) => {
        capturedServerUrl = serverUrl;
        capturedPrompt = prompt;
        return { text: 'القوة المحصلة تتناسب طردياً مع التسارع حسب قانون نيوتن الثاني.' };
      },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/deeptutor/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'ما هي علاقة القوة بالتسارع؟',
          persona: 'socratic',
          context: {
            courseSlug: 'phy10p1',
            subjectCode: 'phy10p1',
            unitCode: 'u1',
            lessonId: 'les-1',
            lessonCode: 'l1',
            sourceVersion: '2026',
          },
          learnerSignals: { completedLessons: 2, quizScore: 80, videoRating: 5 },
        }),
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.status, 'ok');
      assert.strictEqual(json.lessonVersion, '2026');
      assert.ok(json.requestId);
      assert.ok(typeof json.latencyMs === 'number');
      assert.ok(json.response.includes('قانون نيوتن الثاني'));
      assert.ok(Array.isArray(json.citations) && json.citations.length >= 1);
      assert.strictEqual(json.citations[0].pageNumber, 12);
    }
  );

  assert.strictEqual(capturedServerUrl, 'http://localhost:8001');
  assert.strictEqual(capturedPrompt.includes('<script>'), false);
  assert.strictEqual(capturedPrompt.includes('r2.dev'), false);
  assert.strictEqual(capturedPrompt.includes('/courses/phy10/u1l1.html'), false);
  assert.ok(capturedPrompt.includes('القوة تساوي الكتلة في التسارع'));
  assert.ok(logs.some((l) => l.status === 'ok' && l.lessonVersion === '2026'));
});

test('DeepTutor Contract: /api/deeptutor/health checks /api/v1/system/status on localhost:8001', async () => {
  await withTestApp(
    createMockSupabase({}),
    {
      fetchImpl: (async (url: string) => {
        assert.strictEqual(url, 'http://localhost:8001/api/v1/system/status');
        return new Response(
          JSON.stringify({
            backend: { status: 'online' },
            llm: { status: 'configured', model: 'gemini-4-hydrogen' },
            embeddings: { status: 'configured', model: 'gemini-embedding-2' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch,
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/deeptutor/health`);
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.isConnected, true);
      assert.strictEqual(json.serverUrl, 'http://localhost:8001');
      assert.strictEqual(json.llm.model, 'gemini-4-hydrogen');
    }
  );
});
