import { containsObjectionableContent } from '../moderation_router';
import { sanitizeLessonText } from '../deeptutor_router';
import { AI_GUARDRAILS_POLICY } from './guardrails-policy';

export interface RetrievedChunk {
  id: string;
  content: string;
  source_kind: string;
  chunk_index?: number;
  similarity?: number;
  rrf_score?: number;
}

export interface SanitizedPromptBundle {
  safeQuery: string;
  fencedContext: string;
  blocked: boolean;
  blockReason?: string;
}

export interface ValidatedLessonPlanOutput {
  objectives: string[];
  strategies: string[];
  aids: string[];
  intro: string;
  activities: string;
  summary: string;
  evaluation: string;
  homework: string;
}

export interface ValidatedExamItem {
  question_text: string;
  question_type: 'mcq' | 'true_false' | 'short_answer';
  options: string[];
  correct_answer: string;
  explanation?: string;
  hint?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}

export interface ValidatedClassroomDsl {
  title: string;
  scenes: Array<{
    id: string;
    type: string;
    title: string;
    content: { blocks: Array<{ type: string; text?: string; [k: string]: any }> };
  }>;
}

export type CoVeRunner = (
  draft: string,
  fencedContext: string
) => Promise<{ grounded: boolean; correctedText?: string }>;

export function scrubPiiAndInjections(raw: string): string {
  let clean = sanitizeLessonText(raw || '');
  for (const re of AI_GUARDRAILS_POLICY.piiPatterns) {
    clean = clean.replace(re, '[بيانات محجوبة]');
  }
  for (const re of AI_GUARDRAILS_POLICY.injectionPatterns) {
    clean = clean.replace(re, '[توجيه محظور]');
  }
  return clean.replace(/\s+/g, ' ').trim();
}

/** Detect attempts asking the tutor to dump direct homework/exam answers without guided learning. */
export function detectHomeworkCheatingIntent(rawQuery: string): boolean {
  const clean = String(rawQuery || '').trim();
  if (!clean) return false;
  return AI_GUARDRAILS_POLICY.cheatingIntentPatterns.some((re) => {
    re.lastIndex = 0;
    return re.test(clean);
  });
}

/** Redact accidental PII/system-fence markers from generated assistant output while preserving formatting/newlines. */
export function scrubOutputTelemetry(rawOutput: string): string {
  let clean = String(rawOutput || '');
  for (const re of AI_GUARDRAILS_POLICY.piiPatterns) {
    clean = clean.replace(re, '[بيانات محجوبة]');
  }
  clean = clean.replace(/<\/?curriculum_context>/gi, '');
  return clean.trim();
}

/** Selective CoVe gate for strict religious accuracy or sparse retrieved context. */
export function shouldRunSelectiveCoVe(subjectDomain: string, chunksCount: number): boolean {
  return subjectDomain === 'islamic_quran' || chunksCount <= 1;
}

function normalizeArabicLoose(raw: string): string {
  return String(raw || '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Deterministic sub-millisecond check: ensures any bracketed Quranic ayah ﴿...﴾ appears in retrieved chunks. */
export function verifyQuranQuotesAgainstContext(
  draft: string,
  chunks: RetrievedChunk[]
): { grounded: boolean; unverifiedQuotes: string[] } {
  const quoteRe = /﴿([^﴿﴾]{4,})﴾/g;
  const matches: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = quoteRe.exec(String(draft || ''))) !== null) {
    const inner = (m[1] || '').trim();
    if (inner) matches.push(inner);
  }
  if (matches.length === 0) {
    return { grounded: true, unverifiedQuotes: [] };
  }
  const corpusNorm = normalizeArabicLoose((chunks || []).map((c) => c.content).join(' '));
  const unverifiedQuotes = matches.filter((q) => !corpusNorm.includes(normalizeArabicLoose(q)));
  return {
    grounded: unverifiedQuotes.length === 0,
    unverifiedQuotes,
  };
}

/**
 * Enforce minor safety, PII redaction, injection scrubbing, and <curriculum_context> isolation.
 */
export function sanitizeAndFencePrompt(
  query: string,
  chunks: RetrievedChunk[],
  _userRole: string = 'student'
): SanitizedPromptBundle {
  const trimmed = String(query || '').trim().slice(0, AI_GUARDRAILS_POLICY.maxQueryChars);
  if (!trimmed) {
    return {
      safeQuery: '',
      fencedContext: '<curriculum_context></curriculum_context>',
      blocked: true,
      blockReason: 'يرجى إدخال سؤال أو نص واضح قبل الإرسال.',
    };
  }

  if (containsObjectionableContent(trimmed)) {
    return {
      safeQuery: '',
      fencedContext: '<curriculum_context></curriculum_context>',
      blocked: true,
      blockReason: 'لا يمكن معالجة هذا المحتوى لعدم ملاءمته لسياسة السلامة التعليمية للطلاب.',
    };
  }

  const safeQuery = scrubPiiAndInjections(trimmed);
  const safeChunks = (chunks || [])
    .slice(0, 8)
    .map((c, idx) => {
      const text = scrubPiiAndInjections(c.content).slice(0, 1800);
      if (!text) return '';
      const tag = c.chunk_index !== undefined ? `${c.source_kind}#${c.chunk_index}` : `${c.source_kind}#${idx + 1}`;
      return `[${tag}] ${text}`;
    })
    .filter(Boolean);

  const fencedContext = `<curriculum_context>\n${safeChunks.join('\n')}\n</curriculum_context>`;
  return { safeQuery, fencedContext, blocked: false };
}

/**
 * Pure TypeScript schema & DSL validators (replaces Python guardrails-ai cleanly in Vercel Node).
 */
export function validateSkillOutput<T>(
  kind: 'lesson_plan' | 'exam' | 'classroom',
  raw: unknown
): { ok: true; value: T } | { ok: false; errors: string[] } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['المخرج ليس كائن JSON صالحاً.'] };
  }
  const obj = raw as Record<string, any>;
  const errors: string[] = [];

  if (kind === 'lesson_plan') {
    const strArr = (k: string) =>
      Array.isArray(obj[k]) ? obj[k].map((v: any) => String(v || '').trim()).filter(Boolean) : [];
    const objectives = strArr('objectives');
    const strategies = strArr('strategies');
    const aids = strArr('aids');
    if (objectives.length === 0) errors.push('objectives must be a non-empty string array');
    if (strategies.length === 0) errors.push('strategies must be a non-empty string array');
    if (aids.length === 0) errors.push('aids must be a non-empty string array');
    for (const k of ['intro', 'activities', 'summary', 'evaluation', 'homework']) {
      if (typeof obj[k] !== 'string' || !obj[k].trim()) {
        errors.push(`${k} must be a non-empty string`);
      }
    }
    if (errors.length > 0) return { ok: false, errors };
    return {
      ok: true,
      value: {
        objectives,
        strategies,
        aids,
        intro: String(obj.intro).trim(),
        activities: String(obj.activities).trim(),
        summary: String(obj.summary).trim(),
        evaluation: String(obj.evaluation).trim(),
        homework: String(obj.homework).trim(),
      } as unknown as T,
    };
  }

  if (kind === 'exam') {
    const items = Array.isArray(obj.questions) ? obj.questions : [];
    if (items.length === 0) {
      return { ok: false, errors: ['questions must be a non-empty array'] };
    }
    const valid: ValidatedExamItem[] = [];
    items.forEach((q: any, idx: number) => {
      const qText = typeof q?.question_text === 'string' ? q.question_text.trim() : '';
      const qType = ['mcq', 'true_false', 'short_answer'].includes(q?.question_type)
        ? q.question_type
        : 'mcq';
      const opts = Array.isArray(q?.options)
        ? q.options.map((o: any) => String(o || '').trim()).filter(Boolean)
        : [];
      const ans = typeof q?.correct_answer === 'string' ? q.correct_answer.trim() : '';
      if (!qText || !ans) {
        errors.push(`question[${idx}] missing question_text or correct_answer`);
        return;
      }
      if (qType === 'mcq' && opts.length < 2) {
        errors.push(`question[${idx}] mcq requires at least 2 options`);
        return;
      }
      if (qType === 'mcq' && !opts.includes(ans)) {
        errors.push(`question[${idx}] mcq correct_answer must match one of options`);
        return;
      }
      valid.push({
        question_text: qText,
        question_type: qType,
        options: opts,
        correct_answer: ans,
        explanation: q?.explanation ? String(q.explanation).trim() : undefined,
        hint: q?.hint ? String(q.hint).trim() : undefined,
        difficulty: ['easy', 'medium', 'hard'].includes(q?.difficulty) ? q.difficulty : 'medium',
      });
    });
    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, value: { questions: valid } as unknown as T };
  }

  // classroom OpenMAIC DSL type-guard
  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  const scenes = Array.isArray(obj.scenes) ? obj.scenes : [];
  if (!title) errors.push('classroom title is required');
  if (scenes.length === 0) errors.push('classroom scenes must be a non-empty array');
  const sanitizedScenes: ValidatedClassroomDsl['scenes'] = [];
  scenes.forEach((sc: any, idx: number) => {
    if (!sc?.id || typeof sc.id !== 'string' || !sc.id.trim()) {
      errors.push(`scenes[${idx}] missing id`);
    }
    if (!sc?.type || typeof sc.type !== 'string' || !sc.type.trim()) {
      errors.push(`scenes[${idx}] missing type`);
    }
    if (!sc?.title || typeof sc.title !== 'string' || !sc.title.trim()) {
      errors.push(`scenes[${idx}] missing title`);
    }
    if (!Array.isArray(sc?.content?.blocks) || sc.content.blocks.length === 0) {
      errors.push(`scenes[${idx}].content.blocks must be a non-empty array`);
    } else {
      sanitizedScenes.push({
        id: String(sc.id || '').trim(),
        type: String(sc.type || '').trim(),
        title: sanitizeLessonText(String(sc.title || '')),
        content: {
          blocks: sc.content.blocks.map((b: any) => ({
            ...b,
            ...(typeof b?.text === 'string' ? { text: sanitizeLessonText(b.text) } : {}),
          })),
        },
      });
    }
  });
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { title: sanitizeLessonText(title), scenes: sanitizedScenes } as unknown as T };
}

/**
 * Lightweight RAG-CoVe verification pass against retrieved curriculum chunks.
 */
export async function verifyWithCoVe(
  draft: string,
  chunks: RetrievedChunk[],
  runner?: CoVeRunner
): Promise<{ verifiedText: string; grounded: boolean }> {
  const cleanDraft = String(draft || '').trim();
  if (!cleanDraft || chunks.length === 0 || !runner) {
    return { verifiedText: cleanDraft, grounded: true };
  }
  const fenced = `<curriculum_context>\n${chunks
    .slice(0, 6)
    .map((c) => scrubPiiAndInjections(c.content).slice(0, 600))
    .join('\n')}\n</curriculum_context>`;

  try {
    const verdict = await runner(cleanDraft, fenced);
    if (!verdict.grounded && verdict.correctedText && verdict.correctedText.trim()) {
      return { verifiedText: verdict.correctedText.trim(), grounded: false };
    }
    return { verifiedText: cleanDraft, grounded: Boolean(verdict.grounded) };
  } catch {
    return { verifiedText: cleanDraft, grounded: true };
  }
}

export function checkUserBurstRateLimit(
  userId: string,
  maxRequests: number = AI_GUARDRAILS_POLICY.perUserRpm,
  windowMs: number = 60_000,
  store: Map<string, { count: number; resetAt: number }> = defaultBurstStore,
  nowMs: number = Date.now()
): { allowed: boolean; retryAfterSeconds?: number } {
  const entry = store.get(userId);
  if (!entry || nowMs >= entry.resetAt) {
    store.set(userId, { count: 1, resetAt: nowMs + windowMs });
    return { allowed: true };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - nowMs) / 1000)) };
  }
  entry.count += 1;
  return { allowed: true };
}

const defaultBurstStore = new Map<string, { count: number; resetAt: number }>();
