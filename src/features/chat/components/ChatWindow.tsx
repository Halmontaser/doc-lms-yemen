import React, { useRef, useEffect, useState } from 'react';
import { 
  ArrowRight, 
  ArrowDown,
  MessageSquare, 
  Loader2, 
  Sparkles, 
  GraduationCap, 
  ShieldCheck, 
  Search, 
  X, 
  PhoneCall,
  UserCheck
} from 'lucide-react';
import { Conversation, ChatMessage, MessageType, QuotedReply } from '../types';
import { MessageBubble } from './MessageBubble';
import { MessageComposer } from './MessageComposer';
import { formatLastSeen } from '../services/chatService';
import { cn } from '../../../lib/utils';
import { useAuth } from '../../../context/AuthContext';

interface ChatWindowProps {
  conversation: Conversation | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  sendingMessage: boolean;
  onSendMessage: (text: string, type?: MessageType, metadata?: Record<string, any>) => void;
  onBackToList?: () => void;
  getWhatsAppLink?: (phone?: string | null) => string | null;
  replyingTo?: QuotedReply | null;
  onSetReplyingTo?: (reply: QuotedReply | null) => void;
  typingUsers?: Record<string, string>;
  onTyping?: (isTyping: boolean) => void;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  conversation,
  messages,
  loadingMessages,
  sendingMessage,
  onSendMessage,
  onBackToList,
  getWhatsAppLink,
  replyingTo,
  onSetReplyingTo,
  typingUsers = {},
  onTyping,
  onToggleReaction,
  searchQuery = '',
  onSearchChange
}) => {
  const { user } = useAuth();
  const currentUserId = user?.id || 'me';
  const bottomRef = useRef<HTMLDivElement>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);

  // Auto-scroll only when the user is already near the bottom, so reading older
  // messages is never yanked away by an incoming message.
  useEffect(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 200) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, typingUsers, loadingMessages]);

  const handleMessagesScroll = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollDown(distanceFromBottom > 160);
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    setShowScrollDown(false);
  };

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-slate-950 text-center text-slate-400">
        <div className="w-16 h-16 rounded-3xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-4 shadow-sm border border-teal-200 dark:border-teal-800">
          <MessageSquare className="w-8 h-8" />
        </div>
        <h3 className="font-black text-base text-slate-800 dark:text-white mb-1">
          اختر محادثة من القائمة أو ابدأ مع جهة اتصال
        </h3>
        <p className="text-xs text-slate-400 max-w-sm">
          تواصل مع معلميك المعتمدين، زملائك، أو الإدارة الأكاديمية لمناقشة الدروس ونماذج الأتمتة الوزارية.
        </p>
      </div>
    );
  }

  const otherProfile = conversation.other_participant?.profile;
  const targetName = conversation.title || otherProfile?.full_name || 'محادثة';
  const isOnline = otherProfile?.is_online ?? false;
  const lastSeenText = formatLastSeen(otherProfile?.last_seen);
  const whatsappUrl = getWhatsAppLink && otherProfile?.whatsapp_number 
    ? getWhatsAppLink(otherProfile.whatsapp_number) 
    : null;

  // Active typing list (excluding self)
  const typingList = Object.entries(typingUsers).filter(([uid]) => uid !== currentUserId);

  return (
    <div className="relative flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-slate-950 min-h-0">
      {/* Chat Topbar */}
      <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xs" dir="rtl">
        {/* Right Slot: Back Button + Contact Info + Avatar */}
        <div className="flex items-center gap-3">
          {onBackToList && (
            <button
              onClick={onBackToList}
              className="md:hidden p-2 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              title="العودة للمحادثات"
              aria-label="العودة للمحادثات"
            >
              <ArrowRight className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </button>
          )}

          <div className="relative shrink-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white font-bold text-sm flex items-center justify-center overflow-hidden">
              {otherProfile?.avatar_url ? (
                <img src={otherProfile.avatar_url} alt={targetName} className="w-full h-full object-cover" />
              ) : (
                targetName[0] || 'م'
              )}
            </div>
            {/* Online Pulse Badge */}
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5">
              {isOnline && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={cn(
                  "relative inline-flex rounded-full h-3.5 w-3.5 border-2 border-white dark:border-slate-900",
                  isOnline ? "bg-emerald-500" : "bg-slate-400"
                )}
                title={isOnline ? "متصل الآن" : lastSeenText}
                aria-label={isOnline ? "متصل الآن" : lastSeenText}
              />
            </span>
          </div>

          <div className="text-right">
            <h4 className="font-black text-sm text-slate-900 dark:text-white leading-tight">
              {targetName}
            </h4>
            <div className="flex items-center gap-2 mt-0.5">
              {otherProfile?.role === 'teacher' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded-full border border-teal-200/80 dark:border-teal-800/80">
                  <GraduationCap className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                  <span>معلم معتمد</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold">
                <span
                  className={cn(
                    "w-2 h-2 rounded-full",
                    isOnline ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                  )}
                />
                <span className={cn(isOnline ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-slate-400 dark:text-slate-500 font-medium")}>
                  {isOnline ? 'متصل الآن' : lastSeenText}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Left Slot: Actions (WhatsApp, In-Chat Search, Privacy Badge) */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Toggle In-chat search */}
          {onSearchChange && (
            <button
              type="button"
              onClick={() => {
                setShowSearchInput(prev => !prev);
                if (showSearchInput) onSearchChange('');
              }}
              className={cn(
                "p-2 rounded-xl transition-all cursor-pointer",
                showSearchInput
                  ? "bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400"
                  : "text-slate-500 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              )}
              title="بحث داخل المحادثة"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {/* Quick WhatsApp Link Button */}
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-xl transition-all cursor-pointer"
              title="فتح محادثة واتساب المباشرة"
            >
              <PhoneCall className="w-4 h-4" />
            </a>
          )}

          {/* Privacy Badge */}
          <div className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold text-teal-700/90 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-1 rounded-xl border border-teal-200/60 dark:border-teal-800/60">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>مشفرة</span>
          </div>
        </div>
      </div>

      {/* In-Chat Search Bar Drawer */}
      {showSearchInput && onSearchChange && (
        <div className="p-2.5 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 animate-in fade-in slide-in-from-top-1" dir="rtl">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="البحث في رسائل هذه المحادثة..."
              className="w-full pr-9 pl-9 py-1.5 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-1 focus:ring-teal-500 outline-none text-right font-medium"
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {searchQuery && (
            <span className="text-[11px] font-bold text-teal-600 dark:text-teal-400 shrink-0">
              {messages.length} نتيجة
            </span>
          )}
        </div>
      )}

      {/* Messages Stream */}
      <div ref={messagesScrollRef} onScroll={handleMessagesScroll} className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1">
        {loadingMessages ? (
          <div className="space-y-3 py-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className={cn("flex", i % 2 === 0 ? "justify-start" : "justify-end")}>
                <div
                  className={cn(
                    "rounded-2xl px-3.5 py-2.5 animate-pulse bg-slate-200/80 dark:bg-slate-800/80 motion-reduce:animate-none",
                    i % 2 === 0 ? "w-2/3 h-14" : "w-1/2 h-10"
                  )}
                />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center py-12">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-teal-600 dark:text-teal-400 mb-3 border border-teal-200/60 dark:border-teal-800/60">
              <Sparkles className="w-6 h-6" />
            </div>
            <p className="font-bold text-xs text-slate-700 dark:text-slate-200">
              {searchQuery ? 'لا توجد نتائج مطابقة لبحثك' : 'بداية المحادثة التعليمية'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-xs leading-relaxed">
              {searchQuery ? 'جرب البحث بكلمة أخرى' : 'أرسل تحية طيبة، سؤالاً، أو تسجيلاً صوتياً للبدء.'}
            </p>
          </div>
        ) : (
          messages.map(msg => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isMe={msg.sender_id === currentUserId || msg.sender_id === 'me'}
              currentUserId={currentUserId}
              onReply={(m) => {
                if (onSetReplyingTo) {
                  onSetReplyingTo({
                    id: m.id,
                    sender_name: m.sender_name || (m.sender_id === currentUserId ? 'أنت' : targetName),
                    content: m.content || (m.type === 'voice' ? 'تسجيل صوتي 🎤' : 'مرفق'),
                    type: m.type
                  });
                }
              }}
              onToggleReaction={onToggleReaction}
            />
          ))
        )}

        {/* Realtime Typing Indicator Bubble */}
        {typingList.length > 0 && (
          <div className="flex items-center gap-2 py-1 px-2 animate-in fade-in" dir="rtl">
            <div className="w-6 h-6 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-600 flex items-center justify-center">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            </div>
            <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 py-1.5 px-3 rounded-2xl text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shadow-xs">
              <span>{typingList[0][1]} يكتب الآن</span>
              <span className="flex items-center gap-0.5">
                <span className="w-1.5 h-1.5 bg-teal-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 bg-teal-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 bg-teal-500 rounded-full animate-bounce" />
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Jump-to-latest — appears only while the user is reading older messages */}
      {showScrollDown && messages.length > 0 && (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-black shadow-lg active:scale-95 transition-all cursor-pointer"
          aria-label="الانتقال إلى أحدث الرسائل"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          <span>أحدث الرسائل</span>
        </button>
      )}

      {/* Composer */}
      <MessageComposer
        onSendMessage={onSendMessage}
        disabled={sendingMessage}
        replyingTo={replyingTo}
        onCancelReply={() => onSetReplyingTo && onSetReplyingTo(null)}
        onTyping={onTyping}
      />
    </div>
  );
};