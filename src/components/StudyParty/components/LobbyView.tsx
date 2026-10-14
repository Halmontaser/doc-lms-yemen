import React from 'react';
import { 
  Sparkles, 
  X, 
  Video, 
  Radio, 
  ExternalLink, 
  Zap, 
  Mic, 
  Wifi, 
  Users, 
  Trophy, 
  Gem, 
  Gamepad2, 
  Award, 
  Sword, 
  Clock 
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';
import { NetworkProfile, Peer, SubjectType, VideoProvider } from '../types';

interface LobbyViewProps {
  initialTitle?: string;
  onClose?: () => void;
  isCreatingMeet: boolean;
  onStartMeet: (provider: VideoProvider) => void;
  networkProfile: NetworkProfile;
  setNetworkProfile: (profile: NetworkProfile) => void;
  customMeetInput: string;
  setCustomMeetInput: (val: string) => void;
  onJoinCustomMeet: (input: string) => void;
  peers: Peer[];
  onStartBattle: (peer: Peer, subject: SubjectType) => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  initialTitle,
  onClose,
  isCreatingMeet,
  onStartMeet,
  networkProfile,
  setNetworkProfile,
  customMeetInput,
  setCustomMeetInput,
  onJoinCustomMeet,
  peers,
  onStartBattle
}) => {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 relative z-10 text-right">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="flex-1">
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <span className="text-xs font-black uppercase tracking-widest text-indigo-400">
                Interactive Video Sessions • غرف المذاكرة الحية
              </span>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-all flex items-center gap-1.5 text-xs font-bold lg:hidden"
                title="إغلاق سهرة المذاكرة"
              >
                <X className="w-4 h-4" />
                <span>إغلاق</span>
              </button>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-5xl font-black text-white leading-tight">
            {initialTitle ? `سهرة مذاكرة: ${initialTitle}` : 'سهرة المذاكرة الجماعية & غرف الفيديو'}
          </h2>
          <p className="text-slate-400 mt-2 text-sm max-w-2xl leading-relaxed">
            انضم لجلسة مذاكرة مرئية متكاملة تدعم الفيديو والصوت المباشر، ومؤقت البومودورو، والملاحظات المشتركة، وموسيقى التركيز مع زملائك!
          </p>
        </div>

        {/* Close Button on Desktop */}
        {onClose && (
          <button
            onClick={onClose}
            className="hidden lg:flex p-3 rounded-2xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-all items-center gap-2 text-xs font-bold self-start active:scale-95"
            title="إغلاق سهرة المذاكرة"
          >
            <X className="w-4 h-4" />
            <span>العودة للدرس</span>
          </button>
        )}

        {/* Launch Buttons: In-App Video, Native Low-Data Voice & Google Meet */}
        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto flex-wrap">
          <button 
            onClick={() => onStartMeet('in_app')}
            disabled={isCreatingMeet}
            className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white px-5 py-4 rounded-2xl font-black transition-all shadow-xl shadow-indigo-900/40 flex items-center justify-center gap-2.5 disabled:opacity-50 text-sm cursor-pointer"
          >
            <Video className="w-5 h-5" />
            <span>غرفة فيديو مدمجة (فوري) ⚡</span>
          </button>

          <button 
            onClick={() => onStartMeet('native_voice')}
            disabled={isCreatingMeet}
            className="bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white px-5 py-4 rounded-2xl font-black transition-all shadow-xl shadow-emerald-950/40 flex items-center justify-center gap-2.5 disabled:opacity-50 text-sm cursor-pointer"
          >
            <Radio className="w-5 h-5 animate-pulse" />
            <span>غرفة صوتية فائقة الخفة (0 استهلاك) 🎙️</span>
          </button>

          <button 
            onClick={() => onStartMeet('google_meet')}
            disabled={isCreatingMeet}
            className="bg-slate-800 hover:bg-slate-750 text-emerald-400 border border-emerald-500/30 px-5 py-4 rounded-2xl font-black transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 text-sm cursor-pointer"
          >
            <ExternalLink className="w-5 h-5" />
            <span>جلسة Google Meet 🟢</span>
          </button>
        </div>
      </div>

      {/* Yemen Low-Speed Network Optimizer Card */}
      <div className="bg-slate-800/40 backdrop-blur-md p-5 rounded-3xl border border-slate-700/60 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-white text-sm">محرك تحسين سرعة الاتصال وتوفير البيانات في اليمن</h4>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 font-black px-2 py-0.5 rounded-full border border-amber-500/30">
                  {networkProfile === '2g_voice' ? '🚀 توفير 92% من الرصيد' : networkProfile === '3g_saver' ? '⚡ توفير 80% من الرصيد' : '📶 جودة قياسية'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                اختر النمط المناسب لشبكتك ليعمل الصوت والفيديو بسلاسة ودون تقطيع مع باقات يمن موبايل وسبأفون وYOU
              </p>
            </div>
          </div>
          <div className="text-xs font-mono text-emerald-400 font-bold bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20 self-start sm:self-auto flex items-center gap-1.5">
            <span>الاستهلاك التقديري:</span>
            <span className="text-white">{networkProfile === '2g_voice' ? '~8-12 MB/ساعة' : networkProfile === '3g_saver' ? '~25-35 MB/ساعة' : '~150 MB/ساعة'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setNetworkProfile('2g_voice')}
            className={cn(
              "p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between gap-2.5 cursor-pointer",
              networkProfile === '2g_voice'
                ? "bg-emerald-500/15 border-emerald-500/60 text-white shadow-lg shadow-emerald-950/40 ring-1 ring-emerald-500/50"
                : "bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/40"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs flex items-center gap-1.5 text-emerald-400">
                <Mic className="w-4 h-4" />
                <span>صوت فقط (2G فائق التوفير)</span>
              </span>
              <span className="text-[10px] font-black bg-emerald-500/30 text-emerald-300 px-2 py-0.5 rounded-md">
                توفير 92%
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              إلغاء الفيديو كلياً ليعمل الصوت بجودة فائقة ونقاء تام حتى مع أضعف إشارة هاتف ريفية أو بطيئة.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setNetworkProfile('3g_saver')}
            className={cn(
              "p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between gap-2.5 cursor-pointer",
              networkProfile === '3g_saver'
                ? "bg-amber-500/15 border-amber-500/60 text-white shadow-lg shadow-amber-950/40 ring-1 ring-amber-500/50"
                : "bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/40"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs flex items-center gap-1.5 text-amber-400">
                <Zap className="w-4 h-4" />
                <span>فيديو مخفف (باقات 3G/4G)</span>
              </span>
              <span className="text-[10px] font-black bg-amber-500/30 text-amber-300 px-2 py-0.5 rounded-md">
                مستحسن 80%
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              دقة 180p مقتصدة مخصصة للحفاظ على رصيد باقات البيانات دون استنزاف مع رؤية المتحدث النشط.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setNetworkProfile('wifi_standard')}
            className={cn(
              "p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between gap-2.5 cursor-pointer",
              networkProfile === 'wifi_standard'
                ? "bg-indigo-500/15 border-indigo-500/60 text-white shadow-lg shadow-indigo-950/40 ring-1 ring-indigo-500/50"
                : "bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/40"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs flex items-center gap-1.5 text-indigo-400">
                <Wifi className="w-4 h-4" />
                <span>جودة قياسية (WiFi وألياف)</span>
              </span>
              <span className="text-[10px] font-black bg-indigo-500/30 text-indigo-300 px-2 py-0.5 rounded-md">
                360p Standard
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              بث فيديو بجودة قياسية ورؤية جميع الطلاب في الشبكات السريعة والمنزلية الثابتة.
            </p>
          </button>
        </div>
      </div>

      {/* Quick Join With Custom Meet / Room Code */}
      <div className="bg-slate-800/40 backdrop-blur-md p-5 rounded-3xl border border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
            <ExternalLink className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-white text-sm">الانضمام إلى جلسة موجودة بكود الغرفة</h4>
            <p className="text-xs text-slate-400">الصق كود الغرفة أو رابط Google Meet للانضمام لزملائك</p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            placeholder="كود الغرفة (e.g. abc-defg-hij)"
            value={customMeetInput}
            onChange={(e) => setCustomMeetInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onJoinCustomMeet(customMeetInput)}
            className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 w-full sm:w-64"
            dir="ltr"
          />
          <button
            onClick={() => onJoinCustomMeet(customMeetInput)}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer"
          >
            انضمام
          </button>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-800/40 backdrop-blur-md p-6 rounded-3xl border border-slate-700/50 flex flex-col justify-between h-40">
          <div className="flex justify-between items-center">
            <span className="text-slate-400 text-sm font-bold">الطلاب في الجلسات الحية</span>
            <div className="bg-indigo-500/10 p-3 rounded-2xl text-indigo-400"><Users className="w-6 h-6" /></div>
          </div>
          <div className="text-3xl font-black mt-4">12 طالب</div>
        </div>

        <div className="bg-slate-800/40 backdrop-blur-md p-6 rounded-3xl border border-slate-700/50 flex flex-col justify-between h-40">
          <div className="flex justify-between items-center">
            <span className="text-slate-400 text-sm font-bold">أفضل متسابق في التحدي</span>
            <div className="bg-amber-500/10 p-3 rounded-2xl text-amber-400"><Trophy className="w-6 h-6" /></div>
          </div>
          <div className="text-3xl font-black mt-4">سارة محمد (450 XP)</div>
        </div>

        <div className="bg-slate-800/40 backdrop-blur-md p-6 rounded-3xl border border-slate-700/50 flex flex-col justify-between h-40">
          <div className="flex justify-between items-center">
            <span className="text-slate-400 text-sm font-bold">مكافأة التركيز للبومودورو</span>
            <div className="bg-emerald-500/10 p-3 rounded-2xl text-emerald-400"><Gem className="w-6 h-6" /></div>
          </div>
          <div className="text-3xl font-black mt-4 text-emerald-400">+25 نقطة 💎</div>
        </div>
      </div>

      {/* Peers & Live Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-slate-800/20 backdrop-blur-md p-6 rounded-3xl border border-slate-800 space-y-6">
          <h3 className="text-xl font-black flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-sky-400" />
            <span>تحديات الأقران والمسابقات السريعة</span>
          </h3>
          
          <div className="space-y-4">
            {peers.map(peer => (
              <div key={peer.id} className="p-4 bg-slate-800/40 rounded-2xl border border-slate-700/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-right">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center border-2 border-indigo-500 font-bold text-indigo-400 text-lg">
                    {peer.name[0]}
                  </div>
                  <div>
                    <h4 className="font-bold text-white flex items-center gap-2">
                      {peer.name}
                      <span className={cn(
                        "w-2.5 h-2.5 rounded-full",
                        peer.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'
                      )} />
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-amber-500" />
                      <span>إجمالي النقاط: {peer.score} XP</span>
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap">
                  <button 
                    onClick={() => onStartBattle(peer, 'chemistry')}
                    className="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sword className="w-3.5 h-3.5 text-indigo-400" />
                    <span>تحدي كيمياء</span>
                  </button>
                  <button 
                    onClick={() => onStartBattle(peer, 'physics')}
                    className="bg-sky-600/20 hover:bg-sky-600/40 text-sky-300 border border-sky-500/30 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sword className="w-3.5 h-3.5 text-sky-400" />
                    <span>تحدي فيزياء</span>
                  </button>
                  <button 
                    onClick={() => onStartBattle(peer, 'math')}
                    className="bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sword className="w-3.5 h-3.5 text-emerald-400" />
                    <span>تحدي رياضيات</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-800/20 backdrop-blur-md p-6 rounded-3xl border border-slate-800 space-y-6">
          <h3 className="text-xl font-black flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-400" />
            <span>لوحة شرف المذاكرة</span>
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3.5 bg-indigo-500/10 rounded-2xl border border-indigo-500/20">
              <div className="flex items-center gap-3">
                <span className="font-black text-amber-400 text-lg">#1</span>
                <div className="w-9 h-9 bg-amber-400/20 rounded-full flex items-center justify-center font-bold text-amber-400 text-sm">س</div>
                <span className="font-bold text-sm">سارة محمد</span>
              </div>
              <span className="text-xs bg-amber-400/20 text-amber-300 font-bold px-3 py-1 rounded-full">450 XP</span>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-800/40 rounded-2xl border border-slate-700/30">
              <div className="flex items-center gap-3">
                <span className="font-black text-slate-400 text-lg">#2</span>
                <div className="w-9 h-9 bg-slate-400/20 rounded-full flex items-center justify-center font-bold text-slate-400 text-sm">أ</div>
                <span className="font-bold text-sm">أحمد صالح</span>
              </div>
              <span className="text-xs bg-slate-700 text-slate-300 font-bold px-3 py-1 rounded-full">320 XP</span>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-800/40 rounded-2xl border border-slate-700/30">
              <div className="flex items-center gap-3">
                <span className="font-black text-amber-700 text-lg">#3</span>
                <div className="w-9 h-9 bg-amber-700/20 rounded-full flex items-center justify-center font-bold text-amber-600 text-sm">خ</div>
                <span className="font-bold text-sm">خالد عبد الله</span>
              </div>
              <span className="text-xs bg-slate-700 text-slate-300 font-bold px-3 py-1 rounded-full">280 XP</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
