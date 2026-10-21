import React, { useRef, useEffect } from 'react';
import { ArrowRight, MessageSquare, Loader2, Sparkles, GraduationCap, ShieldCheck } from 'lucide-react';
import { Conversation, ChatMessage } from '../types';
import { MessageBubble } from './MessageBubble';
import { MessageComposer } from './MessageComposer';
import { cn } from '../../../lib/utils';
import { useAuth } from '../../../context/AuthContext';

interface ChatWindowProps {
  conversation: Conversation | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  sendingMessage: boolean;
  onSendMessage: (text: string) => void;
  onBackToList?: () => void;
  getWhatsAppLink?: (phone?: string | null) => string | null;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  conversation,
  messages,
  loadingMessages,
  sendingMessage,
  onSendMessage,
  onBackToList,
}) => {
  const { user } = useAuth();
  const currentUserId = user?.id || 'me';
  const bottomRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on new messages smoothly
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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
  const isOnline = otherProfile?.is_online ?? true;

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-slate-950 min-h-0">
      {/* Chat Topbar */}
      <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xs">
        {/* Left Slot: Privacy Indicator & Mobile Back Button */}
        <div className="flex items-center gap-2">
          {onBackToList && (
            <button
              onClick={onBackToList}
              className="md:hidden p-2 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
              title="العودة للمحادثات"
              aria-label="العودة للمحادثات"
            >
              <ArrowRight className="w-5 h-5 -scale-x-100" />
            </button>
          )}

          {/* Privacy & Safety Badge */}
          <div className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold text-teal-700/90 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-1 rounded-xl border border-teal-200/60 dark:border-teal-800/60">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>محادثة آمنة ومشفرة</span>
          </div>
        </div>

        {/* Contact Info Header (Right aligned in RTL) */}
        <div className="flex items-center gap-3 flex-row-reverse text-right">
          <div className="relative shrink-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-600 text-white font-bold text-sm flex items-center justify-center shadow-sm overflow-hidden">
              {otherProfile?.avatar_url ? (
                <img src={otherProfile.avatar_url} alt={targetName} className="w-full h-full object-cover" />
              ) : (
                targetName[0] || 'م'
              )}
            </div>
            {/* Enhanced Online Radar Pulse Badge */}
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5">
              {isOnline && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={cn(
                  "relative inline-flex rounded-full h-3.5 w-3.5 border-2 border-white dark:border-slate-900",
                  isOnline ? "bg-emerald-500" : "bg-slate-400"
                )}
                title={isOnline ? "متصل الآن" : "غير متصل"}
              />
            </span>
          </div>

          <div>
            <h4 className="font-black text-sm text-slate-900 dark:text-white leading-tight">
              {targetName}
            </h4>
            <div className="flex items-center gap-1.5 justify-end mt-0.5">
              {otherProfile?.role === 'teacher' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded-full border border-teal-200/80 dark:border-teal-800/80">
                  <GraduationCap className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                  <span>معلم معتمد</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full",
                      isOnline ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                    )}
                  />
                  <span>{isOnline ? 'نشط الآن' : 'غير متصل'}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1">
        {loadingMessages ? (
          <div className="h-full flex items-center justify-center text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-teal-500" />
            <span className="text-xs font-bold">جاري تحميل الرسائل...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center py-12">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-teal-600 dark:text-teal-400 mb-3 border border-teal-200/60 dark:border-teal-800/60">
              <Sparkles className="w-6 h-6" />
            </div>
            <p className="font-bold text-xs text-slate-700 dark:text-slate-200">بداية المحادثة التعليمية</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-xs leading-relaxed">
              أرسل تحية طيبة أو استفساراً بخصوص المنهج وبنك الأسئلة للبدء.
            </p>
          </div>
        ) : (
          messages.map(msg => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isMe={msg.sender_id === currentUserId || msg.sender_id === 'me'}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <MessageComposer
        onSendMessage={onSendMessage}
        disabled={sendingMessage}
      />
    </div>
  );
};
