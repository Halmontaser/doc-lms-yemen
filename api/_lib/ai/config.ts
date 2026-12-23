/**
 * AI platform pinned constants (Phase 0 contracts + Task 3 provider routing & credit rates).
 * DeepSeek = default LLM; OpenAI text-embedding-3-small = pinned embeddings (1536 dims).
 * The embedding model + dimension are HARD contracts — do not change without a full re-embed.
 */

export const EMBEDDING_MODEL = 'text-embedding-3-small';
export const EMBEDDING_DIMENSIONS = 1536;
export const DEFAULT_LLM_PROVIDER = 'deepseek';
export const DEFAULT_LLM_MODEL = 'deepseek-chat';

export type LlmProviderName = 'deepseek' | 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'demo' | 'offline-fallback';

export type LlmTaskKind =
  | 'tutor_chat'
  | 'mastery'
  | 'practice'
  | 'lesson_plan'
  | 'exam'
  | 'classroom'
  | 'class_mgmt'
  | 'cove_verify'
  | 'presentation'
  | 'assessment'
  | 'summarize'
  | 'parent'
  | 'mindmap'
  | 'arabic'
  | 'solve'
  | 'rubric'
  | 'flashcards'
  | 'worksheet';

export interface ModelCreditRate {
  inputPer1k: number;
  outputPer1k: number;
  minCharge: number;
}

export const CREDIT_COST_TABLE: Record<string, ModelCreditRate> = {
  'deepseek-chat': { inputPer1k: 1, outputPer1k: 2, minCharge: 1 },
  'deepseek-reasoner': { inputPer1k: 2, outputPer1k: 5, minCharge: 2 },
  'gemini-2.5-flash': { inputPer1k: 1, outputPer1k: 3, minCharge: 1 },
  'gemini-3-flash-preview': { inputPer1k: 1, outputPer1k: 3, minCharge: 1 },
  'gpt-4o-mini': { inputPer1k: 1, outputPer1k: 3, minCharge: 1 },
  'claude-3-5-haiku-latest': { inputPer1k: 2, outputPer1k: 6, minCharge: 2 },
  'demo-grounded-v1': { inputPer1k: 1, outputPer1k: 1, minCharge: 1 },
  'offline-fallback': { inputPer1k: 0, outputPer1k: 0, minCharge: 0 },
};

export interface ProviderRouteCandidate {
  provider: Exclude<LlmProviderName, 'offline-fallback' | 'demo'>;
  model: string;
}

export const TASK_MODEL_ROUTES: Record<LlmTaskKind, ProviderRouteCandidate[]> = {
  tutor_chat: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
    { provider: 'anthropic', model: 'claude-3-5-haiku-latest' },
  ],
  mastery: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
  ],
  cove_verify: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
  ],
  practice: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
  ],
  lesson_plan: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
  ],
  exam: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
  ],
  classroom: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'anthropic', model: 'claude-3-5-haiku-latest' },
  ],
  class_mgmt: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
  ],
  presentation: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
  ],
  assessment: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
  ],
  summarize: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
  ],
  parent: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
  ],
  mindmap: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
  ],
  arabic: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
  ],
  solve: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
  ],
  rubric: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
  ],
  flashcards: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
    { provider: 'openai', model: 'gpt-4o-mini' },
  ],
  worksheet: [
    { provider: 'deepseek', model: 'deepseek-chat' },
    { provider: 'gemini', model: 'gemini-3-flash-preview' },
  ],
};

export const AI_CONFIG = {
  embedding: {
    model: EMBEDDING_MODEL,
    geminiModel: 'gemini-embedding-001',
    dimensions: EMBEDDING_DIMENSIONS,
    baseUrl: (process.env.EMBEDDING_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    apiKey(): string {
      return process.env.OPENAI_API_KEY || process.env.EMBEDDING_API_KEY || '';
    },
    resolveTarget(overrideApiKey?: string): {
      provider: 'openai' | 'gemini';
      model: string;
      apiKey: string;
      baseUrl: string;
    } {
      const explicitOpenAi = (overrideApiKey ?? AI_CONFIG.embedding.apiKey()).trim();
      const forcedProvider = (process.env.EMBEDDING_PROVIDER || '').trim().toLowerCase();
      const geminiKey = (
        process.env.GEMINI_API_KEY ||
        process.env.GOOGLE_AI_API_KEY ||
        process.env.VITE_GEMINI_API_KEY ||
        ''
      ).trim();

      if (forcedProvider === 'gemini' || (!explicitOpenAi && geminiKey)) {
        return {
          provider: 'gemini',
          model: AI_CONFIG.embedding.geminiModel,
          apiKey: geminiKey,
          baseUrl: AI_CONFIG.llm.geminiBaseUrl,
        };
      }
      return {
        provider: 'openai',
        model: EMBEDDING_MODEL,
        apiKey: explicitOpenAi,
        baseUrl: AI_CONFIG.embedding.baseUrl,
      };
    },
  },
  llm: {
    defaultProvider: DEFAULT_LLM_PROVIDER,
    defaultModel: DEFAULT_LLM_MODEL,
    deepseekBaseUrl: (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, ''),
    openaiBaseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    geminiBaseUrl: (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, ''),
    anthropicBaseUrl: (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com/v1').replace(/\/+$/, ''),
    openrouterBaseUrl: (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, ''),
  },
};

export function isDemoAiEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (String(env.AI_DEMO_MODE || '').trim().toLowerCase() === 'true') {
    return true;
  }
  const keys = [
    env.DEEPSEEK_API_KEY,
    env.OPENAI_API_KEY,
    env.GEMINI_API_KEY,
    env.GOOGLE_AI_API_KEY,
    env.ANTHROPIC_API_KEY,
    env.OPENROUTER_API_KEY,
  ];
  return keys.some((k) => {
    const clean = String(k || '').trim().toLowerCase();
    return clean.startsWith('demo-') || clean.startsWith('sk-demo-');
  });
}

export function readProviderKey(
  provider: Exclude<LlmProviderName, 'offline-fallback'>,
  env: Record<string, string | undefined> = process.env
): string {
  switch (provider) {
    case 'deepseek':
      return (env.DEEPSEEK_API_KEY || '').trim();
    case 'gemini':
      return (env.GEMINI_API_KEY || env.GOOGLE_AI_API_KEY || '').trim();
    case 'openai':
      return (env.OPENAI_API_KEY || '').trim();
    case 'anthropic':
      return (env.ANTHROPIC_API_KEY || '').trim();
    case 'openrouter':
      return (env.OPENROUTER_API_KEY || '').trim();
  }
}
