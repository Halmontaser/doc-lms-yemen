import React, { useState, useRef, useEffect } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { Message, Peer } from '../../types';
import { useAuth } from '../../../../context/AuthContext';

interface RoomChatProps {
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  peers: Peer[];
  onSendMessage?: (msg: Message) => void;
}

const QUICK_EMOJIS = ['🔥', '💡', '👏', '🎯', '💎', '🚀', '⭐', '📚'];

export const RoomChat: React.FC<RoomChatProps> = ({
  messages,
  setMessages,
  onSendMessage
}) => {
  const { profile } = useAuth();
  const [chatInput, setChatInput] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (customText?: string) => {
    const textToSend = (customText || chatInput).trim();
    if (!textToSend) return;

    const newMsg: Message = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: 'me',
      senderName: profile?.full_name || 'أنت',
      text: textToSend,
      time: new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, newMsg]);
    onSendMessage?.(newMsg);
    if (!customText) setChatInput('');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 text-right">
      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 px-3 text-slate-500 space-y-2">
            <MessageSquare className="w-7 h-7 text-slate-600" />
            <p className="text-xs font-bold text-slate-400">محادثة الغرفة المباشرة</p>
            <p className="text-[11px] leading-relaxed">
              شارك سؤالك أو شجّع زملاءك في نفس رمز الغرفة أثناء المذاكرة.
            </p>
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.sender === 'me';
            return (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col max-w-[88%] rounded-2xl p-2.5 text-xs leading-relaxed shadow-sm",
                  isMe
                    ? "bg-indigo-600 text-white mr-auto rounded-tl-sm"
                    : "bg-slate-900/90 border border-slate-800 text-slate-200 ml-auto rounded-tr-sm"
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className={cn("font-black text-[10px]", isMe ? "text-indigo-200" : "text-amber-400")}>
                    {msg.senderName}
                  </span>
                  <span className="text-[8px] opacity-60 font-mono">{msg.time}</span>
                </div>
                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={chatBottomRef} />
      </div>

      {/* Quick Reaction Emojis Bar */}
      <div className="flex items-center gap-1.5 py-1.5 overflow-x-auto no-scrollbar border-t border-slate-800/80 mt-1">
        {QUICK_EMOJIS.map((emoji, i) => (
          <button
            key={i}
            type="button"
            onClick={() => handleSendMessage(emoji)}
            className="px-2 py-1 bg-slate-800/80 hover:bg-slate-700 text-xs rounded-lg transition-all active:scale-90 cursor-pointer shrink-0"
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <div className="flex gap-1.5 pt-1">
        <input
          type="text"
          placeholder="اكتب رسالة لزملائك..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
          className="flex-1 bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          onClick={() => handleSendMessage()}
          className="p-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all text-white shadow-md shadow-indigo-950/40 cursor-pointer shrink-0"
          title="إرسال"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
