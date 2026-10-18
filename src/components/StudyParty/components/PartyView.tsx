import React from 'react';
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
  Gem 
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';
import { WhatsAppIcon } from '../../ui';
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
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 relative z-10 flex flex-col h-[82vh]">
      {/* Party Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBackToLobby} 
            className="p-2 hover:bg-slate-800 rounded-xl transition-all text-slate-400 hover:text-white cursor-pointer"
            title="العودة للردهة"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xl font-black text-white">غرفة المذاكرة المرئية الحية</h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>متصل الآن</span>
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs text-slate-400" dir="ltr">
              <code className="text-indigo-400 font-mono font-bold bg-slate-800/80 px-2 py-0.5 rounded">
                {meetCode}
              </code>
              <button
                onClick={onCopyLink}
                className="p-1 hover:text-white transition-colors cursor-pointer"
                title="نسخ الرابط"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Provider Switcher + Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Provider Selector Switch */}
          <div className="flex items-center bg-slate-800 p-1 rounded-xl border border-slate-700 text-xs font-bold">
            <button
              onClick={() => setVideoProvider('in_app')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                videoProvider === 'in_app' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <Video className="w-3.5 h-3.5" />
              <span>فيديو مدمج ⚡</span>
            </button>
            <button
              onClick={() => setVideoProvider('native_voice')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                videoProvider === 'native_voice' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>صوت فائق الخفة 🎙️</span>
            </button>
            <button
              onClick={() => setVideoProvider('google_meet')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                videoProvider === 'google_meet' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Google Meet 🟢</span>
            </button>
          </div>

          {/* Weak Network Profile Switcher (When in In-App WebRTC mode) */}
          {videoProvider === 'in_app' && (
            <div className="flex items-center bg-slate-900/90 border border-slate-700/80 p-1 rounded-xl gap-1">
              <button
                onClick={() => setNetworkProfile('2g_voice')}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === '2g_voice'
                    ? "bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400/40"
                    : "text-slate-400 hover:text-white"
                )}
                title="صوت فقط (2G): يوفر 92% من البيانات (~8 MB/س)"
              >
                <Mic className="w-3 h-3 text-emerald-300" />
                <span>2G صوت</span>
              </button>

              <button
                onClick={() => setNetworkProfile('3g_saver')}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === '3g_saver'
                    ? "bg-amber-600 text-white shadow-sm ring-1 ring-amber-400/40"
                    : "text-slate-400 hover:text-white"
                )}
                title="فيديو مخفف (3G): يوفر 80% من البيانات (~30 MB/س)"
              >
                <Zap className="w-3 h-3 text-amber-300" />
                <span>3G موفّر</span>
              </button>

              <button
                onClick={() => setNetworkProfile('wifi_standard')}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === 'wifi_standard'
                    ? "bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-400/40"
                    : "text-slate-400 hover:text-white"
                )}
                title="جودة قياسية (WiFi): دقة 360p (~150 MB/س)"
              >
                <Wifi className="w-3 h-3 text-indigo-300" />
                <span>WiFi</span>
              </button>
            </div>
          )}

          <button
            onClick={onShareWhatsAppMeet}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
            title="مشاركة رابط الجلسة في واتساب"
          >
            <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
            <span>دعوة واتساب 📲</span>
          </button>

          {videoProvider === 'google_meet' && (
            <a
              href={meetUri}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
              title="فتح في نافذة Google Meet"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح في Meet ↗️</span>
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

      {/* Main Party Viewport: Video Stream + Study Tools Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 flex-1 min-h-0">
        {/* Live Video / Voice Viewport */}
        <div className="lg:col-span-3 flex flex-col bg-slate-950 rounded-3xl overflow-hidden border border-slate-800 relative">
          {videoProvider === 'in_app' ? (
            <iframe
              src={inAppJitsiUrl}
              allow="camera; microphone; display-capture; fullscreen; autoplay; clipboard-write"
              title="In-App Live Video Session"
              className="w-full flex-1 border-0 bg-slate-950"
            />
          ) : videoProvider === 'native_voice' ? (
            <NativeVoiceRoom
              peers={peers}
              sessionSpeedKbps={sessionSpeedKbps}
              sessionPingMs={sessionPingMs}
              sessionBytes={sessionBytes}
            />
          ) : (
            <div className="w-full flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 bg-slate-950">
              <div className="w-20 h-20 rounded-3xl bg-emerald-500/20 border-2 border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-2xl">
                <ExternalLink className="w-10 h-10" />
              </div>
              <div>
                <h4 className="text-2xl font-black text-white">جلسة Google Meet المباشرة</h4>
                <p className="text-xs text-slate-400 mt-2 max-w-md mx-auto leading-relaxed">
                  تم إنشاء رابط الجلسة بنجاح. انقر على الزر أدناه للدخول إلى Google Meet، بينما تبقى أدوات المذاكرة والمؤقت والملاحظات نشطة هنا!
                </p>
              </div>
              <div className="flex gap-3 flex-wrap justify-center pt-2">
                <a
                  href={meetUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm shadow-xl shadow-emerald-900/30 flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>انضم الآن إلى Google Meet ↗️</span>
                </a>
                <button
                  onClick={() => setVideoProvider('in_app')}
                  className="px-5 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 cursor-pointer"
                >
                  التحويل للفيديو المدمج داخل المنصة
                </button>
              </div>
            </div>
          )}

          {/* Bottom Quick Tip / Guidance Bar */}
          <div className="p-3 bg-slate-900/95 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 px-4 gap-2">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>
                  مزود الخدمة: <strong>{videoProvider === 'in_app' ? 'فيديو مدمج تفاعلي (In-App WebRTC)' : videoProvider === 'native_voice' ? 'راديو صوتي فائق الخفة (Opus P2P)' : 'Google Meet API'}</strong>
                </span>
              </div>

              <span className="text-[11px] font-mono text-emerald-300 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                <Zap className="w-3 h-3 text-emerald-400" />
                <span>
                  {videoProvider === 'native_voice' 
                    ? 'نمط الصوت فائق الخفة: وفرت 95% من البيانات (~6 MB/س)'
                    : networkProfile === '2g_voice' 
                      ? '2G صوت فقط (~8 MB/س - وفرت 92%)' 
                      : networkProfile === '3g_saver' 
                        ? '3G موفّر 180p (~30 MB/س - وفرت 80%)' 
                        : 'WiFi قياسي 360p (~150 MB/س)'}
                </span>
              </span>
            </div>

            <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
              <Gem className="w-3.5 h-3.5" />
              +25 نقطة إنجاز عند إتمام 25 دقيقة بومودورو
            </span>
          </div>
        </div>

        {/* Sidebar Companion Study Tools */}
        <StudyToolsSidebar
          initialSubject={initialSubject}
          messages={messages}
          setMessages={setMessages}
          peers={peers}
        />
      </div>
    </motion.div>
  );
};
