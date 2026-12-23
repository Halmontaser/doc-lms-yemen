import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import http from 'http';
import fs from 'node:fs';
import path from 'node:path';
import { registerAiRoutes } from '../api/_lib/ai/ai_router';
import { registerDeepTutorRoutes } from '../api/_lib/deeptutor_router';
import { createInMemoryCreditStore } from '../api/_lib/ai/credits';

function createRouterMockSupabase(opts: {
  initialBalances?: Record<string, number>;
  initialVouchers?: Record<string, number>;
  role?: string;
}) {
  const creditStore = createInMemoryCreditStore(opts.initialBalances, opts.initialVouchers);
  const rows: Record<string, any[]> = {
    ai_jobs: [],
    ai_exam_papers: [],
    ai_classroom_drafts: [],
    ai_credit_vouchers: [],
    ai_curriculum_chunks: [],
    curriculum_build_runs: [],
    question_bank: [],
    ai_skill_mastery: [],
    ai_conversations: [],
    ai_messages: [],
  };

  const admin = {
    rpc: async (fn: string, args: Record<string, any>) => {
      if (
        [
          'reserve_ai_credits',
          'settle_ai_credits',
          'redeem_ai_credit_voucher',
          'ensure_starter_ai_credits',
          'preview_ai_credit_voucher',
        ].includes(fn)
      ) {
        return creditStore.adminMock.rpc(fn, args);
      }
      if (fn === 'match_curriculum_chunks_hybrid') {
        return {
          data: [
            {
              id: 'chunk-1',
              course_slug: 'phy10p1',
              lesson_id: 'les-1',
              source_kind: 'lesson_text',
              chunk_index: 1,
              content: 'ينص قانون نيوتن الثاني على أن القوة تساوي الكتلة في التسارع.',
              similarity: 0.92,
              rrf_score: 0.03,
            },
          ],
          error: null,
        };
      }
      return { data: [], error: null };
    },
    from: (table: string) => {
      const filters: Record<string, any> = {};
      const inFilters: Record<string, any[]> = {};
      const chain: any = {
        select: () => chain,
        eq: (col: string, val: any) => {
          filters[col] = val;
          return chain;
        },
        in: (col: string, vals: any[]) => {
          inFilters[col] = vals;
          return chain;
        },
        is: (col: string, val: any) => {
          filters[col] = val;
          return chain;
        },
        order: () => chain,
        limit: () => chain,
        insert: (payload: any) => {
          const items = Array.isArray(payload) ? payload : [payload];
          const saved = items.map((item, idx) => ({
            id: item.id || `${table}-${(rows[table]?.length || 0) + idx + 1}`,
            ...item,
          }));
          if (rows[table]) rows[table].push(...saved);
          return {
            select: () => ({
              maybeSingle: async () => ({ data: saved[0], error: null }),
            }),
            then: (resolve: any) => Promise.resolve({ data: saved, error: null }).then(resolve),
          };
        },
        upsert: (payload: any) => {
          const items = Array.isArray(payload) ? payload : [payload];
          const saved = items.map((item, idx) => ({
            id: item.id || `${table}-${(rows[table]?.length || 0) + idx + 1}`,
            ...item,
          }));
          if (rows[table]) rows[table].push(...saved);
          return {
            select: () => ({
              maybeSingle: async () => ({ data: saved[0], error: null }),
            }),
            then: (resolve: any) => Promise.resolve({ data: saved, error: null }).then(resolve),
          };
        },
        update: (patch: any) => ({
          eq: (c: string, id: any) => {
            const matched = (rows[table] || []).filter((r) => r[c] === id);
            matched.forEach((r) => Object.assign(r, patch));
            const target = matched[0] || null;
            return {
              select: () => ({
                maybeSingle: async () => ({ data: target, error: null }),
              }),
              then: (resolve: any) => Promise.resolve({ data: matched, error: null }).then(resolve),
            };
          },
          in: (c: string, ids: any[]) => {
            const idSet = new Set(ids);
            const filterEq = (extraCol?: string, extraVal?: any) => {
              const matched = (rows[table] || []).filter(
                (r) => idSet.has(r[c]) && (extraCol === undefined || r[extraCol] === extraVal)
              );
              matched.forEach((r) => Object.assign(r, patch));
              return { data: matched, error: null };
            };
            return {
              eq: (ec: string, ev: any) => Promise.resolve(filterEq(ec, ev)),
              then: (resolve: any) => Promise.resolve(filterEq()).then(resolve),
            };
          },
        }),
        maybeSingle: async () => {
          if (table === 'ai_credit_balances') {
            return creditStore.adminMock.from(table).select().eq('user_id', filters.user_id).maybeSingle();
          }
          if (table === 'profiles') {
            const resolvedRole =
              filters.id === 's-1'
                ? 'student'
                : filters.id === 'sa-1'
                ? 'super_admin'
                : filters.id === 't-cls'
                ? 'teacher'
                : opts.role || 'student';
            return { data: { role: resolvedRole, is_pioneer: true, tenant_id: null }, error: null };
          }
          if (table === 'lessons') {
            return {
              data: {
                id: 'les-1',
                slug: 'phy10p1_u1_l1',
                title: 'قانون نيوتن الثاني',
                academic_year: 2026,
                metadata: {
                  subject_name: 'الفيزياء',
                  unit_name: 'الحركة والقوة',
                  content_pages: [{ page_number: 1, text: 'القوة تساوي الكتلة في التسارع.' }],
                },
              },
              error: null,
            };
          }
          if (rows[table]) {
            const hit = rows[table].find((r) => Object.entries(filters).every(([k, v]) => r[k] === v));
            return { data: hit || null, error: null };
          }
          return { data: null, error: null };
        },
        then: (resolve: any) => {
          const all = rows[table] || [];
          const filtered = all.filter(
            (r) =>
              Object.entries(filters).every(([k, v]) => r[k] === v) &&
              Object.entries(inFilters).every(([k, vals]) => vals.includes(r[k]))
          );
          return Promise.resolve({ data: filtered, count: filtered.length, error: null }).then(resolve);
        },
      };
      return chain;
    },
  };

  return { admin, creditStore, rows };
}

async function withServer(
  mock: ReturnType<typeof createRouterMockSupabase>,
  options: { denyFeature?: boolean; fetchImpl?: typeof fetch; env?: Record<string, string> },
  fn: (baseUrl: string) => Promise<void>
) {
  const app = express();
  app.use(express.json());
  const mockAuth = (req: any, _res: any, next: any) => {
    const role = String(req.headers['x-test-role'] || 'student');
    const userId = String(req.headers['x-test-user'] || 'u-1');
    req.user = { id: userId, role, user_metadata: { role } };
    next();
  };
  const featureMiddleware = options.denyFeature
    ? (_req: any, res: any) => res.status(403).json({ error: 'locked', code: 'FEATURE_LOCKED' })
    : (_req: any, _res: any, next: any) => next();

  registerAiRoutes(app, () => mock.admin, mockAuth, {
    featureMiddleware,
    fetchImpl: options.fetchImpl,
    env: options.env,
    embedFn: async () => new Array(1536).fill(0.1),
  });
  registerDeepTutorRoutes(app, () => mock.admin, mockAuth, {
    featureMiddleware,
    enforceSubscription: () => false,
    onLog: () => {},
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as any;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('POST /api/ai/chat streams SSE, settles credits, and returns 402 on empty balance', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 'u-empty': 0, 'u-rich': 30 } });
  const sseFetch: typeof fetch = async () =>
    new Response(
      'data: {"choices":[{"delta":{"content":"القوة تساوي الكتلة × التسارع."}}],"usage":{"prompt_tokens":20,"completion_tokens":10}}\n\ndata: [DONE]\n\n',
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
    );

  await withServer(mock, { fetchImpl: sseFetch, env: { DEEPSEEK_API_KEY: 'ds-test' } }, async (baseUrl) => {
    const emptyRes = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-empty' },
      body: JSON.stringify({
        query: 'اشرح القانون',
        requestId: 'req-empty',
        context: { courseSlug: 'phy10p1', lessonId: 'les-1' },
      }),
    });
    assert.strictEqual(emptyRes.status, 402);

    const okRes = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-rich' },
      body: JSON.stringify({
        query: 'اشرح قانون نيوتن',
        requestId: 'req-rich-1',
        context: { courseSlug: 'phy10p1', lessonId: 'les-1' },
      }),
    });
    assert.strictEqual(okRes.status, 200);
    const sseText = await okRes.text();
    assert.match(sseText, /الكتلة/);
    assert.match(sseText, /event: done/);
    assert.ok(mock.creditStore.getBalance('u-rich') < 30);
    assert.strictEqual(mock.creditStore.getHold('req-rich-1')?.status, 'settled');
  });
});

test('Feature gate denies /api/ai/chat when deeptutor feature is locked', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 'u-1': 50 } });
  await withServer(mock, { denyFeature: true }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'مرحبا', context: { courseSlug: 'phy10p1', lessonCode: 'l1' } }),
    });
    assert.strictEqual(res.status, 403);
  });
});

test('POST /api/ai/exam and /classroom create teacher-reviewed drafts and block students', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 't-1': 100, 's-1': 100 }, role: 'teacher' });
  const jsonFetch: typeof fetch = async (_u, init) => {
    const bodyStr = String(init?.body || '');
    const isClassroom = bodyStr.includes('scenes');
    const payload = isClassroom
      ? {
          title: 'درس القوة',
          scenes: [{ id: 'sc-1', type: 'slide', title: 'مقدمة', content: { blocks: [{ type: 'text', text: 'شرح' }] } }],
        }
      : {
          questions: [
            {
              question_text: 'ما وحدة قياس القوة؟',
              question_type: 'mcq',
              options: ['نيوتن', 'جول', 'واط', 'متر'],
              correct_answer: 'نيوتن',
              difficulty: 'easy',
            },
          ],
        };
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(payload) } }],
        usage: { prompt_tokens: 30, completion_tokens: 40 },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  await withServer(mock, { fetchImpl: jsonFetch, env: { DEEPSEEK_API_KEY: 'ds-test' } }, async (baseUrl) => {
    const studentDenied = await fetch(`${baseUrl}/api/ai/exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'student', 'x-test-user': 's-1' },
      body: JSON.stringify({ courseSlug: 'phy10p1', lessonCode: 'l1', title: 'اختبار' }),
    });
    assert.strictEqual(studentDenied.status, 403);

    const examRes = await fetch(`${baseUrl}/api/ai/exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'teacher', 'x-test-user': 't-1' },
      body: JSON.stringify({ courseSlug: 'phy10p1', lessonCode: 'l1', title: 'اختبار القوة' }),
    });
    assert.strictEqual(examRes.status, 200);
    const examJson = await examRes.json();
    assert.strictEqual(examJson.paper.status, 'draft');

    const pubStudent = await fetch(`${baseUrl}/api/ai/teacher/publish/exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'student', 'x-test-user': 's-1' },
      body: JSON.stringify({ id: examJson.paper.id }),
    });
    assert.strictEqual(pubStudent.status, 403);

    const pubTeacher = await fetch(`${baseUrl}/api/ai/teacher/publish/exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'teacher', 'x-test-user': 't-1' },
      body: JSON.stringify({ id: examJson.paper.id }),
    });
    assert.strictEqual(pubTeacher.status, 200);
    const pubJson = await pubTeacher.json();
    assert.strictEqual(pubJson.paper.status, 'published');
  });
});

test('POST /api/ai/credits/redeem activates voucher once and rejects reuse', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 'u-1': 0 }, initialVouchers: { 'YEM-AI-50': 50 } });
  await withServer(mock, {}, async (baseUrl) => {
    const r1 = await fetch(`${baseUrl}/api/ai/credits/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'YEM-AI-50' }),
    });
    assert.strictEqual(r1.status, 200);
    const j1 = await r1.json();
    assert.strictEqual(j1.balance, 50);

    const r2 = await fetch(`${baseUrl}/api/ai/credits/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'YEM-AI-50' }),
    });
    assert.strictEqual(r2.status, 400);
  });
});

test('POST /api/deeptutor/chat accepts {message} + {subject, lesson} and serves LocalDeepTutor fallback', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 'u-1': 10 } });
  await withServer(mock, {}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/deeptutor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'teacher' },
      body: JSON.stringify({
        message: 'أعد تحضير درس صفي',
        context: { subject: 'الفيزياء', grade: '10', lesson: 'قانون نيوتن الثاني' },
      }),
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.status, 'ok');
    assert.ok(typeof json.response === 'string' && json.response.length > 0);
    assert.strictEqual(json.reply, json.response);
  });
});

test('Security: forged user_metadata.role cannot elevate student to teacher/admin endpoints', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 's-1': 50 }, role: 'student' });
  const app = express();
  app.use(express.json());
  const spoofedAuth = (req: any, _res: any, next: any) => {
    req.user = { id: 's-1', role: 'authenticated', user_metadata: { role: 'super_admin' } };
    next();
  };
  registerAiRoutes(app, () => mock.admin, spoofedAuth, { embedFn: async () => new Array(1536).fill(0.1) });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as any;
  try {
    const examRes = await fetch(`http://127.0.0.1:${addr.port}/api/ai/exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseSlug: 'phy10p1', title: 'اختبار' }),
    });
    assert.strictEqual(examRes.status, 403);
    const errJson = await examRes.json();
    assert.strictEqual(errJson.code, 'TEACHER_ROLE_REQUIRED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('SSE disconnect on res.close aborts upstream stream and refunds/partially settles hold', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 'u-abort': 20 } });
  let streamAborted = false;
  const hangingStreamFetch: typeof fetch = async (_u, init) => {
    const stream = new ReadableStream({
      start(controller) {
        const enc = new TextEncoder();
        controller.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"بداية"}}]}\n\n'));
        init?.signal?.addEventListener('abort', () => {
          streamAborted = true;
          try {
            controller.close();
          } catch {}
        });
      },
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };

  await withServer(mock, { fetchImpl: hangingStreamFetch, env: { DEEPSEEK_API_KEY: 'ds-key' } }, async (baseUrl) => {
    const url = new URL(`${baseUrl}/api/ai/chat`);
    await new Promise<void>((resolve) => {
      const req = http.request(
        {
          hostname: url.hostname,
          port: url.port,
          path: url.pathname,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-test-user': 'u-abort',
          },
        },
        (res) => {
          res.once('data', () => {
            req.destroy();
            setTimeout(resolve, 120);
          });
        }
      );
      req.write(
        JSON.stringify({
          requestId: 'req-abort-1',
          query: 'اشرح قانون نيوتن الثاني',
          context: { courseSlug: 'phy10p1', lessonCode: 'l1' },
        })
      );
      req.end();
    });

    assert.strictEqual(streamAborted, true, 'Upstream fetch signal must abort when client SSE socket closes');
    const bal = await mock.admin.from('ai_credit_balances').select('*').eq('user_id', 'u-abort').maybeSingle();
    assert.ok(bal.data.balance >= 18, `Partial/refunded balance expected >= 18, got ${bal.data.balance}`);
  });
});

test('Offline fallback does not bill credits on /api/ai/exam or /api/ai/classroom', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 't-1': 20 }, role: 'teacher' });
  await withServer(mock, {}, async (baseUrl) => {
    const ex = await fetch(`${baseUrl}/api/ai/exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 't-1', 'x-test-role': 'teacher' },
      body: JSON.stringify({ requestId: 'req-ex-fallback', courseSlug: 'phy10p1', title: 'اختبار' }),
    });
    assert.strictEqual(ex.status, 200);
    const exJson = await ex.json();
    assert.strictEqual(exJson.fallbackUsed, true);

    const bal = await mock.admin.from('ai_credit_balances').select('*').eq('user_id', 't-1').maybeSingle();
    assert.strictEqual(bal.data.balance, 20, 'Fallback exam generation must refund reserved credits');
  });
});

test('POST /api/ai/teacher/publish/exam batch-publishes question_bank rows and recovers duplicate IDs', async () => {
  const { createAiJob } = await import('../api/_lib/ai/jobs');
  const failingAdmin = {
    from: () => ({
      insert: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: new Error('db down') }) }) }),
    }),
  };
  const failedJob = await createAiJob(failingAdmin, 't-1', 'exam', {});
  assert.strictEqual(failedJob.id, null, 'createAiJob must return null on DB insert error');

  const mock = createRouterMockSupabase({ initialBalances: { 't-1': 30 }, role: 'teacher' });
  mock.rows.question_bank.push({
    id: 'qb-existing-1',
    lesson_id: null,
    question_text: 'سؤال مكرر',
    normalized_hash: 'pre-seeded',
    author_id: 't-1',
    is_published: false,
  });

  const examPayload = {
    questions: [
      {
        question_text: 'سؤال مكرر',
        question_type: 'mcq',
        options: ['أ', 'ب', 'ج', 'د'],
        correct_answer: 'أ',
        difficulty: 'easy',
      },
    ],
  };

  // Override upsert for question_bank to simulate DO NOTHING (data: null) when conflict hits
  const origFrom = mock.admin.from;
  mock.admin.from = (table: string) => {
    const chain = origFrom(table);
    if (table === 'question_bank') {
      const origUpsert = chain.upsert;
      chain.upsert = (payload: any) => {
        const hit = mock.rows.question_bank.find(
          (q) => q.author_id === payload.author_id && q.question_text === 'سؤال مكرر'
        );
        if (hit) {
          return { select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) };
        }
        return origUpsert(payload);
      };
      // Make lookup return existing qb-existing-1 when upsert returns null
      chain.maybeSingle = async () => ({ data: mock.rows.question_bank[0], error: null });
    }
    return chain;
  };

  await withServer(
    mock,
    {
      fetchImpl: async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(examPayload) } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      env: { DEEPSEEK_API_KEY: 'ds-key' },
    },
    async (baseUrl) => {
      const exRes = await fetch(`${baseUrl}/api/ai/exam`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-user': 't-1', 'x-test-role': 'teacher' },
        body: JSON.stringify({ courseSlug: 'phy10p1', title: 'اختبار تكرار' }),
      });
      assert.strictEqual(exRes.status, 200);
      const exJson = await exRes.json();
      assert.deepStrictEqual(exJson.paper.question_ids, ['qb-existing-1']);

      const pubRes = await fetch(`${baseUrl}/api/ai/teacher/publish/exam`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-user': 't-1', 'x-test-role': 'teacher' },
        body: JSON.stringify({ id: exJson.paper.id }),
      });
      assert.strictEqual(pubRes.status, 200);
      assert.strictEqual(mock.rows.question_bank[0].is_published, true);
    }
  );
});

test('server.ts, api/index.ts, and vercel.json satisfy dual-server parity and maxDuration >= 60', () => {
  const apiIndex = fs.readFileSync(path.join(process.cwd(), 'api', 'index.ts'), 'utf8');
  const serverTs = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
  const vercel = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'));

  assert.match(apiIndex, /registerAiRoutes/);
  assert.match(serverTs, /registerAiRoutes/);
  assert.ok(vercel.functions['api/server.mjs'].maxDuration >= 60);
  assert.ok(vercel.functions['api/index.ts'].maxDuration >= 60);
});

test('POST /api/ai/chat with AI_DEMO_MODE=true streams grounded content and bills credits normally', async () => {
  const mock = createRouterMockSupabase({ initialBalances: { 'u-demo': 25 } });
  await withServer(mock, { env: { AI_DEMO_MODE: 'true' } }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-demo' },
      body: JSON.stringify({
        requestId: 'req-demo-1',
        query: 'ما هي القوة؟',
        persona: 'explainer',
        context: { courseSlug: 'phy10p1', lessonCode: 'l1' },
      }),
    });
    assert.strictEqual(res.status, 200);
    const body = await res.text();
    assert.ok(body.includes('demo-grounded-v1'));
    const bal = await mock.admin.from('ai_credit_balances').select('*').eq('user_id', 'u-demo').maybeSingle();
    assert.ok(bal.data.balance < 25, `Demo chat must deduct at least 1 credit, got ${bal.data.balance}`);
  });
});

test('Wave 1 routes: starter credits, voucher preview, conversations, mastery summary, practice questions, and teacher drafts', async () => {
  const mock = createRouterMockSupabase({
    initialBalances: { 'u-zero': 0, 't-cls': 20 },
    initialVouchers: { 'DEMO-AI-100': 100 },
  });
  mock.rows.question_bank.push(
    {
      id: 'qb-pub-1',
      subject_code: 'math10p1',
      unit_code: 'u1',
      lesson_code: 'u1l1',
      question_text: 'هل 3 + 2 = 5 قضية منطقية صائبة؟',
      question_type: 'true_false',
      options: ['صائب', 'خاطئ'],
      correct_answer: 'صائب',
      is_published: true,
    },
    {
      id: 'qb-draft-1',
      subject_code: 'math10p1',
      unit_code: 'u1',
      lesson_code: 'u1l1',
      question_text: 'مسودة غير منشورة',
      question_type: 'mcq',
      options: ['أ', 'ب'],
      correct_answer: 'أ',
      is_published: false,
    }
  );

  await withServer(mock, { env: { AI_DEMO_MODE: 'true' } }, async (baseUrl) => {
    // 1. Fresh user receives one-time 20 starter credits, while existing 0-balance user stays at 0
    const freshCredits = await (await fetch(`${baseUrl}/api/ai/credits`, { headers: { 'x-test-user': 'u-fresh' } })).json();
    assert.strictEqual(freshCredits.balance, 20);
    assert.strictEqual(freshCredits.granted, true);
    const secondCredits = await (await fetch(`${baseUrl}/api/ai/credits`, { headers: { 'x-test-user': 'u-fresh' } })).json();
    assert.strictEqual(secondCredits.balance, 20);
    assert.strictEqual(secondCredits.granted, false);

    const zeroCredits = await (await fetch(`${baseUrl}/api/ai/credits`, { headers: { 'x-test-user': 'u-zero' } })).json();
    assert.strictEqual(zeroCredits.balance, 0);

    // 2. Public AI voucher preview returns credits without exposing unused/redeemed table directly
    const prevRes = await fetch(`${baseUrl}/api/ai/credits/preview?code=demo-ai-100`);
    assert.strictEqual(prevRes.status, 200);
    const prevJson = await prevRes.json();
    assert.strictEqual(prevJson.found, true);
    assert.strictEqual(prevJson.type, 'ai_credits');
    assert.strictEqual(prevJson.credits, 100);

    // 3. Conversations & messages persistence
    const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'u-fresh' },
      body: JSON.stringify({
        requestId: 'w1-chat-1',
        query: 'اشرح القضية المنطقية',
        context: { courseSlug: 'math10p1', lessonCode: 'u1l1' },
      }),
    });
    assert.strictEqual(chatRes.status, 200);
    await chatRes.text();

    const convsJson = await (
      await fetch(`${baseUrl}/api/ai/conversations?courseSlug=math10p1&lessonCode=u1l1`, {
        headers: { 'x-test-user': 'u-fresh' },
      })
    ).json();
    assert.strictEqual(convsJson.conversations.length, 1);
    const convId = convsJson.conversations[0].id;

    // Cross-user isolation on conversation messages
    const forbiddenMsgRes = await fetch(`${baseUrl}/api/ai/conversations/${convId}/messages`, {
      headers: { 'x-test-user': 'u-zero' },
    });
    assert.strictEqual(forbiddenMsgRes.status, 404);

    const msgsJson = await (
      await fetch(`${baseUrl}/api/ai/conversations/${convId}/messages`, {
        headers: { 'x-test-user': 'u-fresh' },
      })
    ).json();
    assert.strictEqual(msgsJson.messages.length, 2);

    // 4. Published-only practice questions
    const pracJson = await (
      await fetch(`${baseUrl}/api/ai/practice/questions?courseSlug=math10p1&lessonCode=u1l1`, {
        headers: { 'x-test-user': 'u-fresh' },
      })
    ).json();
    assert.strictEqual(pracJson.questions.length, 1);
    assert.strictEqual(pracJson.questions[0].id, 'qb-pub-1');

    // 5. Mastery summary & teacher drafts role guard
    const sumJson = await (
      await fetch(`${baseUrl}/api/ai/mastery/summary?courseSlug=math10p1`, {
        headers: { 'x-test-user': 'u-fresh' },
      })
    ).json();
    assert.strictEqual(sumJson.courseSlug, 'math10p1');

    const studDrafts = await fetch(`${baseUrl}/api/ai/teacher/drafts`, {
      headers: { 'x-test-user': 'u-fresh', 'x-test-role': 'student' },
    });
    assert.strictEqual(studDrafts.status, 403);

    // 6. Super Admin AI overview + voucher creation (blocks non-super_admin)
    const studAdminRes = await fetch(`${baseUrl}/api/ai/admin/overview`, {
      headers: { 'x-test-user': 'u-fresh', 'x-test-role': 'student' },
    });
    assert.strictEqual(studAdminRes.status, 403);

    const adminVRes = await fetch(`${baseUrl}/api/ai/admin/vouchers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'sa-1', 'x-test-role': 'super_admin' },
      body: JSON.stringify({ count: 2, credits: 150, prefix: 'SA-AI' }),
    });
    assert.strictEqual(adminVRes.status, 200);
    const adminVJson = await adminVRes.json();
    assert.strictEqual(adminVJson.vouchers?.length, 2);
    assert.ok(String(adminVJson.vouchers[0].code).startsWith('SA-AI-'));

    const adminOvRes = await fetch(`${baseUrl}/api/ai/admin/overview`, {
      headers: { 'x-test-user': 'sa-1', 'x-test-role': 'super_admin' },
    });
    assert.strictEqual(adminOvRes.status, 200);
    const adminOvJson = await adminOvRes.json();
    assert.strictEqual(adminOvJson.vouchersTotal, 2);

    // 7. Practice canonical slug matching + published classrooms endpoint
    mock.rows.question_bank.push({
      id: 'qb-canonical-1',
      subject_code: 'math10p1',
      unit_code: 'u1',
      lesson_code: 'math10p1_u1_u1l2',
      question_text: 'ما قيمة الصدق للقضية المركبة؟',
      question_type: 'mcq',
      options: ['صائبة', 'خاطئة'],
      correct_answer: 'صائبة',
      is_published: true,
    });
    const canonPracJson = await (
      await fetch(`${baseUrl}/api/ai/practice/questions?courseSlug=math10p1&unitCode=u1&lessonCode=u1l2`, {
        headers: { 'x-test-user': 'u-fresh' },
      })
    ).json();
    assert.strictEqual(canonPracJson.questions.length, 1);
    assert.strictEqual(canonPracJson.questions[0].id, 'qb-canonical-1');

    const clsDraftRes = await fetch(`${baseUrl}/api/ai/classroom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 't-cls', 'x-test-role': 'teacher' },
      body: JSON.stringify({ courseSlug: 'math10p1', lessonCode: 'u1l2', title: 'فصل منشور' }),
    });
    const clsDraftJson = await clsDraftRes.json();
    await fetch(`${baseUrl}/api/ai/teacher/publish/classroom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 't-cls', 'x-test-role': 'teacher' },
      body: JSON.stringify({ id: clsDraftJson.draft.id }),
    });
    const pubClsJson = await (
      await fetch(`${baseUrl}/api/ai/classrooms/published?courseSlug=math10p1&lessonCode=u1l2`, {
        headers: { 'x-test-user': 'u-fresh' },
      })
    ).json();
    assert.strictEqual(pubClsJson.classrooms.length, 1);
    assert.strictEqual(pubClsJson.classrooms[0].status, 'published');
  });
});
