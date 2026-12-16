import dotenv from 'dotenv';
import fs from 'fs';
import { createClient } from '@supabase/supabase-js';
import { AI_CONFIG } from '../api/_lib/ai/config';
import { assertBatchDimensions, embedBatchWithCache } from '../api/_lib/ai/embedding';
import {
  assertWithinSpendCap,
  estimateVectorizeCost,
  extractLessonChunks,
  normalizeQuestionHash,
  type ExtractedChunk,
  type LessonSourceRow,
} from '../api/_lib/ai/curriculum-extractor';
import { resolveDeepTutorServerUrl } from '../api/_lib/deeptutor_router';

dotenv.config();

interface CliOptions {
  dryRun: boolean;
  onlyCourse: string | null;
  maxSpendUsd: number | undefined;
  withQuestions: boolean;
  reportPath: string | null;
  batchSize: number;
}

function parseArgs(argv: string[]): CliOptions {
  const getVal = (prefix: string) => {
    const arg = argv.find((a) => a.startsWith(prefix));
    return arg ? arg.slice(prefix.length).trim() : null;
  };
  const maxSpendRaw = getVal('--max-spend=');
  const batchRaw = getVal('--batch-size=');
  return {
    dryRun: argv.includes('--dry-run'),
    onlyCourse: getVal('--only='),
    maxSpendUsd: maxSpendRaw ? Number(maxSpendRaw) : undefined,
    withQuestions: argv.includes('--with-questions'),
    reportPath: getVal('--report='),
    batchSize: batchRaw ? Math.max(1, Math.min(100, Number(batchRaw))) : 32,
  };
}

async function enrichQuestionsFromDeepTutor(
  admin: any,
  lesson: LessonSourceRow,
  chunks: ExtractedChunk[],
  deepTutorUrl: string
): Promise<number> {
  const existingQCount = chunks.filter((c) => c.source_kind === 'question').length;
  if (existingQCount >= 5) return 0;

  const courseSlug = chunks[0]?.course_slug || '';
  const unitCode = chunks[0]?.unit_code || null;
  const lessonCode = chunks[0]?.lesson_code || null;
  const contextText = chunks
    .filter((c) => c.source_kind === 'lesson_text')
    .slice(0, 3)
    .map((c) => c.content.slice(0, 600))
    .join('\n');
  if (!contextText) return 0;

  try {
    const res = await fetch(`${deepTutorUrl}/api/v1/questions/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: lesson.title || lessonCode || courseSlug,
        context: contextText,
        num_questions: 5 - existingQCount,
        language: 'ar',
      }),
    });
    if (!res.ok) return 0;
    const json = (await res.json()) as { questions?: any[] };
    const generated = Array.isArray(json?.questions) ? json.questions : [];
    let inserted = 0;
    const gradeMatch = courseSlug.match(/(\d{1,2})/);
    const grade = gradeMatch ? Number(gradeMatch[1]) : null;

    for (const q of generated) {
      const qText = String(q?.question || q?.question_text || '').trim();
      const opts = Array.isArray(q?.options) ? q.options.map((o: any) => String(o).trim()).filter(Boolean) : [];
      const correctAns = String(q?.expected_answer || q?.correct_answer || opts[0] || '').trim();
      if (!qText || !correctAns) continue;
      const normalizedHash = normalizeQuestionHash(`${courseSlug}:${lesson.id}`, qText);

      const { error } = await admin.from('question_bank').upsert(
        {
          grade,
          subject_code: courseSlug,
          unit_code: unitCode,
          lesson_code: lessonCode,
          lesson_id: lesson.id,
          lesson_name: lesson.title || null,
          question_text: qText,
          question_type: opts.length >= 2 ? 'mcq' : 'short_answer',
          options: opts,
          correct_answer: correctAns,
          explanation: q?.explanation ? String(q.explanation).trim() : null,
          hint: q?.hint ? String(q.hint).trim() : null,
          difficulty: 'medium',
          source: 'deeptutor',
          normalized_hash: normalizedHash,
          is_published: false,
        },
        { onConflict: 'dedup_scope_key,normalized_hash', ignoreDuplicates: true }
      );
      if (!error) inserted++;
      else console.warn(`[vectorize] question_bank upsert warning (${lesson.slug}): ${error.message}`);
    }
    return inserted;
  } catch {
    return 0;
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }

  const admin = createClient(supabaseUrl, serviceKey);
  let query = admin.from('lessons').select('id, slug, title, academic_year, metadata');
  if (opts.onlyCourse) {
    const escaped = opts.onlyCourse.replace(/[\\%_]/g, '\\$&');
    query = query.or(`slug.ilike.${escaped}\\_%,metadata->>course_slug.eq.${opts.onlyCourse}`);
  }

  const { data: lessons, error: lessonErr } = await query;
  if (lessonErr) throw lessonErr;
  const lessonRows = (lessons || []) as LessonSourceRow[];

  const allExtracted: Array<{ lesson: LessonSourceRow; chunks: ExtractedChunk[] }> = [];
  for (const row of lessonRows) {
    const chunks = extractLessonChunks(row);
    if (chunks.length === 0) continue;
    if (opts.onlyCourse && chunks[0].course_slug !== opts.onlyCourse) continue;
    allExtracted.push({ lesson: row, chunks });
  }

  const flatChunks = allExtracted.flatMap((x) => x.chunks);
  const cost = estimateVectorizeCost(flatChunks);
  assertWithinSpendCap(cost.estimatedUsd, opts.maxSpendUsd);

  const report: Record<string, any> = {
    dryRun: opts.dryRun,
    onlyCourse: opts.onlyCourse,
    embeddingModel: AI_CONFIG.embedding.model,
    dimensions: AI_CONFIG.embedding.dimensions,
    lessonsTotal: allExtracted.length,
    chunksTotal: flatChunks.length,
    ...cost,
    chunksWritten: 0,
    lessonsSkipped: 0,
    questionsGenerated: 0,
  };

  if (opts.dryRun) {
    if (opts.reportPath) fs.writeFileSync(opts.reportPath, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const { data: runRow } = await admin
    .from('curriculum_build_runs')
    .insert({
      status: 'running',
      embedding_model: AI_CONFIG.embedding.model,
      lessons_total: allExtracted.length,
    })
    .select('id')
    .maybeSingle();

  const embedCache = new Map<string, number[]>();
  const deepTutorUrl = resolveDeepTutorServerUrl();

  try {
    for (const { lesson, chunks } of allExtracted) {
      const version = chunks[0].content_version;
      const { data: existing } = await admin
        .from('ai_curriculum_chunks')
        .select('id')
        .eq('lesson_id', lesson.id)
        .eq('content_version', version)
        .eq('embedding_model', AI_CONFIG.embedding.model)
        .limit(1);

      if (existing && existing.length > 0) {
        report.lessonsSkipped++;
        continue;
      }

      for (let i = 0; i < chunks.length; i += opts.batchSize) {
        const slice = chunks.slice(i, i + opts.batchSize);
        const vectors = await embedBatchWithCache(
          slice.map((c) => c.content),
          { cache: embedCache }
        );
        const dimCheck = assertBatchDimensions(vectors);
        if (!dimCheck.ok) {
          throw new Error(`Dimension check failed for lesson ${lesson.id}: ${dimCheck.bad} invalid vectors.`);
        }

        const payload = slice.map((c, idx) => ({
          course_slug: c.course_slug,
          unit_code: c.unit_code,
          lesson_code: c.lesson_code,
          lesson_id: c.lesson_id,
          source_kind: c.source_kind,
          chunk_index: c.chunk_index,
          content: c.content,
          content_version: c.content_version,
          embedding_model: AI_CONFIG.embedding.model,
          embedding: vectors[idx],
        }));

        const { error: upsertErr } = await admin
          .from('ai_curriculum_chunks')
          .upsert(payload, {
            onConflict: 'lesson_id,source_kind,chunk_index,content_version,embedding_model',
          });
        if (upsertErr) throw upsertErr;
        report.chunksWritten += payload.length;
      }

      if (opts.withQuestions) {
        report.questionsGenerated += await enrichQuestionsFromDeepTutor(admin, lesson, chunks, deepTutorUrl);
      }
    }

    if (runRow?.id) {
      await admin
        .from('curriculum_build_runs')
        .update({
          status: 'succeeded',
          finished_at: new Date().toISOString(),
          chunks_written: report.chunksWritten,
          questions_generated: report.questionsGenerated,
        })
        .eq('id', runRow.id);
    }
  } catch (err: any) {
    if (runRow?.id) {
      await admin
        .from('curriculum_build_runs')
        .update({
          status: 'failed',
          finished_at: new Date().toISOString(),
          chunks_written: report.chunksWritten,
          questions_generated: report.questionsGenerated,
          error: err?.message || String(err),
        })
        .eq('id', runRow.id);
    }
    throw err;
  }

  if (opts.reportPath) fs.writeFileSync(opts.reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error('[vectorize-curriculum]', err);
  process.exit(1);
});
