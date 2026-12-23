import {
  buildSanitizedLessonContext,
  checkDeepTutorLessonAccess,
  DEEPTUTOR_GRACE_EXPIRY_MS,
  resolveLessonRow,
  sanitizeLessonText,
  type DeepTutorCitation,
  type DeepTutorContextInput,
} from '../deeptutor_router';
import { embedOne } from './embedding';
import type { RetrievedChunk } from './guardrails';
import {
  DEFAULT_LEARNER_PROFILE,
  type DifficultyPreference,
  type LearnerProfile,
  type PreferredStyle,
} from './prompt-adapter';

export interface SanitizedLessonMeta {
  subjectName: string;
  unitName: string;
  lessonName: string;
  lessonVersion: string;
  excerptText: string;
}

export type AssembleContextResult =
  | {
      allowed: true;
      chunks: RetrievedChunk[];
      lessonContext: SanitizedLessonMeta;
      citations: DeepTutorCitation[];
      lessonRow: any | null;
      /** Present on the failure branch; optional here so callers can read them after a truthy check (strictNullChecks is off in this repo). */
      code?: string;
      reason?: string;
    }
  | {
      allowed: false;
      code: string;
      reason: string;
    };

export interface AssembleContextOptions {
  embedFn?: (text: string) => Promise<number[]>;
  enforceSubscription?: boolean;
  nowMs?: number;
  matchCount?: number;
}

const contextCache = new Map<
  string,
  {
    expiresAt: number;
    lessonRow: any;
    sanitized: ReturnType<typeof buildSanitizedLessonContext>;
    lessonTextChunks: RetrievedChunk[];
  }
>();
const CONTEXT_TTL_MS = 5 * 60 * 1000;

async function hydrateLessonTextChunks(
  admin: any,
  scopeInput: DeepTutorContextInput,
  lessonRow: any | null
): Promise<RetrievedChunk[]> {
  if (!lessonRow) return [];
  const meta = lessonRow.metadata || {};
  const ad = meta.activity_data || {};
  const directPages: Array<{ page_number?: number; text?: string }> =
    (Array.isArray(ad.content_pages) && ad.content_pages.length > 0 ? ad.content_pages : null) ||
    (Array.isArray(meta.content_pages) && meta.content_pages.length > 0 ? meta.content_pages : []);

  if (directPages.length > 0) {
    return directPages
      .map((p, idx) => ({
        id: `page-${lessonRow.id}-${p.page_number ?? idx + 1}`,
        content: sanitizeLessonText(p?.text || ''),
        source_kind: 'lesson_text',
        chunk_index: typeof p?.page_number === 'number' ? p.page_number : idx + 1,
      }))
      .filter((c) => Boolean(c.content));
  }

  const startP = Number(meta.start_page ?? ad.start_page ?? 0);
  const endP = Number(meta.end_page ?? ad.end_page ?? 0);
  const courseSlug = String(
    scopeInput.courseSlug || scopeInput.subjectCode || meta.course_slug || String(lessonRow.slug || '').split('_')[0] || ''
  ).trim();
  if (!admin || typeof admin.from !== 'function' || !courseSlug || !(startP > 0 && endP >= startP)) {
    return [];
  }

  try {
    let q = admin
      .from('lesson_texts')
      .select('physical_page_offset, content')
      .eq('course_id', courseSlug);
    if (typeof q.gte === 'function' && typeof q.lte === 'function') {
      q = q.gte('physical_page_offset', startP).lte('physical_page_offset', endP);
    }
    if (typeof q.order === 'function') {
      q = q.order('physical_page_offset', { ascending: true });
    }
    const { data, error } = await q;
    if (error || !Array.isArray(data)) return [];
    return data
      .filter((r: any) => r?.physical_page_offset >= startP && r?.physical_page_offset <= endP)
      .map((r: any) => ({
        id: `lt-${lessonRow.id}-${r.physical_page_offset}`,
        content: sanitizeLessonText(r?.content || ''),
        source_kind: 'lesson_text',
        chunk_index: Number(r.physical_page_offset),
      }))
      .filter((c) => Boolean(c.content));
  } catch {
    return [];
  }
}

export async function assembleTutorContext(
  admin: any,
  user: { id: string; role?: string; user_metadata?: any },
  query: string,
  scopeInput: DeepTutorContextInput,
  options: AssembleContextOptions = {}
): Promise<AssembleContextResult> {
  const nowMs = options.nowMs ?? Date.now();
  const enforceSubscription =
    options.enforceSubscription ??
    (process.env.CONTENT_REQUIRE_ENTITLEMENT === 'true' || nowMs > DEEPTUTOR_GRACE_EXPIRY_MS);

  const lessonRow = await resolveLessonRow(admin, scopeInput);

  const access = await checkDeepTutorLessonAccess(admin, user, scopeInput, lessonRow, {
    nowMs,
    enforceSubscription,
  });

  if (!access.allowed) {
    return {
      allowed: false,
      code: 'code' in access ? access.code : 'ACCESS_DENIED',
      reason: 'reason' in access ? access.reason : 'غير مصرح بالوصول لهذا الدرس.',
    };
  }

  const isLocked = Boolean(lessonRow?.metadata?.is_locked);
  const cacheKey = `${scopeInput.courseSlug || ''}:${lessonRow?.id || scopeInput.lessonId || scopeInput.lessonCode || ''}:${lessonRow?.academic_year || scopeInput.sourceVersion || 'current'}:${isLocked ? 'locked' : 'open'}:${access.role || 'student'}`;
  const cached = contextCache.get(cacheKey);

  const sanitized =
    cached && cached.expiresAt > nowMs
      ? cached.sanitized
      : buildSanitizedLessonContext(scopeInput, lessonRow);
  const lessonTextChunks =
    cached && cached.expiresAt > nowMs
      ? cached.lessonTextChunks
      : await hydrateLessonTextChunks(admin, scopeInput, lessonRow);

  if (!cached || cached.expiresAt <= nowMs) {
    contextCache.set(cacheKey, {
      expiresAt: nowMs + CONTEXT_TTL_MS,
      lessonRow,
      sanitized,
      lessonTextChunks,
    });
  }

  const embedFn = options.embedFn || ((q: string) => embedOne(q));
  let chunks: RetrievedChunk[] = [];
  const citations: DeepTutorCitation[] = [...sanitized.citations];

  if (admin && typeof admin.rpc === 'function' && query.trim()) {
    let vector: number[] | null = null;
    try {
      vector = await embedFn(query.trim());
    } catch {
      vector = null;
    }
    try {
      const { data, error } = await admin.rpc('match_curriculum_chunks_hybrid', {
        p_embedding: vector,
        p_query_text: query.trim(),
        p_match_threshold: 0.35,
        p_match_count: options.matchCount ?? 6,
        p_course_slug: scopeInput.courseSlug || scopeInput.subjectCode || null,
        p_unit_code: scopeInput.unitCode || null,
        p_lesson_id: lessonRow?.id || null,
        p_source_kind: null,
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        chunks = data.map((row: any) => ({
          id: String(row.id),
          content: String(row.content || ''),
          source_kind: String(row.source_kind || 'lesson_text'),
          chunk_index: typeof row.chunk_index === 'number' ? row.chunk_index : undefined,
          similarity: typeof row.similarity === 'number' ? row.similarity : undefined,
          rrf_score: typeof row.rrf_score === 'number' ? row.rrf_score : undefined,
        }));
      }
    } catch {
      // Fall back gracefully to direct book pages / sanitized metadata excerpts below
    }
  }

  // DeepTutor-style progressive fill: when single lesson text <= 8,000 chars, ensure full textbook pages complement RAG hits without crushing into 1 truncated string.
  const directChars = lessonTextChunks.reduce((acc, c) => acc + c.content.length, 0);
  if (lessonTextChunks.length > 0 && (chunks.length === 0 || directChars <= 8_000)) {
    const existingContents = new Set(chunks.map((c) => c.content.slice(0, 80)));
    for (const pageChunk of lessonTextChunks) {
      if (chunks.length >= 8) break;
      if (!existingContents.has(pageChunk.content.slice(0, 80))) {
        chunks.push(pageChunk);
        existingContents.add(pageChunk.content.slice(0, 80));
      }
    }
  }

  if (chunks.length === 0 && sanitized.excerptText) {
    chunks = [
      {
        id: `fallback-${lessonRow?.id || scopeInput.lessonCode || 'lesson'}`,
        content: sanitized.excerptText,
        source_kind: 'lesson_text',
        chunk_index: 1,
      },
    ];
  }

  // Propagate concrete citations from retrieved/hydrated chunks
  const seenPages = new Set(citations.filter((c) => c.pageNumber !== undefined).map((c) => c.pageNumber));
  for (const ch of chunks) {
    if (ch.source_kind === 'lesson_text' && typeof ch.chunk_index === 'number' && !seenPages.has(ch.chunk_index)) {
      seenPages.add(ch.chunk_index);
      citations.push({
        sourceType: 'lesson_page',
        label: `كتاب الدرس — ص${ch.chunk_index}`,
        pageNumber: ch.chunk_index,
      });
    }
  }

  return {
    allowed: true,
    chunks,
    lessonContext: {
      subjectName: sanitized.subjectName,
      unitName: sanitized.unitName,
      lessonName: sanitized.lessonName,
      lessonVersion: sanitized.lessonVersion,
      excerptText: sanitized.excerptText,
    },
    citations,
    lessonRow,
  };
}

const VALID_STYLES = new Set<PreferredStyle>(['visual', 'auditory', 'reading', 'kinesthetic']);
const VALID_DIFFS = new Set<DifficultyPreference>(['beginner', 'intermediate', 'advanced']);

/**
 * Load L2/L3 learner memory (user_learning_preferences + ai_skill_mastery + profiles.grade)
 * in parallel without blocking AI requests if any row/table is missing.
 */
export async function loadLearnerProfile(
  admin: any,
  userId: string,
  courseSlug?: string | null
): Promise<LearnerProfile> {
  if (!admin || typeof admin.from !== 'function' || !userId) {
    return { ...DEFAULT_LEARNER_PROFILE, misconceptionTags: [], interests: [] };
  }

  const cleanSlug = String(courseSlug || '').trim();
  const [prefRes, masteryRes, profileRes] = await Promise.allSettled([
    admin
      .from('user_learning_preferences')
      .select('preferred_style, difficulty_level, interests')
      .eq('user_id', userId)
      .maybeSingle(),
    cleanSlug
      ? admin
          .from('ai_skill_mastery')
          .select('skill_code, p_mastery, misconception_tags')
          .eq('user_id', userId)
          .eq('course_slug', cleanSlug)
          .limit(5)
      : Promise.resolve({ data: [] }),
    admin.from('profiles').select('grade').eq('id', userId).maybeSingle(),
  ]);

  const prefData = prefRes.status === 'fulfilled' ? prefRes.value?.data : null;
  const masteryRows = masteryRes.status === 'fulfilled' && Array.isArray(masteryRes.value?.data) ? masteryRes.value.data : [];
  const profileData = profileRes.status === 'fulfilled' ? profileRes.value?.data : null;

  const preferredStyle: PreferredStyle = VALID_STYLES.has(prefData?.preferred_style)
    ? prefData.preferred_style
    : DEFAULT_LEARNER_PROFILE.preferredStyle;
  const difficultyLevel: DifficultyPreference = VALID_DIFFS.has(prefData?.difficulty_level)
    ? prefData.difficulty_level
    : DEFAULT_LEARNER_PROFILE.difficultyLevel;
  const interests = Array.isArray(prefData?.interests)
    ? prefData.interests.map((x: any) => String(x || '').trim()).filter(Boolean).slice(0, 5)
    : [];

  const profileGradeRaw = profileData?.grade != null ? Number(String(profileData.grade).replace(/[^\d]/g, '')) : NaN;
  const profileGrade = Number.isInteger(profileGradeRaw) && profileGradeRaw >= 1 && profileGradeRaw <= 12 ? profileGradeRaw : null;

  const misconceptionSet = new Set<string>();
  const masterySummaryParts: string[] = [];
  let sumP = 0;

  for (const row of masteryRows) {
    const p = Number(row?.p_mastery ?? 0.15);
    sumP += p;
    if (row?.skill_code) {
      masterySummaryParts.push(`${row.skill_code}: ${Math.round(p * 100)}%`);
    }
    if (Array.isArray(row?.misconception_tags)) {
      for (const tag of row.misconception_tags) {
        const cleanTag = String(tag || '').trim();
        if (cleanTag) misconceptionSet.add(cleanTag);
      }
    }
  }

  return {
    preferredStyle,
    difficultyLevel,
    interests,
    profileGrade,
    avgMastery: masteryRows.length > 0 ? Number((sumP / masteryRows.length).toFixed(3)) : null,
    misconceptionTags: Array.from(misconceptionSet).slice(0, 5),
    bktSummary: masterySummaryParts.length > 0 ? masterySummaryParts.join(' | ') : undefined,
  };
}
