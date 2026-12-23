import type { CourseLessonContext, ChatMessage, TutorPersona, SelectedUnitContext } from './deeptutor-types';
import { generateTutorResponse } from './deeptutor-ai';
import { supabase } from '../../lib/supabase';
import { toApiUrl } from '../../lib/apiConfig';
import { aiClient } from '../../services/aiClient';

export interface DeepTutorBackendStatus {
  isConnected: boolean;
  serverUrl: string;
  version?: string;
  model?: string;
  authRequired?: boolean;
  error?: string;
}

export interface DeepTutorServerQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  hint: string;
  explanation: string;
  source: 'deeptutor-bank' | 'local';
}

const PERSONA_TO_DEEPTUTOR: Record<TutorPersona, string> = {
  socratic: 'teacher',
  explainer: 'teacher',
  quizmaster: 'teacher',
  simplified: 'peer',
  coach: 'teacher',
};

function sanitizeClientText(raw: string): string {
  return String(raw || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/[^\s]*?(?:\.r2\.dev|supabase\.co\/storage|r2\.cloudflarestorage\.com)[^\s]*/gi, '[مورد تعليمي]')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildDirectWsPrompt(
  query: string,
  courseData?: CourseLessonContext,
  persona: TutorPersona = 'socratic',
  selectedContexts?: SelectedUnitContext[]
): string {
  const pages = (courseData?.content_pages || [])
    .slice(0, 4)
    .map((p, i) => `[صفحة ${p.page_number ?? i + 1}]: ${sanitizeClientText(p.text).slice(0, 500)}`)
    .filter(Boolean)
    .join('\n');

  const unitsText = (selectedContexts || [])
    .slice(0, 5)
    .map((c) => `${c.subject_name}: ${c.unit_name}`)
    .join(' | ');

  return [
    'أنت المعلم الذكي DeepTutor لمنصة LMS Yemen. أجب باللغة العربية بوضوح واعتمد على سياق الدرس التالي.',
    `نمط الشرح: ${persona}`,
    courseData?.subject_name ? `المادة: ${courseData.subject_name}` : '',
    courseData?.unit_name ? `الوحدة: ${courseData.unit_name}` : '',
    courseData?.lesson_name ? `الدرس: ${courseData.lesson_name}` : '',
    unitsText ? `الوحدات المختارة: ${unitsText}` : '',
    pages ? `مقتطفات الدرس:\n${pages}` : '',
    `سؤال الطالب: ${sanitizeClientText(query)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function getAccessToken(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

export class DeepTutorClient {
  private static DEFAULT_SERVER_URL = 'http://localhost:8001';
  private static STORAGE_KEY = 'deeptutor_backend_url';

  public static getServerUrl(): string {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(this.STORAGE_KEY) || this.DEFAULT_SERVER_URL;
    }
    return this.DEFAULT_SERVER_URL;
  }

  public static setServerUrl(url: string): void {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.STORAGE_KEY, cleanUrl);
    }
  }

  public static getWsUrl(): string {
    return `${this.getServerUrl().replace(/^http/, 'ws')}/api/v1/ws`;
  }

  /**
   * Check connection status to DeepTutor backend (default http://localhost:8001)
   */
  public static async checkHealth(): Promise<DeepTutorBackendStatus> {
    const serverUrl = this.getServerUrl();
    try {
      const statusRes = await fetch(`${serverUrl}/api/v1/system/status`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (statusRes.ok) {
        const data = await statusRes.json();
        return {
          isConnected: true,
          serverUrl,
          version: '1.4.12',
          model: data?.llm?.model || undefined,
        };
      }

      if (statusRes.status === 401) {
        return {
          isConnected: false,
          serverUrl,
          authRequired: true,
          error: 'خادم DeepTutor يتطلب مصادقة (401). عطّل auth.enabled في بيئة التطوير أو استخدم الجسر المعتمد.',
        };
      }

      const settingsRes = await fetch(`${serverUrl}/api/v1/settings`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      }).catch(() => null);

      if (settingsRes && settingsRes.ok) {
        const data = await settingsRes.json();
        return { isConnected: true, serverUrl, version: data?.version || '1.4.12' };
      }
    } catch {
      // Fall through to LMS bridge health check
    }

    try {
      const bridgeRes = await fetch(`/api/deeptutor/health?serverUrl=${encodeURIComponent(serverUrl)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (bridgeRes.ok) {
        const data = await bridgeRes.json();
        if (data?.isConnected) {
          return {
            isConnected: true,
            serverUrl: data.serverUrl || serverUrl,
            version: data.version || '1.4.12',
            model: data?.llm?.model,
          };
        }
      }
    } catch {
      // Ignore bridge failure
    }

    return {
      isConnected: false,
      serverUrl,
      error: `سيرفر DeepTutor (${serverUrl}) غير متصل حالياً`,
    };
  }

  /**
   * Execute a chat turn directly over DeepTutor's WebSocket /api/v1/ws protocol.
   */
  public static async queryViaWebSocket(
    prompt: string,
    persona: TutorPersona = 'socratic',
    serverUrl: string = this.getServerUrl(),
    timeoutMs = 25000
  ): Promise<{ text: string; sessionId?: string }> {
    if (typeof WebSocket === 'undefined') {
      throw new Error('WebSocket is not available in this runtime');
    }
    const wsEndpoint = `${serverUrl.replace(/^http/, 'ws')}/api/v1/ws`;

    return new Promise((resolve, reject) => {
      let settled = false;
      let contentText = '';
      let resultText = '';
      let resolvedSessionId: string | undefined;
      const ws = new WebSocket(wsEndpoint);

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { ws.close(); } catch {}
          reject(new Error('انتهت مهلة الاتصال بسيرفر DeepTutor'));
        }
      }, timeoutMs);

      const finish = (err?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { ws.close(); } catch {}
        if (err) reject(err);
        else resolve({ text: (resultText || contentText).trim(), sessionId: resolvedSessionId });
      };

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start_turn',
            content: prompt,
            capability: 'chat',
            language: 'ar',
            persona: PERSONA_TO_DEEPTUTOR[persona] || 'teacher',
            tools: [],
          })
        );
      };

      ws.onmessage = (ev: MessageEvent) => {
        try {
          const msg = JSON.parse(String(ev.data));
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
            finish(new Error(String(msg.content || msg.message || 'خطأ في معالجة المحادثة')));
          } else if (msg.type === 'done' || msg.metadata?.turn_terminal) {
            finish();
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => finish(new Error('تعذر الاتصال بخادم DeepTutor WebSocket'));
      ws.onclose = (ev: CloseEvent) => {
        if (!settled) {
          if (resultText || contentText) finish();
          else finish(new Error(`تم إغلاق اتصال DeepTutor (${ev.code || 1006})`));
        }
      };
    });
  }

  /**
   * Send chat query through the LMS contract bridge (/api/deeptutor/chat) or directly via WebSocket to localhost:8001,
   * falling back to the offline heuristic engine only when both live paths are unavailable.
   */
  public static async queryTutor(
    query: string,
    courseData?: CourseLessonContext,
    persona: TutorPersona = 'socratic',
    sessionId?: string,
    selectedContexts?: SelectedUnitContext[],
    onDelta?: (partialText: string) => void
  ): Promise<Partial<ChatMessage>> {
    const serverUrl = this.getServerUrl();
    const token = await getAccessToken();
    const courseSlug = courseData?.subject_code || selectedContexts?.[0]?.course_slug;
    const lessonCode = courseData?.lesson_code || selectedContexts?.[0]?.lessons?.[0]?.lesson_code;
    const unitCode = courseData?.unit_code || selectedContexts?.[0]?.unit_code;

    // 1. Native TypeScript LocalDeepTutor SSE endpoint (/api/ai/chat)
    if (token) {
      let accumulated = '';
      const sseRes = await aiClient.streamChat(
        {
          query,
          persona,
          conversationId: sessionId && !sessionId.startsWith('lms-') ? sessionId : undefined,
          context: {
            courseSlug,
            subjectCode: courseSlug,
            unitCode,
            lessonId: (courseData as any)?.lesson_id || (courseData as any)?.id,
            lessonCode,
          },
        },
        (delta) => {
          accumulated += delta;
          onDelta?.(accumulated);
        }
      );

      if (sseRes.statusCode === 402) {
        return {
          text: `💳 ${sseRes.error || 'رصيد نقاط الذكاء الاصطناعي غير كافٍ؛ يرجى شحن قسيمة للمتابعة.'}`,
          citations: [],
          suggestions: [],
          concepts: [],
          isUnavailable: true,
          needsVoucher: true,
          sourceMode: 'bridge',
        };
      }

      if (sseRes.statusCode === 403 || sseRes.statusCode === 429 || sseRes.statusCode === 400) {
        return {
          text: sseRes.error || 'تعذر تنفيذ الطلب وفق ضوابط المنصة.',
          citations: [],
          suggestions: [],
          concepts: [],
          isUnavailable: true,
          sourceMode: 'bridge',
        };
      }

      if (sseRes.queuedOffline) {
        return {
          text: '📶 تعذر الاتصال بالخادم حالياً؛ تم حفظ سؤالك محلياً وسيتم إرساله ومزامنته فور عودة الإنترنت.',
          citations: [],
          suggestions: [],
          concepts: [],
          sourceMode: 'offline-fallback',
        };
      }

      if (sseRes.text) {
        return {
          text: sseRes.text,
          citations: sseRes.citations || [],
          suggestions:
            Array.isArray(sseRes.suggestions) && sseRes.suggestions.length > 0
              ? sseRes.suggestions
              : ['اشرح لي مثالاً تطبيقياً', 'اختبر فهمي بسؤال قصير', 'لخّص أهم نقاط الدرس'],
          concepts: [courseData?.subject_name || 'DeepTutor Core', courseData?.lesson_name || 'الدرس'].filter(Boolean),
          creditsCharged: sseRes.creditsCharged,
          conversationId: sseRes.conversationId,
          sourceMode: sseRes.fallbackUsed ? 'offline-fallback' : 'bridge',
        };
      }
    }

    // 2. Legacy contract bridge fallback (/api/deeptutor/chat)
    if (token && (courseData?.lesson_code || courseData?.subject_code || selectedContexts?.length)) {
      try {
        const res = await fetch(toApiUrl('/api/deeptutor/chat'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            query,
            persona,
            sessionId: sessionId || `lms-${courseData?.lesson_code || 'default'}`,
            serverUrl,
            context: {
              courseSlug: courseData?.subject_code || selectedContexts?.[0]?.course_slug,
              subjectCode: courseData?.subject_code || selectedContexts?.[0]?.subject_code,
              subjectName: courseData?.subject_name || selectedContexts?.[0]?.subject_name,
              unitCode: courseData?.unit_code || selectedContexts?.[0]?.unit_code,
              unitName: courseData?.unit_name || selectedContexts?.[0]?.unit_name,
              lessonCode: courseData?.lesson_code || selectedContexts?.[0]?.lessons?.[0]?.lesson_code,
              lessonName: courseData?.lesson_name || selectedContexts?.[0]?.lessons?.[0]?.lesson_name,
              lessonId: (courseData as any)?.lesson_id || (courseData as any)?.id,
              contentPages: courseData?.content_pages?.slice(0, 5).map((p) => ({
                page_number: p.page_number,
                text: sanitizeClientText(p.text),
              })),
              questions: courseData?.questions?.slice(0, 3).map((q) => ({
                question_text: q.question_text,
                question_type: q.question_type,
              })),
            },
            selectedUnits: selectedContexts?.map((c) => ({
              subjectName: c.subject_name,
              unitCode: c.unit_code,
              unitName: c.unit_name,
              lessons: c.lessons.map((l) => ({ lessonName: l.lesson_name, lessonCode: l.lesson_code })),
            })),
          }),
        });

        const json = await res.json().catch(() => null);
        if (res.status === 403 && json?.unavailableReason) {
          return {
            text: `🔒 ${json.unavailableReason}`,
            citations: json.citations || [],
            suggestions: [],
            concepts: [],
            isUnavailable: true,
            sourceMode: 'bridge',
          };
        }

        if (res.ok && json?.status === 'ok' && json.response) {
          return {
            text: json.response,
            citations: json.citations || [],
            suggestions: json.suggestions || ['اشرح لي المزيد', 'سؤال آخر'],
            concepts: json.concepts || ['DeepTutor Core'],
            sourceMode: 'bridge',
          };
        }
      } catch (err) {
        console.warn('LMS DeepTutor bridge failed, trying direct WS:', err);
      }
    }

    // 2. Direct developer WebSocket connection to http://localhost:8001/api/v1/ws
    const status = await this.checkHealth();
    if (status.isConnected) {
      try {
        const prompt = buildDirectWsPrompt(query, courseData, persona, selectedContexts);
        const wsResult = await this.queryViaWebSocket(prompt, persona, status.serverUrl);
        if (wsResult.text) {
          return {
            text: wsResult.text,
            suggestions: ['اشرح لي مثالاً تطبيقياً', 'اختبر فهمي بسؤال'],
            concepts: [courseData?.subject_name || 'DeepTutor Core', courseData?.lesson_name || 'الدرس'].filter(Boolean),
            sourceMode: 'direct-ws',
          };
        }
      } catch (e) {
        console.warn('Direct DeepTutor WS failed, using offline fallback:', e);
      }
    }

    // 3. Offline local fallback when DeepTutor server is unreachable
    const fallback = generateTutorResponse(query, courseData, persona);
    return {
      ...fallback,
      sourceMode: 'offline-fallback',
    };
  }

  /**
   * Fetch generated questions from DeepTutor API (/api/v1/questions)
   */
  public static async fetchServerQuestions(courseData?: CourseLessonContext): Promise<DeepTutorServerQuestion[] | null> {
    const serverUrl = this.getServerUrl();
    const qs = new URLSearchParams({ limit: '10' });
    if (courseData?.subject_code) qs.set('book_id', courseData.subject_code);
    if (courseData?.lesson_code) qs.set('module_id', courseData.lesson_code);

    const mapRows = (rawQuestions: any[]): DeepTutorServerQuestion[] =>
      rawQuestions
        .filter((q) => q && (q.question || q.question_text))
        .map((q, idx) => {
          const opts: string[] = Array.isArray(q.options) && q.options.length > 0
            ? q.options.map((o: any) => String(o))
            : [String(q.expected_answer || 'إجابة صحيحة'), 'خيار بديل', 'غير ذلك'];
          const answerStr = String(q.expected_answer || q.correct_answer || '');
          let correctIndex = typeof q.correct_index === 'number' ? q.correct_index : opts.findIndex((o) => o === answerStr);
          if (correctIndex < 0) correctIndex = 0;
          return {
            id: String(q.id || `dt-q-${idx}`),
            question: String(q.question || q.question_text),
            options: opts,
            correctIndex,
            hint: String(q.hint || 'راجع المفاهيم الرئيسية في هذا الدرس.'),
            explanation: String(q.explanation || `الإجابة المعتمدة: ${answerStr || opts[correctIndex]}`),
            source: 'deeptutor-bank' as const,
          };
        });

    try {
      const res = await fetch(`${serverUrl}/api/v1/questions?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.questions) && json.questions.length > 0) {
          return mapRows(json.questions);
        }
      }
    } catch (err) {
      console.warn('Could not fetch direct DeepTutor questions:', err);
    }

    const token = await getAccessToken();
    if (token) {
      try {
        const res = await fetch(`/api/deeptutor/questions?${qs.toString()}&serverUrl=${encodeURIComponent(serverUrl)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.questions) && json.questions.length > 0) {
            return mapRows(json.questions);
          }
        }
      } catch {
        // ignore
      }
    }

    return null;
  }

  /**
   * Fetch Mastery Path progress map from DeepTutor (/api/v1/learning/progress/{book_id}/map)
   */
  public static async fetchMasteryMap(bookId: string): Promise<any | null> {
    if (!bookId) return null;
    const serverUrl = this.getServerUrl();
    try {
      const res = await fetch(`${serverUrl}/api/v1/learning/progress/${encodeURIComponent(bookId)}/map`);
      if (res.ok) return await res.json();
    } catch {
      // ignore
    }
    return null;
  }
}
