/**
 * DeepTutor Backend Contract & Bridge Router
 * Implements docs/deeptutor-future-work.md and bridges LMS Yemen to the DeepTutor backend (default http://localhost:8001).
 */
import crypto from 'crypto';
import { GRACE_PERIOD_EXPIRY_MS } from '../../src/features/core/gracePeriod';
import { reserveCredits, settleCredits } from './ai/credits';
import { sanitizeAndFencePrompt } from './ai/guardrails';
import { AI_GUARDRAILS_POLICY } from './ai/guardrails-policy';
import { executeChatWithFailover } from './ai/provider-adapter';

export const DEFAULT_DEEPTUTOR_SERVER_URL = 'http://localhost:8001';

// Single source of truth from src/features/core/gracePeriod.ts
export const DEEPTUTOR_GRACE_EXPIRY_MS = GRACE_PERIOD_EXPIRY_MS;

export type DeepTutorPersona = 'socratic' | 'explainer' | 'quizmaster' | 'simplified' | 'coach';

export interface DeepTutorContextInput {
  courseSlug?: string;
  subjectCode?: string;
  subjectName?: string;
  subject?: string;
  unitCode?: string;
  unitName?: string;
  lessonId?: string;
  lessonCode?: string;
  lessonName?: string;
  lesson?: string;
  grade?: string | number;
  teaching_mode?: string;
  sourceVersion?: string | number;
  contentPages?: Array<{ page_number?: number; text: string }>;
  questions?: Array<{ question_text: string; question_type?: string }>;
}

export interface DeepTutorLearnerSignals {
  completedLessons?: number;
  quizScore?: number;
  videoRating?: number;
  masteryPercent?: number;
}

export interface DeepTutorCitation {
  sourceType: 'lesson_page' | 'question' | 'unit';
  label: string;
  pageNumber?: number;
}

export interface DeepTutorChatRequestBody {
  query: string;
  persona?: DeepTutorPersona;
  sessionId?: string;
  serverUrl?: string;
  context?: DeepTutorContextInput;
  selectedUnits?: Array<{
    subjectName?: string;
    unitCode?: string;
    unitName?: string;
    lessons?: Array<{ lessonName?: string; lessonCode?: string }>;
  }>;
  learnerSignals?: DeepTutorLearnerSignals;
}

export interface DeepTutorResponsePayload {
  status: 'ok' | 'unavailable';
  requestId: string;
  lessonVersion: string;
  latencyMs: number;
  response?: string;
  reply?: string;
  citations: DeepTutorCitation[];
  concepts?: string[];
  suggestions?: string[];
  unavailableReason?: string;
  errorCode?: string;
}

export interface DeepTutorWsTransportResult {
  text: string;
  sessionId?: string;
  concepts?: string[];
}

export interface DeepTutorRouterOptions {
  defaultServerUrl?: string;
  wsTurnRunner?: (params: {
    serverUrl: string;
    prompt: string;
    sessionId: string;
    persona: string;
    language: string;
  }) => Promise<DeepTutorWsTransportResult>;
  fetchImpl?: typeof fetch;
  now?: () => number;
  enforceSubscription?: () => boolean;
  onLog?: (entry: Record<string, any>) => void;
  featureMiddleware?: any;
}

const VALID_PERSONAS = new Set<DeepTutorPersona>(['socratic', 'explainer', 'quizmaster', 'simplified', 'coach']);
const PERSONA_TO_DEEPTUTOR: Record<DeepTutorPersona, string> = {
  socratic: 'teacher',
  explainer: 'teacher',
  quizmaster: 'teacher',
  simplified: 'peer',
  coach: 'teacher',
};

/**
 * Resolve and validate the DeepTutor backend base URL (falls back to localhost:8001).
 * Only honors client-supplied overrides for loopback hosts (dev mode) or the configured env origin.
 */
export function resolveDeepTutorServerUrl(overrideUrl?: string, fallback = DEFAULT_DEEPTUTOR_SERVER_URL): string {
  const configured = (process.env.DEEPTUTOR_SERVER_URL || fallback).trim().replace(/\/+$/, '');
  const raw = (overrideUrl || configured).trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return configured;
    }
    if (overrideUrl) {
      const isLoopback = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      let matchesConfigured = false;
      try {
        matchesConfigured = new URL(configured).origin === parsed.origin;
      } catch {}
      if (!isLoopback && !matchesConfigured) {
        return configured;
      }
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return configured;
  }
}

/**
 * Strip HTML markup, scripts, and raw storage/bucket URLs so only typed educational text reaches the model.
 */
export function sanitizeLessonText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/```(?:markdown|md|latex|math|text)?/gi, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/https?:\/\/[^\s]*?(?:\.r2\.dev|supabase\.co\/storage|r2\.cloudflarestorage\.com)[^\s]*/gi, '[مورد تعليمي]')
    .replace(/(?:^|\s)\/(?:courses|static-courses|api\/printed-pages)\/[^\s]*/gi, ' [مورد منهجي]')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validate required course/lesson identifiers for DeepTutor context resolution.
 */
export function validateDeepTutorContext(ctx?: DeepTutorContextInput): { ok: true } | { ok: false; reason: string } {
  if (!ctx || typeof ctx !== 'object') {
    return { ok: false, reason: 'سياق الدرس مفقود (course/lesson context is required).' };
  }
  const hasLesson = Boolean(
    (ctx.lessonId && String(ctx.lessonId).trim()) ||
      (ctx.lessonCode && String(ctx.lessonCode).trim()) ||
      (ctx.lesson && String(ctx.lesson).trim())
  );
  const hasCourse = Boolean(
    (ctx.courseSlug && String(ctx.courseSlug).trim()) ||
      (ctx.subjectCode && String(ctx.subjectCode).trim()) ||
      (ctx.subject && String(ctx.subject).trim())
  );
  if (!hasLesson && !hasCourse) {
    return { ok: false, reason: 'يجب تحديد معرف الدرس أو رمز المقرر قبل استشارة المعلم الذكي.' };
  }
  if (ctx.sourceVersion !== undefined && ctx.sourceVersion !== null) {
    const ver = String(ctx.sourceVersion).trim();
    if (!ver || ver.length > 32 || !/^[A-Za-z0-9._-]+$/.test(ver)) {
      return { ok: false, reason: 'معرف نسخة المحتوى (sourceVersion) غير صالح.' };
    }
  }
  return { ok: true };
}

/**
 * Validate privacy-safe learner activity signals (bounded numbers only, no PII).
 */
export function validateLearnerSignals(signals: unknown): { ok: true; value: DeepTutorLearnerSignals } | { ok: false; reason: string } {
  if (signals === undefined || signals === null) {
    return { ok: true, value: {} };
  }
  if (typeof signals !== 'object' || Array.isArray(signals)) {
    return { ok: false, reason: 'تنسيق مؤشرات المتعلم (learnerSignals) غير صالح.' };
  }
  const s = signals as Record<string, unknown>;
  const checkRange = (key: string, min: number, max: number, integer = false): number | undefined => {
    if (s[key] === undefined || s[key] === null) return undefined;
    const n = Number(s[key]);
    if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
      throw new Error(`قيمة غير صالحة للمؤشر ${key}`);
    }
    return n;
  };
  try {
    return {
      ok: true,
      value: {
        completedLessons: checkRange('completedLessons', 0, 10000, true),
        quizScore: checkRange('quizScore', 0, 100),
        videoRating: checkRange('videoRating', 1, 5),
        masteryPercent: checkRange('masteryPercent', 0, 100),
      },
    };
  } catch (err: any) {
    return { ok: false, reason: err.message };
  }
}

/**
 * Enforce lesson access rules aligned with course delivery & subscription grace period.
 */
export async function checkDeepTutorLessonAccess(
  admin: any,
  user: { id: string; role?: string; user_metadata?: any },
  context: DeepTutorContextInput,
  lessonRow: any | null,
  options: { nowMs: number; enforceSubscription: boolean }
): Promise<{ allowed: true; role: string } | { allowed: false; reason: string; code: string }> {
  if (!user || !user.id || user.role === 'guest') {
    return { allowed: false, reason: 'المعلم الذكي متاح للمستخدمين المسجلين فقط.', code: 'GUEST_FORBIDDEN' };
  }

  const isTestEnv = process.env.NODE_ENV === 'test';
  let role = isTestEnv ? String(user.role || 'student').toLowerCase() : 'student';
  if (role === 'authenticated') role = 'student';
  try {
    const { data: prof } = await admin
      .from('profiles')
      .select('role, is_pioneer, tenant_id')
      .eq('id', user.id)
      .maybeSingle();
    if (prof?.role) role = String(prof.role).toLowerCase();
    if (['teacher', 'school_admin', 'super_admin', 'admin'].includes(role)) {
      return { allowed: true, role };
    }

    const explicitlyLocked = Boolean(lessonRow?.metadata?.is_locked);
    if (!options.enforceSubscription && !explicitlyLocked) {
      return { allowed: true, role };
    }

    if (prof?.is_pioneer) return { allowed: true, role };

    const { data: activeSub } = await admin
      .from('subscriptions')
      .select('id, end_date, status')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle();

    if (activeSub && (!activeSub.end_date || Date.parse(activeSub.end_date) > options.nowMs)) {
      return { allowed: true, role };
    }

    if (prof?.tenant_id) {
      const { data: tenantSub } = await admin
        .from('tenant_subscriptions')
        .select('id, status')
        .eq('tenant_id', prof.tenant_id)
        .eq('status', 'active')
        .maybeSingle();
      if (tenantSub) return { allowed: true, role };
    }

    const { data: unlocks } = await admin
      .from('feature_point_unlocks')
      .select('feature_type, target_id')
      .eq('user_id', user.id);

    const targetIds = new Set(
      [context.lessonId, context.lessonCode, context.unitCode, context.subjectCode, lessonRow?.id]
        .filter(Boolean)
        .map((v) => String(v))
    );
    const hasUnlock = (unlocks || []).some(
      (u: any) =>
        (u.feature_type === 'deeptutor_unit' &&
          (targetIds.has(String(u.target_id)) || u.target_id === 'deeptutor' || u.target_id === '*')) ||
        (u.feature_type === 'lesson' && targetIds.has(String(u.target_id)))
    );
    if (hasUnlock) return { allowed: true, role: String((user as any)?.role || 'student') };

    return {
      allowed: false,
      reason: 'هذا الدرس مغلق أو انتهت الفترة الترويجية؛ يرجى تفعيل الاشتراك أو فتح الوحدة لمتابعة استخدام DeepTutor.',
      code: 'LESSON_ACCESS_DENIED',
    };
  } catch {
    if (!options.enforceSubscription && !lessonRow?.metadata?.is_locked) {
      return { allowed: true, role: String((user as any)?.role || 'student') };
    }
    return {
      allowed: false,
      reason: 'تعذر التحقق من صلاحية الوصول للدرس حالياً.',
      code: 'ACCESS_VERIFICATION_FAILED',
    };
  }
}

/**
 * Build sanitized educational context + structured citations from DB lesson data and client metadata.
 */
export function buildSanitizedLessonContext(
  input: DeepTutorContextInput,
  lessonRow: any | null
): {
  subjectName: string;
  unitName: string;
  lessonName: string;
  lessonVersion: string;
  excerptText: string;
  citations: DeepTutorCitation[];
} {
  const meta = lessonRow?.metadata || {};
  const ad = meta.activity_data || {};

  const subjectName = sanitizeLessonText(input.subjectName || input.subject || ad.subject_name || meta.subject_name || input.subjectCode || 'المنهج اليمني');
  const unitName = sanitizeLessonText(input.unitName || ad.unit_name || meta.unit_name || input.unitCode || 'الوحدة الدراسية');
  const lessonName = sanitizeLessonText(input.lessonName || input.lesson || lessonRow?.title || ad.lesson_name || meta.lesson_name || input.lessonCode || 'الدرس');
  const lessonVersion = String(input.sourceVersion || lessonRow?.academic_year || meta.academic_year || 'current');

  const rawPages: Array<{ page_number?: number; text: string }> =
    (Array.isArray(ad.content_pages) && ad.content_pages.length > 0 ? ad.content_pages : null) ||
    (Array.isArray(meta.content_pages) && meta.content_pages.length > 0 ? meta.content_pages : null) ||
    (Array.isArray(input.contentPages) ? input.contentPages : []);

  const citations: DeepTutorCitation[] = [];
  const pageSnippets: string[] = [];

  rawPages.slice(0, 5).forEach((p, idx) => {
    const clean = sanitizeLessonText(p?.text || '');
    if (clean) {
      const pageNum = typeof p.page_number === 'number' ? p.page_number : idx + 1;
      pageSnippets.push(`[صفحة ${pageNum}]: ${clean.slice(0, 600)}`);
      citations.push({
        sourceType: 'lesson_page',
        label: `${lessonName} - صفحة ${pageNum}`,
        pageNumber: pageNum,
      });
    }
  });

  const rawQuestions: Array<{ question_text?: string; question_type?: string }> =
    (Array.isArray(ad.questions) && ad.questions.length > 0 ? ad.questions : null) ||
    (Array.isArray(meta.questions) && meta.questions.length > 0 ? meta.questions : null) ||
    (Array.isArray(input.questions) ? input.questions : []);

  const questionSnippets = rawQuestions
    .slice(0, 3)
    .map((q) => sanitizeLessonText(q?.question_text || ''))
    .filter(Boolean);

  if (questionSnippets.length > 0) {
    citations.push({ sourceType: 'question', label: `أسئلة ${lessonName}` });
  }
  if (citations.length === 0) {
    citations.push({ sourceType: 'unit', label: `${subjectName} — ${unitName}` });
  }

  const parts = [
    `المادة: ${subjectName}`,
    `الوحدة: ${unitName}`,
    `الدرس: ${lessonName} (نسخة: ${lessonVersion})`,
  ];
  if (pageSnippets.length > 0) {
    parts.push(`محتوى الدرس المعتمد:\n${pageSnippets.join('\n')}`);
  }
  if (questionSnippets.length > 0) {
    parts.push(`نماذج أسئلة الدرس:\n- ${questionSnippets.join('\n- ')}`);
  }

  return {
    subjectName,
    unitName,
    lessonName,
    lessonVersion,
    excerptText: parts.join('\n'),
    citations,
  };
}

/**
 * Construct the final grounded prompt sent to DeepTutor.
 */
export function buildSanitizedTutorPrompt(params: {
  query: string;
  persona: DeepTutorPersona;
  lessonContextText: string;
  signals: DeepTutorLearnerSignals;
  selectedUnits?: DeepTutorChatRequestBody['selectedUnits'];
}): string {
  const personaGuidance: Record<DeepTutorPersona, string> = {
    socratic: 'استخدم الأسلوب السقراطي عبر أسئلة توجيهية متدرجة تساعد الطالب على الاستنتاج.',
    explainer: 'اشرح الفكرة بوضوح وتنظيم مع أمثلة من المنهج اليمني.',
    quizmaster: 'اطرح تحدياً أو سؤالاً تقييمياً قصيراً بعد التوضيح.',
    simplified: 'بسّط المفهوم بلغة سهلة وتشبيهات مألوفة للطالب.',
    coach: 'قدّم خطة مذاكرة مركزة ونصائح عملية لإتقان الدرس.',
  };

  const signalParts: string[] = [];
  if (params.signals.completedLessons !== undefined) signalParts.push(`دروس مكتملة=${params.signals.completedLessons}`);
  if (params.signals.quizScore !== undefined) signalParts.push(`نتيجة الاختبار=${params.signals.quizScore}%`);
  if (params.signals.videoRating !== undefined) signalParts.push(`تقييم الشرح=${params.signals.videoRating}/5`);
  if (params.signals.masteryPercent !== undefined) signalParts.push(`الإتقان=${params.signals.masteryPercent}%`);

  const unitsSummary = (params.selectedUnits || [])
    .slice(0, 5)
    .map((u) => `${sanitizeLessonText(u.subjectName || '')}: ${sanitizeLessonText(u.unitName || u.unitCode || '')}`)
    .filter(Boolean)
    .join(' | ');

  return [
    `أنت المعلم الذكي DeepTutor لمنصة LMS Yemen. أجب باللغة العربية واعتمد على سياق الدرس التالي فقط ولا تخترع مراجع خارجية.`,
    `الأسلوب المطلوب: ${personaGuidance[params.persona]}`,
    params.lessonContextText,
    unitsSummary ? `الوحدات المختارة للمراجعة: ${unitsSummary}` : '',
    signalParts.length > 0 ? `ملخص أداء المتعلم: ${signalParts.join('، ')}` : '',
    `سؤال الطالب: ${sanitizeLessonText(params.query)}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Execute one turn against DeepTutor's unified WebSocket endpoint (/api/v1/ws).
 */
export async function runDeepTutorWsTurn(params: {
  serverUrl: string;
  prompt: string;
  sessionId: string;
  persona: string;
  language: string;
  timeoutMs?: number;
}): Promise<DeepTutorWsTransportResult> {
  const wsUrl = params.serverUrl.replace(/^http/, 'ws') + '/api/v1/ws';
  const timeoutMs = params.timeoutMs ?? 25000;

  return new Promise<DeepTutorWsTransportResult>((resolve, reject) => {
    let settled = false;
    let contentText = '';
    let resultText = '';
    let resolvedSessionId = params.sessionId;
    const ws = new WebSocket(wsUrl);

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { ws.close(); } catch {}
        reject(new Error('DeepTutor WebSocket turn timed out'));
      }
    }, timeoutMs);

    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      if (err) {
        reject(err);
      } else {
        resolve({
          text: (resultText || contentText).trim(),
          sessionId: resolvedSessionId,
        });
      }
    };

    ws.addEventListener('open', () => {
      ws.send(
        JSON.stringify({
          type: 'start_turn',
          content: params.prompt,
          capability: 'chat',
          language: params.language,
          persona: params.persona,
          tools: [],
        })
      );
    });

    ws.addEventListener('message', (event: MessageEvent) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.session_id) resolvedSessionId = String(msg.session_id);
        if (msg.type === 'content' && typeof msg.content === 'string') {
          const callKind = msg.metadata?.call_kind;
          if (!callKind || callKind === 'llm_final_response' || callKind === 'agent_loop_round') {
            contentText += msg.content;
          }
        } else if (msg.type === 'result') {
          const resp = msg.metadata?.response ?? msg.content;
          if (typeof resp === 'string' && resp.trim()) {
            resultText = resp;
          }
          finish();
        } else if (msg.type === 'error') {
          finish(new Error(String(msg.content || msg.message || 'DeepTutor turn error')));
        } else if (msg.type === 'done' || msg.metadata?.turn_terminal) {
          finish();
        }
      } catch {
        // ignore non-JSON frames
      }
    });

    ws.addEventListener('error', () => {
      finish(new Error('Failed to connect to DeepTutor WebSocket (/api/v1/ws)'));
    });

    ws.addEventListener('close', (ev: CloseEvent) => {
      if (!settled) {
        if (resultText || contentText) {
          finish();
        } else {
          finish(new Error(`DeepTutor WebSocket closed (${ev.code || 1006})`));
        }
      }
    });
  });
}

export async function resolveLessonRow(admin: any, ctx: DeepTutorContextInput): Promise<any | null> {
  if (!ctx.lessonId && !ctx.lessonCode) return null;
  try {
    const id = String(ctx.lessonId || '').trim();
    if (id) {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      let q = admin.from('lessons').select('id, slug, title, academic_year, metadata');
      q = isUUID ? q.eq('id', id) : q.eq('slug', id);
      const { data } = await q.maybeSingle();
      if (data) return data;
    }
    if (ctx.courseSlug && ctx.lessonCode) {
      if (ctx.unitCode) {
        const slugPrefix = `${ctx.courseSlug}_${ctx.unitCode}_${ctx.lessonCode}`;
        const { data } = await admin
          .from('lessons')
          .select('id, slug, title, academic_year, metadata')
          .eq('slug', slugPrefix)
          .maybeSingle();
        if (data) return data;
      } else {
        const escapedCourse = String(ctx.courseSlug).replace(/[\\%_]/g, '\\$&');
        const escapedLesson = String(ctx.lessonCode).replace(/[\\%_]/g, '\\$&');
        const q = admin
          .from('lessons')
          .select('id, slug, title, academic_year, metadata')
          .ilike('slug', `${escapedCourse}\\_%\\_${escapedLesson}`);
        const limited = typeof q.limit === 'function' ? q.limit(1) : q;
        const { data } = await limited.maybeSingle();
        if (data) return data;
      }
    }
  } catch {
    // ignore lookup errors and let caller decide
  }
  return null;
}

export function registerDeepTutorRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  authenticateUser: any,
  options: DeepTutorRouterOptions = {}
) {
  const admin = () => getSupabaseAdmin();
  const fetchFn = options.fetchImpl || fetch;
  const nowFn = options.now || (() => Date.now());
  const wsRunner = options.wsTurnRunner || runDeepTutorWsTurn;
  const isSubscriptionEnforced =
    options.enforceSubscription ||
    (() => process.env.CONTENT_REQUIRE_ENTITLEMENT === 'true' || nowFn() > DEEPTUTOR_GRACE_EXPIRY_MS);
  const featureMiddlewares = options.featureMiddleware ? [options.featureMiddleware] : [];
  const logTelemetry =
    options.onLog ||
    ((entry: Record<string, any>) => {
      console.log('[DeepTutorObs]', JSON.stringify(entry));
    });

  const resolveLessonRowForRequest = (ctx: DeepTutorContextInput) => resolveLessonRow(admin(), ctx);

  // ── 1. Health Check for DeepTutor Core (default http://localhost:8001) ──
  app.get('/api/deeptutor/health', async (req: any, res: any) => {
    const serverUrl = resolveDeepTutorServerUrl(req.query?.serverUrl as string | undefined, options.defaultServerUrl);
    try {
      const statusRes = await fetchFn(`${serverUrl}/api/v1/system/status`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!statusRes.ok) {
        return res.status(statusRes.status === 401 ? 502 : 503).json({
          isConnected: false,
          serverUrl,
          authRequired: statusRes.status === 401,
          error: `DeepTutor responded with HTTP ${statusRes.status}`,
        });
      }
      const data = await statusRes.json();
      return res.json({
        isConnected: true,
        serverUrl,
        version: '1.4.12',
        backend: data.backend,
        llm: data.llm,
        embeddings: data.embeddings,
      });
    } catch (err: any) {
      return res.status(503).json({
        isConnected: false,
        serverUrl,
        error: err?.message || 'DeepTutor backend unreachable',
      });
    }
  });

  // ── 2. Context Resolver & Access Guard Preview ──
  app.post('/api/deeptutor/context', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const startedAt = nowFn();
    const requestId = crypto.randomUUID();
    const ctxInput = req.body?.context as DeepTutorContextInput | undefined;
    const ctxCheck = validateDeepTutorContext(ctxInput);
    if (!ctxCheck.ok) {
      const ctxReason = 'reason' in ctxCheck ? ctxCheck.reason : 'سياق الدرس غير صالح.';
      return res.status(400).json({
        status: 'unavailable',
        requestId,
        lessonVersion: 'unknown',
        latencyMs: nowFn() - startedAt,
        citations: [],
        unavailableReason: ctxReason,
        errorCode: 'INVALID_CONTEXT',
      } satisfies DeepTutorResponsePayload);
    }

    const lessonRow = await resolveLessonRowForRequest(ctxInput!);
    const access = await checkDeepTutorLessonAccess(admin(), req.user, ctxInput!, lessonRow, {
      nowMs: nowFn(),
      enforceSubscription: isSubscriptionEnforced(),
    });
    if (!access.allowed) {
      const accessReason = 'reason' in access ? access.reason : 'غير مصرح.';
      const accessCode = 'code' in access ? access.code : 'ACCESS_DENIED';
      return res.status(403).json({
        status: 'unavailable',
        requestId,
        lessonVersion: String(ctxInput?.sourceVersion || lessonRow?.academic_year || 'unknown'),
        latencyMs: nowFn() - startedAt,
        citations: [],
        unavailableReason: accessReason,
        errorCode: accessCode,
      } satisfies DeepTutorResponsePayload);
    }

    const sanitized = buildSanitizedLessonContext(ctxInput!, lessonRow);
    return res.json({
      status: 'ok',
      requestId,
      lessonVersion: sanitized.lessonVersion,
      latencyMs: nowFn() - startedAt,
      subjectName: sanitized.subjectName,
      unitName: sanitized.unitName,
      lessonName: sanitized.lessonName,
      citations: sanitized.citations,
    });
  });

  // ── 3. Authenticated & Contract-Validated DeepTutor Chat Endpoint ──
  app.post('/api/deeptutor/chat', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const startedAt = nowFn();
    const requestId = crypto.randomUUID();
    const body = (req.body || {}) as DeepTutorChatRequestBody & { message?: string };
    const query = typeof (body.query ?? body.message) === 'string' ? String(body.query ?? body.message).trim() : '';

    if (!query || query.length > 4000) {
      return res.status(400).json({
        status: 'unavailable',
        requestId,
        lessonVersion: 'unknown',
        latencyMs: nowFn() - startedAt,
        citations: [],
        unavailableReason: 'نص السؤال مطلوب ويجب ألا يتجاوز 4000 حرف.',
        errorCode: 'INVALID_QUERY',
      } satisfies DeepTutorResponsePayload);
    }

    const ctxCheck = validateDeepTutorContext(body.context);
    if (!ctxCheck.ok) {
      const ctxReason = 'reason' in ctxCheck ? ctxCheck.reason : 'سياق الدرس غير مكتمل.';
      logTelemetry({ requestId, status: 'invalid_context', latencyMs: nowFn() - startedAt });
      return res.status(400).json({
        status: 'unavailable',
        requestId,
        lessonVersion: 'unknown',
        latencyMs: nowFn() - startedAt,
        citations: [],
        unavailableReason: ctxReason,
        errorCode: 'INCOMPLETE_CONTEXT',
      } satisfies DeepTutorResponsePayload);
    }

    const sigCheck = validateLearnerSignals(body.learnerSignals);
    if (!sigCheck.ok) {
      const sigReason = 'reason' in sigCheck ? sigCheck.reason : 'بيانات التقدم غير صالحة.';
      logTelemetry({ requestId, status: 'invalid_signals', latencyMs: nowFn() - startedAt });
      return res.status(400).json({
        status: 'unavailable',
        requestId,
        lessonVersion: String(body.context?.sourceVersion || 'unknown'),
        latencyMs: nowFn() - startedAt,
        citations: [],
        unavailableReason: sigReason,
        errorCode: 'MALFORMED_SIGNALS',
      } satisfies DeepTutorResponsePayload);
    }

    const lessonRow = await resolveLessonRowForRequest(body.context!);
    const access = await checkDeepTutorLessonAccess(admin(), req.user, body.context!, lessonRow, {
      nowMs: nowFn(),
      enforceSubscription: isSubscriptionEnforced(),
    });
    if (!access.allowed) {
      const accessReason = 'reason' in access ? access.reason : 'غير مصرح.';
      const accessCode = 'code' in access ? access.code : 'ACCESS_DENIED';
      logTelemetry({
        requestId,
        lessonId: body.context?.lessonId || body.context?.lessonCode || null,
        status: 'denied',
        errorCode: accessCode,
        latencyMs: nowFn() - startedAt,
      });
      return res.status(403).json({
        status: 'unavailable',
        requestId,
        lessonVersion: String(body.context?.sourceVersion || lessonRow?.academic_year || 'unknown'),
        latencyMs: nowFn() - startedAt,
        citations: [],
        unavailableReason: accessReason,
        errorCode: accessCode,
      } satisfies DeepTutorResponsePayload);
    }

    const persona: DeepTutorPersona = VALID_PERSONAS.has(body.persona as DeepTutorPersona)
      ? (body.persona as DeepTutorPersona)
      : 'socratic';

    const sanitized = buildSanitizedLessonContext(body.context!, lessonRow);
    const prompt = buildSanitizedTutorPrompt({
      query,
      persona,
      lessonContextText: sanitized.excerptText,
      signals: sigCheck.value,
      selectedUnits: body.selectedUnits,
    });

    const serverUrl = resolveDeepTutorServerUrl(body.serverUrl, options.defaultServerUrl);
    const sessionId = body.sessionId || `lms-${body.context?.lessonCode || body.context?.courseSlug || 'general'}`;

    try {
      let responseText = '';
      if (options.wsTurnRunner || process.env.DEEPTUTOR_SERVER_URL) {
        try {
          const result = await wsRunner({
            serverUrl,
            prompt,
            sessionId,
            persona: PERSONA_TO_DEEPTUTOR[persona],
            language: 'ar',
          });
          responseText = result.text || '';
        } catch (wsErr) {
          if (options.wsTurnRunner) throw wsErr;
        }
      }

      if (!responseText) {
        const safetyBundle = sanitizeAndFencePrompt(query, [], 'student');
        if (safetyBundle.blocked) {
          return res.status(400).json({
            status: 'unavailable',
            requestId,
            lessonVersion: sanitized.lessonVersion,
            latencyMs: nowFn() - startedAt,
            citations: [],
            unavailableReason: safetyBundle.blockReason || 'تم حظر الرسالة وفق سياسة الاستخدام.',
            errorCode: 'SAFETY_BLOCKED',
          } satisfies DeepTutorResponsePayload);
        }

        const adminClient = admin();
        const userId = String(req.user?.id || '');
        const shouldMeter = Boolean(adminClient && typeof adminClient.rpc === 'function' && userId);
        if (shouldMeter) {
          const hold = await reserveCredits(adminClient, userId, requestId, 1, {
            skill: 'deeptutor_bridge',
            daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap,
          });
          if (!hold.ok) {
            const failure = hold as unknown as { status: number; error: string; errorCode: string; balance?: number };
            return res.status(failure.status).json({
              status: 'unavailable',
              requestId,
              lessonVersion: sanitized.lessonVersion,
              latencyMs: nowFn() - startedAt,
              citations: [],
              unavailableReason: failure.error,
              errorCode: failure.errorCode,
            } satisfies DeepTutorResponsePayload);
          }
        }

        try {
          const localRes = await executeChatWithFailover({
            task: 'tutor_chat',
            messages: [{ role: 'user', content: prompt }],
            persona,
            lessonName: sanitized.lessonName,
          });
          responseText = localRes.text;
          if (shouldMeter) {
            await settleCredits(
              adminClient,
              userId,
              requestId,
              localRes.fallbackUsed ? 0 : 1,
              localRes.fallbackUsed ? 'refunded' : 'settled',
              { model: localRes.model, bridge: 'deeptutor' }
            );
          }
        } catch (fallbackErr: any) {
          if (shouldMeter) {
            await settleCredits(adminClient, userId, requestId, 0, 'refunded', {
              reason: fallbackErr?.message || 'bridge_error',
            });
          }
          throw fallbackErr;
        }
      }

      const latencyMs = nowFn() - startedAt;
      logTelemetry({
        requestId,
        lessonId: body.context?.lessonId || body.context?.lessonCode || null,
        lessonVersion: sanitized.lessonVersion,
        status: 'ok',
        latencyMs,
      });

      const finalText = responseText || 'لم يتم استلام رد نصي من المعلم الذكي.';
      return res.json({
        status: 'ok',
        requestId,
        lessonVersion: sanitized.lessonVersion,
        latencyMs,
        response: finalText,
        reply: finalText,
        citations: sanitized.citations,
        concepts: [sanitized.subjectName, sanitized.lessonName].filter(Boolean),
        suggestions: ['اشرح لي مثالاً تطبيقياً', 'اختبر فهمي بسؤال قصير', 'لخّص أهم نقاط الدرس'],
      } satisfies DeepTutorResponsePayload);
    } catch (err: any) {
      const latencyMs = nowFn() - startedAt;
      logTelemetry({
        requestId,
        lessonId: body.context?.lessonId || body.context?.lessonCode || null,
        lessonVersion: sanitized.lessonVersion,
        status: 'unavailable',
        errorCode: 'BACKEND_UNAVAILABLE',
        latencyMs,
      });
      return res.status(503).json({
        status: 'unavailable',
        requestId,
        lessonVersion: sanitized.lessonVersion,
        latencyMs,
        citations: sanitized.citations,
        unavailableReason: err?.message || 'سيرفر DeepTutor غير متاح حالياً.',
        errorCode: 'BACKEND_UNAVAILABLE',
      } satisfies DeepTutorResponsePayload);
    }
  });

  // ── 4. Question Bank & Mastery Path Proxy ──
  app.get('/api/deeptutor/questions', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const serverUrl = resolveDeepTutorServerUrl(req.query?.serverUrl as string | undefined, options.defaultServerUrl);
    const bookId = String(req.query?.book_id || '').trim();
    const moduleId = String(req.query?.module_id || '').trim();
    const limit = Math.min(Math.max(Number(req.query?.limit || 10), 1), 50);

    try {
      const qs = new URLSearchParams({ limit: String(limit) });
      if (bookId) qs.set('book_id', bookId);
      if (moduleId) qs.set('module_id', moduleId);
      const upstream = await fetchFn(`${serverUrl}/api/v1/questions?${qs.toString()}`);
      if (!upstream.ok) {
        return res.status(upstream.status).json({ questions: [], count: 0, error: `HTTP ${upstream.status}` });
      }
      const json = await upstream.json();
      return res.json(json);
    } catch (err: any) {
      return res.status(503).json({ questions: [], count: 0, error: err?.message || 'DeepTutor unavailable' });
    }
  });

  app.get('/api/deeptutor/mastery/:bookId', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const bookId = String(req.params?.bookId || '').trim();
    if (!bookId || !/^[A-Za-z0-9_-]{1,64}$/.test(bookId)) {
      return res.status(400).json({ error: 'Invalid bookId' });
    }
    const serverUrl = resolveDeepTutorServerUrl(req.query?.serverUrl as string | undefined, options.defaultServerUrl);
    try {
      const upstream = await fetchFn(`${serverUrl}/api/v1/learning/progress/${encodeURIComponent(bookId)}/map`);
      if (!upstream.ok) {
        return res.status(upstream.status).json({ error: `HTTP ${upstream.status}` });
      }
      const json = await upstream.json();
      return res.json(json);
    } catch (err: any) {
      return res.status(503).json({ error: err?.message || 'DeepTutor unavailable' });
    }
  });
}
