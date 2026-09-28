import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Video, 
  Radio, 
  Mic, 
  MicOff, 
  Users, 
  Share2, 
  Check, 
  Copy, 
  Sparkles, 
  Send, 
  Clock, 
  Wifi, 
  Zap, 
  Award, 
  Gamepad2, 
  ChevronLeft,
  X,
  FileText,
  Volume2,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { ClassSession, teacherService } from '../../services/teacherService';
import { NativeVoiceRoom } from '../../features/study-party/components/NativeVoiceRoom';
import { BattleQuizView } from '../../features/study-party/components/BattleQuizView';
import { Message, Peer, NetworkProfile, VideoProvider } from '../../features/study-party/types';
import { DEFAULT_PEERS, DEFAULT_MESSAGES } from '../../features/study-party/constants';
import { supabase } from '../../lib/supabase';

export const ClassSessionRoom: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [session, setSession] = useState<ClassSession | null>(null);
  const [loading, setLoading] = useState(true);

  // Live Session Modes: 'voice_room' | 'battle' | 'materials'
  const [sessionMode, setSessionMode] = useState<'voice_room' | 'battle' | 'materials'>('voice_room');
  const [videoProvider, setVideoProvider] = useState<VideoProvider>('native_voice');
  const [networkProfile, setNetworkProfile] = useState<NetworkProfile>('3g_saver');
  const [copiedLink, setCopiedLink] = useState(false);

  // Network stats simulation (Yemen reality)
  const [sessionBytes, setSessionBytes] = useState(380000);
  const [sessionPingMs, setSessionPingMs] = useState(90);
  const [sessionSpeedKbps, setSessionSpeedKbps] = useState(2.1);

  // Interactive Live Chat & Peers
  const [peers, setPeers] = useState<Peer[]>(DEFAULT_PEERS);
  const [messages, setMessages] = useState<Message[]>(DEFAULT_MESSAGES);
  const [newMessageText, setNewMessageText] = useState('');

  // Audio / Mic controls
  const [isMuted, setIsMuted] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);

  useEffect(() => {
    async function loadSession() {
      if (!token) return;
      setLoading(true);
      const data = await teacherService.getSessionByShareToken(token);
      setSession(data);
      setLoading(false);
    }
    loadSession();
  }, [token]);

  // Realtime Supabase Channel for live interactions
  useEffect(() => {
    if (!session?.id) return;
    const channelName = `class_session_${session.id}`;
    const channel = supabase.channel(channelName);

    channel
      .on('broadcast', { event: 'chat_message' }, ({ payload }) => {
        if (payload && payload.id) {
          setMessages(prev => {
            if (prev.some(m => m.id === payload.id)) return prev;
            return [...prev, payload];
          });
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.id]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
  const sessionUrl = `${origin}/session/${token}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(sessionUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleShareWhatsApp = () => {
    if (!session) return;
    const msg = `🎙️ انضم الآن للحصة التفاعلية المباشرة: "${session.title}" مع الأستاذ ${session.teacher_name || ''} عبر منصة مدرستي الذكية:\n${sessionUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim()) return;

    const newMsg: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      sender: user?.id || 'guest',
      senderName: profile?.full_name || 'طالب متميز',
      text: newMessageText.trim(),
      time: new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, newMsg]);
    setNewMessageText('');

    if (session?.id) {
      const channelName = `class_session_${session.id}`;
      const channel = supabase.channel(channelName);
      channel.send({
        type: 'broadcast',
        event: 'chat_message',
        payload: newMsg
      });
    }
  };

  if (loading || !session) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3" dir="rtl">
        <div className="w-10 h-10 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-bold text-slate-400">جاري الاتصال بغرفة الحصة التفاعلية...</span>
      </div>
    );
  }

  const isTeacherHost = user?.id === session.teacher_id || profile?.role === 'teacher';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col" dir="rtl">
      {/* Top Header */}
      <header className="bg-slate-900/90 backdrop-blur-xl border-b border-slate-800 p-3 md:p-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (isTeacherHost) {
                navigate('/teacher-dashboard?tab=classes');
              } else {
                navigate('/courses-v2');
              }
            }}
            className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer"
            title="مغادرة الغرفة"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm md:text-base font-black text-white">{session.title}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>بث مباشر تفاعلي</span>
              </span>
              {isTeacherHost && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  المعلم المضيف 🎙️
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              مدرس المادة: {session.teacher_name || 'المعلم المعتمد'} • {peers.length + 1} متصلون الآن
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Materials / Textbook Trigger */}
          <button
            onClick={() => setSessionMode(sessionMode === 'materials' ? 'voice_room' : 'materials')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              sessionMode === 'materials'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'bg-blue-500/10 text-blue-300 hover:bg-blue-500/20 border border-blue-500/30'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">الكتاب والمنهج</span>
          </button>

          {/* Battle Trigger */}
          <button
            onClick={() => setSessionMode(sessionMode === 'battle' ? 'voice_room' : 'battle')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              sessionMode === 'battle'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 border border-purple-500/30'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span className="hidden sm:inline">تحدي أسئلة الأتمتة</span>
          </button>

          <button
            onClick={handleShareWhatsApp}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm shadow-emerald-600/20"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">دعوة واتساب</span>
          </button>

          <button
            onClick={handleCopyLink}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer"
            title="نسخ رابط الحصة"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Classroom Canvas */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-3 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Voice Room Stage / Battle Arena */}
        <div className="lg:col-span-2 space-y-4">
          <AnimatePresence mode="wait">
            {sessionMode === 'voice_room' ? (
              <motion.div
                key="voice"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                {/* Voice Room Component from StudyParty */}
                <NativeVoiceRoom
                  peers={peers}
                  sessionSpeedKbps={sessionSpeedKbps}
                  sessionPingMs={sessionPingMs}
                  sessionBytes={sessionBytes}
                />

                {/* Teacher / Host Live Presentation Control Bar */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsMuted(!isMuted)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                        isMuted 
                          ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20' 
                          : 'bg-slate-800 text-slate-200 hover:text-white'
                      }`}
                    >
                      {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-emerald-400" />}
                      <span>{isMuted ? 'الميكروفون مكتوم' : 'الميكروفون يعمل'}</span>
                    </button>

                    <button
                      onClick={() => setIsHandRaised(!isHandRaised)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isHandRaised 
                          ? 'bg-amber-500 text-slate-950 font-black' 
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      <span>✋</span>
                      <span>{isHandRaised ? 'تم رفع اليد' : 'رفع اليد للاستفسار'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 hidden sm:inline">نمط البث:</span>
                    <select
                      value={networkProfile}
                      onChange={(e) => setNetworkProfile(e.target.value as any)}
                      className="bg-slate-800 border border-slate-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl outline-none"
                    >
                      <option value="2g_voice">2G صوت خفيف (1.2 KB/s)</option>
                      <option value="3g_saver">3G اقتصادي يمني (2.5 KB/s)</option>
                      <option value="wifi_standard">واي فاي عالي الجودة</option>
                    </select>
                  </div>
                </div>
              </motion.div>
            ) : sessionMode === 'battle' ? (
              <motion.div
                key="battle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="w-5 h-5 text-purple-400" />
                    <h3 className="font-bold text-white text-sm">جولة التحدي وحل أسئلة الأتمتة الوزارية 🏆</h3>
                  </div>
                  <button
                    onClick={() => setSessionMode('voice_room')}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    العودة لغرفة الصوت
                  </button>
                </div>

                <BattleQuizView
                  selectedOpponent={peers[0]}
                  battleSubject="physics"
                  onBackToLobby={() => setSessionMode('voice_room')}
                  onRestartBattle={() => setSessionMode('battle')}
                />
              </motion.div>
            ) : (
              <motion.div
                key="materials"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-blue-400" />
                    <h3 className="font-bold text-white text-sm">الكتاب المدرسي والمقرر المعتمد 📖</h3>
                  </div>
                  <button
                    onClick={() => setSessionMode('voice_room')}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    العودة لغرفة الصوت
                  </button>
                </div>

                <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-black text-base">
                      {session.subject?.charAt(0) || 'ك'}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">{session.title}</h4>
                      <p className="text-slate-400 mt-0.5">
                        مادة {session.subject} • الصف {session.grade} • المنهج اليمني المعتمد
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700/60 space-y-2">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-blue-400" />
                        الكتاب المعتمد والوحدات
                      </span>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        تصفح وحدات ودروس المنهج مباشرة بالتوازي مع الشرح الصوتي للأستاذ.
                      </p>
                      <button
                        onClick={() => navigate('/courses-v2')}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold text-xs cursor-pointer"
                      >
                        فتح كتاب المقرر
                      </button>
                    </div>

                    <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700/60 space-y-2">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-purple-400" />
                        أسئلة الأتمتة الوزارية
                      </span>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        حل بنك أسئلة الوزارة ونماذج الأعوام السابقة الخاصة بهذه الحصة.
                      </p>
                      <button
                        onClick={() => setSessionMode('battle')}
                        className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold text-xs cursor-pointer"
                      >
                        بدء جولة الأسئلة
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Col: Live Peer Chat & Interaction */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col h-[650px] shadow-sm overflow-hidden">
          {/* Chat Header */}
          <div className="p-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-bold text-white">الدردشة الصفية المباشرة</h3>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">LIVE CHAT</span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-3.5 overflow-y-auto space-y-3">
            {messages.map(msg => (
              <div key={msg.id} className="text-xs space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="font-bold text-slate-300">{msg.senderName}</span>
                  <span>{msg.time}</span>
                </div>
                <div className="p-2.5 bg-slate-800/80 rounded-xl text-slate-200 border border-slate-700/50 leading-relaxed">
                  {msg.text}
                </div>
              </div>
            ))}
          </div>

          {/* Chat Input */}
          <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-800 bg-slate-950/50 flex gap-2">
            <input
              type="text"
              value={newMessageText}
              onChange={(e) => setNewMessageText(e.target.value)}
              placeholder="اكتب سؤالك أو مشاركتك للأستاذ..."
              className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4 rotate-180" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
