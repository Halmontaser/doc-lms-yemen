import React, { useState } from 'react';
import { 
  ChevronLeft, 
  Check, 
  Copy, 
  Video, 
  Radio, 
  ExternalLink, 
  Mic, 
  Zap, 
  Wifi, 
  Share2, 
  Sparkles, 
  Gem, 
  SlidersHorizontal, 
  X, 
  Users 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';
import { WhatsAppIcon } from '../../../components/ui';
import { Message, NetworkProfile, Peer, SubjectType, VideoProvider } from '../types';
import { NativeVoiceRoom } from './NativeVoiceRoom';
import { StudyToolsSidebar } from './StudyTools/StudyToolsSidebar';

interface PartyViewProps {
  meetCode: string;
  meetUri: string;
  videoProvider: VideoProvider;
  setVideoProvider: (provider: VideoProvider) => void;
  networkProfile: NetworkProfile;
  setNetworkProfile: (profile: NetworkProfile) => void;
  inAppJitsiUrl: string;
  copiedLink: boolean;
  onCopyLink: () => void;
  onShareWhatsAppMeet: () => void;
  onBackToLobby: () => void;
  peers: Peer[];
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  sessionSpeedKbps: number;
  sessionPingMs: number;
  sessionBytes: number;
  initialSubject?: SubjectType;
}

export const PartyView: React.FC<PartyViewProps> = ({
  meetCode,
  meetUri,
  videoProvider,
  setVideoProvider,
  networkProfile,
  setNetworkProfile,
  inAppJitsiUrl,
  copiedLink,
  onCopyLink,
  onShareWhatsAppMeet,
  onBackToLobby,
  peers,
  messages,
  setMessages,
  sessionSpeedKbps,
  sessionPingMs,
  sessionBytes,
  initialSubject = 'physics'
}) => {
  // Mobile Study Tools drawer open/close
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState(false);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3 relative z-10 flex flex-col min-h-[85vh] lg:h-[82vh] text-right">
      {/* Top Session Control Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
          <div className="flex items-center gap-2.5">
            <button 
              onClick={onBackToLobby} 
              className="p-2 hover:bg-slate-800 rounded-xl transition-all text-slate-400 hover:text-white cursor-pointer"
              title="العودة للردهة الرئيسية"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-white">غرفة المذاكرة المرئية والتركيز</h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  <span>متصل الآن</span>
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400" dir="ltr">
                <code className="text-indigo-300 font-mono font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800 text-[11px]">
                  {meetCode}
                </code>
                <button
                  onClick={onCopyLink}
                  className="p-1 hover:text-white transition-colors cursor-pointer text-slate-400"
                  title="نسخ الرابط"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Tools Drawer Trigger */}
          <button
            onClick={() => setIsMobileToolsOpen(!isMobileToolsOpen)}
            className="lg:hidden p-2 rounded-xl bg-slate-800 text-indigo-300 border border-slate-700 flex items-center gap-1 text-xs font-bold"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>الأدوات</span>
          </button>
        </div>

        {/* Provider Switcher + Actions */}
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          {/* Provider Selector Switch */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold w-full sm:w-auto justify-between sm:justify-start overflow-x-auto">
            <button
              onClick={() => setVideoProvider('in_app')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap text-[11px]",
                videoProvider === 'in_app' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <Video className="w-3.5 h-3.5" />
              <span>فيديو مدمج ⚡</span>
            </button>
            <button
              onClick={() => setVideoProvider('native_voice')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap text-[11px]",
                videoProvider === 'native_voice' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>صوت خفيف 🎙️</span>
            </button>
            <button
              onClick={() => setVideoProvider('google_meet')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap text-[11px]",
                videoProvider === 'google_meet' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Google Meet 🟢</span>
            </button>
          </div>

          {/* Network Profile Toggle in in-app WebRTC */}
          {videoProvider === 'in_app' && (
            <div className="flex items-center bg-slate-950 border border-slate-800 p-1 rounded-xl gap-1">
              <button
                onClick={() => setNetworkProfile('2g_voice')}
                className={cn(
                  "px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === '2g_voice'
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-white"
                )}
                title="صوت فقط (2G)"
              >
                <Mic className="w-3 h-3 text-emerald-300" />
                <span>2G</span>
              </button>

              <button
                onClick={() => setNetworkProfile('3g_saver')}
                className={cn(
                  "px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === '3g_saver'
                    ? "bg-amber-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-white"
                )}
                title="فيديو مخفف (3G)"
              >
                <Zap className="w-3 h-3 text-amber-300" />
                <span>3G</span>
              </button>

              <button
                onClick={() => setNetworkProfile('wifi_standard')}
                className={cn(
                  "px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === 'wifi_standard'
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-white"
                )}
                title="جودة قياسية (WiFi)"
              >
                <Wifi className="w-3 h-3 text-indigo-300" />
                <span>WiFi</span>
              </button>
            </div>
          )}

          <button
            onClick={onShareWhatsAppMeet}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
            title="مشاركة في واتساب"
          >
            <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">واتساب</span>
          </button>

          {videoProvider === 'google_meet' && (
            <a
              href={meetUri}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Meet ↗️</span>
            </a>
          )}

          <button
            onClick={onBackToLobby}
            className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-bold transition-all border border-rose-500/30 cursor-pointer"
          >
            مغادرة
          </button>
        </div>
      </div>

      {/* Main Viewport: Video/Voice Area + Companion Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 flex-1 min-h-0 relative">
        {/* Left Viewport (Video/Voice Room) */}
        <div className="lg:col-span-3 flex flex-col bg-slate-950 rounded-3xl overflow-hidden border border-slate-800 relative shadow-2xl">
          {videoProvider === 'in_app' ? (
            <iframe
              src={inAppJitsiUrl}
              allow="camera; microphone; display-capture; fullscreen; autoplay; clipboard-write"
              title="In-App Live Video Session"
              className="w-full flex-1 border-0 bg-slate-950 min-h-[350px]"
            />
          ) : videoProvider === 'native_voice' ? (
            <NativeVoiceRoom
              peers={peers}
              sessionSpeedKbps={sessionSpeedKbps}
              sessionPingMs={sessionPingMs}
              sessionBytes={sessionBytes}
            />
          ) : (
            <div className="w-full flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 bg-slate-950 min-h-[350px]">
              <div className="w-20 h-20 rounded-3xl bg-emerald-500/20 border-2 border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-2xl">
                <ExternalLink className="w-10 h-10" />
              </div>
              <div>
                <h4 className="text-2xl font-black text-white">جلسة Google Meet المباشرة</h4>
                <p className="text-xs text-slate-400 mt-2 max-w-md mx-auto leading-relaxed">
                  تم تجهيز رابط الجلسة بنجاح. يمكنك الانضمام ومشاركة الرابط، بينما تبقى أدوات المذاكرة والمؤقت والملاحظات نشطة هنا بجانبك!
                </p>
              </div>
              <div className="flex gap-3 flex-wrap justify-center pt-2">
                <a
                  href={meetUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-7 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-xl shadow-emerald-900/30 flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>انضم الآن عبر Google Meet ↗️</span>
                </a>
                <button
                  onClick={() => setVideoProvider('in_app')}
                  className="px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 cursor-pointer"
                >
                  التحويل للفيديو المدمج داخل المنصة
                </button>
              </div>
            </div>
          )}

          {/* Bottom Session Metrics Bar */}
          <div className="p-3 bg-slate-950/95 border-t border-slate-800/90 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 px-4 gap-2">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>
                  {videoProvider === 'in_app' ? 'فيديو تفاعلي مدمج' : videoProvider === 'native_voice' ? 'راديو صوتي Opus' : 'Google Meet'}
                </span>
              </div>

              <span className="text-[11px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                <Zap className="w-3 h-3 text-emerald-400" />
                <span>
                  {videoProvider === 'native_voice' 
                    ? 'وفرت 95% من باقة البيانات (~6 MB/س)'
                    : networkProfile === '2g_voice' 
                      ? 'وفرت 92% من البيانات (~8 MB/س)' 
                      : networkProfile === '3g_saver' 
                        ? 'وفرت 80% من البيانات (~30 MB/س)' 
                        : 'WiFi عالي الجودة (~150 MB/س)'}
                </span>
              </span>
            </div>

            <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
              <Gem className="w-3.5 h-3.5" />
              +25 نقطة عند إتمام مؤقت بومودورو
            </span>
          </div>
        </div>

        {/* Desktop Companion Study Tools Sidebar */}
        <div className="hidden lg:block lg:col-span-1 h-full">
          <StudyToolsSidebar
            initialSubject={initialSubject}
            messages={messages}
            setMessages={setMessages}
            peers={peers}
          />
        </div>

        {/* Mobile Slide-Up Drawer for Study Tools */}
        <AnimatePresence>
          {isMobileToolsOpen && (
            <motion.div
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="lg:hidden fixed inset-x-0 bottom-0 top-16 bg-slate-950/95 backdrop-blur-2xl border-t border-slate-800 p-4 z-50 flex flex-col rounded-t-3xl shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h4 className="text-sm font-black text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
                  <span>حقيبة أدوات المذاكرة المركزة</span>
                </h4>
                <button
                  onClick={() => setIsMobileToolsOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 mt-3 min-h-0 flex flex-col">
                <StudyToolsSidebar
                  initialSubject={initialSubject}
                  messages={messages}
                  setMessages={setMessages}
                  peers={peers}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};
