import type { LlmMessage } from './provider-adapter';

export interface AppendTurnParams {
  userId: string;
  conversationId?: string | null;
  courseSlug?: string | null;
  lessonId?: string | null;
  lessonCode?: string | null;
  unitCode?: string | null;
  persona: string;
  userMessage: string;
  assistantMessage: string;
  clientMsgId?: string | null;
  citations: any[];
  model: string;
  tokensIn: number;
  tokensOut: number;
  creditsCharged: number;
}

export async function loadConversationWindow(
  admin: any,
  userId: string,
  conversationId?: string | null,
  maxMessages: number = 8
): Promise<LlmMessage[]> {
  if (!conversationId || !admin || typeof admin.from !== 'function') return [];
  try {
    const { data, error } = await admin
      .from('ai_messages')
      .select('role, content')
      .eq('user_id', userId)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(Math.max(1, Math.min(maxMessages, 20)));

    if (error || !Array.isArray(data)) return [];
    return data
      .slice()
      .reverse()
      .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m: any) => ({ role: m.role, content: m.content }));
  } catch {
    return [];
  }
}

export async function appendConversationTurn(
  admin: any,
  params: AppendTurnParams
): Promise<{ conversationId: string }> {
  let convId = params.conversationId || '';
  if (!admin || typeof admin.from !== 'function') {
    return { conversationId: convId || 'local-conv' };
  }

  if (!convId) {
    const { data: created, error: convErr } = await admin
      .from('ai_conversations')
      .insert({
        user_id: params.userId,
        course_slug: params.courseSlug || null,
        lesson_id: params.lessonId || null,
        lesson_code: params.lessonCode || null,
        unit_code: params.unitCode || null,
        persona: params.persona || 'socratic',
        title: params.userMessage.slice(0, 80),
      })
      .select('id')
      .maybeSingle();
    if (convErr) throw new Error(`Failed to create ai_conversation: ${convErr.message}`);
    convId = String(created?.id || 'local-conv');
  } else if (convId !== 'local-conv') {
    const { data: existingConv, error: existingErr } = await admin
      .from('ai_conversations')
      .select('id, user_id')
      .eq('id', convId)
      .maybeSingle();
    if (existingErr) throw new Error(`Failed to verify ai_conversation: ${existingErr.message}`);
    if (!existingConv || String(existingConv.user_id) !== String(params.userId)) {
      throw new Error('CONVERSATION_FORBIDDEN');
    }
  }

  const userClientId = params.clientMsgId ? `${params.clientMsgId}:u` : null;
  const assistantClientId = params.clientMsgId ? `${params.clientMsgId}:a` : null;

  const messageRows = [
    {
      conversation_id: convId,
      user_id: params.userId,
      client_msg_id: userClientId,
      role: 'user',
      content: params.userMessage,
      citations: [],
      model: null,
      tokens_in: 0,
      tokens_out: 0,
      credits_charged: 0,
    },
    {
      conversation_id: convId,
      user_id: params.userId,
      client_msg_id: assistantClientId,
      role: 'assistant',
      content: params.assistantMessage,
      citations: params.citations || [],
      model: params.model,
      tokens_in: params.tokensIn,
      tokens_out: params.tokensOut,
      credits_charged: params.creditsCharged,
    },
  ];

  const writeRes = params.clientMsgId
    ? await admin.from('ai_messages').upsert(messageRows, {
        onConflict: 'user_id,client_msg_id',
        ignoreDuplicates: true,
      })
    : await admin.from('ai_messages').insert(messageRows);
  if (writeRes?.error) {
    throw new Error(`Failed to persist ai_messages: ${writeRes.error.message}`);
  }

  return { conversationId: convId };
}

export async function syncOfflineMessages(
  admin: any,
  userId: string,
  items: Array<{
    conversationId?: string;
    courseSlug?: string;
    lessonCode?: string;
    persona?: string;
    clientMsgId: string;
    userMessage: string;
    assistantMessage?: string;
  }>
): Promise<{ synced: number }> {
  if (!admin || typeof admin.from !== 'function' || !Array.isArray(items) || items.length === 0) {
    return { synced: 0 };
  }
  let synced = 0;
  const convByScope = new Map<string, string>();
  for (const item of items.slice(0, 50)) {
    if (!item?.clientMsgId || !item?.userMessage) continue;
    const scopeKey = `${item.courseSlug || ''}:${item.lessonCode || ''}`;
    const targetConvId = item.conversationId || convByScope.get(scopeKey) || null;
    const res = await appendConversationTurn(admin, {
      userId,
      conversationId: targetConvId,
      courseSlug: item.courseSlug || null,
      lessonCode: item.lessonCode || null,
      persona: item.persona || 'socratic',
      userMessage: item.userMessage,
      assistantMessage: item.assistantMessage || '',
      clientMsgId: item.clientMsgId,
      citations: [],
      model: 'offline-fallback',
      tokensIn: 0,
      tokensOut: 0,
      creditsCharged: 0,
    });
    if (!item.conversationId && res.conversationId && res.conversationId !== 'local-conv') {
      convByScope.set(scopeKey, res.conversationId);
    }
    synced++;
  }
  return { synced };
}

export async function listUserConversations(
  admin: any,
  userId: string,
  options: { courseSlug?: string; unitCode?: string; lessonCode?: string; limit?: number } = {}
) {
  if (!admin || typeof admin.from !== 'function' || !userId) return [];
  try {
    let q = admin
      .from('ai_conversations')
      .select('id, course_slug, lesson_id, lesson_code, persona, title, created_at, updated_at')
      .eq('user_id', userId);
    if (options.courseSlug && typeof q.eq === 'function') q = q.eq('course_slug', options.courseSlug);
    if (options.unitCode && typeof q.eq === 'function') q = q.eq('unit_code', options.unitCode);
    if (options.lessonCode && typeof q.eq === 'function') q = q.eq('lesson_code', options.lessonCode);
    if (typeof q.order === 'function') q = q.order('updated_at', { ascending: false });
    if (typeof q.limit === 'function') q = q.limit(Math.max(1, Math.min(options.limit ?? 20, 50)));
    const { data, error } = await q;
    if (error || !Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
}

export async function getConversationMessages(
  admin: any,
  userId: string,
  conversationId: string,
  limit = 60
) {
  if (!admin || typeof admin.from !== 'function' || !userId || !conversationId) return null;
  try {
    const { data: conv } = await admin
      .from('ai_conversations')
      .select('id, user_id, course_slug, lesson_code, persona, title')
      .eq('id', conversationId)
      .maybeSingle();
    if (!conv || String(conv.user_id) !== String(userId)) return null;

    let q = admin
      .from('ai_messages')
      .select('id, role, content, citations, model, credits_charged, created_at')
      .eq('user_id', userId)
      .eq('conversation_id', conversationId);
    if (typeof q.order === 'function') q = q.order('created_at', { ascending: true });
    if (typeof q.limit === 'function') q = q.limit(Math.max(1, Math.min(limit, 100)));
    const { data, error } = await q;
    if (error || !Array.isArray(data)) return { conversation: conv, messages: [] };
    return { conversation: conv, messages: data };
  } catch {
    return null;
  }
}
