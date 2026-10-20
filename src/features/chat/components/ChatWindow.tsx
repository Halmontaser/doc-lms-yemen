import React, { useRef, useEffect } from 'react';
import { ArrowRight, MessageSquare, Phone, ExternalLink, Loader2, Sparkles, User } from 'lucide-react';
import { Conversation, ChatMessage } from '../types';
import { MessageBubble } from './MessageBubble';
import { MessageComposer } from './MessageComposer';
import { WhatsAppIcon } from '../../../components/ui';
import { cn } from '../../../lib/utils';
import { useAuth } from '../../../context/AuthContext';

interface ChatWindowProps {
  conversation: Conversation | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  sendingMessage: boolean;
  onSendMessage: (text: string) => void;
  onBackToList?: () => void;
  getWhatsAppLink: (phone?: string | null) => string | null;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  conversation,
  messages,
  loadingMessages,
  sendingMessage,
  onSendMessage,
  onBackToList,
  getWhatsAppLink
}) => {
  const { user } = useAuth();
  const currentUserId = user?.id || 'me';
  const bottomRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on new messages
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
  const targetPhone = otherProfile?.whatsapp_number;
  const whatsappUrl = getWhatsAppLink(targetPhone);

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-slate-950 min-h-0">
      {/* Chat Topbar */}
      <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xs">
        {/* Actions (WhatsApp & Call) */}
        <div className="flex items-center gap-1.5">
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1 border border-emerald-200 dark:border-emerald-800"
              title="متابعة عبر واتساب"
            >
              <WhatsAppIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">واتساب</span>
            </a>
          )}
        </div>

        {/* Contact Info Header */}
        <div className="flex items-center gap-3 flex-row-reverse text-right">
          {onBackToList && (
            <button
              onClick={onBackToList}
              className="md:hidden p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg"
              title="العودة للمحادثات"
            >
              <ArrowRight className="w-5 h-5 -scale-x-100" />
            </button>
          )}

          <div className="relative">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-600 text-white font-bold text-sm flex items-center justify-center shadow-sm overflow-hidden">
              {otherProfile?.avatar_url ? (
                <img src={otherProfile.avatar_url} alt={targetName} className="w-full h-full object-cover" />
              ) : (
                targetName[0] || '?'
              )}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-800 rounded-full" />
          </div>

          <div>
            <h4 className="font-black text-sm text-slate-900 dark:text-white">{targetName}</h4>
            <span className="text-[10px] text-teal-600 dark:text-teal-400 font-bold block">
              {otherProfile?.role === 'teacher' ? 'معلم معتمد 🎓' : 'نشط الآن 🟢'}
            </span>
          </div>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
        {loadingMessages ? (
          <div className="h-full flex items-center justify-center text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-teal-500" />
            <span className="text-xs font-bold">جاري تحميل الرسائل...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center py-12">
            <Sparkles className="w-10 h-10 text-teal-500/40 mb-2" />
            <p className="font-bold text-xs text-slate-600 dark:text-slate-300">بداية المحادثة التعليمية</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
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
