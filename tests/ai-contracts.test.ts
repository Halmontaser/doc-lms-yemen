import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  AI_CONFIG,
  EMBEDDING_MODEL,
  EMBEDDING_DIMENSIONS,
  DEFAULT_LLM_PROVIDER,
  DEFAULT_LLM_MODEL,
} from '../api/_lib/ai/config';
import { assertDimension, assertBatchDimensions } from '../api/_lib/ai/embedding';

test('pins OpenAI text-embedding-3-small at 1536 dims', () => {
  assert.strictEqual(EMBEDDING_MODEL, 'text-embedding-3-small');
  assert.strictEqual(EMBEDDING_DIMENSIONS, 1536);
  assert.strictEqual(AI_CONFIG.embedding.model, 'text-embedding-3-small');
  assert.strictEqual(AI_CONFIG.embedding.dimensions, 1536);
});

test('dimension guard rejects mismatched vectors', () => {
  assert.strictEqual(assertDimension(new Array(1536).fill(0.1)), true);
  assert.strictEqual(assertDimension(new Array(768).fill(0.1)), false);
  assert.strictEqual(assertBatchDimensions([new Array(1536).fill(0), new Array(768).fill(0)]).ok, false);
  assert.strictEqual(assertBatchDimensions([new Array(1536).fill(0), new Array(1536).fill(0)]).ok, true);
});

test('default LLM is DeepSeek', () => {
  assert.strictEqual(DEFAULT_LLM_PROVIDER, 'deepseek');
  assert.strictEqual(DEFAULT_LLM_MODEL, 'deepseek-chat');
});

test('trust core migration defines hybrid BM25+RRF, BKT mastery, credit RPCs, and dedup constraints', () => {
  const migrationPath = path.join(
    process.cwd(),
    'supabase',
    'migrations',
    '20261216000000_ai_platform_trust_core.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');

  assert.match(sql, /content_tsv\s+tsvector\s+generated\s+always\s+as/i);
  assert.match(sql, /idx_ai_curriculum_chunks_tsv/i);
  assert.match(sql, /create\s+or\s+replace\s+function\s+public\.match_curriculum_chunks_hybrid/i);
  assert.match(sql, /websearch_to_tsquery\('simple'/i);
  assert.match(sql, /1\.0\s*\/\s*\(60\s*\+/i);
  assert.match(sql, /uq_question_bank_lesson_hash/i);
  assert.match(sql, /normalized_hash\s+text/i);
  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+public\.ai_credit_balances/i);
  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+public\.ai_credit_holds/i);
  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+public\.ai_credit_transactions/i);
  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+public\.ai_credit_vouchers/i);
  assert.match(sql, /create\s+or\s+replace\s+function\s+public\.reserve_ai_credits/i);
  assert.match(sql, /v_existing\.user_id\s*<>\s*p_user_id/i);
  assert.match(sql, /DUPLICATE_REQUEST_MISMATCH/);
  assert.match(sql, /v_hold\.created_at\s*>=\s*date_trunc\('day',\s*now\(\)\)/i);
  assert.match(sql, /create\s+or\s+replace\s+function\s+public\.settle_ai_credits/i);
  assert.match(sql, /create\s+or\s+replace\s+function\s+public\.redeem_ai_credit_voucher/i);
  assert.match(sql, /for\s+update/i);
  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+public\.ai_skill_mastery/i);
  assert.match(sql, /misconception_tags/i);
  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+public\.ai_jobs/i);
  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+public\.ai_exam_papers/i);
  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+public\.ai_classroom_drafts/i);
  assert.match(sql, /generated_by_ai/i);
  assert.match(sql, /enable\s+row\s+level\s+security/i);
});

test('run_migrations.js registers 20261216000000_ai_platform_trust_core.sql after 20261215000000', () => {
  const script = fs.readFileSync(path.join(process.cwd(), 'run_migrations.js'), 'utf8');
  const idx0 = script.indexOf('20261215000000_ai_curriculum_chunks.sql');
  const idx1 = script.indexOf('20261216000000_ai_platform_trust_core.sql');
  assert.ok(idx0 !== -1, 'Phase 0 migration must remain registered');
  assert.ok(idx1 > idx0, 'Trust core migration must be registered after Phase 0 migration');
});
