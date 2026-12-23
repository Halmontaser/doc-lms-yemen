import crypto from 'crypto';
import { sanitizeLessonText } from '../deeptutor_router';

export interface LessonSourceRow {
  id: string;
  slug?: string | null;
  title?: string | null;
  academic_year?: string | number | null;
  metadata?: Record<string, any> | null;
}

export interface ExtractedChunk {
  course_slug: string;
  unit_code: string | null;
  lesson_code: string | null;
  lesson_id: string;
  source_kind: 'lesson_text' | 'question' | 'exam' | 'flashcard';
  chunk_index: number;
  content: string;
  content_version: string;
}

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;
const PLACEHOLDER_QUESTION_RE = /^Implicit Question\s+\d+$/i;
const MAX_CHUNK_CHARS = 1000;

function splitTextIntoParagraphChunks(text: string, maxChars: number = MAX_CHUNK_CHARS): string[] {
  if (text.length <= maxChars) return [text];
  const sentences = text.split(/(?<=[.؟!\n])\s+/);
  const parts: string[] = [];
  let buf = '';
  for (const seg of sentences) {
    const piece = seg.trim();
    if (!piece) continue;
    if (piece.length > maxChars) {
      if (buf) {
        parts.push(buf);
        buf = '';
      }
      for (let i = 0; i < piece.length; i += maxChars) {
        parts.push(piece.slice(i, i + maxChars).trim());
      }
      continue;
    }
    const candidate = buf ? `${buf} ${piece}` : piece;
    if (candidate.length <= maxChars) {
      buf = candidate;
    } else {
      if (buf) parts.push(buf);
      buf = piece;
    }
  }
  if (buf) parts.push(buf);
  return parts.length > 0 ? parts : [text.slice(0, maxChars)];
}

/**
 * Compute deterministic SHA-256 hash for question deduplication across Arabic variants.
 */
export function normalizeQuestionHash(lessonKey: string, questionText: string): string {
  const normalizedQuestion = String(questionText || '')
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  const normalizedKey = String(lessonKey || '').trim().toLowerCase();
  return crypto.createHash('sha256').update(`${normalizedKey}::${normalizedQuestion}`).digest('hex');
}

/**
 * Extract typed educational chunks from `lessons.metadata.activity_data` (single source of truth).
 */
export function extractLessonChunks(
  lessonRow: LessonSourceRow,
  extraPages: Array<{ page_number?: number; text?: string }> = []
): ExtractedChunk[] {
  if (!lessonRow?.id) return [];
  const meta = lessonRow.metadata || {};
  const ad = meta.activity_data || {};

  const slugParts = String(lessonRow.slug || '').split('_');
  const courseSlug = String(meta.course_slug || ad.course_slug || slugParts[0] || 'unknown').trim();
  const unitCode = (meta.unit_code || ad.unit_code || slugParts[1] || null)
    ? String(meta.unit_code || ad.unit_code || slugParts[1]).trim()
    : null;
  const lessonCode = (meta.lesson_code || ad.lesson_code || slugParts[2] || null)
    ? String(meta.lesson_code || ad.lesson_code || slugParts[2]).trim()
    : null;
  const contentVersion = String(lessonRow.academic_year || meta.academic_year || meta.version || 'current').trim();

  const chunks: ExtractedChunk[] = [];
  const pages: Array<{ page_number?: number; text?: string }> =
    (Array.isArray(ad.content_pages) && ad.content_pages.length > 0 ? ad.content_pages : null) ||
    (Array.isArray(meta.content_pages) && meta.content_pages.length > 0 ? meta.content_pages : null) ||
    extraPages;

  pages.forEach((p, idx) => {
    const clean = sanitizeLessonText(p?.text || '');
    if (!clean) return;
    const baseIndex = typeof p.page_number === 'number' && Number.isFinite(p.page_number) ? p.page_number : idx + 1;
    const parts = splitTextIntoParagraphChunks(clean, MAX_CHUNK_CHARS);
    parts.forEach((part, partIdx) => {
      chunks.push({
        course_slug: courseSlug,
        unit_code: unitCode,
        lesson_code: lessonCode,
        lesson_id: lessonRow.id,
        source_kind: 'lesson_text',
        chunk_index: partIdx === 0 ? baseIndex : baseIndex * 100 + partIdx,
        content: part,
        content_version: contentVersion,
      });
    });
  });

  const questions: Array<{ question_text?: string; correct_answer?: string }> =
    (Array.isArray(ad.questions) && ad.questions.length > 0 ? ad.questions : null) ||
    (Array.isArray(meta.questions) ? meta.questions : []);

  questions.forEach((q, idx) => {
    const qText = sanitizeLessonText(q?.question_text || '');
    if (!qText || PLACEHOLDER_QUESTION_RE.test(qText)) return;
    const ans = sanitizeLessonText(q?.correct_answer || '');
    const combined = ans ? `${qText}\nالإجابة: ${ans}` : qText;
    chunks.push({
      course_slug: courseSlug,
      unit_code: unitCode,
      lesson_code: lessonCode,
      lesson_id: lessonRow.id,
      source_kind: 'question',
      chunk_index: idx,
      content: combined,
      content_version: contentVersion,
    });
  });

  const flashcards: Array<{ front?: string; back?: string }> =
    (Array.isArray(ad.flashcards) && ad.flashcards.length > 0 ? ad.flashcards : null) ||
    (Array.isArray(meta.flashcards) ? meta.flashcards : []);

  flashcards.forEach((fc, idx) => {
    const front = sanitizeLessonText(fc?.front || '');
    const back = sanitizeLessonText(fc?.back || '');
    if (!front && !back) return;
    chunks.push({
      course_slug: courseSlug,
      unit_code: unitCode,
      lesson_code: lessonCode,
      lesson_id: lessonRow.id,
      source_kind: 'flashcard',
      chunk_index: idx,
      content: `${front} — ${back}`.trim(),
      content_version: contentVersion,
    });
  });

  return chunks;
}

/**
 * Estimate token & USD spend for text-embedding-3-small ($0.02 per 1M tokens, ~4 chars/token).
 */
export function estimateVectorizeCost(chunks: ExtractedChunk[]): {
  totalChars: number;
  estimatedTokens: number;
  estimatedUsd: number;
} {
  const totalChars = chunks.reduce((sum, c) => sum + c.content.length, 0);
  const estimatedTokens = Math.ceil(totalChars / 4);
  const estimatedUsd = Number(((estimatedTokens / 1_000_000) * 0.02).toFixed(6));
  return { totalChars, estimatedTokens, estimatedUsd };
}

export function assertWithinSpendCap(estimatedUsd: number, maxSpendUsd?: number): void {
  if (maxSpendUsd !== undefined && Number.isFinite(maxSpendUsd) && estimatedUsd > maxSpendUsd) {
    throw new Error(
      `Estimated embedding spend ($${estimatedUsd.toFixed(6)}) exceeds --max-spend ($${maxSpendUsd.toFixed(6)}).`
    );
  }
}
