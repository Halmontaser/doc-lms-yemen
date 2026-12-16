import {
  buildSanitizedLessonContext,
  checkDeepTutorLessonAccess,
  DEEPTUTOR_GRACE_EXPIRY_MS,
  resolveLessonRow,
  type DeepTutorCitation,
  type DeepTutorContextInput,
} from '../deeptutor_router';
import { embedOne } from './embedding';
import type { RetrievedChunk } from './guardrails';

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

const contextCache = new Map<string, { expiresAt: number; lessonRow: any; sanitized: ReturnType<typeof buildSanitizedLessonContext> }>();
const CONTEXT_TTL_MS = 5 * 60 * 1000;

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
  const resolvedRole = access.allowed && 'role' in access ? (access as any).role : 'student';
  const cacheKey = `${scopeInput.courseSlug || ''}:${lessonRow?.id || scopeInput.lessonId || scopeInput.lessonCode || ''}:${lessonRow?.academic_year || scopeInput.sourceVersion || 'current'}:${isLocked ? 'locked' : 'open'}:${resolvedRole || 'student'}`;
  const cached = contextCache.get(cacheKey);

  const sanitized =
    cached && cached.expiresAt > nowMs
      ? cached.sanitized
      : buildSanitizedLessonContext(scopeInput, lessonRow);

  if (!cached || cached.expiresAt <= nowMs) {
    contextCache.set(cacheKey, {
      expiresAt: nowMs + CONTEXT_TTL_MS,
      lessonRow,
      sanitized,
    });
  }

  const embedFn = options.embedFn || ((q: string) => embedOne(q));
  let chunks: RetrievedChunk[] = [];
  const citations: DeepTutorCitation[] = [...sanitized.citations];

  if (admin && typeof admin.rpc === 'function' && query.trim()) {
    try {
      const vector = await embedFn(query.trim());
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
      // Fall back gracefully to sanitized metadata excerpts below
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
