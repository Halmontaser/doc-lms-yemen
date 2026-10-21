// LMS Yemen: useChat Hook
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Conversation, ChatMessage, ContactItem, MessageType } from '../types';
import { chatService } from '../services/chatService';
import { useAuth } from '../../../context/AuthContext';

export function useChat(initialTargetContact?: ContactItem | null) {
  const { user, profile } = useAuth();
  const currentUserId = user?.id || 'me';

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  // Total unread count across all conversations
  const totalUnreadCount = useMemo(() => {
    return conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0);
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

  // Load messages & mark active conversation as read
  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      return;
    }

    let isMounted = true;
    setLoadingMessages(true);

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

    // 3. Realtime subscription for incoming messages
    const unsubscribe = chatService.subscribeToConversation(activeConversation.id, (newMsg) => {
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
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [activeConversation?.id, currentUserId]);

  // Send message
  const handleSendMessage = async (content: string, type: MessageType = 'text', metadata?: Record<string, any>) => {
    if (!activeConversation || !content.trim()) return;

    setSendingMessage(true);
    try {
      const sent = await chatService.sendMessage({
        conversationId: activeConversation.id,
        senderId: currentUserId,
        senderName: profile?.full_name || 'أنت',
        senderAvatar: profile?.avatar_url,
        content: content.trim(),
        type,
        metadata
      });

      setMessages(prev => {
        if (prev.some(m => m.id === sent.id)) return prev;
        return [...prev, sent];
      });

      // Update conversations list preview
      setConversations(prev => prev.map(c => {
        if (c.id === activeConversation.id) {
          return {
            ...c,
            last_message_text: sent.content,
            last_message_at: sent.created_at
          };
        }
        return c;
      }));
    } finally {
      setSendingMessage(false);
    }
  };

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
    conversations,
    totalUnreadCount,
    activeConversation,
    setActiveConversation,
    messages,
    loadingConversations,
    loadingMessages,
    sendingMessage,
    handleSendMessage,
    openConversationWithContact,
    getWhatsAppLink,
    refreshConversations: loadConversations
  };
}
