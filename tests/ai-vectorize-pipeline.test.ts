import { test } from 'node:test';
import assert from 'node:assert';
import {
  extractLessonChunks,
  normalizeQuestionHash,
  estimateVectorizeCost,
  assertWithinSpendCap,
} from '../api/_lib/ai/curriculum-extractor';
import { embedBatchWithCache } from '../api/_lib/ai/embedding';

test('extractLessonChunks strips HTML/R2 URLs and preserves version and chunk_index', () => {
  const chunks = extractLessonChunks({
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'phy10p1_u1_l1',
    title: 'قانون نيوتن',
    academic_year: 2026,
    metadata: {
      course_slug: 'phy10p1',
      unit_code: 'u1',
      lesson_code: 'l1',
      activity_data: {
        content_pages: [
          {
            page_number: 12,
            text: '<script>evil()</script><p>ينص القانون على أن <b>القوة</b> = الكتلة × التسارع</p> https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/phy10/p12.webp',
          },
        ],
        questions: [
          {
            question_text: 'احسب القوة إذا كانت الكتلة 2 كجم والتسارع 3 م/ث²',
            correct_answer: '6 نيوتن',
          },
        ],
      },
    },
  });

  assert.strictEqual(chunks.length, 2);
  assert.strictEqual(chunks[0].source_kind, 'lesson_text');
  assert.strictEqual(chunks[0].chunk_index, 12);
  assert.strictEqual(chunks[0].content_version, '2026');
  assert.strictEqual(chunks[0].course_slug, 'phy10p1');
  assert.strictEqual(chunks[0].unit_code, 'u1');
  assert.strictEqual(chunks[0].lesson_code, 'l1');
  assert.ok(!chunks[0].content.includes('<script>'));
  assert.ok(!chunks[0].content.includes('.r2.dev'));
  assert.strictEqual(chunks[1].source_kind, 'question');
  assert.strictEqual(chunks[1].chunk_index, 0);
});

test('normalizeQuestionHash produces identical SHA-256 for Arabic whitespace and diacritic variants', () => {
  const h1 = normalizeQuestionHash('phy10p1:l1', 'مَا   هِـيَ وَحْدَةُ القُوَّةِ؟');
  const h2 = normalizeQuestionHash('phy10p1:l1', 'ما هي وحدة القوة؟');
  const h3 = normalizeQuestionHash('phy10p1:l2', 'ما هي وحدة القوة؟');
  assert.strictEqual(h1, h2);
  assert.strictEqual(h1.length, 64);
  assert.notStrictEqual(h1, h3);
});

test('embedBatchWithCache retries once on 429 and serves cached duplicates without extra HTTP calls', async () => {
  let calls = 0;
  const vecA = new Array(1536).fill(0.25);
  const vecB = new Array(1536).fill(0.5);

  const fakeFetch: typeof fetch = async () => {
    calls++;
    if (calls === 1) {
      return new Response('rate limited', { status: 429 });
    }
    return new Response(
      JSON.stringify({
        data: [
          { index: 0, embedding: vecA },
          { index: 1, embedding: vecB },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const cache = new Map<string, number[]>();
  const first = await embedBatchWithCache(['الدرس الأول', 'الدرس الثاني', 'الدرس الأول'], {
    cache,
    fetchImpl: fakeFetch,
    apiKey: 'test-key',
    baseDelayMs: 1,
    maxRetries: 2,
  });

  assert.strictEqual(calls, 2);
  assert.strictEqual(first.length, 3);
  assert.deepStrictEqual(first[0], first[2]);

  const second = await embedBatchWithCache(['الدرس الأول', 'الدرس الثاني'], {
    cache,
    fetchImpl: fakeFetch,
    apiKey: 'test-key',
    baseDelayMs: 1,
  });
  assert.strictEqual(calls, 2);
  assert.strictEqual(second.length, 2);
});

test('estimateVectorizeCost computes USD and assertWithinSpendCap enforces --max-spend', () => {
  const estimate = estimateVectorizeCost([
    {
      course_slug: 'phy10p1',
      unit_code: 'u1',
      lesson_code: 'l1',
      lesson_id: '11111111-1111-1111-1111-111111111111',
      source_kind: 'lesson_text',
      chunk_index: 1,
      content: 'x'.repeat(40000),
      content_version: '2026',
    },
  ]);

  assert.strictEqual(estimate.totalChars, 40000);
  assert.ok(estimate.estimatedTokens >= 10000);
  assert.ok(estimate.estimatedUsd > 0);
  assert.throws(() => assertWithinSpendCap(estimate.estimatedUsd, 0.00001), /max-spend/i);
  assert.doesNotThrow(() => assertWithinSpendCap(estimate.estimatedUsd, 1.0));
});
