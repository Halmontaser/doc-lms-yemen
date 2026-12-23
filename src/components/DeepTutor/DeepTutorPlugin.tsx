import { useState, useEffect } from 'react';
import { 
  Brain, Target, Edit3, 
  X, Maximize2, Minimize2, Trophy, Bot, Server, Check, ShieldCheck, Sun, Moon, Sparkles, Bookmark
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { DeepTutorPluginProps, TutorPersona, ChatMessage, PartnerAgent, DeepTutorTheme } from './deeptutor-types';
import { DeepTutorChat } from './DeepTutorChat';
import { DeepTutorMindMap } from './DeepTutorMindMap';
import { DeepTutorPractice } from './DeepTutorPractice';
import { DeepTutorNotes } from './DeepTutorNotes';
import { DeepTutorAnalytics } from './DeepTutorAnalytics';
import { DeepTutorPartners } from './DeepTutorPartners';
import { DeepTutorMasteryPath } from './DeepTutorMasteryPath';
import { DeepTutorClient, type DeepTutorBackendStatus } from './deeptutor-api-client';

export type ConsolidatedTab = 'tutor_partners' | 'mastery_mindmap' | 'practice' | 'notes_analytics';

export function DeepTutorPlugin({
  courseData,
  selectedContexts,
  mode = 'widget',
  isOpen: externalIsOpen,
  onClose,
  theme: initialTheme = 'dark',
  onEvent
}: DeepTutorPluginProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(externalIsOpen ?? false);
  const [currentMode, setCurrentMode] = useState<'widget' | 'sidebar' | 'fullscreen'>(
    mode === 'embed' ? 'fullscreen' : (mode as any)
  );

  const [currentTheme, setCurrentTheme] = useState<DeepTutorTheme>(initialTheme);

  // Sync internal open state with external prop changes
  useEffect(() => {
    if (externalIsOpen !== undefined) {
      setInternalIsOpen(externalIsOpen);
    }
  }, [externalIsOpen]);

  const isOpen = internalIsOpen;

  const handleToggleOpen = (val: boolean) => {
    setInternalIsOpen(val);
    if (!val && onClose) {
      onClose();
    }
  };

  const [activeTab, setActiveTab] = useState<ConsolidatedTab>('tutor_partners');
  const [subView, setSubView] = useState<'chat' | 'partners' | 'mastery' | 'mindmap' | 'notes' | 'analytics'>('chat');
  const [persona, setPersona] = useState<TutorPersona>('socratic');
  const [xp, setXp] = useState(40);
  const lessonKey = `${courseData?.subject_code || 'all'}:${courseData?.lesson_code || 'general'}`;
  const [messagesByLesson, setMessagesByLesson] = useState<Record<string, ChatMessage[]>>({});
  const messages = messagesByLesson[lessonKey] || [];
  const setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>> = (updater) => {
    setMessagesByLesson((prev) => {
      const current = prev[lessonKey] || [];
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { ...prev, [lessonKey]: next };
    });
  };
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [cloudOnline, setCloudOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const isLocalDevEnabled = Boolean((import.meta as any)?.env?.VITE_DEEPTUTOR_LOCAL_DEV === 'true');

  // Server Connection status (dev-only localhost:8001 check when explicitly enabled)
  const [backendStatus, setBackendStatus] = useState<DeepTutorBackendStatus>({
    isConnected: false,
    serverUrl: DeepTutorClient.getServerUrl()
  });
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [customServerUrl, setCustomServerUrl] = useState(DeepTutorClient.getServerUrl());

  const checkConnection = async () => {
    setCloudOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    if (!isLocalDevEnabled) return;
    const status = await DeepTutorClient.checkHealth();
    setBackendStatus(status);
  };

  useEffect(() => {
    const onOnlineChange = () => setCloudOnline(navigator.onLine);
    if (typeof window !== 'undefined') {
      window.addEventListener('online', onOnlineChange);
      window.addEventListener('offline', onOnlineChange);
    }
    checkConnection();
    const interval = isLocalDevEnabled ? setInterval(checkConnection, 15000) : null;
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnlineChange);
        window.removeEventListener('offline', onOnlineChange);
      }
      if (interval) clearInterval(interval);
    };
  }, [isLocalDevEnabled]);

  const handleSaveServerUrl = () => {
    DeepTutorClient.setServerUrl(customServerUrl);
    checkConnection();
    setIsConfigOpen(false);
  };

  const handleXPEarned = (amount: number) => {
    setXp(prev => prev + amount);
    if (onEvent) onEvent('xp_earned', { amount, total: xp + amount });
  };

  const handleAskTutorFromMindMap = (question: string) => {
    setActiveTab('tutor_partners');
    setSubView('chat');
    setPendingPrompt(question);
  };

  const handleConsultPartner = (partner: PartnerAgent) => {
    setActiveTab('tutor_partners');
    setSubView('chat');
    const personaMap: Record<string, TutorPersona> = {
      'socratic-bot': 'socratic',
      'stem-specialist': 'explainer',
      'math-wizard': 'explainer',
      'simplified-tutor': 'simplified',
      'exam-coach': 'quizmaster',
    };
    if (personaMap[partner.id]) {
      setPersona(personaMap[partner.id]);
    }
    const systemMsg: ChatMessage = {
      id: `system-${Date.now()}`,
      sender: 'system',
      text: `انضم الوكيل المستشار: **${partner.name}** (${partner.role}) للمحادثة.`,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, systemMsg]);
  };

  const tabs: { id: ConsolidatedTab; label: string; short: string; icon: any; color: string }[] = [
    { id: 'tutor_partners', label: 'المعلم والشركاء', short: 'المحادثة', icon: Bot, color: 'text-cyan-400' },
    { id: 'mastery_mindmap', label: 'مسار الإتقان والخريطة', short: 'الإتقان', icon: ShieldCheck, color: 'text-emerald-400' },
    { id: 'practice', label: 'التدريب والأسئلة', short: 'التدريب', icon: Target, color: 'text-teal-400' },
    { id: 'notes_analytics', label: 'المسودة والإنجازات', short: 'الملاحظات', icon: Edit3, color: 'text-amber-400' }
  ];

  // Floating Launcher Widget if closed and in widget mode
  if (!isOpen && currentMode === 'widget') {
    return (
      <div className="fixed bottom-6 right-6 z-[9999] font-sans">
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => handleToggleOpen(true)}
          className="relative group p-3.5 rounded-2xl bg-indigo-600 text-white flex items-center gap-2 border border-white/20 backdrop-blur-xl cursor-pointer"
        >
          <div className="relative">
            <Brain className="w-6 h-6 animate-pulse" />
            <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-slate-950 ${backendStatus.isConnected ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`}></span>
          </div>
          <span className="text-xs font-extrabold tracking-wide hidden sm:inline-block">
            DeepTutor Space
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white font-bold backdrop-blur-sm">
            {backendStatus.isConnected ? 'Core' : 'AI'}
          </span>
        </motion.button>
      </div>
    );
  }

  if (!isOpen && currentMode !== 'fullscreen') return null;

  // Theme style classes
  const themeBgClass = {
    dark: 'bg-slate-950/95 text-slate-100 border-slate-800/80',
    snow: 'bg-slate-900/90 text-slate-100 border-slate-700/80',
    light: 'bg-slate-900/90 text-slate-100 border-slate-700/80',
    glass: 'bg-slate-950/80 text-white border-cyan-500/30 shadow-[0_0_50px_rgba(6,182,212,0.15)]',
    neon: 'bg-slate-950/80 text-white border-cyan-500/30 shadow-[0_0_50px_rgba(6,182,212,0.15)]'
  }[currentTheme];

  // Main Container Styles depending on mode
  let containerClasses = `fixed z-[9999] font-sans transition-all duration-300 backdrop-blur-2xl ${themeBgClass} `;
  if (currentMode === 'fullscreen') {
    containerClasses += "inset-0 p-2 sm:p-6 flex flex-col [padding-bottom:max(0.5rem,env(safe-area-inset-bottom))]";
  } else if (currentMode === 'sidebar') {
    containerClasses += "top-0 right-0 bottom-0 w-full sm:w-[500px] border-l shadow-2xl p-4 flex flex-col";
  } else {
    // Floating Window
    containerClasses += "bottom-2 left-2 right-2 sm:bottom-6 sm:left-auto sm:right-6 sm:w-[560px] h-[85dvh] sm:h-[670px] max-h-[92dvh] border rounded-2xl sm:rounded-3xl shadow-2xl p-3 sm:p-4 flex flex-col";
  }

  return (
    <div className={containerClasses}>
      {/* Top Main Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 sm:gap-3 sm:pb-3 sm:mb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <span className="hidden sm:inline">DeepTutor Learning Space</span>
              <span className="sm:hidden">DeepTutor</span>
              <span className="hidden sm:inline text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-mono">
                v1.4.12
              </span>
            </h2>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[11px] text-slate-400 font-medium">
                {courseData?.lesson_name ? `الدرس: ${courseData.lesson_name}` : 'المساحة الذكية الموحدة'}
              </span>

              {selectedContexts && selectedContexts.length > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center gap-1">
                  <Bookmark className="w-3 h-3" />
                  {selectedContexts.length} {selectedContexts.length === 1 ? 'وحدة' : 'وحدات'}
                </span>
              )}

              {/* Service Connection Status Badge */}
              <button
                onClick={() => isLocalDevEnabled && setIsConfigOpen(!isConfigOpen)}
                className={`text-[10px] px-2 py-0.5 rounded-md border flex items-center gap-1 transition-all ${
                  backendStatus.isConnected || cloudOnline
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                }`}
                title={isLocalDevEnabled ? 'إعدادات الخادم المحلي' : 'حالة الاتصال بالمعلم الذكي'}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${backendStatus.isConnected || cloudOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                <span className="hidden sm:inline">
                {backendStatus.isConnected
                  ? `DeepTutor Core${backendStatus.model ? ` (${backendStatus.model})` : ''}`
                  : cloudOnline
                  ? 'متصل بالمنصة السحابية'
                  : 'وضع عدم الاتصال'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Theme Selector */}
          <div className="hidden sm:flex bg-slate-900 p-0.5 rounded-xl border border-slate-800">
            <button
              onClick={() => setCurrentTheme('dark')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${currentTheme === 'dark' ? 'bg-slate-800 text-white' : 'text-slate-500'}`}
              title="الوضع الداكن (Dark)"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setCurrentTheme('snow')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${currentTheme === 'snow' ? 'bg-slate-800 text-white' : 'text-slate-500'}`}
              title="وضع الثلج (Snow)"
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setCurrentTheme('glass')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${currentTheme === 'glass' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-500'}`}
              title="الوضع الزجاجي (Glass)"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            </button>
          </div>

          {/* XP Badge */}
          <div className="px-2 sm:px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-[10px] sm:text-xs font-bold text-amber-400 flex items-center gap-1.5 shadow-inner">
            <Trophy className="w-3.5 h-3.5" />
            <span>{xp} XP</span>
          </div>

          {/* Mode Toggle */}
          {currentMode !== 'fullscreen' ? (
            <button
              onClick={() => setCurrentMode('fullscreen')}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
              title="ملء الشاشة"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => setCurrentMode('widget')}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
              title="تصغير"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          )}

          {/* Close Button */}
          {currentMode !== 'fullscreen' && (
            <button
              onClick={() => handleToggleOpen(false)}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Backend Server Config Modal Drawer */}
      <AnimatePresence>
        {isConfigOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-3 p-3 bg-slate-900 border border-slate-800 rounded-2xl text-xs space-y-2 dir-rtl shadow-xl"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-cyan-400" />
                ربط سيرفر DeepTutor الأصلي (D:\projects\deeptutor)
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                backendStatus.isConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}>
                {backendStatus.isConnected ? '🟢 متصل بالخادم' : '🟠 غير متصل (يعمل محلياً)'}
              </span>
            </div>

            <p className="text-[11px] text-slate-400">
              عنوان backend لسيرفر DeepTutor (افتراضي: <code className="text-cyan-300">http://localhost:8001</code>):
            </p>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customServerUrl}
                onChange={(e) => setCustomServerUrl(e.target.value)}
                placeholder="http://localhost:8001"
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
              />
              <button
                onClick={handleSaveServerUrl}
                className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                حفظ واختبار
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4 High-Impact Consolidated Tabs Selector Bar */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2 sm:pb-3 mb-2 scrollbar-none dir-rtl">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 border whitespace-nowrap ${
                isSelected
                  ? 'bg-slate-800 border-cyan-500/60 text-white shadow-lg shadow-cyan-500/10'
                  : 'bg-slate-900/50 border-slate-800/80 text-slate-400 hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-4 h-4 ${isSelected ? tab.color : 'text-slate-500'}`} />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.short}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-View Switcher Pill Bar for Multi-Surface Tabs */}
      {activeTab === 'tutor_partners' && (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2 dir-rtl">
          <button
            onClick={() => setSubView('chat')}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${subView === 'chat' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-500 hover:text-slate-300'}`}
          >
            💬 محادثة المعلم
          </button>
          <button
            onClick={() => setSubView('partners')}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${subView === 'partners' ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40' : 'text-slate-500 hover:text-slate-300'}`}
          >
            👥 شبكة الشركاء المساعدين
          </button>
        </div>
      )}

      {activeTab === 'mastery_mindmap' && (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2 dir-rtl">
          <button
            onClick={() => setSubView('mastery')}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${subView === 'mastery' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'text-slate-500 hover:text-slate-300'}`}
          >
            🛡️ مسار الإتقان (Guided Learning)
          </button>
          <button
            onClick={() => setSubView('mindmap')}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${subView === 'mindmap' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' : 'text-slate-500 hover:text-slate-300'}`}
          >
            🗺️ الخريطة الذهنية
          </button>
        </div>
      )}

      {activeTab === 'notes_analytics' && (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2 dir-rtl">
          <button
            onClick={() => setSubView('notes')}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${subView === 'notes' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'text-slate-500 hover:text-slate-300'}`}
          >
            📝 المسودة والملخص
          </button>
          <button
            onClick={() => setSubView('analytics')}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${subView === 'analytics' ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40' : 'text-slate-500 hover:text-slate-300'}`}
          >
            📊 مؤشرات الإتقان والمؤقت
          </button>
        </div>
      )}

      {/* Active Tab View Body */}
      <div className="flex-1 min-h-0 relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeTab}-${subView}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="h-full"
          >
            {activeTab === 'tutor_partners' && subView === 'chat' && (
              <DeepTutorChat
                key={lessonKey}
                courseData={courseData}
                selectedContexts={selectedContexts}
                messages={messages}
                setMessages={setMessages}
                persona={persona}
                setPersona={setPersona}
                onXPEarned={handleXPEarned}
                pendingPrompt={pendingPrompt}
                onPendingPromptHandled={() => setPendingPrompt(null)}
              />
            )}

            {activeTab === 'tutor_partners' && subView === 'partners' && (
              <DeepTutorPartners
                courseData={courseData}
                onConsultPartner={handleConsultPartner}
              />
            )}

            {activeTab === 'mastery_mindmap' && subView === 'mastery' && (
              <DeepTutorMasteryPath
                courseData={courseData}
                onXPEarned={handleXPEarned}
              />
            )}

            {activeTab === 'mastery_mindmap' && subView === 'mindmap' && (
              <DeepTutorMindMap
                courseData={courseData}
                onAskTutor={handleAskTutorFromMindMap}
              />
            )}

            {activeTab === 'practice' && (
              <DeepTutorPractice
                courseData={courseData}
                onXPEarned={handleXPEarned}
              />
            )}

            {activeTab === 'notes_analytics' && subView === 'notes' && (
              <DeepTutorNotes
                courseData={courseData}
                onXPEarned={handleXPEarned}
              />
            )}

            {activeTab === 'notes_analytics' && subView === 'analytics' && (
              <DeepTutorAnalytics
                courseData={courseData}
                xp={xp}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
