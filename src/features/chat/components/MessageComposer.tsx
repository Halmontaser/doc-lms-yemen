import React, { useState, useRef, useEffect } from 'react';
import { Send, Smile, Sparkles } from 'lucide-react';
import { QUICK_EMOJIS, QUICK_REPLIES } from '../constants';
import { cn } from '../../../lib/utils';

interface MessageComposerProps {
  onSendMessage: (text: string) => void;
  disabled?: boolean;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({ onSendMessage, disabled }) => {
  const [text, setText] = useState('');
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim() || disabled) return;
    onSendMessage(text.trim());
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleEmojiClick = (emoji: string) => {
    onSendMessage(emoji);
  };

  const handleQuickReplyClick = (reply: string) => {
    onSendMessage(reply);
    setShowQuickReplies(false);
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [text]);

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 sm:p-3 space-y-2">
      {/* Quick Emojis & Quick Replies Toggle */}
      <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar text-xs">
        <div className="flex items-center gap-1 shrink-0">
          {QUICK_EMOJIS.map((emoji, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleEmojiClick(emoji)}
              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-sm transition-all active:scale-90 cursor-pointer"
              title={`إرسال ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowQuickReplies(prev => !prev)}
          className={cn(
            "px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1 shrink-0 cursor-pointer",
            showQuickReplies
              ? "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-700"
              : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-500"
          )}
        >
          <Sparkles className="w-3 h-3 text-amber-500" />
          <span>ردود سريعة</span>
        </button>
      </div>

      {/* Quick Replies Drawer */}
      {showQuickReplies && (
        <div className="p-2 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="text-[10px] font-bold text-slate-400 mb-1">اختر رداً نموذجياً جاهزاً:</div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REPLIES.map((reply, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleQuickReplyClick(reply)}
                className="text-right text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-teal-600 dark:hover:text-teal-300 p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-teal-400 transition-all cursor-pointer"
              >
                {reply}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input row */}
      <form onSubmit={handleSubmit} className="flex items-end gap-2" dir="rtl">
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="اكتب رسالتك هنا... (Enter للإرسال)"
            disabled={disabled}
            className="w-full pl-3 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none resize-none transition-all placeholder:text-slate-400"
          />
        </div>

        <button
          type="submit"
          disabled={!text.trim() || disabled}
          className={cn(
            "w-10 h-10 rounded-2xl flex items-center justify-center transition-all shrink-0 cursor-pointer shadow-md",
            text.trim() && !disabled
              ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white hover:from-teal-500 hover:to-emerald-500 shadow-teal-600/30 active:scale-95"
              : "bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
          )}
          title="إرسال"
        >
          <Send className="w-4 h-4 -scale-x-100" />
        </button>
      </form>
    </div>
  );
};
