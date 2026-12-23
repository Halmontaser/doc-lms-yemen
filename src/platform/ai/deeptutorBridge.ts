/**
 * src/platform/ai/deeptutorBridge.ts
 * Platform Core v3 seam (plan §10 / Law 11): exposes the battle-tested
 * api/_lib/ai engine through kernel-compatible shapes (AIProvider, guard
 * functions, cost meter) WITHOUT rewriting it. Structural typing means this
 * file imports nothing from the kernel — main's src/platform/ai can consume
 * it directly after this branch merges.
 */
import { executeChatWithFailover } from '../../../api/_lib/ai/provider-adapter';
import { sanitizeAndFencePrompt } from '../../../api/_lib/ai/guardrails';
import { CREDIT_COST_TABLE } from '../../../api/_lib/ai/config';

const CAPABILITY_TO_TASK: Record<string, 'tutor_chat' | 'lesson_plan' | 'assessment'> = {
  chat: 'tutor_chat',
  generate: 'lesson_plan',
  grade: 'assessment',
};

export function createLocalDeepTutorProvider() {
  return {
    name: 'local-deeptutor',
    capabilities: ['chat', 'generate', 'grade'] as string[],
    async generate(request: {
      capability?: string;
      messages?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
      input?: unknown;
      purpose?: string;
      maxTokens?: number;
      model?: string;
    }) {
      const task = CAPABILITY_TO_TASK[request?.capability ?? 'chat'] ?? 'tutor_chat';
      const messages = Array.isArray(request?.messages) && request.messages.length > 0
        ? request.messages.map((m) => ({ role: m.role, content: m.content }))
        : [{ role: 'user' as const, content: String(request?.input ?? '') }];
      const res = await executeChatWithFailover({ task, jsonMode: false, messages, maxTokens: request?.maxTokens });
      return {
        text: res.text,
        model: res.model,
        provider: res.provider,
        fallbackUsed: res.fallbackUsed,
        usage: { promptTokens: res.tokensIn, completionTokens: res.tokensOut },
      };
    },
  };
}

export function createPurposeAwareInputGuard() {
  return (request: { messages?: Array<{ content: string }>; input?: unknown }) => {
    const text = String(request?.messages?.[0]?.content ?? request?.input ?? '');
    const bundle = sanitizeAndFencePrompt(text, [], 'student');
    return bundle.blocked
      ? { allowed: false, reason: 'guardrail-blocked', flags: [bundle.blockReason ?? ''] }
      : { allowed: true };
  };
}

export function createGroundedOutputGuard() {
  return (response: { text?: string; fallbackUsed?: boolean }) => {
    if (response?.fallbackUsed === true) return { allowed: true, reason: 'offline-fallback' };
    if (!response?.text || response.text.trim().length < 2) return { allowed: false, reason: 'empty-output' };
    return { allowed: true };
  };
}

export function localCostMeter(model: string, tokensIn: number, tokensOut: number): number {
  const rate = CREDIT_COST_TABLE[model] ?? CREDIT_COST_TABLE['deepseek-chat'];
  const cost = (tokensIn / 1000) * rate.inputPer1k + (tokensOut / 1000) * rate.outputPer1k;
  return Math.max(rate.minCharge, Math.round(cost * 100) / 100);
}