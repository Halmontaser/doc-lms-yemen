import { generateTutorResponse } from '../../../src/components/DeepTutor/deeptutor-ai';
import type { TutorPersona } from '../../../src/components/DeepTutor/deeptutor-types';
import {
  AI_CONFIG,
  TASK_MODEL_ROUTES,
  isDemoAiEnabled,
  readProviderKey,
  type LlmProviderName,
  type LlmTaskKind,
} from './config';
import {
  callOpenAiCompatChat,
  streamOpenAiCompatChat,
  ProviderHttpError,
  type AdapterCallParams,
  type AdapterCallResult,
  type AdapterMessage,
  type AdapterStreamDelta,
} from './adapters/openai-compat';
import { callGeminiChat, streamGeminiChat } from './adapters/gemini';
import { callAnthropicChat, streamAnthropicChat } from './adapters/anthropic';
import { buildDemoResponse, DEMO_MODEL_ID } from './adapters/demo';

export type LlmMessage = AdapterMessage;

export type ProviderTarget = {
  provider: Exclude<LlmProviderName, 'offline-fallback' | 'demo'>;
  model: string;
  apiKey: string;
  baseUrl: string;
};

export interface LlmChatResult {
  text: string;
  provider: LlmProviderName;
  model: string;
  tokensIn: number;
  tokensOut: number;
  fallbackUsed: boolean;
}

export interface LlmStreamChunk {
  delta: string;
  done?: boolean;
  provider?: LlmProviderName;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  fallbackUsed?: boolean;
}

export interface ExecuteChatParams {
  task: LlmTaskKind;
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  persona?: TutorPersona;
  lessonName?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}

export type StreamChatParams = ExecuteChatParams;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function baseUrlForProvider(provider: ProviderTarget['provider']): string {
  switch (provider) {
    case 'deepseek':
      return AI_CONFIG.llm.deepseekBaseUrl;
    case 'gemini':
      return AI_CONFIG.llm.geminiBaseUrl;
    case 'openai':
      return AI_CONFIG.llm.openaiBaseUrl;
    case 'anthropic':
      return AI_CONFIG.llm.anthropicBaseUrl;
    case 'openrouter':
      return AI_CONFIG.llm.openrouterBaseUrl;
  }
}

function isDemoKey(key: string): boolean {
  const clean = key.trim().toLowerCase();
  return clean.startsWith('demo-') || clean.startsWith('sk-demo-');
}

/**
 * Resolve ordered live providers for a task based on configured API keys.
 */
export function resolveProviderChain(
  task: LlmTaskKind,
  env: Record<string, string | undefined> = process.env
): ProviderTarget[] {
  const candidates = TASK_MODEL_ROUTES[task] || TASK_MODEL_ROUTES.tutor_chat;
  const targets: ProviderTarget[] = [];
  for (const cand of candidates) {
    const apiKey = readProviderKey(cand.provider, env);
    if (!apiKey || isDemoKey(apiKey)) continue;
    targets.push({
      provider: cand.provider,
      model: cand.model,
      apiKey,
      baseUrl: baseUrlForProvider(cand.provider),
    });
  }
  return targets;
}

function mergeSignals(external?: AbortSignal, timeoutMs = 45000): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Provider timeout')), timeoutMs);
  const onAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) controller.abort(external.reason);
    else external.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      external?.removeEventListener('abort', onAbort);
    },
  };
}

function invokeTargetOnce(target: ProviderTarget, params: AdapterCallParams): Promise<AdapterCallResult> {
  if (target.provider === 'gemini') return callGeminiChat(params);
  if (target.provider === 'anthropic') return callAnthropicChat(params);
  return callOpenAiCompatChat(target.provider, params);
}

function streamTargetOnce(target: ProviderTarget, params: AdapterCallParams): AsyncGenerator<AdapterStreamDelta> {
  if (target.provider === 'gemini') return streamGeminiChat(params);
  if (target.provider === 'anthropic') return streamAnthropicChat(params);
  return streamOpenAiCompatChat(target.provider, params);
}

function buildOfflineFallbackText(params: ExecuteChatParams): string {
  const lastUser = [...params.messages].reverse().find((m) => m.role === 'user')?.content || '';
  const generated = generateTutorResponse(
    lastUser,
    params.lessonName ? { lesson_name: params.lessonName } : undefined,
    params.persona || 'socratic'
  );
  return (generated.text || 'تم تفعيل الوضع الاحتياطي المحلي للمعلم الذكي مؤقتاً.').trim();
}

function isRetryableError(err: unknown): boolean {
  if (err instanceof ProviderHttpError) return err.retryable;
  const msg = err instanceof Error ? err.message : String(err);
  return /429|5\d\d|timeout|network|fetch failed/i.test(msg);
}

/**
 * Execute non-streaming LLM call with exponential backoff retry, multi-provider failover, and offline fallback.
 */
export async function executeChatWithFailover(params: ExecuteChatParams): Promise<LlmChatResult> {
  const chain = resolveProviderChain(params.task, params.env);
  const maxRetries = Math.max(0, params.maxRetries ?? 2);
  const baseDelayMs = Math.max(1, params.baseDelayMs ?? 300);

  for (const target of chain) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (params.signal?.aborted) {
        throw new Error('Request aborted by client.');
      }
      const { signal, cleanup } = mergeSignals(params.signal, params.timeoutMs ?? 45000);
      try {
        const res = await invokeTargetOnce(target, {
          baseUrl: target.baseUrl,
          apiKey: target.apiKey,
          model: target.model,
          messages: params.messages,
          temperature: params.temperature,
          maxTokens: params.maxTokens,
          jsonMode: params.jsonMode,
          signal,
          fetchImpl: params.fetchImpl,
        });
        return {
          text: res.text,
          provider: target.provider,
          model: target.model,
          tokensIn: res.tokensIn,
          tokensOut: res.tokensOut,
          fallbackUsed: false,
        };
      } catch (err) {
        if (params.signal?.aborted) throw err;
        if (!isRetryableError(err) || attempt >= maxRetries) {
          break;
        }
        await sleep(baseDelayMs * Math.pow(2, attempt));
      } finally {
        cleanup();
      }
    }
  }

  if (isDemoAiEnabled(params.env)) {
    const demoRes = buildDemoResponse({
      task: params.task,
      messages: params.messages,
      persona: params.persona,
      lessonName: params.lessonName,
    });
    return {
      text: demoRes.text,
      provider: 'demo',
      model: DEMO_MODEL_ID,
      tokensIn: demoRes.tokensIn,
      tokensOut: demoRes.tokensOut,
      fallbackUsed: false,
    };
  }

  return {
    text: buildOfflineFallbackText(params),
    provider: 'offline-fallback',
    model: 'offline-fallback',
    tokensIn: 0,
    tokensOut: 0,
    fallbackUsed: true,
  };
}

/**
 * Stream LLM response with failover before first token and deterministic offline fallback.
 */
export async function* streamChatWithFailover(params: StreamChatParams): AsyncGenerator<LlmStreamChunk> {
  const chain = resolveProviderChain(params.task, params.env);
  const maxRetries = Math.max(0, params.maxRetries ?? 1);
  const baseDelayMs = Math.max(1, params.baseDelayMs ?? 250);

  for (const target of chain) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (params.signal?.aborted) return;
      const { signal, cleanup } = mergeSignals(params.signal, params.timeoutMs ?? 55000);
      let emittedAny = false;
      try {
        let tokensIn = 0;
        let tokensOut = 0;
        for await (const chunk of streamTargetOnce(target, {
          baseUrl: target.baseUrl,
          apiKey: target.apiKey,
          model: target.model,
          messages: params.messages,
          temperature: params.temperature,
          maxTokens: params.maxTokens,
          signal,
          fetchImpl: params.fetchImpl,
        })) {
          if (chunk.tokensIn) tokensIn = chunk.tokensIn;
          if (chunk.tokensOut) tokensOut = chunk.tokensOut;
          if (chunk.delta) {
            emittedAny = true;
            yield {
              delta: chunk.delta,
              provider: target.provider,
              model: target.model,
              fallbackUsed: false,
            };
          }
          if (chunk.done) {
            yield {
              delta: '',
              done: true,
              provider: target.provider,
              model: target.model,
              tokensIn,
              tokensOut,
              fallbackUsed: false,
            };
            return;
          }
        }
        yield {
          delta: '',
          done: true,
          provider: target.provider,
          model: target.model,
          tokensIn,
          tokensOut,
          fallbackUsed: false,
        };
        return;
      } catch (err) {
        if (params.signal?.aborted) throw err;
        if (emittedAny) {
          throw err;
        }
        if (!isRetryableError(err) || attempt >= maxRetries) {
          break;
        }
        await sleep(baseDelayMs * Math.pow(2, attempt));
      } finally {
        cleanup();
      }
    }
  }

  if (isDemoAiEnabled(params.env)) {
    const demoRes = buildDemoResponse({
      task: params.task,
      messages: params.messages,
      persona: params.persona,
      lessonName: params.lessonName,
    });
    const tokens = demoRes.text.split(/(\s+)/);
    for (let i = 0; i < tokens.length; i += 4) {
      if (params.signal?.aborted) return;
      const chunkText = tokens.slice(i, i + 4).join('');
      if (chunkText) {
        yield {
          delta: chunkText,
          provider: 'demo',
          model: DEMO_MODEL_ID,
          fallbackUsed: false,
        };
      }
      await sleep(10);
    }
    yield {
      delta: '',
      done: true,
      provider: 'demo',
      model: DEMO_MODEL_ID,
      tokensIn: demoRes.tokensIn,
      tokensOut: demoRes.tokensOut,
      fallbackUsed: false,
    };
    return;
  }

  const fallback = buildOfflineFallbackText(params);
  yield { delta: fallback, provider: 'offline-fallback', model: 'offline-fallback', fallbackUsed: true };
  yield {
    delta: '',
    done: true,
    provider: 'offline-fallback',
    model: 'offline-fallback',
    tokensIn: 0,
    tokensOut: 0,
    fallbackUsed: true,
  };
}
