import React, { useState } from 'react';
import { Check, CheckCheck, Clock, ExternalLink, Copy } from 'lucide-react';
import { ChatMessage } from '../types';
import { cn } from '../../../lib/utils';

interface MessageBubbleProps {
  message: ChatMessage;
  isMe: boolean;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message, isMe }) => {
  const [copied, setCopied] = useState(false);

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

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div
      className={cn(
        "flex w-full my-1.5 px-1",
        isMe ? "justify-end" : "justify-start"
      )}
      dir="rtl"
    >
      <div
        className={cn(
          "flex items-end gap-1.5 max-w-[85%] sm:max-w-[75%] group relative",
          isMe ? "flex-row-reverse" : "flex-row"
        )}
      >
        {/* Quick action: Copy message */}
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? "تم النسخ" : "نسخ الرسالة"}
          title={copied ? "تم النسخ" : "نسخ النص"}
          className={cn(
            "p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all opacity-0 group-hover:opacity-100 cursor-pointer mb-1 shrink-0",
            copied && "opacity-100 text-teal-600 dark:text-teal-400"
          )}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        </button>

        {/* Bubble Surface */}
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2.5 shadow-xs text-xs leading-relaxed relative break-words transition-all text-right",
            isMe
              ? "bg-teal-600 hover:bg-teal-600/95 text-white rounded-bl-xs shadow-teal-600/10"
              : "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-br-xs shadow-slate-200/20 dark:shadow-none"
          )}
        >
          {/* Sender name for received messages in group or direct */}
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
                  : "bg-teal-50/80 dark:bg-slate-900 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800 hover:border-teal-400"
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
            <span className="font-sans">{formatTime(message.created_at)}</span>
            {isMe && (
              <span className="inline-flex items-center" title={message.status || 'sent'}>
                {message.status === 'sending' ? (
                  <Clock className="w-2.5 h-2.5 animate-spin" />
                ) : message.status === 'read' || message.is_read ? (
                  <CheckCheck className="w-3.5 h-3.5 text-cyan-200" />
                ) : (
                  <Check className="w-3 h-3 text-teal-100/70" />
                )}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
