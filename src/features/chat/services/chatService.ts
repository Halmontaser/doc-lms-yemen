// LMS Yemen Chat & Contact Core Service
import { supabase } from '../../../lib/supabase';
import { ContactItem, Conversation, ChatMessage, ChatParticipant, MessageType } from '../types';
import { DEMO_CONTACTS, DEMO_CONVERSATIONS, DEMO_MESSAGES } from '../constants';

const CHAT_SYNC_CHANNEL = 'lms-chat-sync';

// Base fallback storage keys
const LS_CONTACTS = 'lms_chat_contacts';
const LS_CONVERSATIONS = 'lms_chat_conversations';
const LS_MESSAGES_PREFIX = 'lms_chat_messages_';

// User-scoped isolated local storage keys
const getConvStorageKey = (userId?: string) => userId ? `lms_chat_conversations_${userId}` : LS_CONVERSATIONS;
const getMsgStorageKey = (userId?: string, convId?: string) => userId ? `lms_chat_messages_${userId}_${convId || 'default'}` : `${LS_MESSAGES_PREFIX}${convId || 'default'}`;
const getContactsStorageKey = (userId?: string) => userId ? `lms_chat_contacts_${userId}` : LS_CONTACTS;

const inMemoryCache = new Map<string, any>();

// Play sound chime using Web Audio API (low bandwidth, 0 dependencies)
export function playChatChime(type: 'sent' | 'received' = 'received') {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'sent') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  } catch {
    // Audio contexts blocked by browser autoplay policy are safely ignored
  }
}

class ChatService {
  private broadcastChannel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.broadcastChannel = new BroadcastChannel(CHAT_SYNC_CHANNEL);
      } catch {
        this.broadcastChannel = null;
      }
    }
  }

  // --- Local Storage Helpers ---
  private getLocal<T>(key: string, fallback: T): T {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem) {
        const data = localStorage.getItem(key);
        if (data) return JSON.parse(data);
      }
    } catch {
      // fallback
    }
    return inMemoryCache.has(key) ? inMemoryCache.get(key) : fallback;
  }

  private setLocal<T>(key: string, value: T): void {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.setItem) {
        localStorage.setItem(key, JSON.stringify(value));
      }
    } catch {
      // ignore
    }
    inMemoryCache.set(key, value);
  }

  // --- Broadcast Event across tabs ---
  private broadcast(event: { type: string; payload: any }) {
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage(event);
      } catch {
        // ignore
      }
    }
  }

  // ==========================================
  // 1. Contacts Aggregation
  // ==========================================
  async getContacts(currentUserId?: string, activeRole?: string): Promise<ContactItem[]> {
    try {
      const contacts: ContactItem[] = [];

      // A. Fetch Certified Teachers with real profile identities
      const { data: teachers } = await supabase
        .from('teacher_profiles')
        .select(`
          *,
          profiles:id (
            id,
            full_name,
            avatar_url,
            role
          )
        `)
        .limit(30);

      if (teachers && teachers.length > 0) {
        teachers.forEach((t: any) => {
          const authenticName = t.profiles?.full_name || t.full_name || (t.slug ? t.slug.replace(/-/g, ' ') : 'أستاذ معتمد');
          const authenticAvatar = t.profiles?.avatar_url || t.avatar_url;
          contacts.push({
            id: t.id || t.user_id,
            full_name: authenticName,
            role: 'teacher',
            avatar_url: authenticAvatar,
            specialization: t.specialization || 'التعليم العام',
            whatsapp_number: t.whatsapp_number,
            category: 'teachers',
            is_online: true,
            bio: t.bio,
            teacher_slug: t.slug
          });
        });
      } else {
        DEMO_CONTACTS.filter(c => c.category === 'teachers').forEach(c => contacts.push(c));
      }

      // B. Fetch Accepted Friends for Student
      if (currentUserId) {
        const { data: friendships } = await supabase
          .from('friendships')
          .select('*')
          .or(`user_id.eq.${currentUserId},friend_id.eq.${currentUserId}`)
          .eq('status', 'accepted');

        if (friendships && friendships.length > 0) {
          const friendIds = friendships.map(f => f.user_id === currentUserId ? f.friend_id : f.user_id);
          const { data: friendProfiles } = await supabase
            .from('profiles')
            .select('*')
            .in('id', friendIds);

          if (friendProfiles) {
            friendProfiles.forEach((fp: any) => {
              if (!contacts.some(c => c.id === fp.id)) {
                contacts.push({
                  id: fp.id,
                  full_name: fp.full_name || 'زميل دراسي',
                  role: fp.role || 'student',
                  avatar_url: fp.avatar_url,
                  grade: fp.grade || 'المرحلة الثانوية',
                  whatsapp_number: fp.phone,
                  category: 'friends',
                  is_online: Math.random() > 0.4
                });
              }
            });
          }
        }

        // C. Fetch Tutoring Booking Partners
        const { data: bookingOrders } = await supabase
          .from('teacher_booking_orders')
          .select('*')
          .or(`student_id.eq.${currentUserId},teacher_id.eq.${currentUserId}`)
          .order('created_at', { ascending: false })
          .limit(10);

        if (bookingOrders && bookingOrders.length > 0) {
          bookingOrders.forEach((bo: any) => {
            const isStudent = bo.student_id === currentUserId;
            const targetId = isStudent ? (bo.teacher_user_id || bo.teacher_id) : bo.student_id;
            const targetName = isStudent ? (bo.teacher_name || 'معلم خصوصي') : (bo.student_name || 'طالب');
            const targetPhone = isStudent ? bo.teacher_phone : bo.student_phone;
            const targetRole = isStudent ? 'teacher' : 'student';

            if (targetId && !contacts.some(c => c.id === targetId)) {
              contacts.push({
                id: targetId,
                full_name: targetName,
                role: targetRole,
                specialization: bo.offering_title || bo.subject,
                whatsapp_number: targetPhone,
                category: 'tutoring',
                booking_code: bo.order_code,
                offering_title: bo.offering_title,
                is_online: true,
                bio: `جلسة تدريس: ${bo.offering_title || bo.subject || 'مراجعة وزارية'}`
              });
            }
          });
        }

        // D. Fetch Linked Children or Parents
        if (activeRole === 'parent') {
          const { data: links } = await supabase
            .from('parent_student')
            .select('student_id, profiles!parent_student_student_id_fkey(*)')
            .eq('parent_id', currentUserId);

          if (links) {
            links.forEach((l: any) => {
              const student = l.profiles;
              if (student && !contacts.some(c => c.id === student.id)) {
                contacts.push({
                  id: student.id,
                  full_name: student.full_name,
                  role: 'student',
                  avatar_url: student.avatar_url,
                  grade: student.grade,
                  category: 'friends',
                  is_online: true
                });
              }
            });
          }
        }
      }

      // If no friends found, supply default demo peers
      if (!contacts.some(c => c.category === 'friends')) {
        DEMO_CONTACTS.filter(c => c.category === 'friends').forEach(c => contacts.push(c));
      }

      // Add school support admin contact
      contacts.push({
        id: 'admin-school-support',
        full_name: 'إدارة المدرسة والتوجيه التربوي',
        role: 'school_admin',
        school_name: 'المدرسة الرقمية الذكية',
        whatsapp_number: '+967772345678',
        is_online: true,
        category: 'admin',
        bio: 'الدعم التقني والتعليمي والإرشاد الأكاديمي'
      });

      if (contacts.length === 0) {
        return this.getLocal<ContactItem[]>(LS_CONTACTS, DEMO_CONTACTS);
      }

      this.setLocal(LS_CONTACTS, contacts);
      return contacts;
    } catch (err) {
      console.warn('[ChatService] Error fetching contacts, falling back to local/demo:', err);
      return this.getLocal<ContactItem[]>(LS_CONTACTS, DEMO_CONTACTS);
    }
  }

  // ==========================================
  // 2. Conversations Management
  // ==========================================
  async getConversations(userId: string): Promise<Conversation[]> {
    try {
      // 1. Fetch participant records for this user
      const { data: participations, error: pError } = await supabase
        .from('chat_participants')
        .select('conversation_id, role, last_read_at, is_pinned, is_muted')
        .eq('user_id', userId);

      if (pError || !participations || participations.length === 0) {
        return this.getLocal<Conversation[]>(LS_CONVERSATIONS, DEMO_CONVERSATIONS);
      }

      const convIds = participations.map(p => p.conversation_id);

      // 2. Fetch conversations
      const { data: convData, error: cError } = await supabase
        .from('chat_conversations')
        .select('*')
        .in('id', convIds)
        .order('last_message_at', { ascending: false });

      if (cError || !convData) {
        return this.getLocal<Conversation[]>(LS_CONVERSATIONS, DEMO_CONVERSATIONS);
      }

      // 3. Fetch other participants
      const { data: allParticipants } = await supabase
        .from('chat_participants')
        .select('*, profiles:user_id(id, full_name, avatar_url, role)')
        .in('conversation_id', convIds);

      const conversations: Conversation[] = convData.map((conv: any) => {
        const myPart = participations.find(p => p.conversation_id === conv.id);
        const parts = (allParticipants || []).filter((p: any) => p.conversation_id === conv.id);
        const other = parts.find((p: any) => p.user_id !== userId);

        return {
          id: conv.id,
          type: conv.type,
          title: conv.title || other?.profiles?.full_name || 'محادثة',
          metadata: conv.metadata,
          created_by: conv.created_by,
          last_message_text: conv.last_message_text,
          last_message_at: conv.last_message_at,
          created_at: conv.created_at,
          updated_at: conv.updated_at,
          participants: parts.map((p: any) => ({
            id: p.id,
            conversation_id: p.conversation_id,
            user_id: p.user_id,
            role: p.role,
            last_read_at: p.last_read_at,
            profile: p.profiles
          })),
          other_participant: other ? {
            id: other.id,
            conversation_id: other.conversation_id,
            user_id: other.user_id,
            role: other.role,
            profile: other.profiles
          } : undefined,
          unread_count: 0,
          is_pinned: myPart?.is_pinned || false,
          is_muted: myPart?.is_muted || false
        };
      });

      this.setLocal(LS_CONVERSATIONS, conversations);
      return conversations;
    } catch (err) {
      console.warn('[ChatService] Error fetching conversations, using local/demo:', err);
      return this.getLocal<Conversation[]>(LS_CONVERSATIONS, DEMO_CONVERSATIONS);
    }
  }

  // ==========================================
  // 3. Get or Create Direct Conversation
  // ==========================================
  async getOrCreateDirectConversation(userId: string, targetContact: ContactItem): Promise<Conversation> {
    try {
      // Find if an existing 1-on-1 conversation exists
      const { data: myConvs } = await supabase
        .from('chat_participants')
        .select('conversation_id')
        .eq('user_id', userId);

      if (myConvs && myConvs.length > 0) {
        const convIds = myConvs.map(c => c.conversation_id);
        const { data: match } = await supabase
          .from('chat_participants')
          .select('conversation_id')
          .in('conversation_id', convIds)
          .eq('user_id', targetContact.id)
          .limit(1);

        if (match && match.length > 0) {
          const convId = match[0].conversation_id;
          const { data: existingConv } = await supabase
            .from('chat_conversations')
            .select('*')
            .eq('id', convId)
            .single();

          if (existingConv) {
            return {
              id: existingConv.id,
              type: existingConv.type,
              title: targetContact.full_name,
              last_message_text: existingConv.last_message_text,
              last_message_at: existingConv.last_message_at,
              unread_count: 0,
              participants: [
                { conversation_id: existingConv.id, user_id: userId },
                {
                  conversation_id: existingConv.id,
                  user_id: targetContact.id,
                  profile: {
                    id: targetContact.id,
                    full_name: targetContact.full_name,
                    avatar_url: targetContact.avatar_url,
                    role: targetContact.role,
                    whatsapp_number: targetContact.whatsapp_number
                  }
                }
              ],
              other_participant: {
                conversation_id: existingConv.id,
                user_id: targetContact.id,
                profile: {
                  id: targetContact.id,
                  full_name: targetContact.full_name,
                  avatar_url: targetContact.avatar_url,
                  role: targetContact.role,
                  whatsapp_number: targetContact.whatsapp_number
                }
              }
            };
          }
        }
      }

      // Create new conversation in Supabase
      const { data: newConv, error: createErr } = await supabase
        .from('chat_conversations')
        .insert({
          type: 'direct',
          title: targetContact.full_name,
          created_by: userId,
          last_message_text: 'تم بدء المحادثة 🌿',
          last_message_at: new Date().toISOString()
        })
        .select('*')
        .single();

      if (createErr || !newConv) throw createErr || new Error('Could not create conversation');

      // Add both participants
      await supabase.from('chat_participants').insert([
        { conversation_id: newConv.id, user_id: userId, role: 'admin' },
        { conversation_id: newConv.id, user_id: targetContact.id, role: 'member' }
      ]);

      const conv: Conversation = {
        id: newConv.id,
        type: newConv.type,
        title: targetContact.full_name,
        last_message_text: newConv.last_message_text,
        last_message_at: newConv.last_message_at,
        unread_count: 0,
        participants: [
          { conversation_id: newConv.id, user_id: userId },
          {
            conversation_id: newConv.id,
            user_id: targetContact.id,
            profile: {
              id: targetContact.id,
              full_name: targetContact.full_name,
              avatar_url: targetContact.avatar_url,
              role: targetContact.role,
              whatsapp_number: targetContact.whatsapp_number
            }
          }
        ],
        other_participant: {
          conversation_id: newConv.id,
          user_id: targetContact.id,
          profile: {
            id: targetContact.id,
            full_name: targetContact.full_name,
            avatar_url: targetContact.avatar_url,
            role: targetContact.role,
            whatsapp_number: targetContact.whatsapp_number
          }
        }
      };

      return conv;
    } catch (err) {
      console.warn('[ChatService] Falling back to local conversation creation:', err);
      // Fallback in local state
      const existingLocal = this.getLocal<Conversation[]>(LS_CONVERSATIONS, DEMO_CONVERSATIONS);
      const matched = existingLocal.find(c => 
        c.participants.some(p => p.user_id === targetContact.id)
      );

      if (matched) return matched;

      const newId = `conv-local-${Date.now()}`;
      const newConv: Conversation = {
        id: newId,
        type: 'direct',
        title: targetContact.full_name,
        last_message_text: 'تم بدء المحادثة 🌿',
        last_message_at: new Date().toISOString(),
        unread_count: 0,
        participants: [
          { conversation_id: newId, user_id: userId },
          {
            conversation_id: newId,
            user_id: targetContact.id,
            profile: {
              id: targetContact.id,
              full_name: targetContact.full_name,
              avatar_url: targetContact.avatar_url,
              role: targetContact.role,
              whatsapp_number: targetContact.whatsapp_number
            }
          }
        ],
        other_participant: {
          conversation_id: newId,
          user_id: targetContact.id,
          profile: {
            id: targetContact.id,
            full_name: targetContact.full_name,
            avatar_url: targetContact.avatar_url,
            role: targetContact.role,
            whatsapp_number: targetContact.whatsapp_number
          }
        }
      };

      this.setLocal(LS_CONVERSATIONS, [newConv, ...existingLocal]);
      return newConv;
    }
  }

  // ==========================================
  // 4. Messages Management
  // ==========================================
  async getMessages(conversationId: string): Promise<ChatMessage[]> {
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error || !data) {
        return this.getLocal<ChatMessage[]>(`${LS_MESSAGES_PREFIX}${conversationId}`, DEMO_MESSAGES[conversationId] || []);
      }

      if (data.length === 0) {
        const local = this.getLocal<ChatMessage[]>(`${LS_MESSAGES_PREFIX}${conversationId}`, []);
        if (local.length > 0) return local;
        return DEMO_MESSAGES[conversationId] || [];
      }

      this.setLocal(`${LS_MESSAGES_PREFIX}${conversationId}`, data);
      return data;
    } catch (err) {
      return this.getLocal<ChatMessage[]>(`${LS_MESSAGES_PREFIX}${conversationId}`, DEMO_MESSAGES[conversationId] || []);
    }
  }

  async sendMessage(params: {
    conversationId: string;
    senderId: string;
    senderName?: string;
    senderAvatar?: string | null;
    content: string;
    type?: MessageType;
    metadata?: Record<string, any>;
  }): Promise<ChatMessage> {
    const timestamp = new Date().toISOString();
    const tempId = `msg-${Date.now()}`;

    const newMsg: ChatMessage = {
      id: tempId,
      conversation_id: params.conversationId,
      sender_id: params.senderId,
      sender_name: params.senderName,
      sender_avatar: params.senderAvatar,
      content: params.content,
      type: params.type || 'text',
      metadata: params.metadata || {},
      is_read: false,
      created_at: timestamp,
      status: 'sending'
    };

    // Play subtle audio chime for outgoing message
    playChatChime('sent');

    // Optimistically cache locally
    const currentMsgs = this.getLocal<ChatMessage[]>(`${LS_MESSAGES_PREFIX}${params.conversationId}`, []);
    this.setLocal(`${LS_MESSAGES_PREFIX}${params.conversationId}`, [...currentMsgs, { ...newMsg, status: 'sent' }]);

    // Broadcast multi-tab 0ms sync
    this.broadcast({
      type: 'chat:message_sent',
      payload: { ...newMsg, status: 'sent' }
    });

    try {
      // 1. Insert message into Supabase
      const { data, error } = await supabase
        .from('chat_messages')
        .insert({
          conversation_id: params.conversationId,
          sender_id: params.senderId,
          content: params.content,
          type: params.type || 'text',
          metadata: params.metadata || {},
          is_read: false
        })
        .select('*')
        .single();

      if (error || !data) throw error || new Error('Failed to insert message');

      // 2. Update conversation last message
      await supabase
        .from('chat_conversations')
        .update({
          last_message_text: params.content,
          last_message_at: timestamp,
          updated_at: timestamp
        })
        .eq('id', params.conversationId);

      return {
        ...data,
        sender_name: params.senderName,
        sender_avatar: params.senderAvatar,
        status: 'sent'
      };
    } catch (err) {
      console.warn('[ChatService] Online insert skipped/failed, keeping local message:', err);
      return {
        ...newMsg,
        status: 'sent'
      };
    }
  }

  // ==========================================
  // 5. Realtime Subscriptions
  // ==========================================
  subscribeToConversation(
    conversationId: string, 
    onNewMessage: (msg: ChatMessage) => void
  ): () => void {
    // 1. Multi-tab listener
    const handleBroadcast = (ev: MessageEvent) => {
      if (ev.data?.type === 'chat:message_sent' && ev.data?.payload?.conversation_id === conversationId) {
        onNewMessage(ev.data.payload);
      }
    };

    if (this.broadcastChannel) {
      this.broadcastChannel.addEventListener('message', handleBroadcast);
    }

    // 2. Supabase Realtime channel
    const channelName = `chat:${conversationId}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `conversation_id=eq.${conversationId}`
        },
        (payload: any) => {
          const incoming: ChatMessage = {
            ...payload.new,
            status: 'delivered'
          };
          playChatChime('received');
          onNewMessage(incoming);
        }
      )
      .subscribe();

    return () => {
      if (this.broadcastChannel) {
        this.broadcastChannel.removeEventListener('message', handleBroadcast);
      }
      supabase.removeChannel(channel);
    };
  }
}

export const chatService = new ChatService();
