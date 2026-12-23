export interface AdapterMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AdapterCallParams {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: AdapterMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export interface AdapterCallResult {
  text: string;
  tokensIn: number;
  tokensOut: number;
}

export interface AdapterStreamDelta {
  delta: string;
  done?: boolean;
  tokensIn?: number;
  tokensOut?: number;
}

export class ProviderHttpError extends Error {
  status: number;
  retryable: boolean;
  constructor(provider: string, status: number, body: string) {
    super(`${provider} HTTP ${status}: ${body.slice(0, 240)}`);
    this.status = status;
    this.retryable = status === 429 || status >= 500;
  }
}

export async function callOpenAiCompatChat(
  providerLabel: string,
  params: AdapterCallParams
): Promise<AdapterCallResult> {
  const fetchFn = params.fetchImpl || fetch;
  const res = await fetchFn(`${params.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    signal: params.signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature ?? 0.4,
      max_tokens: params.maxTokens ?? 1500,
      ...(params.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new ProviderHttpError(providerLabel, res.status, body);
  }

  const json = (await res.json()) as any;
  const text = String(json?.choices?.[0]?.message?.content ?? '').trim();
  if (!text) throw new Error(`${providerLabel} returned empty response.`);
  return {
    text,
    tokensIn: Number(json?.usage?.prompt_tokens ?? 0),
    tokensOut: Number(json?.usage?.completion_tokens ?? 0),
  };
}

export async function* streamOpenAiCompatChat(
  providerLabel: string,
  params: AdapterCallParams
): AsyncGenerator<AdapterStreamDelta> {
  const fetchFn = params.fetchImpl || fetch;
  const res = await fetchFn(`${params.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    signal: params.signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature ?? 0.4,
      max_tokens: params.maxTokens ?? 1500,
      stream: true,
      stream_options: { include_usage: true },
    }),
  });

  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => '');
    throw new ProviderHttpError(providerLabel, res.status || 502, body);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let tokensIn = 0;
  let tokensOut = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      buffer += decoder.decode();
      if (buffer.trim()) {
        const line = buffer.trim();
        if (line.startsWith('data:')) {
          const payload = line.slice(5).trim();
          if (payload && payload !== '[DONE]') {
            try {
              const parsed = JSON.parse(payload);
              if (parsed?.usage) {
                tokensIn = Number(parsed.usage.prompt_tokens ?? tokensIn);
                tokensOut = Number(parsed.usage.completion_tokens ?? tokensOut);
              }
              const delta = parsed?.choices?.[0]?.delta?.content;
              if (typeof delta === 'string' && delta.length > 0) {
                yield { delta };
              }
            } catch {}
          }
        }
      }
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        if (parsed?.usage) {
          tokensIn = Number(parsed.usage.prompt_tokens ?? tokensIn);
          tokensOut = Number(parsed.usage.completion_tokens ?? tokensOut);
        }
        const delta = parsed?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta.length > 0) {
          yield { delta };
        }
      } catch {
        // ignore partial JSON event frames
      }
    }
  }

  yield { delta: '', done: true, tokensIn, tokensOut };
}
