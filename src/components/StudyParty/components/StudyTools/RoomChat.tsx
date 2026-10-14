import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { Message, Peer } from '../../types';
import { useAuth } from '../../../../context/AuthContext';

interface RoomChatProps {
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  peers: Peer[];
}

export const RoomChat: React.FC<RoomChatProps> = ({ messages, setMessages, peers }) => {
  const { profile } = useAuth();
  const [chatInput, setChatInput] = useState('');

  const handleSendMessage = () => {
    if (!chatInput.trim()) return;
    const newMsg: Message = {
      id: Date.now().toString(),
      sender: 'me',
      senderName: profile?.full_name || 'أنت',
      text: chatInput.trim(),
      time: new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
    };
    setMessages(prev => [...prev, newMsg]);
    setChatInput('');

    setTimeout(() => {
      if (peers.length > 0) {
        const peer = peers[Math.floor(Math.random() * peers.length)];
        const response: Message = {
          id: Date.now().toString(),
          sender: peer.id,
          senderName: peer.name,
          text: 'رائع جداً! استمروا في التركيز والمذاكرة 🚀',
          time: new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
        };
        setMessages(prev => [...prev, response]);
      }
    }, 2500);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 text-right text-xs">
        {messages.map(msg => (
          <div key={msg.id} className={cn(
            "flex flex-col max-w-[90%] rounded-2xl p-2.5 text-xs leading-relaxed",
            msg.sender === 'me' ? 'bg-indigo-600 text-white mr-auto' : 'bg-slate-900 border border-slate-800 text-slate-200 ml-auto'
          )}>
            <span className="font-black text-[10px] opacity-75 mb-0.5">{msg.senderName}</span>
            <p>{msg.text}</p>
            <span className="text-[8px] opacity-50 mt-1 self-end">{msg.time}</span>
          </div>
        ))}
      </div>

      <div className="flex gap-2 mt-2 pt-2 border-t border-slate-800">
        <input 
          type="text" 
          placeholder="اكتب رسالة..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
          className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
        />
        <button 
          onClick={handleSendMessage}
          className="p-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all text-white"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
