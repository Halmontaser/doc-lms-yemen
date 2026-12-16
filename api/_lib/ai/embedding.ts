import crypto from 'crypto';
import { AI_CONFIG } from './config';

export interface EmbedBatchOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  cache?: Map<string, number[]>;
  fetchImpl?: typeof fetch;
  apiKey?: string;
}

function cacheKeyFor(model: string, text: string): string {
  return crypto.createHash('sha256').update(`${model}:${text}`).digest('hex');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Embed one text using the pinned embedding model.
 */
export async function embedOne(text: string, options?: EmbedBatchOptions): Promise<number[]> {
  const vectors = await embedBatchWithCache([text], options);
  if (vectors.length === 0) throw new Error('Embedding returned no vectors.');
  return vectors[0];
}

/**
 * Embed a batch of texts (caller should keep batches within the provider's limit).
 */
export async function embedBatch(texts: string[], options?: EmbedBatchOptions): Promise<number[][]> {
  const target = AI_CONFIG.embedding.resolveTarget(options?.apiKey);
  if (!target.apiKey) {
    throw new Error('Embedding API key missing — set OPENAI_API_KEY (or GEMINI_API_KEY / VITE_GEMINI_API_KEY).');
  }
  const clean = texts.map((t) => (t ?? '').trim()).filter(Boolean);
  if (clean.length === 0) return [];

  const fetchFn = options?.fetchImpl || fetch;
  const timeoutMs = options?.timeoutMs ?? 15000;
  const maxRetries = Math.max(0, options?.maxRetries ?? 2);
  const baseDelayMs = Math.max(1, options?.baseDelayMs ?? 400);

  let lastErr: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url =
        target.provider === 'gemini'
          ? `${target.baseUrl}/models/${target.model}:batchEmbedContents?key=${encodeURIComponent(target.apiKey)}`
          : `${target.baseUrl}/embeddings`;
      const headers: Record<string, string> =
        target.provider === 'gemini'
          ? { 'Content-Type': 'application/json' }
          : { 'Content-Type': 'application/json', Authorization: `Bearer ${target.apiKey}` };
      const bodyPayload =
        target.provider === 'gemini'
          ? {
              requests: clean.map((text) => ({
                model: `models/${target.model}`,
                outputDimensionality: AI_CONFIG.embedding.dimensions,
                content: { parts: [{ text }] },
              })),
            }
          : { model: target.model, input: clean };

      const res = await fetchFn(url, {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify(bodyPayload),
      });

      if (res.status === 429 || res.status >= 500) {
        const body = await res.text().catch(() => '');
        throw new Error(`Embedding transient error (${res.status}): ${body.slice(0, 300)}`);
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Embedding request failed (${res.status}): ${body.slice(0, 300)}`);
      }

      const json = (await res.json()) as any;
      const vectors: number[][] =
        target.provider === 'gemini'
          ? (Array.isArray(json?.embeddings) ? json.embeddings : []).map((e: any) =>
              Array.isArray(e?.values) ? e.values : []
            )
          : (Array.isArray(json?.data) ? json.data : [])
              .slice()
              .sort((a: any, b: any) => (a.index ?? 0) - (b.index ?? 0))
              .map((d: any) => (Array.isArray(d.embedding) ? d.embedding : []));

      const dimCheck = assertBatchDimensions(vectors);
      if (!dimCheck.ok) {
        throw new Error(`Embedding dimension mismatch: expected ${AI_CONFIG.embedding.dimensions}, ${dimCheck.bad} invalid vector(s).`);
      }
      return vectors;
    } catch (err: any) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      const isRetryable =
        lastErr.name === 'AbortError' ||
        /transient error \(429|5\d\d\)|network|fetch failed/i.test(lastErr.message);
      if (!isRetryable || attempt >= maxRetries) {
        throw lastErr;
      }
      await sleep(baseDelayMs * Math.pow(2, attempt));
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr || new Error('Embedding request failed.');
}

/**
 * Embed texts with SHA-256 content+model caching, retry/backoff, timeout, and hard dimension check.
 */
export async function embedBatchWithCache(
  texts: string[],
  options: EmbedBatchOptions = {}
): Promise<number[][]> {
  const cache = options.cache ?? new Map<string, number[]>();
  const clean = texts.map((t) => (t ?? '').trim());
  const results: Array<number[] | undefined> = new Array(clean.length);
  const missingTexts: string[] = [];
  const missingIndexByKey = new Map<string, number>();
  const missingSlotKeys: string[] = [];

  const activeModel = AI_CONFIG.embedding.resolveTarget(options?.apiKey).model;
  for (let i = 0; i < clean.length; i++) {
    const text = clean[i];
    if (!text) {
      results[i] = [];
      continue;
    }
    const key = cacheKeyFor(activeModel, text);
    const cached = cache.get(key);
    if (cached && assertDimension(cached)) {
      results[i] = cached;
    } else {
      missingSlotKeys[i] = key;
      if (!missingIndexByKey.has(key)) {
        missingIndexByKey.set(key, missingTexts.length);
        missingTexts.push(text);
      }
    }
  }

  if (missingTexts.length > 0) {
    const fetched = await embedBatch(missingTexts, options);
    for (const [key, idx] of missingIndexByKey.entries()) {
      const vec = fetched[idx] || [];
      if (assertDimension(vec)) {
        cache.set(key, vec);
      }
    }
    for (let i = 0; i < clean.length; i++) {
      if (results[i] !== undefined) continue;
      const key = missingSlotKeys[i];
      results[i] = cache.get(key) || [];
    }
  }

  return results.map((r) => r || []);
}

/**
 * Hard contract: every vector must match the pinned dimension.
 */
export function assertDimension(vector: number[], expected: number = AI_CONFIG.embedding.dimensions): boolean {
  return Array.isArray(vector) && vector.length === expected;
}

export function assertBatchDimensions(vectors: number[][]): { ok: boolean; bad: number } {
  let bad = 0;
  for (const v of vectors) if (!assertDimension(v)) bad++;
  return { ok: bad === 0, bad };
}
