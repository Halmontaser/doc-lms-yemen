import {
  ProviderHttpError,
  type AdapterCallParams,
  type AdapterCallResult,
  type AdapterMessage,
  type AdapterStreamDelta,
} from './openai-compat';

function buildGeminiPayload(params: AdapterCallParams) {
  const systemParts = params.messages
    .filter((m) => m.role === 'system')
    .map((m) => ({ text: m.content }));

  const contents = params.messages
    .filter((m) => m.role !== 'system')
    .map((m: AdapterMessage) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  return {
    ...(systemParts.length > 0 ? { systemInstruction: { parts: systemParts } } : {}),
    contents,
    generationConfig: {
      temperature: params.temperature ?? 0.4,
      maxOutputTokens: params.maxTokens ?? 1500,
      ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };
}

export async function callGeminiChat(params: AdapterCallParams): Promise<AdapterCallResult> {
  const fetchFn = params.fetchImpl || fetch;
  const base = params.baseUrl.replace(/\/+$/, '');
  const url = `${base}/models/${encodeURIComponent(params.model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const res = await fetchFn(url, {
    method: 'POST',
    signal: params.signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildGeminiPayload(params)),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new ProviderHttpError('gemini', res.status, body);
  }

  const json = (await res.json()) as any;
  const parts = json?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts) ? parts.map((p: any) => p?.text || '').join('').trim() : '';
  if (!text) throw new Error('gemini returned empty response.');
  return {
    text,
    tokensIn: Number(json?.usageMetadata?.promptTokenCount ?? 0),
    tokensOut: Number(json?.usageMetadata?.candidatesTokenCount ?? 0),
  };
}

export async function* streamGeminiChat(params: AdapterCallParams): AsyncGenerator<AdapterStreamDelta> {
  const fetchFn = params.fetchImpl || fetch;
  const base = params.baseUrl.replace(/\/+$/, '');
  const url = `${base}/models/${encodeURIComponent(params.model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(params.apiKey)}`;

  const res = await fetchFn(url, {
    method: 'POST',
    signal: params.signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildGeminiPayload(params)),
  });

  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => '');
    throw new ProviderHttpError('gemini', res.status || 502, body);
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
    } else {
      buffer += decoder.decode(value, { stream: true });
    }
    const lines = buffer.split(/\r?\n/);
    buffer = done ? '' : lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      try {
        const parsed = JSON.parse(payload);
        if (parsed?.usageMetadata) {
          tokensIn = Number(parsed.usageMetadata.promptTokenCount ?? tokensIn);
          tokensOut = Number(parsed.usageMetadata.candidatesTokenCount ?? tokensOut);
        }
        const parts = parsed?.candidates?.[0]?.content?.parts;
        const delta = Array.isArray(parts) ? parts.map((p: any) => p?.text || '').join('') : '';
        if (delta) yield { delta };
      } catch {
        // ignore partial frames
      }
    }
    if (done) break;
  }

  yield { delta: '', done: true, tokensIn, tokensOut };
}
