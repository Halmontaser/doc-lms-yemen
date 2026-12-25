import { toApiUrl } from '../lib/apiConfig';
import { supabase } from '../lib/supabase';
import { studentTrackingAgent } from '../features/student-tracking';

const OFFLINE_QUEUE_KEY = 'lms_ai_offline_queue_v1';
const IDB_NAME = 'lms-ai-db';
const IDB_STORE = 'offline_turns';

export interface AiStorageAdapter {
  get(key: string): string | null;
  set(key: string, val: string): void;
}

export interface AiClientOptions {
  fetchImpl?: typeof fetch;
  getAccessToken?: () => Promise<string | null>;
  storage?: AiStorageAdapter;
  onTrack?: (payload: {
    courseSlug?: string;
    unitCode?: string;
    lessonCode?: string;
    activityId: string;
    metadata?: Record<string, any>;
  }) => void;
}

export interface AiStreamChatInput {
  query: string;
  persona?: 'socratic' | 'explainer' | 'quizmaster' | 'simplified' | 'coach';
  conversationId?: string | null;
  requestId?: string;
  context?: {
    courseSlug?: string;
    subjectCode?: string;
    unitCode?: string;
    lessonId?: string;
    lessonCode?: string;
    sourceVersion?: string | number;
  };
}

export interface AiStreamChatResult {
  text: string;
  requestId: string;
  conversationId?: string;
  citations: Array<{ sourceType: string; label: string; pageNumber?: number }>;
  suggestions?: string[];
  k12?: { grade: number; stageBand: string; subjectDomain: string; track?: string };
  creditsCharged: number;
  fallbackUsed?: boolean;
  queuedOffline?: boolean;
  statusCode?: number;
  error?: string;
}

export interface OfflineAiQueueItem {
  clientMsgId: string;
  courseSlug?: string;
  lessonCode?: string;
  persona?: string;
  userMessage: string;
  assistantMessage?: string;
  createdAt: number;
}

function defaultStorage(): AiStorageAdapter {
  return {
    get: (k) => {
      try {
        return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null;
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(k, v);
      } catch {}
    },
  };
}

async function defaultGetAccessToken(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

function clearIndexedDbQueue(): void {
  if (typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onsuccess = () => {
      try {
        const db = req.result;
        if (db.objectStoreNames.contains(IDB_STORE)) {
          db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).clear();
        }
      } catch {}
    };
  } catch {}
}

function mirrorToIndexedDb(item: OfflineAiQueueItem): void {
  if (typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'clientMsgId' });
      }
    };
    req.onsuccess = () => {
      try {
        const tx = req.result.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(item);
      } catch {}
    };
  } catch {}
}

function makeRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createAiClient(options: AiClientOptions = {}) {
  const fetchFn = options.fetchImpl || fetch;
  const getToken = options.getAccessToken || defaultGetAccessToken;
  const storage = options.storage || defaultStorage();

  const getOfflineQueue = (): OfflineAiQueueItem[] => {
    try {
      const raw = storage.get(OFFLINE_QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const saveOfflineQueue = (items: OfflineAiQueueItem[]) => {
    storage.set(OFFLINE_QUEUE_KEY, JSON.stringify(items.slice(-50)));
  };

  const emitTelemetry = (input: AiStreamChatInput, extra: Record<string, any>) => {
    const payload = {
      activityId: `deeptutor:${input.context?.courseSlug || 'general'}:${input.context?.lessonCode || 'chat'}`,
      courseSlug: input.context?.courseSlug,
      unitCode: input.context?.unitCode,
      lessonCode: input.context?.lessonCode,
      metadata: extra,
    };
    if (options.onTrack) {
      options.onTrack(payload);
      return;
    }
    if (typeof window !== 'undefined') {
      studentTrackingAgent
        .recordXApiActivity({
          verb: 'interacted',
          activityId: payload.activityId,
          activityType: 'deeptutor',
          courseSlug: payload.courseSlug,
          unitCode: payload.unitCode,
          lessonCode: payload.lessonCode,
          metadata: payload.metadata,
        })
        .catch(() => {});
    }
  };

  async function authedJson<T = any>(path: string, method: 'GET' | 'POST' | 'PUT', body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
    const token = await getToken();
    const res = await fetchFn(toApiUrl(path), {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: res.ok, status: res.status, data };
  }

  /** Read a pre-warmed artifact from the public CDN-cached GET endpoint (no auth, no LLM, no credits). */
  async function fetchCachedArtifact(kind: string, lessonId?: string): Promise<any | null> {
    if (!lessonId) return null;
    try {
      const res = await fetchFn(toApiUrl(`/api/ai/artifact/${kind}?lessonId=${encodeURIComponent(lessonId)}`), {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return data && data.cached ? data : null;
    } catch {
      return null;
    }
  }

  return {
    getOfflineQueue,

    async streamChat(
      input: AiStreamChatInput,
      onDelta?: (delta: string) => void
    ): Promise<AiStreamChatResult> {
      const requestId = input.requestId || makeRequestId();
      const token = await getToken();

      try {
        const res = await fetchFn(toApiUrl('/api/ai/chat'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            ...input,
            requestId,
          }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          return {
            text: '',
            requestId,
            citations: [],
            creditsCharged: 0,
            statusCode: res.status,
            error: errJson?.error || `HTTP ${res.status}`,
          };
        }

        const ctype = res.headers.get('content-type') || '';
        if (!ctype.includes('text/event-stream') || !res.body) {
          const json = await res.json().catch(() => ({}));
          const text = String(json?.response || json?.text || '');
          if (text && onDelta) onDelta(text);
          return {
            text,
            requestId,
            conversationId: json?.conversationId,
            citations: json?.citations || [],
            creditsCharged: Number(json?.creditsCharged || 0),
          };
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        let fullText = '';
        let doneMeta: any = {};

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            buf += decoder.decode();
          } else {
            buf += decoder.decode(value, { stream: true });
          }
          const blocks = buf.split(/\r?\n\r?\n/);
          buf = done ? '' : blocks.pop() || '';
          for (const block of blocks) {
            const lines = block.split(/\r?\n/);
            let evt = 'message';
            let dataStr = '';
            for (const l of lines) {
              if (l.startsWith('event:')) evt = l.slice(6).trim();
              else if (l.startsWith('data:')) dataStr += l.slice(5).trim();
            }
            if (!dataStr) continue;
            try {
              const parsed = JSON.parse(dataStr);
              if (evt === 'done') {
                doneMeta = parsed;
              } else if (evt === 'error') {
                return {
                  text: fullText,
                  requestId,
                  citations: [],
                  creditsCharged: 0,
                  statusCode: 400,
                  error: parsed?.error || 'تعذر إكمال الرد',
                };
              } else if (typeof parsed?.delta === 'string') {
                fullText += parsed.delta;
                onDelta?.(parsed.delta);
              }
            } catch {}
          }
          if (done) break;
        }

        emitTelemetry(input, {
          persona: input.persona || 'socratic',
          creditsCharged: Number(doneMeta?.creditsCharged ?? 0),
        });

        return {
          text: fullText,
          requestId,
          conversationId: doneMeta?.conversationId,
          citations: Array.isArray(doneMeta?.citations) ? doneMeta.citations : [],
          suggestions: Array.isArray(doneMeta?.suggestions) ? doneMeta.suggestions : undefined,
          k12: doneMeta?.k12,
          creditsCharged: Number(doneMeta?.creditsCharged ?? 0),
          fallbackUsed: Boolean(doneMeta?.fallbackUsed),
        };
      } catch {
        const queuedItem: OfflineAiQueueItem = {
          clientMsgId: requestId,
          courseSlug: input.context?.courseSlug,
          lessonCode: input.context?.lessonCode,
          persona: input.persona || 'socratic',
          userMessage: input.query,
          createdAt: Date.now(),
        };
        const queue = getOfflineQueue();
        queue.push(queuedItem);
        saveOfflineQueue(queue);
        mirrorToIndexedDb(queuedItem);

        return {
          text: '',
          requestId,
          citations: [],
          creditsCharged: 0,
          queuedOffline: true,
        };
      }
    },

    async syncOfflineHistory(): Promise<{ synced: number }> {
      const queue = getOfflineQueue();
      if (queue.length === 0) return { synced: 0 };
      try {
        const res = await authedJson<{ synced?: number }>('/api/ai/sync', 'POST', { messages: queue });
        if (res.ok) {
          saveOfflineQueue([]);
          clearIndexedDbQueue();
          return { synced: Number(res.data?.synced ?? queue.length) };
        }
      } catch {}
      return { synced: 0 };
    },

    fetchCredits() {
      return authedJson<{ balance: number; dailySpent: number; granted?: boolean }>('/api/ai/credits', 'GET');
    },
    listCreditPackages() {
      return authedJson<{ id: string; kind: 'credit' | 'point'; name: string; amount: number; price_usd_micros: number; currency: string }[]>('/api/payments/packages', 'GET');
    },

    createPaymentOrder(packageId: string) {
      return authedJson<{ order: any; checkout: { provider: string; instructions: string }; error?: string }>('/api/payments/orders', 'POST', { packageId });
    },

    // ── Super-admin: AI services accounts & payments ──
    listServiceAccounts() {
      return authedJson<any[]>('/api/ai/service-accounts', 'GET');
    },
    createServiceAccount(payload: { name: string; provider?: 'deepseek' | 'openai' }) {
      return authedJson<any>('/api/ai/service-accounts', 'POST', payload);
    },
    setServiceProviderKey(payload: { serviceAccountId: string; provider: 'deepseek' | 'openai'; apiKey: string }) {
      return authedJson<{ ok: boolean; keyHint: string }>('/api/ai/service-accounts/' + encodeURIComponent(payload.serviceAccountId) + '/provider-key', 'POST', payload);
    },
    buyServiceCredits(serviceAccountId: string, payload: { credits: number; amountUsdMicros: number }) {
      return authedJson<any>('/api/ai/service-accounts/' + encodeURIComponent(serviceAccountId) + '/buy', 'POST', payload);
    },
    sellServiceCredits(serviceAccountId: string, payload: { userId: string; credits: number; amountUsdMicros: number }) {
      return authedJson<any>('/api/ai/service-accounts/' + encodeURIComponent(serviceAccountId) + '/sell', 'POST', payload);
    },
    buyServicePoints(serviceAccountId: string, payload: { points: number; amountUsdMicros: number }) {
      return authedJson<any>('/api/ai/service-accounts/' + encodeURIComponent(serviceAccountId) + '/buy-points', 'POST', payload);
    },
    sellServicePoints(serviceAccountId: string, payload: { userId: string; points: number; amountUsdMicros: number }) {
      return authedJson<any>('/api/ai/service-accounts/' + encodeURIComponent(serviceAccountId) + '/sell-points', 'POST', payload);
    },
    listServiceLedger(serviceAccountId: string) {
      return authedJson<any[]>('/api/ai/service-accounts/' + encodeURIComponent(serviceAccountId) + '/ledger', 'GET');
    },
    listPaymentProviders() {
      return authedJson<any[]>('/api/payments/providers', 'GET');
    },
    savePaymentProvider(payload: { code: string; name?: string; enabled: boolean; isSandbox: boolean; secret?: string }) {
      return authedJson<any>('/api/payments/providers', 'PUT', payload);
    },
    saveCreditPackage(payload: any) {
      return authedJson<any>('/api/payments/packages', 'POST', payload);
    },
    confirmPaymentOrder(orderId: string) {
      return authedJson<any>('/api/payments/orders/' + encodeURIComponent(orderId) + '/confirm', 'POST', {});
    },
    listPaymentOrders(status?: string) {
      return authedJson<any[]>('/api/payments/orders' + (status ? '?status=' + encodeURIComponent(status) : ''), 'GET');
    },

    async previewCreditVoucher(code: string): Promise<{ found: boolean; type?: 'ai_credits'; code?: string; credits?: number; isRedeemed?: boolean }> {
      try {
        const res = await fetchFn(toApiUrl(`/api/ai/credits/preview?code=${encodeURIComponent(code.trim())}`), {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return { found: false };
        const data = await res.json().catch(() => ({}));
        return data?.found ? data : { found: false };
      } catch {
        return { found: false };
      }
    },

    redeemCreditVoucher(code: string) {
      return authedJson<{ ok: boolean; credits?: number; balance?: number; error?: string }>('/api/ai/credits/redeem', 'POST', { code });
    },

    listConversations(params?: { courseSlug?: string; lessonCode?: string; limit?: number }) {
      const qs = new URLSearchParams();
      if (params?.courseSlug) qs.set('courseSlug', params.courseSlug);
      if (params?.lessonCode) qs.set('lessonCode', params.lessonCode);
      if (params?.limit) qs.set('limit', String(params.limit));
      const q = qs.toString();
      return authedJson<{ conversations: Array<{ id: string; course_slug?: string; lesson_code?: string; persona?: string; title?: string; updated_at?: string }> }>(
        `/api/ai/conversations${q ? `?${q}` : ''}`,
        'GET'
      );
    },

    getConversationMessages(id: string) {
      return authedJson<{ conversation: any; messages: Array<{ id: string; role: string; content: string; citations?: any[]; created_at?: string }> }>(
        `/api/ai/conversations/${encodeURIComponent(id)}/messages`,
        'GET'
      );
    },

    getMasterySummary(courseSlug?: string) {
      const qs = courseSlug ? `?courseSlug=${encodeURIComponent(courseSlug)}` : '';
      return authedJson<{ courseSlug: string; skills: any[]; weakSkills: any[]; averageMastery: number }>(
        `/api/ai/mastery/summary${qs}`,
        'GET'
      );
    },

    getPracticeQuestions(params: { courseSlug: string; unitCode?: string; lessonCode?: string }) {
      const qs = new URLSearchParams({ courseSlug: params.courseSlug });
      if (params.unitCode) qs.set('unitCode', params.unitCode);
      if (params.lessonCode) qs.set('lessonCode', params.lessonCode);
      return authedJson<{ questions: any[] }>(`/api/ai/practice/questions?${qs.toString()}`, 'GET');
    },

    async generatePracticeQuestions(params: {
      courseSlug: string;
      unitCode?: string;
      lessonCode?: string;
      lessonName?: string;
      lessonId?: string;
      count?: number;
    }) {
      const cached = await fetchCachedArtifact('practice', params.lessonId);
      if (cached) return { ok: true, status: 200, data: cached };
      return authedJson<{ questions: any[]; model?: string; fallbackUsed?: boolean }>('/api/ai/practice/generate', 'POST', {
        courseSlug: params.courseSlug,
        count: params.count || 5,
        topic: params.lessonName,
        context: {
          courseSlug: params.courseSlug,
          unitCode: params.unitCode,
          lessonCode: params.lessonCode,
          lessonName: params.lessonName,
          lessonId: params.lessonId,
        },
      });
    },

    listTeacherDrafts() {
      return authedJson<{ examPapers: any[]; classroomDrafts: any[] }>('/api/ai/teacher/drafts', 'GET');
    },

    getAdminOverview() {
      return authedJson<{
        chunksCount: number;
        jobsCount: number;
        vouchersTotal: number;
        vouchersRedeemed: number;
        buildRuns: any[];
        recentVouchers: any[];
        feedbackSummary?: {
          total: number;
          helpful: number;
          too_hard: number;
          too_easy: number;
          inaccurate: number;
        };
      }>('/api/ai/admin/overview', 'GET');
    },

    createAdminVouchers(payload: { count: number; credits: number; prefix?: string }) {
      return authedJson<{ vouchers?: any[]; error?: string }>('/api/ai/admin/vouchers', 'POST', payload);
    },

    nextMastery(courseSlug: string, context?: AiStreamChatInput['context']) {
      return authedJson('/api/ai/mastery/next', 'POST', { courseSlug, context });
    },

    async generateMasteryPlan(payload: { courseSlug: string; topic?: string; context?: any }) {
      const cached = await fetchCachedArtifact('mastery', payload?.context?.lessonId);
      if (cached) return { ok: true, status: 200, data: cached };
      return authedJson<{ intro: string; steps: any[]; model?: string; fallbackUsed?: boolean }>('/api/ai/mastery/plan', 'POST', payload);
    },

    gradeMastery(payload: { courseSlug: string; skillCode: string; isCorrect: boolean; misconceptionTag?: string; userAnswer?: string }) {
      return authedJson('/api/ai/mastery/grade', 'POST', payload);
    },

    generateLessonPlan(payload: {
      lessonName: string;
      subject: string;
      grade: string;
      durationMinutes?: number;
      teachingMode?: 'lms_yemen' | 'traditional';
      courseSlug?: string;
      unitCode?: string;
      lessonCode?: string;
    }) {
      return authedJson('/api/ai/lesson-plan', 'POST', payload);
    },

    generateExamDraft(payload: {
      courseSlug: string;
      unitCode?: string;
      lessonCode?: string;
      title: string;
      numQuestions?: number;
      difficulty?: 'easy' | 'medium' | 'hard';
    }) {
      return authedJson('/api/ai/exam', 'POST', payload);
    },

    publishExamDraft(id: string) {
      return authedJson('/api/ai/teacher/publish/exam', 'POST', { id });
    },

    generateClassroomDraft(payload: { courseSlug: string; lessonCode?: string; title: string }) {
      return authedJson('/api/ai/classroom', 'POST', payload);
    },

    publishClassroomDraft(id: string) {
      return authedJson('/api/ai/teacher/publish/classroom', 'POST', { id });
    },

    generateClassInsight(action: 'summary' | 'groups' | 'schedule', payload: { courseSlug?: string; classSummaryText: string }) {
      return authedJson(`/api/ai/class/${action}`, 'POST', payload);
    },

    async summarizeLesson(payload: { topic?: string; length?: 'short' | 'medium' | 'long'; context?: any }) {
      const cached = await fetchCachedArtifact('summary', payload?.context?.lessonId);
      if (cached) return { ok: true, status: 200, data: cached };
      return authedJson<{ summary: string; model?: string; fallbackUsed?: boolean }>('/api/ai/summarize', 'POST', payload);
    },
    async generateMindMap(payload: { topic?: string; context?: any }) {
      const cached = await fetchCachedArtifact('mindmap', payload?.context?.lessonId);
      if (cached) return { ok: true, status: 200, data: cached };
      return authedJson<{ topic: string; nodes: Array<{ id: string; label: string }>; edges: Array<{ from: string; to: string }>; fallbackUsed?: boolean }>('/api/ai/mindmap', 'POST', payload);
    },
    simplifyLesson(payload: { topic?: string; grade?: string; context?: any }) {
      return authedJson<{ simplified: string; fallbackUsed?: boolean }>('/api/ai/simplify', 'POST', payload);
    },
    solveSteps(payload: { problem: string; context?: any }) {
      return authedJson<{ steps: string; fallbackUsed?: boolean }>('/api/ai/solve', 'POST', payload);
    },
    i3rab(payload: { sentence: string; context?: any }) {
      return authedJson<{ i3rab: string; fallbackUsed?: boolean }>('/api/ai/arabic/i3rab', 'POST', payload);
    },
    tashkeel(payload: { text: string }) {
      return authedJson<{ tashkeel: string; fallbackUsed?: boolean }>('/api/ai/arabic/tashkeel', 'POST', payload);
    },
    parentAsk(payload: { childId?: string; childName?: string; grade?: string; question: string; signals?: any }) {
      return authedJson<{ answer: string; fallbackUsed?: boolean }>('/api/ai/parent/ask', 'POST', payload);
    },
    generatePresentation(payload: { topic: string; slides?: number; context?: any }) {
      return authedJson<{ title: string; slides: Array<{ title: string; points: string[]; notes?: string }>; fallbackUsed?: boolean }>('/api/ai/presentation', 'POST', payload);
    },
    assessOpenAnswer(payload: { question: string; answer: string; rubric?: string; context?: any }) {
      return authedJson<{ score: number; feedback: string; correctPoints: string[]; fallbackUsed?: boolean }>('/api/ai/assessment', 'POST', payload);
    },
    generateRubric(payload: { question?: string; context?: any }) {
      return authedJson<{ levels: Array<{ score: number; criteria: string; description: string }>; fallbackUsed?: boolean }>('/api/ai/teacher/rubric', 'POST', payload);
    },
    generateFlashcards(payload: { count?: number; context?: any }) {
      return authedJson<{ flashcards: Array<{ front: string; back: string }>; fallbackUsed?: boolean }>('/api/ai/teacher/flashcards', 'POST', payload);
    },
    generateWorksheet(payload: { title?: string; context?: any }) {
      return authedJson<{ worksheets: Array<{ level: string; title: string; exercises: Array<{ question: string; hint: string }> }>; fallbackUsed?: boolean }>('/api/ai/teacher/worksheet', 'POST', payload);
    },
    submitFeedback(payload: {
      rating: 'helpful' | 'too_hard' | 'too_easy' | 'inaccurate';
      courseSlug?: string;
      conversationId?: string;
      note?: string;
      recalibrate?: boolean;
    }) {
      return authedJson<{ ok?: boolean; rating?: string; newDifficulty?: string | null }>('/api/ai/feedback', 'POST', payload);
    },
  };
}

export const aiClient = createAiClient();
