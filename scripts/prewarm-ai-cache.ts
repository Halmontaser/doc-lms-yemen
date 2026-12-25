/**
 * System-side AI artifact pre-warm: generates and caches the deterministic
 * per-lesson artifacts (summary, mind map, mastery plan, practice questions)
 * for every course/lesson — with no user attached — so later user requests
 * are served from cache (no token spend, near-zero latency).
 *
 * Usage (run on the dev machine, where DB DDL + DEEPSEEK_API_KEY are available):
 *   npx tsx scripts/prewarm-ai-cache.ts
 *   npx tsx scripts/prewarm-ai-cache.ts --only=summary,mindmap --grade=10 --limit=50
 *   npx tsx scripts/prewarm-ai-cache.ts --course=nhw10p2 --dry-run
 *   npx tsx scripts/prewarm-ai-cache.ts --force      # regenerate even existing entries
 */
import dotenv from 'dotenv';
dotenv.config();
dotenv.config({ path: '../../.env', override: false });
import { createClient } from '@supabase/supabase-js';
import { resolveK12Course } from '../src/lib/k12CourseResolver';
import { DEFAULT_LEARNER_PROFILE } from '../api/_lib/ai/prompt-adapter';
import { runMindmapSkill } from '../api/_lib/ai/skills/mindmap';
import { runMasteryPlanSkill } from '../api/_lib/ai/skills/mastery';
import { runPracticeQuestionsSkill } from '../api/_lib/ai/skills/practice';
import { runSummarizeSkill } from '../api/_lib/ai/skills/summarize';
import { artifactCacheKey, getCachedArtifact, setCachedArtifact } from '../api/_lib/ai/cache';
import type { RetrievedChunk } from '../api/_lib/ai/guardrails';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes('--' + n);
const val = (n: string) => { const p = args.find((a) => a.startsWith('--' + n + '=')); return p ? p.split('=')[1] : undefined; };

const only = new Set((val('only') || 'summary,mindmap,mastery,practice').split(',').map((s) => s.trim()).filter(Boolean));
const limit = Number(val('limit') || 0);
const courseFilter = val('course') || '';
const gradeFilter = val('grade') || '';
const dryRun = flag('dry-run');
const force = flag('force');

const SB = process.env.VITE_SUPABASE_URL || '';
const SVC = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
if (!SB || !SVC) { console.error('Missing VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY'); process.exit(1); }
const admin = createClient(SB, SVC, { auth: { persistSession: false } });
const env = process.env as Record<string, string | undefined>;

async function chunksForLesson(lessonId: string): Promise<RetrievedChunk[]> {
  const { data, error } = await admin
    .from('ai_curriculum_chunks')
    .select('id, content, source_kind, chunk_index')
    .eq('lesson_id', lessonId)
    .order('chunk_index', { ascending: true })
    .limit(40);
  if (error || !Array.isArray(data)) return [];
  return data.map((c: any) => ({ id: c.id, content: c.content, source_kind: c.source_kind, chunk_index: c.chunk_index }));
}

interface LessonRow { id: string; title: string; }
interface ModuleRow { id: string; title: string; }

function parseGrade(g: any): number | null {
  const m = String(g || '').match(/\d{1,2}/);
  return m ? Number(m[0]) : null;
}

async function main() {
  let q = admin.from('courses').select('id, slug, title, subject, grade').order('grade', { ascending: true }).limit(2000);
  if (gradeFilter) q = q.ilike('grade', 'Grade ' + gradeFilter);
  if (courseFilter) q = q.eq('slug', courseFilter);
  const { data: courses, error } = await q;
  if (error || !courses) { console.error('courses error', error?.message); return; }

  const stats = { courses: 0, lessons: 0, generated: 0, skipped: 0, noChunks: 0, errors: 0, fallbacks: 0 };

  for (const course of courses as any[]) {
    const { data: modules } = await admin.from('modules').select('id, title').eq('course_id', course.id).order('order_index', { ascending: true });
    const mods: ModuleRow[] = modules || [];
    if (!mods.length) continue;
    stats.courses++;
    for (let u = 0; u < mods.length; u++) {
      const { data: lessons } = await admin.from('lessons').select('id, title').eq('module_id', mods[u].id).order('order_index', { ascending: true });
      const lss: LessonRow[] = lessons || [];
      for (let l = 0; l < lss.length; l++) {
        const lesson = lss[l];
        const ctx = {
          courseSlug: course.slug,
          subjectCode: course.slug,
          unitCode: 'u' + (u + 1),
          lessonCode: 'l' + (l + 1),
          lessonId: lesson.id,
        };
        const chunks = await chunksForLesson(lesson.id);
        if (!chunks.length) { stats.noChunks++; continue; }
        // K-12 fit: pass the real grade so the stage-band pedagogy (age-appropriate Arabic) is correct.
        const gradeNum = parseGrade(course.grade);
        const courseMeta = resolveK12Course({ courseSlug: course.slug, subjectCode: course.slug, subject: course.subject || course.title, title: lesson.title, explicitGrade: gradeNum, profileGrade: gradeNum });
        const learner = { ...DEFAULT_LEARNER_PROFILE, profileGrade: gradeNum };
        const topic = lesson.title;

        for (const task of ['summary', 'mindmap', 'mastery', 'practice']) {
          if (!only.has(task)) continue;
          const key = artifactCacheKey(task, ctx);
          if (!force) { const existing = await getCachedArtifact(admin, key); if (existing) { stats.skipped++; continue; } }
          if (dryRun) { console.log('WOULD', key); continue; }
          let out: any = null;
          try {
            if (task === 'summary') out = await runSummarizeSkill({ topic, length: 'medium', chunks, course: courseMeta, learner, fetchImpl: fetch, env });
            else if (task === 'mindmap') out = await runMindmapSkill({ topic, chunks, course: courseMeta, learner, fetchImpl: fetch, env });
            else if (task === 'mastery') out = await runMasteryPlanSkill({ topic, chunks, course: courseMeta, learner, fetchImpl: fetch, env });
            else out = await runPracticeQuestionsSkill({ topic, count: 5, chunks, course: courseMeta, learner, fetchImpl: fetch, env });
          } catch (e: any) { stats.errors++; console.error('ERR', key, e?.message); continue; }
          if (!out || out.fallbackUsed) { stats.fallbacks++; console.error('FALLBACK', key); continue; }
          await setCachedArtifact(admin, key, out, { task, scopeKey: ctx.lessonId ? 'lesson:' + ctx.lessonId : undefined, model: out.model });
          stats.generated++;
          console.log('OK', key, out.model);
        }
        stats.lessons++;
        if (limit && stats.lessons >= limit) break;
      }
      if (limit && stats.lessons >= limit) break;
    }
    if (limit && stats.lessons >= limit) break;
  }

  console.log(JSON.stringify(stats, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
