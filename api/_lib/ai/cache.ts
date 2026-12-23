/**
 * Scoped AI artifact cache (mind map, mastery plan, practice questions, lesson summary).
 *
 * Key design (best practice for accuracy + fast response within a lesson's scope only):
 *   scope  = course::subject::unit::lesson  (never the short u1/l1 codes alone)
 *   key    = task + scope + schemaVersion
 *
 * A cache HIT serves the exact same curriculum-scoped payload for every user and
 * skips the LLM entirely (no token spend, no credit charge).
 */
import crypto from 'node:crypto';

/** Bump when a skill's prompt/output shape changes to invalidate stale cached artifacts. */
export const AI_ARTIFACT_SCHEMA_VERSION = 1;

export function buildArtifactScopeKey(ctx: any): string {
  const c = ctx || {};
  // lessonId (UUID) is the single source of truth — unique across every course/unit,
  // so system pre-warm and per-user requests always produce the same cache key.
  const lessonId = String(c?.lessonId || '').trim();
  if (lessonId) return `lesson:${lessonId}`;
  // Topic-scoped teacher artifacts (lesson plan / worksheet / flashcards / presentation …)
  const topic = String(c?.topic || c?.title || c?.lessonName || '').trim();
  const subj = String(c?.subject || c?.subjectName || c?.subjectCode || '').trim();
  const grade = String(c?.grade || '').trim();
  if (topic) return `topic:${[subj, grade, topic].filter(Boolean).join(':')}`;
  const course = String(c?.courseSlug || '').trim() || String(c?.subjectCode || '').trim();
  const subject = String(c?.subjectCode || '').trim();
  const unit = String(c?.unitCode || '').trim();
  const lesson = String(c?.lessonCode || '').trim();
  const base = [course, subject && subject !== course ? subject : '', unit, lesson].filter(Boolean).join('::');
  return base || 'general';
}

export function artifactCacheKey(task: string, ctx: any): string {
  return `${task}::${buildArtifactScopeKey(ctx)}::v${AI_ARTIFACT_SCHEMA_VERSION}`;
}

export async function getCachedArtifact(admin: any, cacheKey: string): Promise<any | null> {
  if (!admin || typeof admin.from !== 'function') return null;
  try {
    const { data, error } = await admin
      .from('ai_generated_cache')
      .select('payload')
      .eq('cache_key', cacheKey)
      .maybeSingle();
    if (error || !data) return null;
    // best-effort hit counter (non-blocking)
    try { await admin.from('ai_generated_cache').update({ hit_count: data.hit_count + 1 }).eq('cache_key', cacheKey); } catch {}
    return data.payload;
  } catch {
    return null;
  }
}

export async function setCachedArtifact(
  admin: any,
  cacheKey: string,
  payload: any,
  opts: { task?: string; scopeKey?: string; model?: string } = {}
): Promise<void> {
  if (!admin || typeof admin.from !== 'function') return;
  try {
    await admin.from('ai_generated_cache').upsert(
      {
        cache_key: cacheKey,
        task: opts.task || null,
        scope_key: opts.scopeKey || null,
        payload,
        model: opts.model || null,
        hit_count: 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'cache_key' }
    );
  } catch {
    /* cache table not migrated yet — generation still succeeds, just uncached */
  }
}
