// LMS Yemen: useChat Hook
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Conversation, ChatMessage, ContactItem, MessageType, MessageStatus, QuotedReply, MessageReactionMap, TypingPayload, UserPresence, PresenceStatus } from '../types';
import { chatService } from '../services/chatService';
import { useAuth } from '../../../context/AuthContext';

export function useChat(initialTargetContact?: ContactItem | null) {
  const { user, profile } = useAuth();
  const currentUserId = user?.id || 'me';
  const currentUserName = profile?.full_name || 'أنت';

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  // In-chat message search
  const [searchQuery, setSearchQuery] = useState('');

  // Quoted reply state
  const [replyingTo, setReplyingTo] = useState<QuotedReply | null>(null);

  // Typing indicators: Map of userId -> userName
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Live Online Presence Map: userId -> UserPresence
  const [onlineUsers, setOnlineUsers] = useState<Record<string, UserPresence>>({});

  // Total unread count across all conversations
  const totalUnreadCount = useMemo(() => {
    return conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0);
  }, [conversations]);

  // Sorted conversations: Pinned always float to the top
  const sortedConversations = useMemo(() => {
    return [...conversations].sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      const timeA = new Date(a.last_message_at || 0).getTime();
      const timeB = new Date(b.last_message_at || 0).getTime();
      return timeB - timeA;
    });
  }, [conversations]);

  // Load conversations
  const loadConversations = useCallback(async () => {
    setLoadingConversations(true);
    try {
      const list = await chatService.getConversations(currentUserId);
      setConversations(list);

      // If initial target contact specified, open or create conversation with them
      if (initialTargetContact) {
        const conv = await chatService.getOrCreateDirectConversation(currentUserId, initialTargetContact);
        setActiveConversation(conv);
      } else if (!activeConversation && list.length > 0) {
        // Select first conversation by default on desktop
        setActiveConversation(list[0]);
      }
    } finally {
      setLoadingConversations(false);
    }
  }, [currentUserId, initialTargetContact]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Global listener for messages across ALL conversations (updates sidebar & unread counts live)
  useEffect(() => {
    const unsubGlobal = chatService.subscribeToAllConversations((incomingMsg) => {
      setConversations(prev => {
        const exists = prev.some(c => c.id === incomingMsg.conversation_id);
        const isActive = activeConversation?.id === incomingMsg.conversation_id;

        if (exists) {
          return prev.map(c => {
            if (c.id === incomingMsg.conversation_id) {
              const preview = incomingMsg.type === 'voice' 
                ? '🎤 تسجيل صوتي' 
                : incomingMsg.type === 'image' 
                  ? '📷 صورة' 
                  : incomingMsg.type === 'file' 
                    ? '📁 ملف مرفق' 
                    : incomingMsg.content;
              return {
                ...c,
                last_message_text: preview,
                last_message_at: incomingMsg.created_at,
                unread_count: isActive 
                  ? 0 
                  : (c.unread_count || 0) + (incomingMsg.sender_id !== currentUserId ? 1 : 0)
              };
            }
            return c;
          });
        }
        // If brand new conversation not yet in sidebar, refresh list
        loadConversations();
        return prev;
      });
    });

    return () => {
      unsubGlobal();
    };
  }, [activeConversation?.id, currentUserId]);

  // Live Online Presence & Heartbeat Tracking
  useEffect(() => {
    if (!currentUserId) return;

    // 1. Initial online broadcast
    chatService.trackUserPresence(currentUserId, currentUserName, 'online');

    // 2. Browser tab visibility change triggers
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        chatService.trackUserPresence(currentUserId, currentUserName, 'online');
      } else {
        const now = new Date().toISOString();
        chatService.trackUserPresence(currentUserId, currentUserName, 'away', now);
      }
    };

    // 3. Page unload / close trigger
    const handlePageUnload = () => {
      const now = new Date().toISOString();
      chatService.trackUserPresence(currentUserId, currentUserName, 'offline', now);
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handlePageUnload);
      window.addEventListener('pagehide', handlePageUnload);
    }

    // 4. Real-time subscription to peer presence
    const unsubPresence = chatService.subscribeToPresence((presence) => {
      setOnlineUsers(prev => ({
        ...prev,
        [presence.userId]: presence
      }));
    });

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handlePageUnload);
        window.removeEventListener('pagehide', handlePageUnload);
      }
      unsubPresence();
    };
  }, [currentUserId, currentUserName]);

  // Enriched active conversation and conversation list with live presence
  const enrichedActiveConversation = useMemo(() => {
    if (!activeConversation) return null;
    const otherUserId = activeConversation.other_participant?.user_id || activeConversation.other_participant?.profile?.id;
    if (otherUserId && onlineUsers[otherUserId]) {
      const presence = onlineUsers[otherUserId];
      const isOnline = presence.status === 'online';
      return {
        ...activeConversation,
        other_participant: {
          ...activeConversation.other_participant!,
          profile: {
            ...activeConversation.other_participant?.profile!,
            is_online: isOnline,
            last_seen: presence.lastSeen || activeConversation.other_participant?.profile?.last_seen
          }
        }
      };
    }
    return activeConversation;
  }, [activeConversation, onlineUsers]);

  const enrichedConversations = useMemo(() => {
    return sortedConversations.map(conv => {
      const otherUserId = conv.other_participant?.user_id || conv.other_participant?.profile?.id;
      if (otherUserId && onlineUsers[otherUserId]) {
        const presence = onlineUsers[otherUserId];
        const isOnline = presence.status === 'online';
        return {
          ...conv,
          other_participant: {
            ...conv.other_participant!,
            profile: {
              ...conv.other_participant?.profile!,
              is_online: isOnline,
              last_seen: presence.lastSeen || conv.other_participant?.profile?.last_seen
            }
          }
        };
      }
      return conv;
    });
  }, [sortedConversations, onlineUsers]);

  // Load messages, mark active conversation as read, and listen for realtime updates
  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      setTypingUsers({});
      return;
    }

    let isMounted = true;
    setLoadingMessages(true);
    setSearchQuery('');
    setReplyingTo(null);
    setTypingUsers({});

    // 1. Fetch messages with user isolation
    chatService.getMessages(activeConversation.id, currentUserId).then(msgs => {
      if (isMounted) {
        setMessages(msgs);
        setLoadingMessages(false);
      }
    });

    // 2. Mark active conversation as read if it has unread messages
    if (activeConversation.unread_count > 0) {
      chatService.markConversationAsRead(activeConversation.id, currentUserId);
      setConversations(prev => prev.map(c => {
        if (c.id === activeConversation.id) {
          return { ...c, unread_count: 0 };
        }
        return c;
      }));
    }

    // 3. Realtime subscription for incoming messages and read receipts
    const unsubscribeMessages = chatService.subscribeToConversation(
      activeConversation.id, 
      (newMsg) => {
        if (isMounted) {
          setMessages(prev => {
            if (prev.some(m => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });

          // Also update last message in conversations list
          setConversations(prev => prev.map(c => {
            if (c.id === activeConversation.id) {
              return {
                ...c,
                last_message_text: newMsg.content,
                last_message_at: newMsg.created_at,
                unread_count: 0
              };
            }
            return c;
          }));

          // Mark incoming message as read if user is actively in this conversation
          if (newMsg.sender_id !== currentUserId) {
            chatService.markConversationAsRead(activeConversation.id, currentUserId);
          }
        }
      },
      (readPayload) => {
        if (isMounted && readPayload.readerId !== currentUserId) {
          // Reflect double cyan checks in real-time
          setMessages(prev => prev.map(m => {
            if (m.sender_id === currentUserId) {
              return { ...m, is_read: true, status: 'read' as MessageStatus };
            }
            return m;
          }));
        }
      }
    );

    // 4. Realtime subscription for typing indicator
    const unsubscribeTyping = chatService.subscribeToTyping(activeConversation.id, (payload: TypingPayload) => {
      if (!isMounted || payload.userId === currentUserId) return;
      setTypingUsers(prev => {
        const next = { ...prev };
        if (payload.isTyping) {
          next[payload.userId] = payload.userName;
        } else {
          delete next[payload.userId];
        }
        return next;
      });
    });

    return () => {
      isMounted = false;
      unsubscribeMessages();
      unsubscribeTyping();
    };
  }, [activeConversation?.id, currentUserId]);

  // Broadcast typing status with auto-expire after 3 seconds
  const sendTyping = useCallback((isTyping: boolean) => {
    if (!activeConversation) return;
    chatService.sendTypingIndicator({
      conversationId: activeConversation.id,
      userId: currentUserId,
      userName: currentUserName,
      isTyping
    });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (isTyping) {
      typingTimeoutRef.current = setTimeout(() => {
        chatService.sendTypingIndicator({
          conversationId: activeConversation.id,
          userId: currentUserId,
          userName: currentUserName,
          isTyping: false
        });
      }, 3000);
    }
  }, [activeConversation, currentUserId, currentUserName]);

  // Send message
  const handleSendMessage = async (
    content: string, 
    type: MessageType = 'text', 
    customMetadata?: Record<string, any>
  ) => {
    if (!activeConversation || (!content.trim() && type === 'text')) return;

    setSendingMessage(true);
    sendTyping(false); // Stop typing immediately

    const metadata: Record<string, any> = { ...(customMetadata || {}) };
    if (replyingTo) {
      metadata.reply_to = replyingTo;
      metadata.reply_to_id = replyingTo.id;
    }

    try {
      const sent = await chatService.sendMessage({
        conversationId: activeConversation.id,
        senderId: currentUserId,
        senderName: currentUserName,
        senderAvatar: profile?.avatar_url,
        content: content.trim(),
        type,
        metadata
      });

      setMessages(prev => {
        if (prev.some(m => m.id === sent.id)) return prev;
        return [...prev, sent];
      });

      // Clear quoted reply after sending
      setReplyingTo(null);

      // Update conversations list preview
      setConversations(prev => prev.map(c => {
        if (c.id === activeConversation.id) {
          return {
            ...c,
            last_message_text: type === 'voice' ? '🎤 تسجيل صوتي' : type === 'image' ? '📷 صورة' : type === 'file' ? '📁 ملف مرفق' : sent.content,
            last_message_at: sent.created_at
          };
        }
        return c;
      }));
    } finally {
      setSendingMessage(false);
    }
  };

  // Toggle emoji reaction
  const handleToggleReaction = async (messageId: string, emoji: string) => {
    if (!activeConversation) return;

    // Optimistically update message reactions in local state
    setMessages(prev => prev.map(m => {
      if (m.id === messageId) {
        const reactions: MessageReactionMap = { ...(m.metadata?.reactions || {}) };
        const users = new Set(reactions[emoji] || []);
        if (users.has(currentUserId)) {
          users.delete(currentUserId);
        } else {
          users.add(currentUserId);
        }
        if (users.size > 0) {
          reactions[emoji] = Array.from(users);
        } else {
          delete reactions[emoji];
        }
        return {
          ...m,
          metadata: { ...m.metadata, reactions }
        };
      }
      return m;
    }));

    await chatService.toggleMessageReaction({
      conversationId: activeConversation.id,
      messageId,
      emoji,
      userId: currentUserId
    });
  };

  // Toggle pin conversation
  const handleTogglePin = async (conversationId: string) => {
    const nextPinned = await chatService.togglePinConversation(conversationId, currentUserId);
    setConversations(prev => prev.map(c => {
      if (c.id === conversationId) {
        return { ...c, is_pinned: nextPinned };
      }
      return c;
    }));
  };

  // Toggle mute conversation
  const handleToggleMute = async (conversationId: string) => {
    const nextMuted = await chatService.toggleMuteConversation(conversationId, currentUserId);
    setConversations(prev => prev.map(c => {
      if (c.id === conversationId) {
        return { ...c, is_muted: nextMuted };
      }
      return c;
    }));
  };

  // Filter messages by search query
  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return messages;
    const q = searchQuery.trim().toLowerCase();
    return messages.filter(m => 
      m.content?.toLowerCase().includes(q) ||
      (m.metadata?.link_title && m.metadata.link_title.toLowerCase().includes(q)) ||
      (m.metadata?.file_name && m.metadata.file_name.toLowerCase().includes(q))
    );
  }, [messages, searchQuery]);

  // Open conversation with a contact directly
  const openConversationWithContact = async (contact: ContactItem) => {
    const conv = await chatService.getOrCreateDirectConversation(currentUserId, contact);
    setActiveConversation(conv);
    // Add to conversations list if not present
    setConversations(prev => {
      if (prev.some(c => c.id === conv.id)) return prev;
      return [conv, ...prev];
    });
  };

  // Generate WhatsApp Direct Link
  const getWhatsAppLink = (phone?: string | null, customText?: string) => {
    if (!phone) return null;
    const cleanPhone = phone.replace(/\D/g, '');
    const message = encodeURIComponent(
      customText || `السلام عليكم، أتواصل معك عبر المدرسة الرقمية الذكية LMS Yemen بخصوص المناهج والدراسة 📚`
    );
    return `https://wa.me/${cleanPhone}?text=${message}`;
  };

  return {
    conversations: enrichedConversations,
    totalUnreadCount,
    activeConversation: enrichedActiveConversation,
    setActiveConversation,
    onlineUsers,
    messages: filteredMessages,
    allMessagesCount: messages.length,
    loadingConversations,
    loadingMessages,
    sendingMessage,
    handleSendMessage,
    openConversationWithContact,
    getWhatsAppLink,
    refreshConversations: loadConversations,
    // New Feature Props
    replyingTo,
    setReplyingTo,
    cancelReply: () => setReplyingTo(null),
    typingUsers,
    sendTyping,
    handleToggleReaction,
    handleTogglePin,
    handleToggleMute,
    searchQuery,
    setSearchQuery
  };
}
