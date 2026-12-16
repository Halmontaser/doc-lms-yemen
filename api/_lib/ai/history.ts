import type { LlmMessage } from './provider-adapter';

export interface AppendTurnParams {
  userId: string;
  conversationId?: string | null;
  courseSlug?: string | null;
  lessonId?: string | null;
  lessonCode?: string | null;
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
    const { data: created } = await admin
      .from('ai_conversations')
      .insert({
        user_id: params.userId,
        course_slug: params.courseSlug || null,
        lesson_id: params.lessonId || null,
        lesson_code: params.lessonCode || null,
        persona: params.persona || 'socratic',
        title: params.userMessage.slice(0, 80),
      })
      .select('id')
      .maybeSingle();
    convId = String(created?.id || 'local-conv');
  }

  const userClientId = params.clientMsgId ? `${params.clientMsgId}:u` : null;
  const assistantClientId = params.clientMsgId ? `${params.clientMsgId}:a` : null;

  await admin.from('ai_messages').insert([
    {
      conversation_id: convId,
      user_id: params.userId,
      client_msg_id: userClientId,
      role: 'user',
      content: params.userMessage,
      citations: [],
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
  ]);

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
  for (const item of items.slice(0, 50)) {
    if (!item?.clientMsgId || !item?.userMessage) continue;
    await appendConversationTurn(admin, {
      userId,
      conversationId: item.conversationId || null,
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
    synced++;
  }
  return { synced };
}
