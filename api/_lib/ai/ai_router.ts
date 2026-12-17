import crypto from 'crypto';
import type { TutorPersona } from '../../../src/components/DeepTutor/deeptutor-types';
import type { DeepTutorContextInput } from '../deeptutor_router';
import { AI_GUARDRAILS_POLICY } from './guardrails-policy';
import { checkUserBurstRateLimit } from './guardrails';
import {
  computeCreditsForUsage,
  ensureStarterCredits,
  estimateMaxTurnCredits,
  previewCreditVoucher,
  redeemCreditVoucher,
  reserveCredits,
  settleCredits,
} from './credits';
import { assembleTutorContext } from './context';
import {
  appendConversationTurn,
  getConversationMessages,
  listUserConversations,
  loadConversationWindow,
  syncOfflineMessages,
} from './history';
import { runChatSkillStream } from './skills/chat';
import { runMasteryGradeSkill, runMasteryNextSkill } from './skills/mastery';
import { runLessonPlanSkill } from './skills/lesson_plan';
import { runExamSkill } from './skills/exam';
import { runClassroomSkill } from './skills/classroom';
import { runClassMgmtSkill } from './skills/class_mgmt';
import { completeAiJob, createAiJob, getAiJob } from './jobs';

export interface AiRouterOptions {
  featureMiddleware?: any;
  fetchImpl?: typeof fetch;
  now?: () => number;
  env?: Record<string, string | undefined>;
  embedFn?: (text: string) => Promise<number[]>;
}

const TEACHER_ADMIN_ROLES = new Set(['teacher', 'school_admin', 'super_admin', 'admin']);
const VALID_PERSONAS = new Set<TutorPersona>(['socratic', 'explainer', 'quizmaster', 'simplified', 'coach']);

async function resolveUserRole(admin: any, user: any): Promise<string> {
  // NEVER trust user_metadata.role (client-editable). Only fall back to req.user.role in isolated unit tests without profiles DB.
  const isTestEnv = process.env.NODE_ENV === 'test';
  const testFallbackRole = isTestEnv ? String(user?.role || 'student').toLowerCase() : 'student';
  if (!admin || typeof admin.from !== 'function' || !user?.id) {
    return testFallbackRole === 'authenticated' ? 'student' : testFallbackRole;
  }
  try {
    const { data, error } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (!error && data?.role) {
      return String(data.role).toLowerCase();
    }
  } catch {
    // Fallback strictly to 'student' outside explicit test harness
  }
  return testFallbackRole === 'authenticated' ? 'student' : testFallbackRole;
}

export function registerAiRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  authenticateUser: any,
  options: AiRouterOptions = {}
) {
  const admin = () => getSupabaseAdmin();
  const featureMiddlewares = options.featureMiddleware ? [options.featureMiddleware] : [];
  const nowFn = options.now || (() => Date.now());
  const burstStore = new Map<string, { count: number; resetAt: number }>();

  const enforceTeacherRole = async (req: any, res: any): Promise<string | null> => {
    const role = await resolveUserRole(admin(), req.user);
    if (!TEACHER_ADMIN_ROLES.has(role)) {
      res.status(403).json({
        error: 'هذه الميزة متاحة للمعلمين ومديري المدارس فقط.',
        code: 'TEACHER_ROLE_REQUIRED',
      });
      return null;
    }
    return role;
  };

  const enforceSuperAdminRole = async (req: any, res: any): Promise<string | null> => {
    const role = await resolveUserRole(admin(), req.user);
    if (role !== 'super_admin' && role !== 'admin') {
      res.status(403).json({
        error: 'هذه العملية مخصصة للمشرف العام فقط.',
        code: 'SUPER_ADMIN_REQUIRED',
      });
      return null;
    }
    return role;
  };

  // ── 1. POST /api/ai/chat (SSE Streaming + Credit Hold State Machine) ──
  app.post('/api/ai/chat', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const userRole = await resolveUserRole(admin(), req.user);
    const rate = checkUserBurstRateLimit(userId, AI_GUARDRAILS_POLICY.perUserRpm, 60_000, burstStore, nowFn());
    if (!rate.allowed) {
      return res.status(429).json({
        error: 'تم تجاوز حد الطلبات في الدقيقة، يرجى الانتظار قليلاً.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: rate.retryAfterSeconds,
      });
    }

    const body = req.body || {};
    const query = String(body.query ?? body.message ?? '').trim();
    const requestId = String(body.requestId || crypto.randomUUID()).trim();
    const persona: TutorPersona = VALID_PERSONAS.has(body.persona) ? body.persona : 'socratic';
    const ctxInput: DeepTutorContextInput = body.context || {
      courseSlug: body.courseSlug,
      lessonId: body.lessonId,
      lessonCode: body.lessonCode,
      unitCode: body.unitCode,
    };

    const ctxRes = await assembleTutorContext(admin(), req.user, query, ctxInput, {
      embedFn: options.embedFn,
      nowMs: nowFn(),
    });
    if (!ctxRes.allowed) {
      return res.status(403).json({
        error: ctxRes.reason,
        code: ctxRes.code,
      });
    }

    const estimatedCredits = Math.max(1, estimateMaxTurnCredits('deepseek-chat', query.length));
    const reserve = await reserveCredits(admin(), userId, requestId, estimatedCredits, {
      skill: 'chat',
      daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap,
    });
    if (!reserve.ok) {
      return res.status(reserve.status).json({
        error: reserve.error,
        code: reserve.errorCode,
        balance: reserve.balance ?? 0,
      });
    }

    const history = await loadConversationWindow(admin(), userId, body.conversationId, 8);
    let bktHint: string | undefined;
    if (admin() && typeof admin().from === 'function' && ctxInput.courseSlug) {
      try {
        const { data: masteryRows } = await admin()
          .from('ai_skill_mastery')
          .select('skill_code, p_mastery')
          .eq('user_id', userId)
          .eq('course_slug', ctxInput.courseSlug)
          .limit(3);
        if (Array.isArray(masteryRows) && masteryRows.length > 0) {
          bktHint = masteryRows
            .map((r: any) => `${r.skill_code}: ${Math.round(Number(r.p_mastery ?? 0.15) * 100)}%`)
            .join(' | ');
        }
      } catch {}
    }

    const abortCtrl = new AbortController();
    let clientClosed = false;
    res.on?.('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        abortCtrl.abort();
      }
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let fullText = '';
    let tokensIn = 0;
    let tokensOut = 0;
    let usedModel = 'deepseek-chat';
    let fallbackUsed = false;

    try {
      for await (const chunk of runChatSkillStream({
        query,
        persona,
        userRole,
        lessonContext: ctxRes.lessonContext,
        chunks: ctxRes.chunks,
        history,
        bktHint,
        signal: abortCtrl.signal,
        fetchImpl: options.fetchImpl,
        env: options.env,
      })) {
        if ('blocked' in chunk && chunk.blocked) {
          await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: 'safety_blocked' });
          res.write(`event: error\ndata: ${JSON.stringify({ error: chunk.reason, code: 'SAFETY_BLOCKED' })}\n\n`);
          res.end();
          return;
        }
        if ('delta' in chunk) {
          if (chunk.model) usedModel = chunk.model;
          if (typeof chunk.fallbackUsed === 'boolean') fallbackUsed = chunk.fallbackUsed;
          if (chunk.tokensIn) tokensIn = chunk.tokensIn;
          if (chunk.tokensOut) tokensOut = chunk.tokensOut;
          if (chunk.delta) {
            fullText += chunk.delta;
            res.write(`data: ${JSON.stringify({ delta: chunk.delta })}\n\n`);
          }
        }
      }

      if (clientClosed) {
        const partialCredits = fullText.length > 0 ? Math.min(estimatedCredits, Math.max(1, Math.ceil(fullText.length / 400))) : 0;
        await settleCredits(admin(), userId, requestId, partialCredits, partialCredits > 0 ? 'partial' : 'refunded', {
          reason: 'client_disconnect',
        });
        return;
      }

      const actualCredits = fallbackUsed
        ? 0
        : Math.min(estimatedCredits, computeCreditsForUsage(usedModel, tokensIn || Math.ceil(query.length / 4), tokensOut || Math.ceil(fullText.length / 4)));

      let savedConversationId = body.conversationId || null;
      try {
        const saved = await appendConversationTurn(admin(), {
          userId,
          conversationId: body.conversationId || null,
          courseSlug: ctxInput.courseSlug || null,
          lessonId: ctxRes.lessonRow?.id || null,
          lessonCode: ctxInput.lessonCode || null,
          persona,
          userMessage: query,
          assistantMessage: fullText,
          clientMsgId: requestId,
          citations: ctxRes.citations,
          model: usedModel,
          tokensIn,
          tokensOut,
          creditsCharged: actualCredits,
        });
        savedConversationId = saved.conversationId;
      } catch (histErr: any) {
        if (histErr?.message === 'CONVERSATION_FORBIDDEN') {
          await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: 'conversation_forbidden' });
          if (!res.writableEnded) {
            res.write(`event: error\ndata: ${JSON.stringify({ error: 'غير مصرح بالكتابة في هذه المحادثة.', code: 'CONVERSATION_FORBIDDEN' })}\n\n`);
            res.end();
          }
          return;
        }
        console.error('[AI Chat] Failed to persist conversation turn:', histErr?.message || histErr);
      }

      await settleCredits(admin(), userId, requestId, actualCredits, fallbackUsed ? 'refunded' : 'settled', {
        model: usedModel,
        tokensIn,
        tokensOut,
      });

      res.write(
        `event: done\ndata: ${JSON.stringify({
          requestId,
          conversationId: savedConversationId,
          citations: ctxRes.citations,
          model: usedModel,
          fallbackUsed,
          creditsCharged: actualCredits,
        })}\n\n`
      );
      res.end();
    } catch (err: any) {
      const partialCredits = fullText.length > 0 ? Math.min(estimatedCredits, Math.max(1, Math.ceil(fullText.length / 400))) : 0;
      await settleCredits(admin(), userId, requestId, partialCredits, partialCredits > 0 ? 'partial' : 'refunded', {
        reason: err?.message || 'stream_error',
      });
      if (!res.writableEnded) {
        res.write(`event: error\ndata: ${JSON.stringify({ error: 'تعذر إكمال البث المباشر.', code: 'STREAM_FAILED' })}\n\n`);
        res.end();
      }
    }
  });

  // ── 2. GET /api/ai/context ──
  app.get('/api/ai/context', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const scope: DeepTutorContextInput = {
      courseSlug: req.query?.courseSlug as string | undefined,
      unitCode: req.query?.unitCode as string | undefined,
      lessonId: req.query?.lessonId as string | undefined,
      lessonCode: req.query?.lessonCode as string | undefined,
    };
    const q = String(req.query?.q || '');
    const ctxRes = await assembleTutorContext(admin(), req.user, q, scope, {
      embedFn: options.embedFn,
      nowMs: nowFn(),
    });
    if (!ctxRes.allowed) {
      return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
    }
    return res.json({
      lessonContext: ctxRes.lessonContext,
      citations: ctxRes.citations,
      chunks: ctxRes.chunks,
    });
  });

  // ── 3. Mastery Routes (BKT) ──
  app.post('/api/ai/mastery/next', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const courseSlug = String(body.courseSlug || body.context?.courseSlug || '').trim();
    if (!courseSlug) return res.status(400).json({ error: 'رمز المقرر (courseSlug) مطلوب.' });

    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, {
      skill: 'mastery_next',
      daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap,
    });
    if (!reserve.ok) {
      return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    }

    try {
      const ctxRes = await assembleTutorContext(admin(), req.user, courseSlug, body.context || { courseSlug }, {
        embedFn: options.embedFn,
        nowMs: nowFn(),
      });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const nextOut = await runMasteryNextSkill(admin(), userId, courseSlug, ctxRes.chunks, {
        fetchImpl: options.fetchImpl,
        env: options.env,
      });
      await settleCredits(
        admin(),
        userId,
        requestId,
        nextOut.fallbackUsed ? 0 : 1,
        nextOut.fallbackUsed ? 'refunded' : 'settled',
        { model: nextOut.model }
      );
      return res.json(nextOut);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message });
      return res.status(500).json({ error: 'تعذر توليد الهدف التعليمي التالي.' });
    }
  });

  app.post('/api/ai/mastery/grade', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const { courseSlug, skillCode, isCorrect, misconceptionTag, userAnswer } = req.body || {};
    if (!courseSlug || !skillCode || typeof isCorrect !== 'boolean') {
      return res.status(400).json({ error: 'courseSlug و skillCode و isCorrect مطلوبة.' });
    }
    const result = await runMasteryGradeSkill(admin(), userId, {
      courseSlug: String(courseSlug),
      skillCode: String(skillCode),
      isCorrect,
      misconceptionTag: misconceptionTag ? String(misconceptionTag) : undefined,
      userAnswer: userAnswer ? String(userAnswer) : undefined,
    });
    return res.json(result);
  });

  // ── 4. Teacher Generation Skills ──
  app.post('/api/ai/lesson-plan', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;

    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 2, {
      skill: 'lesson_plan',
      daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap,
    });
    if (!reserve.ok) {
      return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    }

    const job = await createAiJob(admin(), userId, 'lesson_plan', body);
    try {
      const ctxRes = await assembleTutorContext(
        admin(),
        req.user,
        String(body.lessonName || body.subject || ''),
        {
          courseSlug: body.courseSlug || body.subject,
          unitCode: body.unitCode,
          lessonCode: body.lessonCode,
          lessonId: body.lessonId,
        },
        { embedFn: options.embedFn, nowMs: nowFn() }
      );
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        await completeAiJob(admin(), job.id, 'failed', { error: ctxRes.reason });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const chunks = ctxRes.chunks;
      const out = await runLessonPlanSkill({
        lessonName: String(body.lessonName || 'درس منهجي'),
        subject: String(body.subject || 'عام'),
        grade: String(body.grade || '10'),
        durationMinutes: Number(body.durationMinutes || 45),
        teachingMode: body.teachingMode === 'traditional' ? 'traditional' : 'lms_yemen',
        chunks,
        fetchImpl: options.fetchImpl,
        env: options.env,
      });
      const charged = out.fallbackUsed ? 0 : Math.min(2, computeCreditsForUsage(out.model, out.tokensIn, out.tokensOut));
      await settleCredits(admin(), userId, requestId, charged, out.fallbackUsed ? 'refunded' : 'settled', { jobId: job.id });
      await completeAiJob(admin(), job.id, 'succeeded', { result: out.plan, usage: { model: out.model } });
      return res.json({ ...out, jobId: job.id });
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message });
      await completeAiJob(admin(), job.id, 'failed', { error: err?.message || 'failed' });
      return res.status(500).json({ error: 'تعذر إنشاء خطة الدرس الذكية.' });
    }
  });

  app.post('/api/ai/exam', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;

    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const courseSlug = String(body.courseSlug || '').trim();
    const title = String(body.title || 'اختبار مقترح').trim();
    if (!courseSlug) return res.status(400).json({ error: 'رمز المقرر (courseSlug) مطلوب.' });

    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 3, {
      skill: 'exam',
      daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap,
    });
    if (!reserve.ok) {
      return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    }

    const job = await createAiJob(admin(), userId, 'exam', body);
    try {
      const ctxRes = await assembleTutorContext(
        admin(),
        req.user,
        title,
        { courseSlug, unitCode: body.unitCode, lessonCode: body.lessonCode, lessonId: body.lessonId },
        { embedFn: options.embedFn, nowMs: nowFn() }
      );
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        await completeAiJob(admin(), job.id, 'failed', { error: ctxRes.reason });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const chunks = ctxRes.chunks;
      const out = await runExamSkill(admin(), userId, {
        courseSlug,
        unitCode: body.unitCode,
        lessonCode: body.lessonCode,
        lessonId: body.lessonId,
        title,
        numQuestions: Number(body.numQuestions || 5),
        difficulty: body.difficulty,
        chunks,
        fetchImpl: options.fetchImpl,
        env: options.env,
      });
      await settleCredits(
        admin(),
        userId,
        requestId,
        out.fallbackUsed ? 0 : 3,
        out.fallbackUsed ? 'refunded' : 'settled',
        { jobId: job.id, model: out.model }
      );
      await completeAiJob(admin(), job.id, 'succeeded', { result: out.paper, usage: { model: out.model } });
      return res.json({ ...out, jobId: job.id });
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message });
      await completeAiJob(admin(), job.id, 'failed', { error: err?.message || 'failed' });
      return res.status(500).json({ error: 'تعذر إنشاء مسودة الاختبار.' });
    }
  });

  app.post('/api/ai/classroom', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;

    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const courseSlug = String(body.courseSlug || '').trim();
    const title = String(body.title || 'فصل افتراضي').trim();
    if (!courseSlug) return res.status(400).json({ error: 'رمز المقرر (courseSlug) مطلوب.' });

    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 3, {
      skill: 'classroom',
      daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap,
    });
    if (!reserve.ok) {
      return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    }

    const job = await createAiJob(admin(), userId, 'classroom', body);
    try {
      const ctxRes = await assembleTutorContext(
        admin(),
        req.user,
        title,
        { courseSlug, lessonCode: body.lessonCode, lessonId: body.lessonId },
        { embedFn: options.embedFn, nowMs: nowFn() }
      );
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        await completeAiJob(admin(), job.id, 'failed', { error: ctxRes.reason });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const chunks = ctxRes.chunks;
      const out = await runClassroomSkill(admin(), userId, {
        courseSlug,
        lessonCode: body.lessonCode,
        title,
        chunks,
        fetchImpl: options.fetchImpl,
        env: options.env,
      });
      await settleCredits(
        admin(),
        userId,
        requestId,
        out.fallbackUsed ? 0 : 3,
        out.fallbackUsed ? 'refunded' : 'settled',
        { jobId: job.id, model: out.model }
      );
      await completeAiJob(admin(), job.id, 'succeeded', { result: out.draft, usage: { model: out.model } });
      return res.json({ ...out, jobId: job.id });
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message });
      await completeAiJob(admin(), job.id, 'failed', { error: err?.message || 'failed' });
      return res.status(500).json({ error: 'تعذر إنشاء مسودة الفصل الافتراضي.' });
    }
  });

  app.post('/api/ai/class/:action', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;

    const action = String(req.params?.action || 'summary');
    if (!['summary', 'groups', 'schedule'].includes(action)) {
      return res.status(400).json({ error: 'نوع التحليل الصفي غير مدعوم.' });
    }

    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, {
      skill: `class_${action}`,
      daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap,
    });
    if (!reserve.ok) {
      return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    }

    try {
      const out = await runClassMgmtSkill({
        mode: action as 'summary' | 'groups' | 'schedule',
        courseSlug: body.courseSlug,
        classSummaryText: String(body.classSummaryText || body.summary || ''),
        fetchImpl: options.fetchImpl,
        env: options.env,
      });
      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled');
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message });
      return res.status(500).json({ error: 'تعذر تحليل بيانات الفصل حالياً.' });
    }
  });

  // ── 5. Teacher Review & Publish Gate ──
  app.post('/api/ai/teacher/publish/:kind', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;

    const kind = String(req.params?.kind || '');
    const id = String(req.body?.id || '').trim();
    if (!id || (kind !== 'exam' && kind !== 'classroom')) {
      return res.status(400).json({ error: 'معرف المسودة والنوع (exam|classroom) مطلوبان.' });
    }

    const userId = String(req.user?.id || '');
    const table = kind === 'exam' ? 'ai_exam_papers' : 'ai_classroom_drafts';
    const { data: existing } = await admin().from(table).select('*').eq('id', id).maybeSingle();
    if (!existing) return res.status(404).json({ error: 'المسودة غير موجودة.' });
    if (existing.teacher_id !== userId && role !== 'super_admin' && role !== 'admin') {
      return res.status(403).json({ error: 'غير مصرح بنشر مسودة لمعلم آخر.' });
    }

    const { data: updated, error } = await admin()
      .from(table)
      .update({ status: 'published', published_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) return res.status(500).json({ error: 'تعذر نشر المسودة حالياً.' });
    if (kind === 'exam' && Array.isArray(existing.question_ids) && existing.question_ids.length > 0) {
      let qUpdate = admin().from('question_bank').update({ is_published: true }).in('id', existing.question_ids);
      if (role !== 'super_admin' && role !== 'admin' && typeof qUpdate?.eq === 'function') {
        qUpdate = qUpdate.eq('author_id', existing.teacher_id);
      }
      const qPubRes = await qUpdate;
      if (qPubRes?.error) {
        return res.status(500).json({ error: 'تم نشر المسودة وتعذر تفعيل نشر بعض الأسئلة في بنك الأسئلة.' });
      }
    }

    if (kind === 'classroom' && existing.course_slug && existing.lesson_code && typeof admin().from === 'function') {
      try {
        const cleanCourse = String(existing.course_slug).replace(/[^A-Za-z0-9_-]/g, '');
        const cleanLesson = String(existing.lesson_code).replace(/[^A-Za-z0-9_-]/g, '');
        const slugCandidates = Array.from(new Set([cleanLesson, `${cleanCourse}_${cleanLesson}`].filter(Boolean)));
        let lQuery = admin().from('lessons').select('id, slug, metadata');
        lQuery = typeof lQuery.in === 'function' ? lQuery.in('slug', slugCandidates) : lQuery.eq('slug', cleanLesson);
        const { data: lessonMatches } = await (typeof lQuery.limit === 'function' ? lQuery.limit(1) : lQuery);
        const lessonRow = Array.isArray(lessonMatches) ? lessonMatches[0] : lessonMatches;
        if (lessonRow?.id) {
          const meta = (lessonRow.metadata && typeof lessonRow.metadata === 'object') ? { ...lessonRow.metadata } : {};
          const ad = (meta.activity_data && typeof meta.activity_data === 'object') ? { ...meta.activity_data } : {};
          const existingAiClassrooms = Array.isArray(ad.ai_classrooms) ? ad.ai_classrooms : [];
          const nextEntry = {
            id: `ai-${existing.id}`,
            draft_id: existing.id,
            title: existing.title,
            source: 'ai_classroom_drafts',
            dsl_payload: existing.dsl_payload,
            published_at: updated?.published_at || new Date().toISOString(),
          };
          ad.ai_classrooms = [nextEntry, ...existingAiClassrooms.filter((c: any) => c?.draft_id !== existing.id)];
          meta.activity_data = ad;
          await admin().from('lessons').update({ metadata: meta }).eq('id', lessonRow.id);
        }
      } catch {
        // Non-fatal: published classroom remains queryable via GET /api/ai/classrooms/published
      }
    }

    return res.json(kind === 'exam' ? { paper: updated } : { draft: updated });
  });

  app.get('/api/ai/classrooms/published', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const courseSlug = req.query?.courseSlug ? String(req.query.courseSlug).trim() : '';
    const lessonCode = req.query?.lessonCode ? String(req.query.lessonCode).trim() : '';
    const db = admin();
    if (!db || typeof db.from !== 'function' || !courseSlug) {
      return res.json({ classrooms: [] });
    }
    try {
      let q = db
        .from('ai_classroom_drafts')
        .select('id, course_slug, lesson_code, title, dsl_payload, status, published_at')
        .eq('course_slug', courseSlug)
        .eq('status', 'published');
      if (lessonCode && typeof q.eq === 'function') {
        const cleanCourse = courseSlug.replace(/[^A-Za-z0-9_-]/g, '');
        const cleanLesson = lessonCode.replace(/[^A-Za-z0-9_-]/g, '');
        const candidates = Array.from(new Set([cleanLesson, `${cleanCourse}_${cleanLesson}`].filter(Boolean)));
        q = typeof q.in === 'function' && candidates.length > 1 ? q.in('lesson_code', candidates) : q.eq('lesson_code', cleanLesson);
      }
      if (typeof q.order === 'function') q = q.order('published_at', { ascending: false });
      if (typeof q.limit === 'function') q = q.limit(10);
      const { data, error } = await q;
      if (error || !Array.isArray(data)) return res.json({ classrooms: [] });
      return res.json({ classrooms: data });
    } catch {
      return res.json({ classrooms: [] });
    }
  });

  // ── 6. Jobs, Credits, Vouchers & Offline Sync ──
  app.get('/api/ai/jobs/:id', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const job = await getAiJob(admin(), String(req.user?.id || ''), String(req.params?.id || ''));
    if (!job) return res.status(404).json({ error: 'المهمة غير موجودة.' });
    return res.json({ job });
  });

  app.get('/api/ai/credits', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const bal = await ensureStarterCredits(admin(), userId, 20);
    return res.json(bal);
  });

  app.get('/api/ai/credits/preview', async (req: any, res: any) => {
    const ipKey = String(req.ip || req.headers?.['x-forwarded-for'] || 'anon').slice(0, 64);
    const rate = checkUserBurstRateLimit(`ai-v-prev:${ipKey}`, 20, 60_000, burstStore, nowFn());
    if (!rate.allowed) {
      return res.status(429).json({ found: false, error: 'محاولات كثيرة؛ انتظر دقيقة واحدة.' });
    }
    const code = String(req.query?.code || '').trim();
    if (code.length < 4) return res.json({ found: false });
    const prev = await previewCreditVoucher(admin(), code);
    if (!prev.found) return res.json({ found: false });
    return res.json({
      found: true,
      success: true,
      type: 'ai_credits',
      code: prev.code,
      credits: prev.credits,
      amount: prev.credits,
      isRedeemed: Boolean(prev.isRedeemed),
    });
  });

  app.get('/api/ai/conversations', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const conversations = await listUserConversations(admin(), userId, {
      courseSlug: req.query?.courseSlug ? String(req.query.courseSlug) : undefined,
      lessonCode: req.query?.lessonCode ? String(req.query.lessonCode) : undefined,
      limit: req.query?.limit ? Number(req.query.limit) : 20,
    });
    return res.json({ conversations });
  });

  app.get('/api/ai/conversations/:id/messages', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const convId = String(req.params?.id || '').trim();
    if (!convId) return res.status(400).json({ error: 'معرف المحادثة مطلوب.' });
    const result = await getConversationMessages(admin(), userId, convId);
    if (!result) return res.status(404).json({ error: 'المحادثة غير موجودة.' });
    return res.json(result);
  });

  app.get('/api/ai/mastery/summary', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const courseSlug = req.query?.courseSlug ? String(req.query.courseSlug).trim() : '';
    const db = admin();
    if (!db || typeof db.from !== 'function') {
      return res.json({ courseSlug, skills: [], weakSkills: [], averageMastery: 0 });
    }
    try {
      let q = db
        .from('ai_skill_mastery')
        .select('course_slug, skill_code, p_mastery, attempts, misconception_tags, updated_at')
        .eq('user_id', userId);
      if (courseSlug && typeof q.eq === 'function') q = q.eq('course_slug', courseSlug);
      if (typeof q.order === 'function') q = q.order('updated_at', { ascending: false });
      const { data, error } = await q;
      const rows = !error && Array.isArray(data) ? data : [];
      const weakSkills = rows.filter((r: any) => Number(r?.p_mastery ?? 0) < 0.7);
      const averageMastery =
        rows.length > 0
          ? Math.round((rows.reduce((sum: number, r: any) => sum + Number(r?.p_mastery ?? 0), 0) / rows.length) * 100)
          : 0;
      return res.json({ courseSlug, skills: rows, weakSkills, averageMastery });
    } catch {
      return res.json({ courseSlug, skills: [], weakSkills: [], averageMastery: 0 });
    }
  });

  app.get('/api/ai/practice/questions', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const courseSlug = req.query?.courseSlug ? String(req.query.courseSlug).trim() : '';
    const unitCode = req.query?.unitCode ? String(req.query.unitCode).trim() : '';
    const lessonCode = req.query?.lessonCode ? String(req.query.lessonCode).trim() : '';
    const db = admin();
    if (!db || typeof db.from !== 'function' || !courseSlug) {
      return res.json({ questions: [] });
    }
    try {
      let q = db
        .from('question_bank')
        .select('id, subject_code, unit_code, lesson_code, question_text, question_type, options, correct_answer, explanation, hint, difficulty, source')
        .eq('subject_code', courseSlug)
        .eq('is_published', true);
      if (lessonCode) {
        const cleanCourse = courseSlug.replace(/[^A-Za-z0-9_-]/g, '');
        const cleanUnit = unitCode.replace(/[^A-Za-z0-9_-]/g, '');
        const cleanLesson = lessonCode.replace(/[^A-Za-z0-9_-]/g, '');
        const candidates = Array.from(
          new Set(
            [
              cleanLesson,
              cleanUnit ? `${cleanCourse}_${cleanUnit}_${cleanLesson}` : '',
              `${cleanCourse}_${cleanLesson}`,
            ].filter(Boolean)
          )
        );
        if (typeof q.in === 'function' && candidates.length > 1) {
          q = q.in('lesson_code', candidates);
        } else if (typeof q.eq === 'function') {
          q = q.eq('lesson_code', cleanLesson);
        }
      } else if (unitCode && typeof q.eq === 'function') {
        q = q.eq('unit_code', unitCode);
      }
      if (typeof q.limit === 'function') q = q.limit(12);
      const { data, error } = await q;
      if (error || !Array.isArray(data)) return res.json({ questions: [] });
      return res.json({ questions: data });
    } catch {
      return res.json({ questions: [] });
    }
  });

  app.get('/api/ai/teacher/drafts', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;
    const userId = String(req.user?.id || '');
    const db = admin();
    if (!db || typeof db.from !== 'function') {
      return res.json({ examPapers: [], classroomDrafts: [] });
    }
    try {
      const [examRes, clsRes] = await Promise.all([
        db
          .from('ai_exam_papers')
          .select('id, course_slug, title, status, payload, created_at, updated_at, published_at')
          .eq('teacher_id', userId)
          .order('created_at', { ascending: false })
          .limit(20),
        db
          .from('ai_classroom_drafts')
          .select('id, course_slug, lesson_code, title, status, dsl_payload, created_at, updated_at, published_at')
          .eq('teacher_id', userId)
          .order('created_at', { ascending: false })
          .limit(20),
      ]);
      return res.json({
        examPapers: !examRes?.error && Array.isArray(examRes.data) ? examRes.data : [],
        classroomDrafts: !clsRes?.error && Array.isArray(clsRes.data) ? clsRes.data : [],
      });
    } catch {
      return res.json({ examPapers: [], classroomDrafts: [] });
    }
  });

  app.post('/api/ai/credits/redeem', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const rate = checkUserBurstRateLimit(`redeem:${userId}`, 10, 60_000, burstStore, nowFn());
    if (!rate.allowed) {
      return res.status(429).json({ error: 'محاولات كثيرة لتفعيل القسيمة؛ انتظر دقيقة واحدة.' });
    }
    const code = String(req.body?.code || '').trim();
    if (!code) return res.status(400).json({ error: 'يرجى إدخال رمز القسيمة.' });

    const result = await redeemCreditVoucher(admin(), userId, code);
    if (!result.ok) {
      return res.status(400).json({ error: result.error, code: result.errorCode });
    }
    return res.json(result);
  });

  app.post('/api/ai/sync', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const items = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const out = await syncOfflineMessages(admin(), userId, items);
    return res.json(out);
  });

  // ── 7. Super Admin AI Operations & Voucher Management ──
  app.get('/api/ai/admin/overview', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    const db = admin();
    if (!db || typeof db.from !== 'function') {
      return res.json({
        chunksCount: 0,
        jobsCount: 0,
        vouchersTotal: 0,
        vouchersRedeemed: 0,
        buildRuns: [],
        recentVouchers: [],
      });
    }
    try {
      const [chunksRes, jobsRes, vouchersTotalRes, vouchersRedeemedRes, vouchersListRes, runsRes] = await Promise.all([
        db.from('ai_curriculum_chunks').select('id', { count: 'exact', head: true }),
        db.from('ai_jobs').select('id', { count: 'exact', head: true }),
        db.from('ai_credit_vouchers').select('id', { count: 'exact', head: true }),
        db.from('ai_credit_vouchers').select('id', { count: 'exact', head: true }).eq('is_redeemed', true),
        db
          .from('ai_credit_vouchers')
          .select('id, code, credits, is_redeemed, redeemed_at, created_at')
          .order('created_at', { ascending: false })
          .limit(30),
        db
          .from('curriculum_build_runs')
          .select('id, course_slug, status, chunks_written, lessons_skipped, created_at')
          .order('created_at', { ascending: false })
          .limit(10),
      ]);
      const vouchers = !vouchersListRes?.error && Array.isArray(vouchersListRes.data) ? vouchersListRes.data : [];
      const runs = !runsRes?.error && Array.isArray(runsRes.data) ? runsRes.data : [];
      const fallbackRedeemed = vouchers.filter((v: any) => Boolean(v?.is_redeemed)).length;
      return res.json({
        chunksCount: Number(chunksRes?.count ?? 0),
        jobsCount: Number(jobsRes?.count ?? 0),
        vouchersTotal: typeof vouchersTotalRes?.count === 'number' ? vouchersTotalRes.count : vouchers.length,
        vouchersRedeemed:
          typeof vouchersRedeemedRes?.count === 'number' ? vouchersRedeemedRes.count : fallbackRedeemed,
        buildRuns: runs,
        recentVouchers: vouchers,
      });
    } catch {
      return res.status(500).json({ error: 'تعذر جلب إحصائيات الذكاء الاصطناعي حالياً.' });
    }
  });

  app.post('/api/ai/admin/vouchers', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    const db = admin();
    const count = Math.max(1, Math.min(50, Number(req.body?.count || 1)));
    const credits = Math.max(1, Math.min(5000, Number(req.body?.credits || 100)));
    const prefix = String(req.body?.prefix || 'LMS-AI')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 12) || 'LMS-AI';

    if (!db || typeof db.from !== 'function') {
      return res.status(500).json({ error: 'قاعدة البيانات غير متاحة لإنشاء القسائم.' });
    }

    const rowsToInsert = Array.from({ length: count }, () => ({
      code: `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      credits,
      is_redeemed: false,
    }));

    try {
      const insertRes = db.from('ai_credit_vouchers').insert(rowsToInsert);
      const { data, error } = typeof insertRes?.select === 'function' ? await insertRes.select('*') : await insertRes;
      if (error) {
        return res.status(500).json({ error: 'تعذر إنشاء قسائم الذكاء الاصطناعي.' });
      }
      return res.json({ vouchers: Array.isArray(data) && data.length > 0 ? data : rowsToInsert });
    } catch {
      return res.status(500).json({ error: 'تعذر إنشاء قسائم الذكاء الاصطناعي.' });
    }
  });
}
