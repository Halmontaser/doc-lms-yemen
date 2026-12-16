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

  async function authedJson<T = any>(path: string, method: 'GET' | 'POST', body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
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
      return authedJson<{ balance: number; dailySpent: number }>('/api/ai/credits', 'GET');
    },

    redeemCreditVoucher(code: string) {
      return authedJson<{ ok: boolean; credits?: number; balance?: number; error?: string }>('/api/ai/credits/redeem', 'POST', { code });
    },

    nextMastery(courseSlug: string, context?: AiStreamChatInput['context']) {
      return authedJson('/api/ai/mastery/next', 'POST', { courseSlug, context });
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
  };
}

export const aiClient = createAiClient();
