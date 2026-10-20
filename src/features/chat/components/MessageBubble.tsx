import React from 'react';
import { Check, CheckCheck, Clock, ExternalLink } from 'lucide-react';
import { ChatMessage } from '../types';
import { cn } from '../../../lib/utils';

interface MessageBubbleProps {
  message: ChatMessage;
  isMe: boolean;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message, isMe }) => {
  const formatTime = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleTimeString('ar-YE', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col max-w-[85%] sm:max-w-[70%] group transition-all my-1 text-right",
        isMe ? "ml-auto items-end" : "mr-auto items-start"
      )}
      dir="rtl"
    >
      <div
        className={cn(
          "rounded-2xl px-3.5 py-2.5 shadow-sm text-xs leading-relaxed relative break-words",
          isMe
            ? "bg-gradient-to-tr from-teal-600 via-emerald-600 to-teal-500 text-white rounded-tl-sm shadow-teal-500/10"
            : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/60 dark:border-slate-700/60 rounded-tr-sm"
        )}
      >
        {/* Sender name for received messages */}
        {!isMe && message.sender_name && (
          <div className="font-bold text-[10px] text-teal-600 dark:text-teal-400 mb-0.5">
            {message.sender_name}
          </div>
        )}

        {/* Message Content */}
        <p className="whitespace-pre-wrap leading-relaxed select-text">
          {message.content}
        </p>

        {/* Lesson / Quiz / Course link card if present */}
        {message.metadata?.link_url && (
          <a
            href={message.metadata.link_url}
            className={cn(
              "mt-2 block p-2 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-between gap-2",
              isMe
                ? "bg-white/10 hover:bg-white/20 text-white border-white/20"
                : "bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800 hover:border-teal-500"
            )}
          >
            <span>{message.metadata.link_title || 'عرض النشاط التعليمي'}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        )}

        {/* Time and Status footer */}
        <div
          className={cn(
            "flex items-center gap-1.5 mt-1 justify-end text-[9px]",
            isMe ? "text-teal-100/80" : "text-slate-400 dark:text-slate-500"
          )}
        >
          <span>{formatTime(message.created_at)}</span>
          {isMe && (
            <span className="inline-flex items-center">
              {message.status === 'sending' ? (
                <Clock className="w-2.5 h-2.5 animate-spin" />
              ) : message.status === 'read' || message.is_read ? (
                <CheckCheck className="w-3 h-3 text-cyan-200" />
              ) : (
                <Check className="w-3 h-3 text-white/70" />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
