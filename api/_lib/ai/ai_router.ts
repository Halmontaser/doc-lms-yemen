import crypto from 'crypto';
import type { TutorPersona } from '../../../src/components/DeepTutor/deeptutor-types';
import type { DeepTutorContextInput } from '../deeptutor_router';
import { AI_GUARDRAILS_POLICY } from './guardrails-policy';
import { checkUserBurstRateLimit } from './guardrails';
import {
  computeCreditsForUsage,
  estimateMaxTurnCredits,
  getCreditBalance,
  redeemCreditVoucher,
  reserveCredits,
  settleCredits,
} from './credits';
import { assembleTutorContext } from './context';
import { appendConversationTurn, loadConversationWindow, syncOfflineMessages } from './history';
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

    return res.json(kind === 'exam' ? { paper: updated } : { draft: updated });
  });

  // ── 6. Jobs, Credits, Vouchers & Offline Sync ──
  app.get('/api/ai/jobs/:id', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const job = await getAiJob(admin(), String(req.user?.id || ''), String(req.params?.id || ''));
    if (!job) return res.status(404).json({ error: 'المهمة غير موجودة.' });
    return res.json({ job });
  });

  app.get('/api/ai/credits', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const bal = await getCreditBalance(admin(), String(req.user?.id || ''));
    return res.json(bal);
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
}
