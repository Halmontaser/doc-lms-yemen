import crypto from 'crypto';
import type { TutorPersona } from '../../../src/components/DeepTutor/deeptutor-types';
import type { DeepTutorContextInput } from '../deeptutor_router';
import { AI_GUARDRAILS_POLICY } from './guardrails-policy';
import {
  checkUserBurstRateLimit,
  scrubOutputTelemetry,
  shouldRunSelectiveCoVe,
  verifyQuranQuotesAgainstContext,
  verifyWithCoVe,
} from './guardrails';
import {
  computeCreditsForUsage,
  ensureStarterCredits,
  estimateMaxTurnCredits,
  previewCreditVoucher,
  redeemCreditVoucher,
  reserveCredits,
  settleCredits,
} from './credits';
import { assembleTutorContext, loadLearnerProfile } from './context';
import { resolveK12Course } from '../../../src/lib/k12CourseResolver';
import { buildAdaptiveSuggestions } from './prompt-adapter';
import { executeChatWithFailover } from './provider-adapter';
import {
  appendConversationTurn,
  getConversationMessages,
  listUserConversations,
  loadConversationWindow,
  syncOfflineMessages,
} from './history';
import { artifactCacheKey, buildArtifactScopeKey, getCachedArtifact, setCachedArtifact } from './cache';
import { createServiceAccount, listServiceAccounts, setProviderKey, buyCredits, sellCredits, buyPoints, sellPoints, listLedger } from './service-credits';
import { listPackages, savePackage, listProviders, saveProviderSettings, createOrder, listPaymentOrders, confirmManualOrder, handleProviderWebhook } from '../payments';
import { runChatSkillStream } from './skills/chat';
import { runMasteryGradeSkill, runMasteryNextSkill, runMasteryPlanSkill } from './skills/mastery';
import { runLessonPlanSkill } from './skills/lesson_plan';
import { runExamSkill } from './skills/exam';
import { runClassroomSkill } from './skills/classroom';
import { runClassMgmtSkill } from './skills/class_mgmt';
import { runPresentationSkill } from './skills/presentation';
import { runAssessmentSkill } from './skills/assessment';
import { runSummarizeSkill } from './skills/summarize';
import { runParentSkill } from './skills/parent';
import { runMindmapSkill } from './skills/mindmap';
import { runI3rabSkill, runTashkeelSkill, runSimplifySkill } from './skills/arabic';
import { runSolveSkill } from './skills/study';
import { runRubricSkill, runFlashcardsSkill, runWorksheetSkill } from './skills/teacher-extra';
import { runPracticeQuestionsSkill } from './skills/practice';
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

    const [history, learnerProfile] = await Promise.all([
      loadConversationWindow(admin(), userId, body.conversationId, 8),
      loadLearnerProfile(admin(), userId, ctxInput.courseSlug),
    ]);
    const resolvedCourse = resolveK12Course({
      courseSlug: ctxInput.courseSlug || ctxInput.subjectCode,
      subject: ctxRes.lessonContext.subjectName,
      title: ctxRes.lessonContext.lessonName,
      profileGrade: learnerProfile.profileGrade,
    });
    const bktHint = learnerProfile.bktSummary;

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
        course: resolvedCourse,
        courseSlug: ctxInput.courseSlug,
        learner: learnerProfile,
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

      // Deterministic zero-latency Quran quote check + selective CoVe for strict Islamic/Quran accuracy
      let coveGrounded = true;
      if (resolvedCourse.subjectDomain === 'islamic_quran' && fullText.length > 10) {
        const deterministicCheck = verifyQuranQuotesAgainstContext(fullText, ctxRes.chunks);
        if (!deterministicCheck.grounded) {
          coveGrounded = false;
        }
        if (
          coveGrounded &&
          !fallbackUsed &&
          usedModel !== 'demo-grounded-v1' &&
          shouldRunSelectiveCoVe(resolvedCourse.subjectDomain, ctxRes.chunks.length) &&
          fullText.length > 20
        ) {
          const coveRes = await verifyWithCoVe(fullText, ctxRes.chunks, async (draft, fenced) => {
            const check = await executeChatWithFailover({
              task: 'cove_verify',
              jsonMode: true,
              messages: [
                {
                  role: 'system',
                  content:
                    'تحقق من تطابق أي آيات قرآنية أو أحاديث في المسودة مع السياق فقط. أرجع JSON: {"grounded": true|false, "correctedText": "..."}',
                },
                { role: 'user', content: `${fenced}\n\nالمسودة:\n${draft}` },
              ],
              fetchImpl: options.fetchImpl,
              env: options.env,
            });
            try {
              const m = check.text.match(/\{[\s\S]*\}/);
              const parsed = m ? JSON.parse(m[0]) : { grounded: true };
              return { grounded: Boolean(parsed.grounded), correctedText: parsed.correctedText };
            } catch {
              return { grounded: true };
            }
          });
          coveGrounded = coveRes.grounded;
        }
        if (!coveGrounded) {
          const note = '\n\n> ⚠️ تنبيه منهجي: يُرجى التحقق من نص الآية أو الحديث مباشرة من صفحة الدرس في الكتاب المدرسي.';
          fullText += note;
          res.write(`data: ${JSON.stringify({ delta: note })}\n\n`);
        }
      }

      fullText = scrubOutputTelemetry(fullText);

      const suggestions = buildAdaptiveSuggestions(resolvedCourse, persona, learnerProfile);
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
          unitCode: ctxInput.unitCode || null,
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
          suggestions,
          k12: {
            grade: resolvedCourse.grade,
            stageBand: resolvedCourse.stageBand,
            subjectDomain: resolvedCourse.subjectDomain,
            track: resolvedCourse.track,
          },
          coveGrounded,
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
      const [ctxRes, learnerProfile] = await Promise.all([
        assembleTutorContext(admin(), req.user, courseSlug, body.context || { courseSlug }, {
          embedFn: options.embedFn,
          nowMs: nowFn(),
        }),
        loadLearnerProfile(admin(), userId, courseSlug),
      ]);
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const resolvedCourse = resolveK12Course({
        courseSlug,
        subject: ctxRes.lessonContext.subjectName,
        title: ctxRes.lessonContext.lessonName,
        profileGrade: learnerProfile.profileGrade,
      });
      const nextOut = await runMasteryNextSkill(admin(), userId, courseSlug, ctxRes.chunks, {
        course: resolvedCourse,
        learner: learnerProfile,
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
      const resolvedCourse = resolveK12Course({
        courseSlug: body.courseSlug || body.subject,
        subject: body.subject,
        title: body.lessonName,
        explicitGrade: body.grade,
      });
      const out = await runLessonPlanSkill({
        lessonName: String(body.lessonName || 'درس منهجي'),
        subject: String(body.subject || resolvedCourse.canonicalArabicSubject || 'عام'),
        grade: String(body.grade || resolvedCourse.grade || '10'),
        courseSlug: body.courseSlug,
        course: resolvedCourse,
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
      const resolvedCourse = resolveK12Course({
        courseSlug,
        subject: ctxRes.lessonContext.subjectName,
        title,
      });
      const out = await runExamSkill(admin(), userId, {
        courseSlug,
        unitCode: body.unitCode,
        lessonCode: body.lessonCode,
        lessonId: body.lessonId,
        title,
        numQuestions: Number(body.numQuestions || 5),
        difficulty: body.difficulty,
        course: resolvedCourse,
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
      const resolvedCourse = resolveK12Course({
        courseSlug,
        subject: ctxRes.lessonContext.subjectName,
        title,
      });
      const out = await runClassroomSkill(admin(), userId, {
        courseSlug,
        lessonCode: body.lessonCode,
        title,
        course: resolvedCourse,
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
      const [chunksRes, jobsRes, vouchersTotalRes, vouchersRedeemedRes, vouchersListRes, runsRes, feedbackRes] =
        await Promise.all([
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
          db
            .from('system_config_audit_log')
            .select('action')
            .eq('config_key', 'ai_student_feedback')
            .order('created_at', { ascending: false })
            .limit(300),
        ]);
      const vouchers = !vouchersListRes?.error && Array.isArray(vouchersListRes.data) ? vouchersListRes.data : [];
      const runs = !runsRes?.error && Array.isArray(runsRes.data) ? runsRes.data : [];
      const fallbackRedeemed = vouchers.filter((v: any) => Boolean(v?.is_redeemed)).length;
      const fbRows = !feedbackRes?.error && Array.isArray(feedbackRes.data) ? feedbackRes.data : [];
      const feedbackSummary = {
        total: fbRows.length,
        helpful: fbRows.filter((r: any) => r?.action === 'helpful').length,
        too_hard: fbRows.filter((r: any) => r?.action === 'too_hard').length,
        too_easy: fbRows.filter((r: any) => r?.action === 'too_easy').length,
        inaccurate: fbRows.filter((r: any) => r?.action === 'inaccurate').length,
      };
      return res.json({
        chunksCount: Number(chunksRes?.count ?? 0),
        jobsCount: Number(jobsRes?.count ?? 0),
        vouchersTotal: typeof vouchersTotalRes?.count === 'number' ? vouchersTotalRes.count : vouchers.length,
        vouchersRedeemed:
          typeof vouchersRedeemedRes?.count === 'number' ? vouchersRedeemedRes.count : fallbackRedeemed,
        buildRuns: runs,
        recentVouchers: vouchers,
        feedbackSummary,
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

  app.post('/api/ai/feedback', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const fbRate = checkUserBurstRateLimit(`feedback:${userId}`, 15, 60_000, burstStore, nowFn());
    if (!fbRate.allowed) {
      return res.status(429).json({ error: 'تم إرسال تقييمات كثيرة؛ انتظر دقيقة واحدة.', retryAfterSeconds: fbRate.retryAfterSeconds });
    }

    const body = req.body || {};
    const rating = String(body.rating || '').trim();
    const VALID_RATINGS = new Set(['helpful', 'too_hard', 'too_easy', 'inaccurate']);
    if (!VALID_RATINGS.has(rating)) {
      return res.status(400).json({ error: 'قيمة التقييم غير صالحة.' });
    }
    const courseSlug = body.courseSlug ? String(body.courseSlug).trim().slice(0, 64) : null;
    const conversationId = body.conversationId ? String(body.conversationId).trim().slice(0, 80) : null;
    const note = body.note ? String(body.note).trim().slice(0, 400) : null;
    const recalibrate = Boolean(body.recalibrate);
    const resolved = courseSlug ? resolveK12Course({ courseSlug }) : null;

    let newDifficulty: string | null = null;
    if (recalibrate && (rating === 'too_hard' || rating === 'too_easy')) {
      newDifficulty = rating === 'too_hard' ? 'beginner' : 'advanced';
    }

    try {
      const db = admin();
      if (db && typeof db.from === 'function') {
        await db.from('system_config_audit_log').insert({
          config_key: 'ai_student_feedback',
          action: rating,
          target_user_id: userId || null,
          actor_id: userId || null,
          metadata: {
            courseSlug,
            grade: resolved?.grade ?? null,
            subjectDomain: resolved?.subjectDomain ?? null,
            conversationId,
            note,
            newDifficulty,
          },
        });

        if (newDifficulty && userId) {
          await db.from('user_learning_preferences').upsert(
            {
              user_id: userId,
              difficulty_level: newDifficulty,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          );
        }
      }
    } catch {
      // Telemetry/recalibration write failure must never interrupt learner flow
    }

    return res.json({ ok: true, rating, courseSlug, grade: resolved?.grade ?? null, newDifficulty });
  });

  const resolveAudience = async (req: any, ctxRes: any) => {
    const [learnerProfile] = await Promise.all([
      loadLearnerProfile(admin(), String(req.user?.id || ''), String(req.body?.context?.courseSlug || '')).catch(() => null),
    ]);
    const resolvedCourse = resolveK12Course({
      courseSlug: req.body?.context?.courseSlug,
      subject: ctxRes.lessonContext?.subjectName,
      title: ctxRes.lessonContext?.lessonName,
      profileGrade: learnerProfile?.profileGrade,
    });
    return { learnerProfile, resolvedCourse };
  };

  // ── Presentation (teacher assistant) ──
  app.post('/api/ai/presentation', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const cacheKey = artifactCacheKey('presentation', { ...(body.context || {}), topic: body.topic || body.context?.lessonName });
    const cached = await getCachedArtifact(admin(), cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      return res.json({ ...cached, cached: true });
    }
    const reserve = await reserveCredits(admin(), userId, requestId, 2, { skill: 'presentation', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const topic = String(body.topic || body.query || body.context?.lessonName || '').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, topic, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runPresentationSkill({ topic, slides: body.slides, chunks: ctxRes.chunks, course: resolvedCourse, fetchImpl: options.fetchImpl, env: options.env });
      if (!out.fallbackUsed) {
        await setCachedArtifact(admin(), cacheKey, out, { task: 'presentation', scopeKey: buildArtifactScopeKey({ ...(body.context || {}), topic: body.topic || body.context?.lessonName }), model: out.model });
      }
      res.setHeader('X-Cache', 'MISS');

      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 2, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── Open-answer assessment (teacher assistant) ──
  app.post('/api/ai/assessment', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'assessment', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const question = String(body.question || '').trim();
      const answer = String(body.answer || '').trim();
      if (!question || !answer) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: 'missing_inputs' });
        return res.status(400).json({ error: 'نص السؤال وإجابة الطالب مطلوبان.' });
      }
      const ctxRes = await assembleTutorContext(admin(), req.user, question, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runAssessmentSkill({ question, answer, rubric: body.rubric, chunks: ctxRes.chunks, course: resolvedCourse, fetchImpl: options.fetchImpl, env: options.env });
      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── Summarize (all roles) ──
  app.post('/api/ai/summarize', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const cacheKey = artifactCacheKey('summary', body.context || {});
    const cached = await getCachedArtifact(admin(), cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      return res.json({ ...cached, cached: true });
    }
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'summarize', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const topic = String(body.topic || body.query || body.context?.lessonName || '').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, topic, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { learnerProfile, resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runSummarizeSkill({ topic, length: body.length, chunks: ctxRes.chunks, course: resolvedCourse, learner: learnerProfile, fetchImpl: options.fetchImpl, env: options.env });
      if (!out.fallbackUsed) {
        await setCachedArtifact(admin(), cacheKey, out, { task: 'summary', scopeKey: buildArtifactScopeKey(body.context || {}), model: out.model });
      }
      res.setHeader('X-Cache', 'MISS');

      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── Mindmap (all roles) ──
  app.post('/api/ai/mindmap', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const cacheKey = artifactCacheKey('mindmap', body.context || {});
    const cached = await getCachedArtifact(admin(), cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      return res.json({ ...cached, cached: true });
    }
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'mindmap', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const topic = String(body.topic || body.query || body.context?.lessonName || '').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, topic, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { learnerProfile, resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runMindmapSkill({ topic, chunks: ctxRes.chunks, course: resolvedCourse, learner: learnerProfile, fetchImpl: options.fetchImpl, env: options.env });
      if (!out.fallbackUsed) {
        await setCachedArtifact(admin(), cacheKey, out, { task: 'mindmap', scopeKey: buildArtifactScopeKey(body.context || {}), model: out.model });
      }
      res.setHeader('X-Cache', 'MISS');

      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── Step-by-step solve (all roles) ──
  app.post('/api/ai/solve', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'solve', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const problem = String(body.problem || body.query || '').trim();
      if (!problem) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: 'missing_inputs' });
        return res.status(400).json({ error: 'نص المسألة مطلوب.' });
      }
      const ctxRes = await assembleTutorContext(admin(), req.user, problem, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { learnerProfile, resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runSolveSkill({ problem, chunks: ctxRes.chunks, course: resolvedCourse, learner: learnerProfile, fetchImpl: options.fetchImpl, env: options.env });
      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── Simplify by grade (all roles) ──
  app.post('/api/ai/simplify', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'simplify', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const topic = String(body.topic || body.query || body.context?.lessonName || '').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, topic, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { learnerProfile, resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runSimplifySkill({ topic, grade: body.grade, chunks: ctxRes.chunks, course: resolvedCourse, learner: learnerProfile, fetchImpl: options.fetchImpl, env: options.env });
      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── I'rab (all roles) ──
  app.post('/api/ai/arabic/i3rab', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'i3rab', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const sentence = String(body.sentence || body.query || '').trim();
      if (!sentence) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: 'missing_inputs' });
        return res.status(400).json({ error: 'نص الجملة المطلوب إعرابها مطلوب.' });
      }
      const ctxRes = await assembleTutorContext(admin(), req.user, sentence, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { learnerProfile, resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runI3rabSkill({ sentence, chunks: ctxRes.chunks, course: resolvedCourse, learner: learnerProfile, fetchImpl: options.fetchImpl, env: options.env });
      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── Tashkeel (all roles, no curriculum context needed) ──
  app.post('/api/ai/arabic/tashkeel', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'tashkeel', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const text = String(body.text || '').trim();
      if (!text) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: 'missing_inputs' });
        return res.status(400).json({ error: 'النص المراد تشكيله مطلوب.' });
      }
      const out = await runTashkeelSkill({ text, fetchImpl: options.fetchImpl, env: options.env });
      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── Parent assistant (parent + teacher + admin) ──
  app.post('/api/ai/parent/ask', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await resolveUserRole(admin(), req.user);
    if (!['parent', 'teacher', 'school_admin', 'super_admin', 'admin'].includes(role)) {
      return res.status(403).json({ error: 'هذه الميزة متاحة لولي الأمر والمعلمين فقط.', code: 'OVERSEER_ROLE_REQUIRED' });
    }
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'parent', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const question = String(body.question || '').trim();
      if (!question) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: 'missing_inputs' });
        return res.status(400).json({ error: 'سؤال ولي الأمر مطلوب.' });
      }
      const out = await runParentSkill({ childName: body.childName, grade: body.grade, question, signals: body.signals, fetchImpl: options.fetchImpl, env: options.env });
      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── Rubric / Flashcards / Worksheet (teacher assistant) ──
  app.post('/api/ai/teacher/rubric', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'rubric', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const question = String(body.question || '').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, question, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runRubricSkill({ question, chunks: ctxRes.chunks, course: resolvedCourse, fetchImpl: options.fetchImpl, env: options.env });
      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  app.post('/api/ai/teacher/flashcards', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const cacheKey = artifactCacheKey('flashcards', { ...(body.context || {}), topic: body.topic || body.context?.lessonName });
    const cached = await getCachedArtifact(admin(), cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      return res.json({ ...cached, cached: true });
    }
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'flashcards', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const topic = String(body.topic || body.context?.lessonName || '').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, topic, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runFlashcardsSkill({ count: body.count, chunks: ctxRes.chunks, course: resolvedCourse, fetchImpl: options.fetchImpl, env: options.env });
      if (!out.fallbackUsed) {
        await setCachedArtifact(admin(), cacheKey, out, { task: 'flashcards', scopeKey: buildArtifactScopeKey({ ...(body.context || {}), topic: body.topic || body.context?.lessonName }), model: out.model });
      }
      res.setHeader('X-Cache', 'MISS');

      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  app.post('/api/ai/teacher/worksheet', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const role = await enforceTeacherRole(req, res);
    if (!role) return;
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const requestId = String(body.requestId || crypto.randomUUID());
    const cacheKey = artifactCacheKey('worksheet', { ...(body.context || {}), topic: body.title || body.context?.lessonName });
    const cached = await getCachedArtifact(admin(), cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      return res.json({ ...cached, cached: true });
    }
    const reserve = await reserveCredits(admin(), userId, requestId, 3, { skill: 'worksheet', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const title = String(body.title || body.context?.lessonName || 'الدرس الحالي').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, title, body.context || {}, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runWorksheetSkill({ title, chunks: ctxRes.chunks, course: resolvedCourse, fetchImpl: options.fetchImpl, env: options.env });
      if (!out.fallbackUsed) {
        await setCachedArtifact(admin(), cacheKey, out, { task: 'worksheet', scopeKey: buildArtifactScopeKey({ ...(body.context || {}), topic: body.title || body.context?.lessonName }), model: out.model });
      }
      res.setHeader('X-Cache', 'MISS');

      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 3, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر إكمال الطلب حالياً.' });
    }
  });

  // ── AI-generated practice questions (fallback when the question bank has none) ──
  app.post('/api/ai/practice/generate', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const courseSlug = String(body.courseSlug || body.context?.courseSlug || '').trim();
    if (!courseSlug) return res.status(400).json({ error: 'رمز المقرر (courseSlug) مطلوب.' });
    const requestId = String(body.requestId || crypto.randomUUID());
    const cacheKey = artifactCacheKey('practice', { ...(body.context || {}), courseSlug });
    const cached = await getCachedArtifact(admin(), cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      return res.json({ ...cached, cached: true });
    }
    const reserve = await reserveCredits(admin(), userId, requestId, 1, { skill: 'practice', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const topic = String(body.topic || body.lessonName || body.context?.lessonName || '').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, topic, body.context || { courseSlug }, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { learnerProfile, resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runPracticeQuestionsSkill({
        topic: topic || ctxRes.lessonContext.lessonName,
        count: Number(body.count) || 5,
        chunks: ctxRes.chunks,
        course: resolvedCourse,
        learner: learnerProfile,
        fetchImpl: options.fetchImpl,
        env: options.env,
      });
      if (!out.fallbackUsed) {
        await setCachedArtifact(admin(), cacheKey, out, { task: 'practice', scopeKey: buildArtifactScopeKey({ ...(body.context || {}), courseSlug }), model: out.model });
      }
      res.setHeader('X-Cache', 'MISS');

      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 1, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر توليد أسئلة التدريب حالياً.' });
    }
  });

  // ── AI-generated mastery study plan (4 stages + gate questions) ──
  app.post('/api/ai/mastery/plan', authenticateUser, ...featureMiddlewares, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    const body = req.body || {};
    const courseSlug = String(body.courseSlug || body.context?.courseSlug || '').trim();
    if (!courseSlug) return res.status(400).json({ error: 'رمز المقرر (courseSlug) مطلوب.' });
    const requestId = String(body.requestId || crypto.randomUUID());
    const cacheKey = artifactCacheKey('mastery', { ...(body.context || {}), courseSlug });
    const cached = await getCachedArtifact(admin(), cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      return res.json({ ...cached, cached: true });
    }
    const reserve = await reserveCredits(admin(), userId, requestId, 2, { skill: 'mastery', daily_cap: AI_GUARDRAILS_POLICY.perUserDailyCreditCap });
    if (!reserve.ok) return res.status(reserve.status).json({ error: reserve.error, code: reserve.errorCode, balance: reserve.balance ?? 0 });
    try {
      const topic = String(body.topic || body.lessonName || body.context?.lessonName || '').trim();
      const ctxRes = await assembleTutorContext(admin(), req.user, topic, body.context || { courseSlug }, { embedFn: options.embedFn, nowMs: nowFn() });
      if (!ctxRes.allowed) {
        await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: ctxRes.code });
        return res.status(403).json({ error: ctxRes.reason, code: ctxRes.code });
      }
      const { learnerProfile, resolvedCourse } = await resolveAudience(req, ctxRes);
      const out = await runMasteryPlanSkill({
        topic: topic || ctxRes.lessonContext.lessonName,
        chunks: ctxRes.chunks,
        course: resolvedCourse,
        learner: learnerProfile,
        fetchImpl: options.fetchImpl,
        env: options.env,
      });
      if (!out.fallbackUsed) {
        await setCachedArtifact(admin(), cacheKey, out, { task: 'mastery', scopeKey: buildArtifactScopeKey({ ...(body.context || {}), courseSlug }), model: out.model });
      }
      res.setHeader('X-Cache', 'MISS');

      await settleCredits(admin(), userId, requestId, out.fallbackUsed ? 0 : 2, out.fallbackUsed ? 'refunded' : 'settled', { model: out.model });
      return res.json(out);
    } catch (err: any) {
      await settleCredits(admin(), userId, requestId, 0, 'refunded', { reason: err?.message || 'skill_error' });
      return res.status(502).json({ error: 'تعذر توليد خطة الإتقان حالياً.' });
    }
  });

  // ── Public CDN-cached read endpoints (low-latency, no LLM, no credits) ──
  // Serves a pre-warmed artifact for a lessonId. Content is user-agnostic and
  // curriculum-scoped, so it is safe to cache publicly at the Vercel edge.
  const ARTIFACT_KINDS = new Set(['summary', 'mindmap', 'mastery', 'practice']);
  app.get('/api/ai/artifact/:kind', async (req: any, res: any) => {
    const kind = String(req.params.kind || '').trim();
    const lessonId = String(req.query.lessonId || req.query.lesson_id || '').trim();
    if (!ARTIFACT_KINDS.has(kind)) return res.status(400).json({ error: 'نوع غير صالح.', code: 'INVALID_KIND' });
    if (!lessonId) return res.status(400).json({ error: 'lessonId مطلوب.', code: 'MISSING_LESSON_ID' });
    const cacheKey = artifactCacheKey(kind, { lessonId });
    const cached = await getCachedArtifact(admin(), cacheKey);
    if (!cached) return res.status(404).json({ cached: false, kind, lessonId });
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
    return res.json({ ...cached, cached: true });
  });

  // ── 8. AI Credit Services Accounts (super admin) — secure buy/sell (credits & points) ──
  app.get('/api/ai/service-accounts', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    try { return res.json(await listServiceAccounts(admin())); } catch (e: any) { return res.status(502).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/ai/service-accounts', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    try {
      const name = String(req.body?.name || '').trim();
      if (!name) throw new Error('NAME_REQUIRED');
      const account = await createServiceAccount(admin(), { name, provider: req.body?.provider === 'openai' ? 'openai' : 'deepseek' });
      return res.json(account);
    } catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/ai/service-accounts/:id/provider-key', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    try {
      const apiKey = String(req.body?.apiKey || '').trim();
      if (!apiKey) throw new Error('API_KEY_REQUIRED');
      const out = await setProviderKey(admin(), { serviceAccountId: String(req.params.id), provider: req.body?.provider === 'openai' ? 'openai' : 'deepseek', apiKey });
      return res.json(out); // returns only the hint, never the key
    } catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/ai/service-accounts/:id/buy', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    try {
      const out = await buyCredits(admin(), { serviceAccountId: String(req.params.id), credits: Number(req.body?.credits || 0), amountUsdMicros: Number(req.body?.amountUsdMicros || 0), provider: req.body?.provider });
      return res.json(out);
    } catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/ai/service-accounts/:id/sell', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    try {
      const out = await sellCredits(admin(), { serviceAccountId: String(req.params.id), userId: String(req.body?.userId || '').trim(), credits: Number(req.body?.credits || 0), amountUsdMicros: Number(req.body?.amountUsdMicros || 0) });
      return res.json(out);
    } catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/ai/service-accounts/:id/buy-points', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    try {
      const out = await buyPoints(admin(), { serviceAccountId: String(req.params.id), points: Number(req.body?.points || 0), amountUsdMicros: Number(req.body?.amountUsdMicros || 0) });
      return res.json(out);
    } catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/ai/service-accounts/:id/sell-points', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    try {
      const out = await sellPoints(admin(), { serviceAccountId: String(req.params.id), userId: String(req.body?.userId || '').trim(), points: Number(req.body?.points || 0), amountUsdMicros: Number(req.body?.amountUsdMicros || 0) });
      return res.json(out);
    } catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.get('/api/ai/service-accounts/:id/ledger', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res);
    if (!role) return;
    try { return res.json(await listLedger(admin(), String(req.params.id))); } catch (e: any) { return res.status(502).json({ error: e?.message || 'failed' }); }
  });

  // ── 9. Payments (sell AI credits / points in Yemen — Cash Plus / Hasad / manual) ──
  app.get('/api/payments/packages', async (req: any, res: any) => {
    try { return res.json(await listPackages(admin())); } catch (e: any) { return res.status(502).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/payments/packages', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res); if (!role) return;
    try {
      const out = await savePackage(admin(), {
        id: req.body?.id || undefined,
        kind: req.body?.kind === 'point' ? 'point' : 'credit',
        name: String(req.body?.name || '').trim(),
        amount: Number(req.body?.amount || 0),
        priceUsdMicros: Number(req.body?.priceUsdMicros || 0),
        currency: req.body?.currency || 'YER',
        isActive: req.body?.isActive !== false,
        sortOrder: Number(req.body?.sortOrder || 0),
      });
      return res.json(out);
    } catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.get('/api/payments/orders', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res); if (!role) return;
    try { return res.json(await listPaymentOrders(admin(), req.query.status || undefined)); }
    catch (e: any) { return res.status(502).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/payments/orders', authenticateUser, async (req: any, res: any) => {
    const userId = String(req.user?.id || '');
    if (!userId) return res.status(401).json({ error: 'UNAUTHORIZED' });
    try { return res.json(await createOrder(admin(), { userId, packageId: String(req.body?.packageId || '') })); }
    catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/payments/webhook/:provider', async (req: any, res: any) => {
    try {
      const out = await handleProviderWebhook(admin(), {
        providerCode: String(req.params.provider),
        orderId: String(req.body?.orderId || ''),
        status: String(req.body?.status || ''),
        signature: String(req.get('x-payment-signature') || ''),
      });
      return res.json(out);
    } catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.get('/api/payments/providers', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res); if (!role) return;
    try { return res.json(await listProviders(admin())); } catch (e: any) { return res.status(502).json({ error: e?.message || 'failed' }); }
  });

  app.put('/api/payments/providers', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res); if (!role) return;
    try { return res.json(await saveProviderSettings(admin(), { code: String(req.body?.code || ''), name: req.body?.name, enabled: Boolean(req.body?.enabled), isSandbox: Boolean(req.body?.isSandbox), secret: req.body?.secret || undefined })); }
    catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });

  app.post('/api/payments/orders/:id/confirm', authenticateUser, async (req: any, res: any) => {
    const role = await enforceSuperAdminRole(req, res); if (!role) return;
    try { return res.json(await confirmManualOrder(admin(), String(req.params.id))); }
    catch (e: any) { return res.status(400).json({ error: e?.message || 'failed' }); }
  });
}
