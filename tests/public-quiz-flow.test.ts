// Public quiz flow: guest identity, share URLs, RPC error mapping, and the
// migration wiring that the whole feature depends on.
//
// These tests are deliberately DB-free: grading happens in SQL (see
// 20261010000000_public_quiz_results_and_analytics.sql), so what we can verify
// in TypeScript is the client contract around it.

const mockStorage: Record<string, string> = {};
(globalThis as any).window = {
  localStorage: {
    getItem: (key: string) => (mockStorage[key] !== undefined ? mockStorage[key] : null),
    setItem: (key: string, val: string) => { mockStorage[key] = String(val); },
    removeItem: (key: string) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach((k) => delete mockStorage[k]); }
  },
  location: { origin: 'https://lmsyemen.vercel.app' },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  getGuestToken,
  getRememberedGuestName,
  rememberGuestName,
  buildQuizShareUrl,
  toArabicError
} from '../src/services/publicQuizService';

const MIGRATION = '20261010000000_public_quiz_results_and_analytics.sql';

test('guest token is stable across calls and persisted', () => {
  mockStorage['lms_quiz_guest_token'] = '';
  delete mockStorage['lms_quiz_guest_token'];

  const first = getGuestToken();
  const second = getGuestToken();

  assert.ok(first && first.length > 6, 'a guest token should be generated');
  assert.strictEqual(first, second, 'the same device must reuse its guest token');
  assert.strictEqual(mockStorage['lms_quiz_guest_token'], first, 'token is persisted to localStorage');
});

test('guest name round-trips through storage', () => {
  rememberGuestName('زائر تجريبي');
  assert.strictEqual(getRememberedGuestName(), 'زائر تجريبي');
});

test('share URL points at the public runner, not the old demo route', () => {
  const url = buildQuizShareUrl('11111111-1111-4111-8111-111111111111');
  assert.strictEqual(url, 'https://lmsyemen.vercel.app/quiz/11111111-1111-4111-8111-111111111111');
  assert.ok(url.includes('/quiz/'), 'must use /quiz/:id');
  assert.ok(!url.includes('/demo'), 'must not fall back to the offline demo route');
});

test('RPC error codes map to actionable Arabic messages', () => {
  assert.strictEqual(toArabicError('QUIZ_NOT_FOUND'), 'لم يتم العثور على هذا الاختبار.');
  assert.strictEqual(toArabicError('QUIZ_NOT_PUBLIC'), 'هذا الاختبار غير متاح للمشاركة العامة.');
  assert.strictEqual(toArabicError('NOT_QUIZ_OWNER'), 'هذه التحليلات متاحة لصاحب الاختبار فقط.');
  assert.strictEqual(toArabicError('SUBMISSION_NOT_FOUND'), 'لم يتم العثور على نتيجة هذه المحاولة.');
  assert.strictEqual(toArabicError('NOT_ALLOWED'), 'لا تملك صلاحية الوصول إلى هذه النتيجة.');
});

test('a missing RPC reports the un-applied migration instead of a raw PostgREST error', () => {
  const pgrest = toArabicError(
    'PGRST202: Could not find the function public.get_public_quiz(p_quiz_id) in the schema cache'
  );
  assert.ok(pgrest.includes('تحديثاً لقاعدة البيانات'), 'should tell the operator to apply the migration');
  assert.ok(!pgrest.includes('PGRST'), 'should not leak the raw PostgREST code');

  const notFound = toArabicError('function public.submit_quiz_attempt(uuid, jsonb) does not exist');
  assert.ok(notFound.includes('تحديثاً لقاعدة البيانات'), 'raw function-missing errors map too');
});

// ---------------------------------------------------------------------------
// Migration wiring — this is the regression that silently broke the feature:
// run_migrations.js uses a hardcoded file list, so a new migration is inert
// unless it is added there.
// ---------------------------------------------------------------------------

test('the public-quiz migration exists and defines every RPC the client calls', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', MIGRATION),
    'utf8'
  );

  for (const fn of [
    'get_public_quiz',
    'submit_quiz_attempt',
    'get_quiz_analytics',
    'get_my_quiz_result',
    'normalize_quiz_answer'
  ]) {
    assert.ok(sql.includes(`FUNCTION public.${fn}`), `migration must define ${fn}`);
  }

  // Guests must be storable: a participant row with a NULL user_id.
  assert.ok(sql.includes('guest_token'), 'guest attempts must be identifiable');
  assert.ok(sql.includes('SECURITY DEFINER'), 'grading must run with definer rights');
  assert.ok(sql.includes('teacher_id UUID'), 'quizzes must be teacher-owned');
  assert.ok(
    /ALTER TABLE quizzes ALTER COLUMN lesson_id DROP NOT NULL/.test(sql),
    'teacher quizzes have no lesson, so lesson_id must be nullable'
  );

  // The public runner must never receive the answer key.
  const getPublicQuizBody = sql.slice(sql.indexOf('FUNCTION public.get_public_quiz'));
  assert.ok(
    !getPublicQuizBody.slice(0, getPublicQuizBody.indexOf('$$;')).includes("'correct_answer'"),
    'get_public_quiz must not expose correct_answer'
  );
});

test('run_migrations.js registers the public-quiz migration', () => {
  const script = fs.readFileSync(path.join(process.cwd(), 'run_migrations.js'), 'utf8');
  assert.ok(
    script.includes(MIGRATION),
    'run_migrations.js has a hardcoded list — the new migration must be added or it never runs'
  );
});

test('the migration is transaction-safe, re-runnable and correctly hardened', () => {
  const sql = fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', MIGRATION), 'utf8');

  // Dollar-quoting must balance, or the file silently truncates.
  const dollars = sql.split('$$').length - 1;
  assert.strictEqual(dollars % 2, 0, `unbalanced $$ delimiters (${dollars})`);

  // The applier wraps the file in BEGIN/COMMIT.
  assert.ok(!/CONCURRENTLY/i.test(sql), 'CONCURRENTLY cannot run inside a transaction');

  // Every policy must be dropped first so a re-run does not fail.
  const policies = [...sql.matchAll(/CREATE POLICY\s+"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(policies.length > 0, 'expected RLS policies');
  for (const name of policies) {
    assert.ok(
      sql.includes(`DROP POLICY IF EXISTS "${name}"`),
      `policy "${name}" lacks a matching DROP POLICY IF EXISTS`
    );
  }

  // Idempotent DDL.
  assert.ok(
    !/ALTER TABLE\s+\w+\s+ADD COLUMN\s+(?!IF NOT EXISTS)/.test(sql),
    'ADD COLUMN must always use IF NOT EXISTS'
  );
  assert.ok(
    !/CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?!IF NOT EXISTS)/.test(sql),
    'CREATE INDEX must always use IF NOT EXISTS'
  );
  assert.ok(!/CREATE\s+FUNCTION/.test(sql), 'use CREATE OR REPLACE FUNCTION so re-runs do not fail');

  // RPC hardening — definer rights with a pinned search_path.
  for (const fn of ['get_public_quiz', 'submit_quiz_attempt', 'get_quiz_analytics', 'get_my_quiz_result']) {
    const at = sql.indexOf(`FUNCTION public.${fn}`);
    assert.ok(at > -1, `${fn} must be defined`);
    const bodyAt = sql.indexOf('AS $$', at);
    const header = sql.slice(at, bodyAt === -1 ? at + 600 : bodyAt);
    assert.ok(/SECURITY DEFINER/.test(header), `${fn} must be SECURITY DEFINER`);
    assert.ok(/SET search_path = public/.test(header), `${fn} must pin search_path`);
  }

  // Scope guard: this migration may only touch the quiz tables.
  const altered = [...new Set([...sql.matchAll(/ALTER TABLE\s+(\w+)/g)].map((m) => m[1]))];
  for (const table of altered) {
    assert.ok(
      ['quizzes', 'quiz_questions', 'quiz_submissions'].includes(table),
      `unexpected ALTER TABLE on "${table}"`
    );
  }

  // The columns the client and analytics RPCs read must exist.
  for (const col of [
    'teacher_id', 'is_public', 'subject', 'grade', 'difficulty',
    'participant_name', 'participant_contact', 'guest_token',
    'answers_detail', 'max_score', 'percentage', 'quiz_owner_id'
  ]) {
    assert.ok(
      new RegExp(`ADD COLUMN IF NOT EXISTS ${col}\\b`).test(sql),
      `migration must add column ${col}`
    );
  }
});

// ---------------------------------------------------------------------------
// Mobile affordances.
//
// The public quiz is overwhelmingly opened on a phone from a link shared over
// WhatsApp, on a weak connection. These specific patterns are easy to lose in a
// refactor, so they are pinned here.
// ---------------------------------------------------------------------------

const readSource = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

test('public quiz keeps its mobile affordances', () => {
  const src = readSource('src/pages/PublicQuizPage.tsx');

  assert.ok(/sticky top-0/.test(src), 'header must stay pinned so progress and the timer remain visible');
  assert.ok(/sticky bottom-0/.test(src), 'navigation must be thumb-reachable without scrolling');
  assert.ok(
    src.includes('env(safe-area-inset-bottom)'),
    'the bottom bar must clear the iOS home indicator'
  );
  assert.ok(/py-3 sm:py-2\.5/.test(src), 'phone navigation targets must be at least 44px tall');
  assert.ok(/grid grid-cols-3/.test(src), 'the result stats must reflow instead of overflowing');
});

test('analytics participant list degrades to cards on phones', () => {
  const src = readSource('src/components/TeacherDashboard/QuizAnalyticsPanel.tsx');

  assert.ok(/md:hidden/.test(src), 'a stacked card list must exist for phones');
  assert.ok(
    /hidden md:block[\s\S]{0,120}<table/.test(src),
    'the 7-column table must be hidden below md'
  );
  assert.ok(/overflow-x-auto no-scrollbar/.test(src), 'filter chips must scroll, not overflow');
});

test('teacher lesson studio keeps its sticky block short on phones', () => {
  const src = readSource('src/components/TeacherDashboard/TeacherLessonStudio.tsx');

  assert.ok(/sticky top-0 sm:top-2/.test(src), 'sticky block must pin flush on phones');
  assert.ok(
    /hidden sm:flex items-center gap-2 overflow-x-auto no-scrollbar py-0\.5/.test(src),
    'the health-chip row must be hidden on phones so the sticky block does not eat the viewport'
  );
  assert.ok(
    /flex-nowrap overflow-x-auto no-scrollbar/.test(src),
    'header actions must stay on one row on phones instead of stacking taller'
  );
});
