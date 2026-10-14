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
  Clock, 
  Flame, 
  BookOpen, 
  CheckCircle2, 
  ArrowRight, 
  Calendar 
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
      {/* Yemeni High School Exam Countdown Banner */}
      <div className="bg-gradient-to-r from-amber-500/15 via-indigo-500/15 to-emerald-500/15 border border-amber-500/30 p-3 sm:p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-amber-300">موسم الاستعداد للاختبارات الوزارية 🇾🇪</span>
              <span className="bg-amber-500/20 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/30">
                الشهادة العامة والأساسية
              </span>
            </div>
            <p className="text-slate-300 mt-0.5 text-[11px]">
              ذاكر مع زملائك يومياً لكسب النقاط، حل نماذج الاختبارات السابقة، ومضاعفة استيعابك الدراسي!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-700/80 flex items-center gap-2 font-mono">
            <span className="text-slate-400 text-[10px]">متبقي للاختبارات:</span>
            <span className="text-amber-300 font-black text-sm">~84 يوماً</span>
          </div>
        </div>
      </div>

      {/* Main Header & Quick Launch */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="flex-1">
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <span className="text-xs font-black uppercase tracking-widest text-indigo-400">
                Study Party Lounge • سهرات المذاكرة وغرف التركيز الجماعية
              </span>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-all flex items-center gap-1.5 text-xs font-bold lg:hidden cursor-pointer"
                title="إغلاق سهرة المذاكرة"
              >
                <X className="w-4 h-4" />
                <span>إغلاق</span>
              </button>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white leading-tight">
            {initialTitle ? `سهرة مذاكرة: ${initialTitle}` : 'سهرة المذاكرة الجماعية & غرف التركيز الحية'}
          </h2>
          <p className="text-slate-400 mt-2 text-sm max-w-2xl leading-relaxed">
            انضم الآن لجلسة مذاكرة متكاملة تدعم الراديو الصوتي الخفيف، أو الفيديو المباشر، مع مؤقت البومودورو والمفكرة المشتركة ومسابقات الأقران الوزارية.
          </p>
        </div>

        {/* Desktop Close Button */}
        {onClose && (
          <button
            onClick={onClose}
            className="hidden lg:flex p-3 rounded-2xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-all items-center gap-2 text-xs font-bold self-start active:scale-95 cursor-pointer"
            title="إغلاق سهرة المذاكرة"
          >
            <X className="w-4 h-4" />
            <span>العودة للدرس</span>
          </button>
        )}
      </div>

      {/* 3 High-Impact Launch Room Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Native Voice Room (Optimized for Yemen 2G) */}
        <div 
          onClick={() => onStartMeet('native_voice')}
          className="group relative bg-gradient-to-b from-slate-900 via-slate-900 to-emerald-950/30 p-6 rounded-3xl border border-emerald-500/40 hover:border-emerald-400 transition-all cursor-pointer shadow-xl hover:shadow-emerald-950/50 flex flex-col justify-between space-y-4 hover:-translate-y-1"
        >
          <div className="flex items-start justify-between">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 group-hover:scale-110 transition-transform">
              <Radio className="w-6 h-6 animate-pulse" />
            </div>
            <span className="text-[10px] bg-emerald-500/30 text-emerald-300 font-black px-2.5 py-1 rounded-full border border-emerald-500/40">
              توفير 95% من النت 🚀
            </span>
          </div>

          <div>
            <h3 className="text-lg font-black text-white group-hover:text-emerald-300 transition-colors">
              غرفة صوتية فائقة الخفة 🎙️
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              تقنية Opus الذكية للصوت فقط؛ تعمل بسلاسة على شبكات 2G وباقات النت الضعيفة بدون استهلاك رصيدك.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-bold text-emerald-400">
            <span>دخول فوري بدون تحميل</span>
            <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          </div>
        </div>

        {/* Card 2: In-App Interactive WebRTC Video */}
        <div 
          onClick={() => onStartMeet('in_app')}
          className="group relative bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950/30 p-6 rounded-3xl border border-indigo-500/40 hover:border-indigo-400 transition-all cursor-pointer shadow-xl hover:shadow-indigo-950/50 flex flex-col justify-between space-y-4 hover:-translate-y-1"
        >
          <div className="flex items-start justify-between">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30 group-hover:scale-110 transition-transform">
              <Video className="w-6 h-6" />
            </div>
            <span className="text-[10px] bg-indigo-500/30 text-indigo-300 font-black px-2.5 py-1 rounded-full border border-indigo-500/40">
              فيديو مدمج ⚡
            </span>
          </div>

          <div>
            <h3 className="text-lg font-black text-white group-hover:text-indigo-300 transition-colors">
              غرفة فيديو تفاعلية مدمجة
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              بث فيديو مرئي مباشر وتشارك الشاشة مع زملائك داخل صفحة الدرس دون مغادرة المنصة.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-bold text-indigo-400">
            <span>دخول بنقرة واحدة</span>
            <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          </div>
        </div>

        {/* Card 3: Google Meet Official Session */}
        <div 
          onClick={() => onStartMeet('google_meet')}
          className="group relative bg-gradient-to-b from-slate-900 via-slate-900 to-sky-950/30 p-6 rounded-3xl border border-slate-700/70 hover:border-sky-400 transition-all cursor-pointer shadow-xl hover:shadow-sky-950/50 flex flex-col justify-between space-y-4 hover:-translate-y-1"
        >
          <div className="flex items-start justify-between">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/20 text-sky-400 flex items-center justify-center border border-sky-500/30 group-hover:scale-110 transition-transform">
              <ExternalLink className="w-6 h-6" />
            </div>
            <span className="text-[10px] bg-sky-500/30 text-sky-300 font-black px-2.5 py-1 rounded-full border border-sky-500/40">
              رابط رسمي 🟢
            </span>
          </div>

          <div>
            <h3 className="text-lg font-black text-white group-hover:text-sky-300 transition-colors">
              جلسة Google Meet الخارجية
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              إنشاء اجتماع رسمي في Google Meet ومشاركة الرابط في مجموعات واتساب الدراسية مع بقاء الأدوات هنا.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-bold text-sky-400">
            <span>توليد رابط الجلسة</span>
            <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          </div>
        </div>
      </div>

      {/* Yemen Low-Speed Network Optimizer Bar */}
      <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-3xl border border-slate-800 space-y-4 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-white text-sm">محرك تحسين الاتصال واستهلاك البيانات في اليمن</h4>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 font-black px-2 py-0.5 rounded-full border border-amber-500/30">
                  {networkProfile === '2g_voice' ? '🚀 وفرت 92% من الرصيد' : networkProfile === '3g_saver' ? '⚡ وفرت 80% من الرصيد' : '📶 جودة قياسية'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                اضبط إعداد الاتصال ليتناسب مع شبكتك (يمن موبايل 4G / سبأفون / YOU / واي فاي)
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
                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/40"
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
              إلغاء الفيديو كلياً ليعمل الصوت بنقاء تام مع أضعف تغطية شبكة ريفية أو بطيئة.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setNetworkProfile('3g_saver')}
            className={cn(
              "p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between gap-2.5 cursor-pointer",
              networkProfile === '3g_saver'
                ? "bg-amber-500/15 border-amber-500/60 text-white shadow-lg shadow-amber-950/40 ring-1 ring-amber-500/50"
                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/40"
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
              دقة 180p مقتصدة تحافظ على رصيد باقات البيانات مع رؤية المتحدث النشط بوضوح.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setNetworkProfile('wifi_standard')}
            className={cn(
              "p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between gap-2.5 cursor-pointer",
              networkProfile === 'wifi_standard'
                ? "bg-indigo-500/15 border-indigo-500/60 text-white shadow-lg shadow-indigo-950/40 ring-1 ring-indigo-500/50"
                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/40"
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
              بث فيديو بجودة قياسية ورؤية جميع الطلاب في الشبكات المنزلية السريعة.
            </p>
          </button>
        </div>
      </div>

      {/* Quick Join With Custom Meet / Room Code */}
      <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-3xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
            <ExternalLink className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-white text-sm">الانضمام إلى جلسة زملاء موجودة</h4>
            <p className="text-xs text-slate-400">الصق كود الغرفة أو رابط الاجتماع للانضمام مباشرة لغرفة أصدقائك</p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            placeholder="كود الغرفة (مثال: yem-study-123)"
            value={customMeetInput}
            onChange={(e) => setCustomMeetInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onJoinCustomMeet(customMeetInput)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 w-full sm:w-64"
            dir="ltr"
          />
          <button
            onClick={() => onJoinCustomMeet(customMeetInput)}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer shadow-md shadow-indigo-950/40"
          >
            انضمام 🚀
          </button>
        </div>
      </div>

      {/* Quick Stats Showcase */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-3xl border border-slate-800 flex flex-col justify-between h-36">
          <div className="flex justify-between items-center">
            <span className="text-slate-400 text-xs font-bold">الطلاب في الجلسات الحية</span>
            <div className="bg-indigo-500/15 p-2.5 rounded-2xl text-indigo-400"><Users className="w-5 h-5" /></div>
          </div>
          <div>
            <div className="text-2xl font-black text-white">18 طالباً متصلاً</div>
            <span className="text-[10px] text-emerald-400 font-medium">في 5 غرف دراسية نشطة</span>
          </div>
        </div>

        <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-3xl border border-slate-800 flex flex-col justify-between h-36">
          <div className="flex justify-between items-center">
            <span className="text-slate-400 text-xs font-bold">بطل التحديات الوزارية اليوم</span>
            <div className="bg-amber-500/15 p-2.5 rounded-2xl text-amber-400"><Trophy className="w-5 h-5" /></div>
          </div>
          <div>
            <div className="text-2xl font-black text-amber-300">سارة محمد</div>
            <span className="text-[10px] text-slate-400 font-medium">450 XP في بنك المتأهب</span>
          </div>
        </div>

        <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-3xl border border-slate-800 flex flex-col justify-between h-36">
          <div className="flex justify-between items-center">
            <span className="text-slate-400 text-xs font-bold">مكافأة جلسة بومودورو 25د</span>
            <div className="bg-emerald-500/15 p-2.5 rounded-2xl text-emerald-400"><Gem className="w-5 h-5" /></div>
          </div>
          <div>
            <div className="text-2xl font-black text-emerald-400">+25 نقطة 💎</div>
            <span className="text-[10px] text-slate-400 font-medium">تضاف تلقائياً لحسابك عند الإتمام</span>
          </div>
        </div>
      </div>

      {/* Peers & Live Challenges Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900/80 backdrop-blur-md p-6 rounded-3xl border border-slate-800 space-y-4 shadow-lg">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-sky-400" />
              <span>تحديات الأقران والمسابقات السريعة ⚔️</span>
            </h3>
            <span className="text-[11px] text-slate-400">اختر مادة وتحدَّ زميلك مباشرة</span>
          </div>
          
          <div className="space-y-3">
            {peers.map(peer => (
              <div 
                key={peer.id} 
                className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800/80 hover:border-slate-700/80 flex flex-col sm:flex-row items-center justify-between gap-4 transition-all"
              >
                <div className="flex items-center gap-3.5">
                  <div className="relative">
                    <div className="w-12 h-12 bg-indigo-600/20 rounded-2xl flex items-center justify-center border border-indigo-500/40 font-black text-indigo-300 text-lg">
                      {peer.name[0]}
                    </div>
                    <span className={cn(
                      "w-3 h-3 rounded-full absolute -top-1 -right-1 border-2 border-slate-950",
                      peer.status === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    )} />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm flex items-center gap-2">
                      <span>{peer.name}</span>
                      <span className="text-[10px] font-normal text-slate-400">
                        {peer.status === 'active' ? '• متصل ومستعد للتحدي' : '• في جلسة مذاكرة'}
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-amber-400" />
                      <span>إجمالي نقاط الإنجاز: <strong>{peer.score} XP</strong></span>
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap justify-end">
                  <button 
                    onClick={() => onStartBattle(peer, 'chemistry')}
                    className="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer hover:scale-105"
                  >
                    <Sword className="w-3.5 h-3.5 text-indigo-400" />
                    <span>تحدي كيمياء</span>
                  </button>
                  <button 
                    onClick={() => onStartBattle(peer, 'physics')}
                    className="bg-sky-600/20 hover:bg-sky-600/40 text-sky-300 border border-sky-500/30 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer hover:scale-105"
                  >
                    <Sword className="w-3.5 h-3.5 text-sky-400" />
                    <span>تحدي فيزياء</span>
                  </button>
                  <button 
                    onClick={() => onStartBattle(peer, 'math')}
                    className="bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer hover:scale-105"
                  >
                    <Sword className="w-3.5 h-3.5 text-emerald-400" />
                    <span>تحدي رياضيات</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Study Honor Board (Leaderboard Podium) */}
        <div className="bg-slate-900/80 backdrop-blur-md p-6 rounded-3xl border border-slate-800 space-y-4 shadow-lg flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span>لوحة شرف الأبطال اليوم</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">الطلاب الأكثر التزاماً وحلاً للأسئلة</p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between p-3 bg-gradient-to-r from-amber-500/20 to-amber-500/10 rounded-2xl border border-amber-500/30">
              <div className="flex items-center gap-3">
                <span className="font-black text-amber-400 text-base">🥇 #1</span>
                <div className="w-8 h-8 bg-amber-400/20 rounded-xl flex items-center justify-center font-bold text-amber-300 text-xs">س</div>
                <span className="font-bold text-sm text-white">سارة محمد</span>
              </div>
              <span className="text-xs bg-amber-400/20 text-amber-300 font-black px-2.5 py-1 rounded-lg">450 XP</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-950/80 rounded-2xl border border-slate-800">
              <div className="flex items-center gap-3">
                <span className="font-black text-slate-400 text-base">🥈 #2</span>
                <div className="w-8 h-8 bg-slate-800 rounded-xl flex items-center justify-center font-bold text-slate-300 text-xs">أ</div>
                <span className="font-bold text-sm text-slate-200">أحمد صالح</span>
              </div>
              <span className="text-xs bg-slate-800 text-slate-300 font-bold px-2.5 py-1 rounded-lg">320 XP</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-950/80 rounded-2xl border border-slate-800">
              <div className="flex items-center gap-3">
                <span className="font-black text-amber-700 text-base">🥉 #3</span>
                <div className="w-8 h-8 bg-amber-700/20 rounded-xl flex items-center justify-center font-bold text-amber-600 text-xs">خ</div>
                <span className="font-bold text-sm text-slate-200">خالد عبد الله</span>
              </div>
              <span className="text-xs bg-slate-800 text-slate-300 font-bold px-2.5 py-1 rounded-lg">280 XP</span>
            </div>
          </div>

          <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 text-xs text-indigo-300">
            🔥 <strong>نصيحة اليوم:</strong> إنجاز 3 جلسات بومودورو متتالية يمنحك شارة "المحارب الذهبي" ومكافأة +100 نقطة!
          </div>
        </div>
      </div>
    </motion.div>
  );
};
