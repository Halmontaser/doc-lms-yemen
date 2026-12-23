import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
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
import { resolveK12Course } from '../src/lib/k12CourseResolver';

dotenv.config();
if (!process.env.SUPABASE_SERVICE_ROLE_KEY || (!process.env.SUPABASE_URL && !process.env.VITE_SUPABASE_URL)) {
  const rootEnv = path.resolve(process.cwd(), '..', '..', '.env');
  if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
}

interface CliOptions {
  dryRun: boolean;
  bm25Only: boolean;
  onlyCourse: string | null;
  onlyUnit: string | null;
  onlyLesson: string | null;
  onlyGrade: number | null;
  force: boolean;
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
  const gradeRaw = getVal('--grade=');
  const parsedGrade = gradeRaw ? Number(gradeRaw) : NaN;
  const allBm25 = argv.includes('--all-bm25');
  return {
    dryRun: argv.includes('--dry-run'),
    bm25Only: allBm25 || argv.includes('--bm25-only'),
    onlyCourse: getVal('--only='),
    onlyUnit: getVal('--unit='),
    onlyLesson: getVal('--lesson='),
    onlyGrade: Number.isInteger(parsedGrade) && parsedGrade >= 1 && parsedGrade <= 12 ? parsedGrade : null,
    force: argv.includes('--force'),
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
  const embedTarget = AI_CONFIG.embedding.resolveTarget();

  async function fetchAllPaged<T = any>(makeQuery: () => any): Promise<T[]> {
    const out: T[] = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await makeQuery().range(from, from + pageSize - 1);
      if (error) throw error;
      if (!Array.isArray(data) || data.length === 0) break;
      out.push(...data);
      if (data.length < pageSize) break;
    }
    return out;
  }

  const makeLessonQuery = () => {
    let query = admin.from('lessons').select('id, slug, title, academic_year, metadata');
    if (opts.onlyLesson) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(opts.onlyLesson);
      query = isUuid ? query.eq('id', opts.onlyLesson) : query.eq('slug', opts.onlyLesson);
    } else if (opts.onlyCourse && opts.onlyUnit) {
      const escapedC = opts.onlyCourse.replace(/[\\%_]/g, '\\$&');
      const escapedU = opts.onlyUnit.replace(/[\\%_]/g, '\\$&');
      query = query.ilike('slug', `${escapedC}\\_${escapedU}\\_%`);
    } else if (opts.onlyCourse) {
      const escaped = opts.onlyCourse.replace(/[\\%_]/g, '\\$&');
      query = query.or(`slug.ilike.${escaped}\\_%,metadata->>course_slug.eq.${opts.onlyCourse}`);
    }
    return query.order('id', { ascending: true });
  };

  const rawLessons = await fetchAllPaged<LessonSourceRow>(makeLessonQuery);
  const lessonRows = opts.onlyGrade
    ? rawLessons.filter((r) => {
        const meta = r.metadata || {};
        const cSlug = String(meta.course_slug || meta.activity_data?.course_slug || String(r.slug || '').split('_')[0] || '').trim();
        return cSlug ? resolveK12Course({ courseSlug: cSlug, title: r.title }).grade === opts.onlyGrade : false;
      })
    : rawLessons;

  // Preload textbook OCR rows from `lesson_texts` with paging (avoids 1000-row Supabase cap).
  const lessonTextsByCourse = new Map<string, Array<{ physical_page_offset: number; content: string }>>();
  const candidateCourses = Array.from(
    new Set(
      lessonRows
        .map((r) => String(r.metadata?.course_slug || r.metadata?.activity_data?.course_slug || String(r.slug || '').split('_')[0] || '').trim())
        .filter(Boolean)
    )
  );
  for (const cSlug of candidateCourses) {
    const ltRows = await fetchAllPaged<{ physical_page_offset: number; content: string }>(() =>
      admin
        .from('lesson_texts')
        .select('physical_page_offset, content')
        .eq('course_id', cSlug)
        .order('physical_page_offset', { ascending: true })
    );
    if (ltRows.length > 0) {
      lessonTextsByCourse.set(cSlug, ltRows);
    }
  }

  const allExtracted: Array<{ lesson: LessonSourceRow; chunks: ExtractedChunk[] }> = [];
  for (const row of lessonRows) {
    const meta = row.metadata || {};
    const slugParts = String(row.slug || '').split('_');
    const cSlug = String(meta.course_slug || meta.activity_data?.course_slug || slugParts[0] || '').trim();
    const startP = Number(meta.start_page ?? meta.activity_data?.start_page ?? 0);
    const endP = Number(meta.end_page ?? meta.activity_data?.end_page ?? 0);
    const courseLt = lessonTextsByCourse.get(cSlug) || [];
    const matchedExtraPages =
      startP > 0 && endP >= startP && courseLt.length > 0
        ? courseLt
            .filter((p) => p.physical_page_offset >= startP && p.physical_page_offset <= endP)
            .map((p) => ({ page_number: p.physical_page_offset, text: p.content }))
        : [];

    const chunks = extractLessonChunks(row, matchedExtraPages);
    if (chunks.length === 0) continue;
    if (opts.onlyCourse && chunks[0].course_slug !== opts.onlyCourse) continue;
    if (opts.onlyUnit && chunks[0].unit_code !== opts.onlyUnit) continue;
    if (opts.onlyLesson && row.id !== opts.onlyLesson && row.slug !== opts.onlyLesson) continue;
    allExtracted.push({ lesson: row, chunks });
  }

  const flatChunks = allExtracted.flatMap((x) => x.chunks);
  const cost = opts.bm25Only ? { totalChars: flatChunks.reduce((s, c) => s + c.content.length, 0), estimatedTokens: 0, estimatedUsd: 0 } : estimateVectorizeCost(flatChunks);
  assertWithinSpendCap(cost.estimatedUsd, opts.maxSpendUsd);
  const activeEmbedProvider = opts.bm25Only ? 'bm25-only' : embedTarget.provider;
  const activeEmbedModel = opts.bm25Only ? 'bm25-only' : embedTarget.model;

  const report: Record<string, any> = {
    dryRun: opts.dryRun,
    bm25Only: opts.bm25Only,
    onlyCourse: opts.onlyCourse,
    onlyUnit: opts.onlyUnit,
    onlyLesson: opts.onlyLesson,
    onlyGrade: opts.onlyGrade,
    embeddingProvider: activeEmbedProvider,
    embeddingModel: activeEmbedModel,
    dimensions: opts.bm25Only ? 0 : AI_CONFIG.embedding.dimensions,
    lessonsTotal: allExtracted.length,
    chunksTotal: flatChunks.length,
    ...cost,
    chunksWritten: 0,
    lessonsSkipped: 0,
    questionsGenerated: 0,
    sampleChunks: flatChunks.slice(0, 5).map((c) => ({
      lesson_id: c.lesson_id,
      source_kind: c.source_kind,
      chunk_index: c.chunk_index,
      preview: c.content.slice(0, 120),
    })),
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
      embedding_model: activeEmbedModel,
      lessons_total: allExtracted.length,
    })
    .select('id')
    .maybeSingle();

  const embedCache = new Map<string, number[]>();
  const deepTutorUrl = resolveDeepTutorServerUrl();

  try {
    for (const { lesson, chunks } of allExtracted) {
      const version = chunks[0].content_version;
      if (!opts.force) {
        const { data: existing } = await admin
          .from('ai_curriculum_chunks')
          .select('id')
          .eq('lesson_id', lesson.id)
          .eq('content_version', version)
          .eq('embedding_model', activeEmbedModel)
          .limit(1);

        if (existing && existing.length > 0) {
          report.lessonsSkipped++;
          continue;
        }
      }

      for (let i = 0; i < chunks.length; i += opts.batchSize) {
        const slice = chunks.slice(i, i + opts.batchSize);
        let vectors: Array<number[] | null>;
        if (opts.bm25Only) {
          vectors = slice.map(() => null);
        } else {
          const dense = await embedBatchWithCache(
            slice.map((c) => c.content),
            { cache: embedCache }
          );
          const dimCheck = assertBatchDimensions(dense);
          if (!dimCheck.ok) {
            throw new Error(`Dimension check failed for lesson ${lesson.id}: ${dimCheck.bad} invalid vectors.`);
          }
          vectors = dense;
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
          embedding_model: activeEmbedModel,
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
