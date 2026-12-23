// LMS Yemen Chat & Contact Core Service
import { supabase } from '../../../lib/supabase';
import { ContactItem, Conversation, ChatMessage, ChatParticipant, MessageType, MessageStatus, TypingPayload, MessageReactionMap, QuotedReply, PresenceStatus, UserPresence } from '../types';
import { DEMO_CONTACTS, DEMO_CONVERSATIONS, DEMO_MESSAGES } from '../constants';

const CHAT_SYNC_CHANNEL = 'lms-chat-sync';
const CHAT_SOUND_KEY = 'lms_chat_sound_muted';

// Arabic Relative Last Seen Formatter
export function formatLastSeen(isoDate?: string | null): string {
  if (!isoDate) return 'غير متصل';
  try {
    const date = new Date(isoDate);
    if (isNaN(date.getTime())) return 'غير متصل';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffMins < 1) return 'منذ لحظات';
    if (diffMins < 60) return `منذ ${diffMins} دقيقة`;

    const isToday = date.toDateString() === now.toDateString();
    const timeStr = date.toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' });

    if (isToday) return `اليوم ${timeStr}`;

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return `أمس ${timeStr}`;
    }

    return date.toLocaleDateString('ar-YE', { month: 'short', day: 'numeric' });
  } catch {
    return 'غير متصل';
  }
}

// Base fallback storage keys
const LS_CONTACTS = 'lms_chat_contacts';
const LS_CONVERSATIONS = 'lms_chat_conversations';
const LS_MESSAGES_PREFIX = 'lms_chat_messages_';

// User-scoped isolated local storage keys (Prevents cross-account data leaks)
export const getConvStorageKey = (userId?: string) => userId ? `lms_chat_conversations_${userId}` : LS_CONVERSATIONS;
export const getMsgStorageKey = (userId?: string, convId?: string) => userId ? `lms_chat_messages_${userId}_${convId || 'default'}` : `${LS_MESSAGES_PREFIX}${convId || 'default'}`;
export const getContactsStorageKey = (userId?: string) => userId ? `lms_chat_contacts_${userId}` : LS_CONTACTS;

// In-Memory map for zero-latency 0ms access
const inMemoryCache = new Map<string, any>();

// Student & User Phone Privacy Masking
export function maskPhoneNumber(phone?: string | null): string | null {
  if (!phone) return null;
  const clean = phone.trim();
  if (clean.length < 7) return '******';
  return clean.slice(0, 3) + '***' + clean.slice(-3);
}

let memorySoundMuted = false;

// Sound toggle persistence with in-memory fallback for SSR / tests
export function isChatSoundMuted(): boolean {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem) {
      return localStorage.getItem(CHAT_SOUND_KEY) === 'true';
    }
  } catch {
    // ignore
  }
  return memorySoundMuted;
}

export function setChatSoundMuted(muted: boolean): void {
  memorySoundMuted = muted;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.setItem) {
      localStorage.setItem(CHAT_SOUND_KEY, String(muted));
    }
  } catch {
    // ignore
  }
}

// Play sound chime using Web Audio API (low bandwidth, 0 dependencies)
export function playChatChime(type: 'sent' | 'received' = 'received') {
  if (typeof window === 'undefined') return;
  if (isChatSoundMuted()) return;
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

  // --- Local Storage Helpers with in-memory fast tier ---
  private getLocal<T>(key: string, fallback: T): T {
    if (inMemoryCache.has(key)) {
      return inMemoryCache.get(key);
    }
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem) {
        const data = localStorage.getItem(key);
        if (data) {
          const parsed = JSON.parse(data);
          inMemoryCache.set(key, parsed);
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    return fallback;
  }

  private setLocal<T>(key: string, value: T): void {
    inMemoryCache.set(key, value);
    try {
      if (typeof localStorage !== 'undefined' && localStorage.setItem) {
        localStorage.setItem(key, JSON.stringify(value));
      }
    } catch {
      // ignore
    }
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
  // 1. Contacts Aggregation & Privacy Guard
  // ==========================================
  async getContacts(currentUserId?: string, activeRole?: string): Promise<ContactItem[]> {
    const storageKey = getContactsStorageKey(currentUserId);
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

      // B. Fetch Accepted Friends with Phone Privacy Protection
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
            const isAuthorizedToViewPhone = activeRole === 'teacher' || activeRole === 'admin' || activeRole === 'school_admin';
            friendProfiles.forEach((fp: any) => {
              if (!contacts.some(c => c.id === fp.id)) {
                contacts.push({
                  id: fp.id,
                  full_name: fp.full_name || 'زميل دراسي',
                  role: fp.role || 'student',
                  avatar_url: fp.avatar_url,
                  grade: fp.grade || 'المرحلة الثانوية',
                  whatsapp_number: isAuthorizedToViewPhone ? fp.phone : maskPhoneNumber(fp.phone),
                  category: 'friends',
                  is_online: true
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
            .select('student_id')
            .eq('parent_id', currentUserId);

          const studentIds = Array.from(new Set((links || []).map((l: any) => l?.student_id).filter(Boolean)));
          if (studentIds.length > 0) {
            const { data: profs } = await supabase
              .from('profiles')
              .select('*')
              .in('id', studentIds);
            (profs || []).forEach((student: any) => {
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

      // If no friends found, supply default demo peers with masked numbers for safety
      if (!contacts.some(c => c.category === 'friends')) {
        DEMO_CONTACTS.filter(c => c.category === 'friends').forEach(c => {
          contacts.push({
            ...c,
            whatsapp_number: maskPhoneNumber(c.whatsapp_number)
          });
        });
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

      // Merge user-added custom contacts from local cache
      const existingLocal = this.getLocal<ContactItem[]>(storageKey, []);
      existingLocal.forEach(c => {
        if (!contacts.some(existing => existing.id === c.id || (c.whatsapp_number && existing.whatsapp_number === c.whatsapp_number))) {
          contacts.unshift(c);
        }
      });

      if (contacts.length === 0) {
        return this.getLocal<ContactItem[]>(storageKey, DEMO_CONTACTS);
      }

      this.setLocal(storageKey, contacts);
      return contacts;
    } catch (err) {
      console.warn('[ChatService] Error fetching contacts, falling back to user local cache:', err);
      return this.getLocal<ContactItem[]>(storageKey, DEMO_CONTACTS);
    }
  }

  // ==========================================
  // 2. Conversations Management & Unread Counts
  // ==========================================
  async getConversations(userId: string): Promise<Conversation[]> {
    const storageKey = getConvStorageKey(userId);
    try {
      // 1. Fetch participant records for this user
      const { data: participations, error: pError } = await supabase
        .from('chat_participants')
        .select('conversation_id, role, last_read_at, is_pinned, is_muted')
        .eq('user_id', userId);

      if (pError || !participations || participations.length === 0) {
        return this.getLocal<Conversation[]>(storageKey, DEMO_CONVERSATIONS);
      }

      const convIds = participations.map(p => p.conversation_id);

      // 2. Fetch conversations
      const { data: convData, error: cError } = await supabase
        .from('chat_conversations')
        .select('*')
        .in('id', convIds)
        .order('last_message_at', { ascending: false });

      if (cError || !convData) {
        return this.getLocal<Conversation[]>(storageKey, DEMO_CONVERSATIONS);
      }

      // 3. Fetch other participants
      const { data: allParticipants } = await supabase
        .from('chat_participants')
        .select('*, profiles:user_id(id, full_name, avatar_url, role)')
        .in('conversation_id', convIds);

      // 4. Fetch recent unread messages to compute real unread counts
      const { data: recentMsgs } = await supabase
        .from('chat_messages')
        .select('id, conversation_id, sender_id, created_at, is_read')
        .in('conversation_id', convIds)
        .neq('sender_id', userId)
        .eq('is_read', false);

      const conversations: Conversation[] = convData.map((conv: any) => {
        const myPart = participations.find(p => p.conversation_id === conv.id);
        const parts = (allParticipants || []).filter((p: any) => p.conversation_id === conv.id);
        const other = parts.find((p: any) => p.user_id !== userId);

        // Compute unread count for this conversation
        const unreadCount = (recentMsgs || []).filter(
          m => m.conversation_id === conv.id &&
               (!myPart?.last_read_at || new Date(m.created_at) > new Date(myPart.last_read_at))
        ).length;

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
          unread_count: unreadCount,
          is_pinned: myPart?.is_pinned || false,
          is_muted: myPart?.is_muted || false
        };
      });

      this.setLocal(storageKey, conversations);
      return conversations;
    } catch (err) {
      console.warn('[ChatService] Error fetching conversations, using local cache:', err);
      return this.getLocal<Conversation[]>(storageKey, DEMO_CONVERSATIONS);
    }
  }

  // ==========================================
  // 3. Mark Conversation As Read
  // ==========================================
  async markConversationAsRead(conversationId: string, userId: string): Promise<void> {
    const timestamp = new Date().toISOString();
    const convKey = getConvStorageKey(userId);
    const msgKey = getMsgStorageKey(userId, conversationId);

    // Fast in-memory & local update (0ms latency)
    const existingConvs = this.getLocal<Conversation[]>(convKey, []);
    const updatedConvs = existingConvs.map(c => {
      if (c.id === conversationId) {
        return { ...c, unread_count: 0 };
      }
      return c;
    });
    this.setLocal(convKey, updatedConvs);

    const existingMsgs = this.getLocal<ChatMessage[]>(msgKey, []);
    const updatedMsgs = existingMsgs.map(m => {
      if (m.sender_id !== userId) {
        return { ...m, is_read: true, status: 'read' as MessageStatus };
      }
      return m;
    });
    this.setLocal(msgKey, updatedMsgs);

    // Multi-tab and cross-participant read receipts broadcast
    this.broadcast({
      type: 'chat:messages_read',
      payload: {
        conversationId,
        readerId: userId,
        readAt: timestamp
      }
    });

    // Background DB sync
    try {
      await supabase
        .from('chat_participants')
        .update({ last_read_at: timestamp })
        .match({ conversation_id: conversationId, user_id: userId });

      await supabase
        .from('chat_messages')
        .update({ is_read: true })
        .match({ conversation_id: conversationId })
        .neq('sender_id', userId);
    } catch (err) {
      // Local state is already updated
    }
  }

  // ==========================================
  // 4. Get or Create Direct Conversation
  // ==========================================
  async getOrCreateDirectConversation(userId: string, targetContact: ContactItem): Promise<Conversation> {
    const convKey = getConvStorageKey(userId);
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

      // Cache locally under user
      const existingLocal = this.getLocal<Conversation[]>(convKey, DEMO_CONVERSATIONS);
      this.setLocal(convKey, [conv, ...existingLocal]);
      return conv;
    } catch (err) {
      console.warn('[ChatService] Falling back to local conversation creation:', err);
      const existingLocal = this.getLocal<Conversation[]>(convKey, DEMO_CONVERSATIONS);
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

      this.setLocal(convKey, [newConv, ...existingLocal]);
      return newConv;
    }
  }

  // ==========================================
  // 5. Messages Management
  // ==========================================
  async getMessages(conversationId: string, userId?: string): Promise<ChatMessage[]> {
    const msgKey = getMsgStorageKey(userId, conversationId);
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error || !data) {
        return this.getLocal<ChatMessage[]>(msgKey, DEMO_MESSAGES[conversationId] || []);
      }

      if (data.length === 0) {
        const local = this.getLocal<ChatMessage[]>(msgKey, []);
        if (local.length > 0) return local;
        return DEMO_MESSAGES[conversationId] || [];
      }

      this.setLocal(msgKey, data);
      return data;
    } catch (err) {
      return this.getLocal<ChatMessage[]>(msgKey, DEMO_MESSAGES[conversationId] || []);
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
    const msgKey = getMsgStorageKey(params.senderId, params.conversationId);
    const convKey = getConvStorageKey(params.senderId);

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
    const currentMsgs = this.getLocal<ChatMessage[]>(msgKey, []);
    this.setLocal(msgKey, [...currentMsgs, { ...newMsg, status: 'sent' }]);

    // Update conversation last message in local cache
    const existingConvs = this.getLocal<Conversation[]>(convKey, []);
    const updatedConvs = existingConvs.map(c => {
      if (c.id === params.conversationId) {
        return {
          ...c,
          last_message_text: params.content,
          last_message_at: timestamp
        };
      }
      return c;
    });
    this.setLocal(convKey, updatedConvs);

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

      // 2. Update conversation last message in Supabase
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
  // 6. Realtime Subscriptions
  // ==========================================
  subscribeToConversation(
    conversationId: string, 
    onNewMessage: (msg: ChatMessage) => void,
    onMessagesRead?: (payload: { conversationId: string; readerId: string; readAt: string }) => void
  ): () => void {
    // 1. Multi-tab listener
    const handleBroadcast = (ev: MessageEvent) => {
      if (ev.data?.type === 'chat:message_sent' && ev.data?.payload?.conversation_id === conversationId) {
        onNewMessage(ev.data.payload);
      }
      if (ev.data?.type === 'chat:messages_read' && ev.data?.payload?.conversationId === conversationId) {
        onMessagesRead?.(ev.data.payload);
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
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'chat_messages',
          filter: `conversation_id=eq.${conversationId}`
        },
        (payload: any) => {
          if (payload.new?.is_read && onMessagesRead) {
            onMessagesRead({
              conversationId,
              readerId: payload.new.sender_id,
              readAt: payload.new.updated_at || new Date().toISOString()
            });
          }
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

  // Multi-tab listener for any sent/received message across conversations
  subscribeToAllConversations(
    onMessage: (msg: ChatMessage) => void
  ): () => void {
    const handleBroadcast = (ev: MessageEvent) => {
      if (ev.data?.type === 'chat:message_sent' && ev.data?.payload) {
        onMessage(ev.data.payload);
      }
    };

    if (this.broadcastChannel) {
      this.broadcastChannel.addEventListener('message', handleBroadcast);
    }

    return () => {
      if (this.broadcastChannel) {
        this.broadcastChannel.removeEventListener('message', handleBroadcast);
      }
    };
  }

  // ==========================================
  // 7. Message Reactions
  // ==========================================
  async toggleMessageReaction(params: {
    conversationId: string;
    messageId: string;
    emoji: string;
    userId: string;
  }): Promise<MessageReactionMap> {
    const msgKey = getMsgStorageKey(params.userId, params.conversationId);
    let existingMsgs = this.getLocal<ChatMessage[]>(msgKey, []);

    // If message is not found under this user's storage key, search across in-memory cache or demo messages
    if (!existingMsgs.some(m => m.id === params.messageId)) {
      for (const [key, val] of inMemoryCache.entries()) {
        if (key.includes(params.conversationId) && Array.isArray(val) && val.some((m: any) => m.id === params.messageId)) {
          existingMsgs = [...val];
          break;
        }
      }
      if (!existingMsgs.some(m => m.id === params.messageId)) {
        const demo = DEMO_MESSAGES[params.conversationId] || [];
        if (demo.some(m => m.id === params.messageId)) {
          existingMsgs = [...demo];
        }
      }
    }

    let updatedReactions: MessageReactionMap = {};

    const updatedMsgs = existingMsgs.map(msg => {
      if (msg.id === params.messageId) {
        const metadata = { ...(msg.metadata || {}) };
        const reactions: MessageReactionMap = { ...(metadata.reactions || {}) };
        const currentUsers = new Set(reactions[params.emoji] || []);

        if (currentUsers.has(params.userId)) {
          currentUsers.delete(params.userId);
        } else {
          currentUsers.add(params.userId);
        }

        if (currentUsers.size > 0) {
          reactions[params.emoji] = Array.from(currentUsers);
        } else {
          delete reactions[params.emoji];
        }

        metadata.reactions = reactions;
        updatedReactions = reactions;
        return { ...msg, metadata };
      }
      return msg;
    });

    this.setLocal(msgKey, updatedMsgs);

    // Multi-tab broadcast
    this.broadcast({
      type: 'chat:message_reaction',
      payload: {
        conversationId: params.conversationId,
        messageId: params.messageId,
        reactions: updatedReactions
      }
    });

    // Supabase update if online
    try {
      const targetMsg = updatedMsgs.find(m => m.id === params.messageId);
      if (targetMsg) {
        await supabase
          .from('chat_messages')
          .update({ metadata: targetMsg.metadata })
          .eq('id', params.messageId);
      }
    } catch {
      // Local state is already updated
    }

    return updatedReactions;
  }

  // ==========================================
  // 8. Pin & Mute Conversations
  // ==========================================
  async togglePinConversation(conversationId: string, userId: string): Promise<boolean> {
    const convKey = getConvStorageKey(userId);
    const existingConvs = this.getLocal<Conversation[]>(convKey, DEMO_CONVERSATIONS);
    let newPinned = false;
    let found = false;

    const updated = existingConvs.map(c => {
      if (c.id === conversationId) {
        found = true;
        newPinned = !c.is_pinned;
        return { ...c, is_pinned: newPinned };
      }
      return c;
    });

    if (!found) {
      newPinned = true;
      updated.push({
        id: conversationId,
        type: 'direct',
        title: 'محادثة',
        is_pinned: true,
        unread_count: 0,
        participants: []
      });
    }

    this.setLocal(convKey, updated);

    try {
      await supabase
        .from('chat_participants')
        .update({ is_pinned: newPinned })
        .match({ conversation_id: conversationId, user_id: userId });
    } catch {
      // Fallback already saved locally
    }

    return newPinned;
  }

  async toggleMuteConversation(conversationId: string, userId: string): Promise<boolean> {
    const convKey = getConvStorageKey(userId);
    const existingConvs = this.getLocal<Conversation[]>(convKey, DEMO_CONVERSATIONS);
    let newMuted = false;
    let found = false;

    const updated = existingConvs.map(c => {
      if (c.id === conversationId) {
        found = true;
        newMuted = !c.is_muted;
        return { ...c, is_muted: newMuted };
      }
      return c;
    });

    if (!found) {
      newMuted = true;
      updated.push({
        id: conversationId,
        type: 'direct',
        title: 'محادثة',
        is_muted: true,
        unread_count: 0,
        participants: []
      });
    }

    this.setLocal(convKey, updated);

    try {
      await supabase
        .from('chat_participants')
        .update({ is_muted: newMuted })
        .match({ conversation_id: conversationId, user_id: userId });
    } catch {
      // Fallback already saved locally
    }

    return newMuted;
  }

  // ==========================================
  // 9. Realtime Typing Indicators
  // ==========================================
  sendTypingIndicator(params: {
    conversationId: string;
    userId: string;
    userName: string;
    isTyping: boolean;
  }): void {
    const payload: TypingPayload = {
      conversationId: params.conversationId,
      userId: params.userId,
      userName: params.userName,
      isTyping: params.isTyping
    };

    this.broadcast({
      type: 'chat:typing',
      payload
    });

    try {
      const channel = supabase.channel(`chat:${params.conversationId}`);
      channel.send({
        type: 'broadcast',
        event: 'typing',
        payload
      });
    } catch {
      // ignore
    }
  }

  subscribeToTyping(
    conversationId: string,
    onTyping: (payload: TypingPayload) => void
  ): () => void {
    const handleBroadcast = (ev: MessageEvent) => {
      if (ev.data?.type === 'chat:typing' && ev.data?.payload?.conversationId === conversationId) {
        onTyping(ev.data.payload);
      }
    };

    if (this.broadcastChannel) {
      this.broadcastChannel.addEventListener('message', handleBroadcast);
    }

    const channelName = `chat:${conversationId}`;
    const channel = supabase
      .channel(channelName)
      .on('broadcast', { event: 'typing' }, (payload: any) => {
        if (payload?.payload?.conversationId === conversationId) {
          onTyping(payload.payload);
        }
      })
      .subscribe();

    return () => {
      if (this.broadcastChannel) {
        this.broadcastChannel.removeEventListener('message', handleBroadcast);
      }
      supabase.removeChannel(channel);
    };
  }

  // ==========================================
  // 10. Add New Contact by Phone / Slug / Name
  // ==========================================
  async addNewContact(currentUserId: string, query: string): Promise<ContactItem> {
    const cleanQuery = query.trim();
    const storageKey = getContactsStorageKey(currentUserId);
    const existing = this.getLocal<ContactItem[]>(storageKey, []);

    // 1. Try search teacher_profiles by phone, slug, or specialization
    try {
      const { data: teachers } = await supabase
        .from('teacher_profiles')
        .select(`
          *,
          profiles:id (
            id,
            full_name,
            avatar_url,
            role,
            phone
          )
        `)
        .or(`slug.ilike.%${cleanQuery}%,whatsapp_number.ilike.%${cleanQuery}%,bio.ilike.%${cleanQuery}%`)
        .limit(1);

      if (teachers && teachers.length > 0) {
        const t = teachers[0];
        const newContact: ContactItem = {
          id: t.id || t.user_id,
          full_name: t.profiles?.full_name || t.full_name || (t.slug ? t.slug.replace(/-/g, ' ') : 'معلم معتمد'),
          role: 'teacher',
          avatar_url: t.profiles?.avatar_url || t.avatar_url,
          specialization: t.specialization || 'معلم معتمد',
          whatsapp_number: t.whatsapp_number,
          category: 'teachers',
          is_online: true,
          bio: t.bio,
          teacher_slug: t.slug
        };

        const updated = [newContact, ...existing.filter(c => c.id !== newContact.id)];
        this.setLocal(storageKey, updated);
        return newContact;
      }
    } catch {
      // Continue to profiles search
    }

    // 2. Try search profiles by full_name or phone
    try {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('*')
        .or(`full_name.ilike.%${cleanQuery}%,phone.ilike.%${cleanQuery}%,id.eq.${cleanQuery}`)
        .neq('id', currentUserId)
        .limit(1);

      if (profiles && profiles.length > 0) {
        const p = profiles[0];
        const newContact: ContactItem = {
          id: p.id,
          full_name: p.full_name || 'مستخدم جديد',
          role: p.role || 'student',
          avatar_url: p.avatar_url,
          grade: p.grade || 'المرحلة الدراسية',
          whatsapp_number: p.phone,
          category: p.role === 'teacher' ? 'teachers' : 'friends',
          is_online: true
        };

        const updated = [newContact, ...existing.filter(c => c.id !== newContact.id)];
        this.setLocal(storageKey, updated);
        return newContact;
      }
    } catch {
      // Continue to custom contact creation
    }

    // 3. Fallback: Create immediate contact so users can communicate seamlessly
    const isPhoneNumber = /^\+?[0-9\s-]{7,15}$/.test(cleanQuery);
    const newContact: ContactItem = {
      id: `contact-custom-${Date.now()}`,
      full_name: isPhoneNumber ? `جهة اتصال (${cleanQuery})` : cleanQuery,
      role: 'student',
      whatsapp_number: isPhoneNumber ? cleanQuery : undefined,
      category: 'friends',
      is_online: true,
      bio: 'تمت الإضافة حديثاً إلى دليل جهات الاتصال'
    };

    const updated = [newContact, ...existing.filter(c => c.id !== newContact.id)];
    this.setLocal(storageKey, updated);
    return newContact;
  }

  // ==========================================
  // 11. Live Online Presence & Heartbeat Tracking
  // ==========================================
  trackUserPresence(userId: string, userName: string, status: PresenceStatus, lastSeen?: string): void {
    const timestamp = lastSeen || new Date().toISOString();
    const presence: UserPresence = {
      userId,
      userName,
      status,
      lastSeen: timestamp
    };

    inMemoryCache.set(`presence_${userId}`, presence);

    // Multi-tab 0ms broadcast
    this.broadcast({
      type: 'chat:presence',
      payload: presence
    });

    // Supabase Realtime Presence
    try {
      const channel = supabase.channel('chat:presence');
      channel.send({
        type: 'broadcast',
        event: 'presence',
        payload: presence
      });
    } catch {
      // ignore
    }
  }

  subscribeToPresence(
    onPresenceChange: (presence: UserPresence) => void
  ): () => void {
    const handleBroadcast = (ev: MessageEvent) => {
      if (ev.data?.type === 'chat:presence' && ev.data?.payload) {
        onPresenceChange(ev.data.payload);
      }
    };

    if (this.broadcastChannel) {
      this.broadcastChannel.addEventListener('message', handleBroadcast);
    }

    const channel = supabase
      .channel('chat:presence')
      .on('broadcast', { event: 'presence' }, (payload: any) => {
        if (payload?.payload) {
          onPresenceChange(payload.payload);
        }
      })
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
