import { test } from 'node:test';
import assert from 'node:assert';
import { assembleTutorContext } from '../api/_lib/ai/context';
import { updateBktMastery, selectNextMasteryObjective } from '../api/_lib/ai/bkt';
import { loadConversationWindow, appendConversationTurn } from '../api/_lib/ai/history';

function createContextMockSupabase(opts: {
  role?: string;
  isLocked?: boolean;
  hasSub?: boolean;
  rpcChunks?: any[];
  rpcError?: boolean;
}) {
  const rpcCalls: Array<{ fn: string; args: Record<string, any> }> = [];
  const admin = {
    rpc: async (fn: string, args: Record<string, any>) => {
      rpcCalls.push({ fn, args });
      if (opts.rpcError) return { data: null, error: { message: 'rpc unavailable' } };
      return { data: opts.rpcChunks || [], error: null };
    },
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        limit: () => chain,
        maybeSingle: async () => {
          if (table === 'profiles') {
            return { data: { role: opts.role || 'student', is_pioneer: false, tenant_id: null }, error: null };
          }
          if (table === 'subscriptions') {
            return {
              data: opts.hasSub ? { id: 'sub-1', status: 'active', end_date: '2099-01-01T00:00:00Z' } : null,
              error: null,
            };
          }
          if (table === 'lessons') {
            return {
              data: {
                id: 'les-uuid-1',
                slug: 'phy10p1_u1_l1',
                title: 'قانون نيوتن الثاني',
                academic_year: 2026,
                metadata: {
                  is_locked: !!opts.isLocked,
                  subject_name: 'الفيزياء',
                  unit_name: 'الحركة والقوة',
                  content_pages: [{ page_number: 5, text: 'القوة تساوي الكتلة في التسارع.' }],
                },
              },
              error: null,
            };
          }
          return { data: null, error: null };
        },
        then: (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve),
      };
      return chain;
    },
  };
  return { admin, rpcCalls };
}

test('assembleTutorContext enforces access before embedding and scopes match_curriculum_chunks_hybrid', async () => {
  let embedCalls = 0;
  const fakeEmbed = async () => {
    embedCalls++;
    return new Array(1536).fill(0.1);
  };

  const guestMock = createContextMockSupabase({ role: 'guest' });
  const denied = await assembleTutorContext(
    guestMock.admin,
    { id: '', role: 'guest' },
    'ما هي القوة؟',
    { courseSlug: 'phy10p1', lessonId: 'les-uuid-1' },
    { embedFn: fakeEmbed, enforceSubscription: true, nowMs: Date.now() }
  );
  assert.strictEqual(denied.allowed, false);
  assert.strictEqual(embedCalls, 0);

  const okMock = createContextMockSupabase({
    role: 'student',
    hasSub: true,
    rpcChunks: [
      {
        id: 'ch-1',
        course_slug: 'phy10p1',
        lesson_id: 'les-uuid-1',
        source_kind: 'lesson_text',
        chunk_index: 5,
        content: 'القوة = الكتلة × التسارع',
        similarity: 0.91,
        rrf_score: 0.032,
      },
    ],
  });

  const allowed = await assembleTutorContext(
    okMock.admin,
    { id: 'stu-1', role: 'student' },
    'ما هي القوة؟',
    { courseSlug: 'phy10p1', unitCode: 'u1', lessonId: 'les-uuid-1' },
    { embedFn: fakeEmbed, enforceSubscription: true, nowMs: Date.now() }
  );

  assert.strictEqual(allowed.allowed, true);
  if (allowed.allowed) {
    assert.strictEqual(okMock.rpcCalls[0].fn, 'match_curriculum_chunks_hybrid');
    assert.strictEqual(okMock.rpcCalls[0].args.p_course_slug, 'phy10p1');
    assert.strictEqual(okMock.rpcCalls[0].args.p_lesson_id, 'les-uuid-1');
    assert.strictEqual(allowed.chunks[0].content, 'القوة = الكتلة × التسارع');
  }

  const fallbackMock = createContextMockSupabase({ role: 'student', hasSub: true, rpcChunks: [] });
  const fallbackRes = await assembleTutorContext(
    fallbackMock.admin,
    { id: 'stu-1', role: 'student' },
    'ما هي القوة؟',
    { courseSlug: 'phy10p1', lessonId: 'les-uuid-1' },
    { embedFn: fakeEmbed, enforceSubscription: true, nowMs: Date.now() }
  );
  assert.strictEqual(fallbackRes.allowed, true);
  if (fallbackRes.allowed) {
    assert.ok(fallbackRes.chunks.length > 0);
    assert.match(fallbackRes.chunks[0].content, /الكتلة/);
  }
});

test('assembleTutorContext enforces freshly locked lesson even when previously cached', async () => {
  let locked = false;
  const dynamicAdmin = {
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        limit: () => chain,
        maybeSingle: async () => {
          if (table === 'profiles') return { data: { role: 'student', is_pioneer: false, tenant_id: null }, error: null };
          if (table === 'lessons') {
            return {
              data: {
                id: 'les-lock-test',
                slug: 'phy10p1_u1_l99',
                title: 'درس اختبار القفل',
                academic_year: 2026,
                metadata: { is_locked: locked, content_pages: [{ page_number: 1, text: 'نص الدرس' }] },
              },
              error: null,
            };
          }
          return { data: null, error: null };
        },
        then: (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve),
      };
      return chain;
    },
  };

  const first = await assembleTutorContext(
    dynamicAdmin,
    { id: 'stu-cache', role: 'student' },
    'سؤال',
    { courseSlug: 'phy10p1', lessonId: 'les-lock-test' },
    { embedFn: async () => new Array(1536).fill(0.1), enforceSubscription: false, nowMs: 1000 }
  );
  assert.strictEqual(first.allowed, true);

  locked = true;
  const second = await assembleTutorContext(
    dynamicAdmin,
    { id: 'stu-cache', role: 'student' },
    'سؤال',
    { courseSlug: 'phy10p1', lessonId: 'les-lock-test' },
    { embedFn: async () => new Array(1536).fill(0.1), enforceSubscription: false, nowMs: 2000 }
  );
  assert.strictEqual(second.allowed, false);
});

test('updateBktMastery updates posterior monotonically and records misconception tags', () => {
  let state = { pMastery: 0.15, pLearn: 0.25, pGuess: 0.25, pSlip: 0.10, attempts: 0, misconceptionTags: {} };
  const afterCorrect1 = updateBktMastery(state, true);
  const afterCorrect2 = updateBktMastery(afterCorrect1, true);
  assert.ok(afterCorrect1.pMastery > state.pMastery);
  assert.ok(afterCorrect2.pMastery > afterCorrect1.pMastery);
  assert.ok(afterCorrect2.pMastery <= 0.99);

  const afterWrong = updateBktMastery(afterCorrect2, false, 'sign_error');
  assert.ok(afterWrong.pMastery < afterCorrect2.pMastery);
  assert.strictEqual(afterWrong.misconceptionTags.sign_error, 1);
  assert.strictEqual(afterWrong.attempts, 3);
});

test('selectNextMasteryObjective prioritizes unmastered skills before review or complete', () => {
  assert.strictEqual(
    selectNextMasteryObjective([
      { skill_code: 's1', p_mastery: 0.92, attempts: 4 },
      { skill_code: 's2', p_mastery: 0.15, attempts: 0 },
    ]).action,
    'probe'
  );
  assert.strictEqual(
    selectNextMasteryObjective([
      { skill_code: 's1', p_mastery: 0.90, attempts: 4 },
      { skill_code: 's2', p_mastery: 0.45, attempts: 2 },
    ]).action,
    'practice'
  );
  assert.strictEqual(
    selectNextMasteryObjective([
      { skill_code: 's1', p_mastery: 0.72, attempts: 3 },
    ]).action,
    'assess'
  );
  assert.strictEqual(
    selectNextMasteryObjective([
      { skill_code: 's1', p_mastery: 0.95, attempts: 5 },
    ]).action,
    'complete'
  );
});

test('history manager loads bounded conversation window and appends turns', async () => {
  const inserted: any[] = [];
  const admin = {
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        limit: () => chain,
        insert: (row: any) => {
          inserted.push({ table, row });
          return {
            select: () => ({
              maybeSingle: async () => ({ data: { id: 'conv-1' }, error: null }),
            }),
            then: (resolve: any) => Promise.resolve({ data: [row], error: null }).then(resolve),
          };
        },
        upsert: () => Promise.resolve({ error: null }),
        maybeSingle: async () => ({ data: { id: 'conv-1' }, error: null }),
        then: (resolve: any) =>
          Promise.resolve({
            data: [
              { role: 'assistant', content: 'أهلاً' },
              { role: 'user', content: 'اشرح الدرس' },
            ],
            error: null,
          }).then(resolve),
      };
      return chain;
    },
  };

  const windowMsgs = await loadConversationWindow(admin, 'u-1', 'conv-1', 6);
  assert.strictEqual(windowMsgs.length, 2);

  const saved = await appendConversationTurn(admin, {
    userId: 'u-1',
    courseSlug: 'phy10p1',
    lessonCode: 'l1',
    persona: 'socratic',
    userMessage: 'سؤال',
    assistantMessage: 'جواب',
    citations: [],
    model: 'deepseek-chat',
    tokensIn: 10,
    tokensOut: 20,
    creditsCharged: 1,
  });
  assert.strictEqual(saved.conversationId, 'conv-1');
  assert.ok(inserted.some((i) => i.table === 'ai_messages'));
});

test('assembleTutorContext hydrates lesson_texts when metadata.content_pages is empty and preserves >900 chars', async () => {
  const longPage = 'القضية المنطقية ونفيها: '.repeat(60); // ~1380 chars
  const admin = {
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        gte: () => chain,
        lte: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: async () => {
          if (table === 'profiles') return { data: { role: 'student', is_pioneer: true, tenant_id: null }, error: null };
          if (table === 'lessons') {
            return {
              data: {
                id: 'math10-les-1',
                slug: 'math10p1_u1_u1l1',
                title: 'القضية المنطقية ونفيها',
                academic_year: 2026,
                metadata: { start_page: 7, end_page: 8 },
              },
              error: null,
            };
          }
          return { data: null, error: null };
        },
        then: (resolve: any) => {
          if (table === 'lesson_texts') {
            return Promise.resolve({
              data: [{ physical_page_offset: 7, content: `\`\`\`markdown\n${longPage}` }],
              error: null,
            }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return chain;
    },
  };

  const ctx = await assembleTutorContext(
    admin,
    { id: 'stu-lt', role: 'student' },
    'اشرح الدرس',
    { courseSlug: 'math10p1', lessonId: 'math10-les-1' },
    { embedFn: async () => new Array(1536).fill(0.1), enforceSubscription: false, nowMs: 5000 }
  );
  assert.strictEqual(ctx.allowed, true);
  if (ctx.allowed) {
    assert.ok(ctx.chunks[0].content.length > 1000, 'Direct book page text must not clip at 900 chars');
    assert.strictEqual(ctx.chunks[0].content.includes('```markdown'), false);
    assert.ok(ctx.citations.some((c) => c.pageNumber === 7));
  }
});
