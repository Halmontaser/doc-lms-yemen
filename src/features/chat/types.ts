// LMS Yemen Chat & Contact Type Definitions

export type ContactRole = 'student' | 'teacher' | 'parent' | 'admin' | 'school_admin' | 'super_admin';

export type ContactFilterCategory = 'all' | 'teachers' | 'friends' | 'tutoring' | 'parents' | 'admin';

export type ConversationType = 'direct' | 'group' | 'tutoring' | 'support';

export type MessageType = 'text' | 'link' | 'image' | 'file' | 'voice' | 'system';

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface QuotedReply {
  id: string;
  sender_name?: string;
  content: string;
  type?: MessageType;
}

export type MessageReactionMap = Record<string, string[]>; // emoji -> array of user_ids

export interface TypingPayload {
  conversationId: string;
  userId: string;
  userName: string;
  isTyping: boolean;
}

export type PresenceStatus = 'online' | 'offline' | 'away';

export interface UserPresence {
  userId: string;
  userName?: string;
  status: PresenceStatus;
  lastSeen?: string; // ISO date string
}

export interface ContactItem {
  id: string; // user id
  full_name: string;
  avatar_url?: string | null;
  role: ContactRole;
  phone?: string | null;
  whatsapp_number?: string | null;
  specialization?: string | null;
  grade?: string | null;
  school_name?: string | null;
  is_online?: boolean;
  last_seen?: string | null;
  category: ContactFilterCategory;
  bio?: string | null;
  teacher_slug?: string | null;
  booking_code?: string | null;
  offering_title?: string | null;
}

export interface ChatParticipant {
  id?: string;
  conversation_id: string;
  user_id: string;
  role?: 'member' | 'admin';
  last_read_at?: string;
  is_pinned?: boolean;
  is_muted?: boolean;
  profile?: {
    id: string;
    full_name: string;
    avatar_url?: string | null;
    role?: string;
    whatsapp_number?: string | null;
    is_online?: boolean;
    last_seen?: string | null;
  };
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name?: string;
  sender_avatar?: string | null;
  content: string;
  type: MessageType;
  metadata?: {
    link_url?: string;
    link_title?: string;
    link_type?: 'lesson' | 'quiz' | 'course' | 'general';
    file_name?: string;
    file_size?: number;
    file_url?: string;
    image_url?: string;
    voice_url?: string;
    voice_duration?: number;
    reaction?: string;
    reactions?: MessageReactionMap;
    reply_to?: QuotedReply;
    reply_to_id?: string;
    [key: string]: any;
  };
  is_read: boolean;
  created_at: string;
  status?: MessageStatus;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  title?: string | null;
  metadata?: Record<string, any>;
  created_by?: string | null;
  last_message_text?: string | null;
  last_message_at?: string;
  created_at?: string;
  updated_at?: string;
  participants: ChatParticipant[];
  other_participant?: ChatParticipant;
  unread_count: number;
  is_pinned?: boolean;
  is_muted?: boolean;
}

export type ChatActiveTab = 'chats' | 'contacts';
