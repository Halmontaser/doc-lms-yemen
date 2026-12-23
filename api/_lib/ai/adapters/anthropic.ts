import {
  ProviderHttpError,
  type AdapterCallParams,
  type AdapterCallResult,
  type AdapterStreamDelta,
} from './openai-compat';

export async function callAnthropicChat(params: AdapterCallParams): Promise<AdapterCallResult> {
  const fetchFn = params.fetchImpl || fetch;
  const systemText = params.messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
    .trim();

  const messages = params.messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    }));

  const res = await fetchFn(`${params.baseUrl.replace(/\/+$/, '')}/messages`, {
    method: 'POST',
    signal: params.signal,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': params.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: params.model,
      max_tokens: params.maxTokens ?? 1500,
      temperature: params.temperature ?? 0.4,
      ...(systemText ? { system: systemText } : {}),
      messages,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new ProviderHttpError('anthropic', res.status, body);
  }

  const json = (await res.json()) as any;
  const text = Array.isArray(json?.content)
    ? json.content.map((c: any) => (c?.type === 'text' ? c.text : '')).join('').trim()
    : '';
  if (!text) throw new Error('anthropic returned empty response.');
  return {
    text,
    tokensIn: Number(json?.usage?.input_tokens ?? 0),
    tokensOut: Number(json?.usage?.output_tokens ?? 0),
  };
}

export async function* streamAnthropicChat(params: AdapterCallParams): AsyncGenerator<AdapterStreamDelta> {
  const result = await callAnthropicChat(params);
  if (result.text) {
    yield { delta: result.text };
  }
  yield { delta: '', done: true, tokensIn: result.tokensIn, tokensOut: result.tokensOut };
}
