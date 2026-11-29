import React, { useState } from 'react';
import {
  ChevronLeft,
  Check,
  Copy,
  Video,
  Radio,
  Mic,
  Zap,
  Wifi,
  Sparkles,
  Gem,
  SlidersHorizontal,
  X,
  Headphones,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';
import { WhatsAppIcon } from '../../../components/ui';
import type { CourseData } from '../../../components/CourseCard';
import type {
  CourseStructureData,
  LessonActivityData,
  LessonStructureSummary,
  UnitStructureSummary
} from '../../../services/courseApi';
import type {
  LessonResourceKind,
  Message,
  NetworkProfile,
  PartyStageView,
  Peer,
  StudyTaskItem,
  SubjectType,
  TargetLessonSyncPayload,
  VideoProvider
} from '../types';
import type { LessonResourcesSummary } from '../hooks/useTargetLessonResources';
import { NativeVoiceRoom } from './NativeVoiceRoom';
import { StudyToolsSidebar } from './StudyTools/StudyToolsSidebar';
import { StudyTaskList } from './StudyTools/StudyTaskList';
import { LessonResourcesWorkspace } from './LessonResourcesWorkspace';

interface PartyViewProps {
  sessionTitle?: string;
  meetCode: string;
  videoProvider: VideoProvider;
  setVideoProvider: (provider: VideoProvider) => void;
  activeStageView: PartyStageView;
  setActiveStageView: (view: PartyStageView) => void;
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
  onSendMessage?: (msg: Message) => void;
  sessionSpeedKbps: number;
  sessionPingMs: number;
  sessionBytes: number;
  initialSubject?: SubjectType;
  tasks: StudyTaskItem[];
  onAddTask: (text: string, subject?: string) => void;
  onToggleTask: (taskId: string) => void;
  onRemoveTask: (taskId: string) => void;
  // Target Lesson Resources & Sync
  hasFixedCourse: boolean;
  courseCatalog: CourseData[];
  selectedCourseSlug: string;
  onSelectCourseSlug: (slug: string) => void;
  activeCourseData: CourseStructureData | null;
  units: UnitStructureSummary[];
  selectedUnitIdx: number;
  selectedLessonIdx: number;
  onSelectTargetLesson: (uIdx: number, lIdx: number) => void;
  currentLesson: LessonStructureSummary | null;
  lessonData: LessonActivityData | null;
  loadingCourse: boolean;
  loadingLesson: boolean;
  resourceSummary: LessonResourcesSummary;
  activeResourceKind: LessonResourceKind;
  onChangeActiveResourceKind: (kind: LessonResourceKind) => void;
  onShareTargetSync?: (kind: LessonResourceKind) => void;
  incomingTargetSync?: TargetLessonSyncPayload | null;
  onFollowTargetSync?: () => void;
  onDismissTargetSync?: () => void;
  onAskDeepTutor?: () => void;
}

export const PartyView: React.FC<PartyViewProps> = ({
  sessionTitle,
  meetCode,
  videoProvider,
  setVideoProvider,
  activeStageView,
  setActiveStageView,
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
  onSendMessage,
  sessionSpeedKbps,
  sessionPingMs,
  sessionBytes,
  initialSubject = 'physics',
  tasks,
  onAddTask,
  onToggleTask,
  onRemoveTask,
  hasFixedCourse,
  courseCatalog,
  selectedCourseSlug,
  onSelectCourseSlug,
  activeCourseData,
  units,
  selectedUnitIdx,
  selectedLessonIdx,
  onSelectTargetLesson,
  currentLesson,
  lessonData,
  loadingCourse,
  loadingLesson,
  resourceSummary,
  activeResourceKind,
  onChangeActiveResourceKind,
  onShareTargetSync,
  incomingTargetSync,
  onFollowTargetSync,
  onDismissTargetSync,
  onAskDeepTutor
}) => {
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState(false);
  const isSoloMode = videoProvider === 'solo';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3 relative z-10 flex flex-col min-h-[80vh] lg:h-[82vh] text-right">
      {/* Top Session Control Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToLobby}
              className="p-2 min-h-[40px] min-w-[40px] hover:bg-slate-800 rounded-xl transition-all text-slate-400 hover:text-white cursor-pointer flex items-center justify-center"
              title="العودة للردهة الرئيسية"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-white truncate max-w-[240px] sm:max-w-md">
                  {currentLesson?.lesson_name || sessionTitle || (isSoloMode ? 'جلسة التركيز الفردية' : 'غرفة المذاكرة والتركيز')}
                </h3>
                <span
                  className={cn(
                    "px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-black border flex items-center gap-1.5",
                    isSoloMode
                      ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
                      : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  )}
                >
                  <span className={cn("w-2 h-2 rounded-full", isSoloMode ? "bg-indigo-400" : "bg-emerald-400 animate-ping")} />
                  <span>{isSoloMode ? 'تركيز فردي' : 'متصل الآن'}</span>
                </span>
              </div>

              {!isSoloMode && (
                <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400" dir="ltr">
                  <code className="text-indigo-300 font-mono font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800 text-[11px]">
                    {meetCode}
                  </code>
                  <button
                    type="button"
                    onClick={onCopyLink}
                    className="p-1 hover:text-white transition-colors cursor-pointer text-slate-400"
                    title="نسخ الرابط"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileToolsOpen(!isMobileToolsOpen)}
            className="lg:hidden p-2 min-h-[40px] rounded-xl bg-slate-800 text-indigo-300 border border-slate-700 flex items-center gap-1 text-xs font-bold cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>الأدوات</span>
          </button>
        </div>

        {/* Provider Switcher + Stage View Toggle + Actions */}
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          {/* Session vs Target Lesson Resources Switcher */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-indigo-500/30 text-xs font-bold">
            <button
              type="button"
              aria-pressed={activeStageView === 'session'}
              onClick={() => setActiveStageView('session')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap text-[11px]",
                activeStageView === 'session' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <span>ساحة الجلسة</span>
            </button>
            <button
              type="button"
              aria-pressed={activeStageView === 'resources'}
              onClick={() => setActiveStageView('resources')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap text-[11px]",
                activeStageView === 'resources' ? 'bg-indigo-600 text-white shadow-sm' : 'text-indigo-300 hover:text-white'
              )}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>أنشطة الدرس</span>
              {resourceSummary.availableKinds.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-black/30 text-[10px] font-mono">
                  {Math.max(1, resourceSummary.availableKinds.length - 1)}
                </span>
              )}
              {incomingTargetSync && !isSoloMode && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              )}
            </button>
          </div>

          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold overflow-x-auto">
            <button
              type="button"
              aria-pressed={videoProvider === 'solo'}
              onClick={() => setVideoProvider('solo')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap text-[11px]",
                videoProvider === 'solo' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>تركيز فردي</span>
            </button>
            <button
              type="button"
              aria-pressed={videoProvider === 'native_voice'}
              onClick={() => setVideoProvider('native_voice')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap text-[11px]",
                videoProvider === 'native_voice' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>صوت خفيف</span>
            </button>
            <button
              type="button"
              aria-pressed={videoProvider === 'in_app'}
              onClick={() => setVideoProvider('in_app')}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap text-[11px]",
                videoProvider === 'in_app' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              )}
            >
              <Video className="w-3.5 h-3.5" />
              <span>فيديو مدمج</span>
            </button>
          </div>

          {videoProvider === 'in_app' && (
            <div className="flex items-center bg-slate-950 border border-slate-800 p-1 rounded-xl gap-1">
              <button
                type="button"
                aria-pressed={networkProfile === '2g_voice'}
                onClick={() => setNetworkProfile('2g_voice')}
                className={cn(
                  "px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === '2g_voice' ? "bg-emerald-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
                )}
                title="صوت فقط (2G)"
              >
                <Mic className="w-3 h-3 text-emerald-300" />
                <span>2G</span>
              </button>
              <button
                type="button"
                aria-pressed={networkProfile === '3g_saver'}
                onClick={() => setNetworkProfile('3g_saver')}
                className={cn(
                  "px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === '3g_saver' ? "bg-amber-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
                )}
                title="فيديو مخفف (3G)"
              >
                <Zap className="w-3 h-3 text-amber-300" />
                <span>3G</span>
              </button>
              <button
                type="button"
                aria-pressed={networkProfile === 'wifi_standard'}
                onClick={() => setNetworkProfile('wifi_standard')}
                className={cn(
                  "px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                  networkProfile === 'wifi_standard' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
                )}
                title="جودة قياسية (WiFi)"
              >
                <Wifi className="w-3 h-3 text-indigo-300" />
                <span>WiFi</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onShareWhatsAppMeet}
            className="px-3 py-1.5 min-h-[38px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
            title="مشاركة في واتساب"
          >
            <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
            <span>دعوة واتساب</span>
          </button>

          <button
            type="button"
            onClick={onBackToLobby}
            className="px-3 py-1.5 min-h-[38px] bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-bold transition-all border border-rose-500/30 cursor-pointer"
          >
            مغادرة
          </button>
        </div>
      </div>

      {/* Main Viewport + Companion Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 flex-1 min-h-0 relative">
        <div className="lg:col-span-3 flex flex-col bg-slate-950 rounded-3xl overflow-hidden border border-slate-800 relative shadow-2xl">
          {/* Keep-alive Jitsi iframe when in_app is selected so switching to Lesson Resources does NOT drop the call */}
          {videoProvider === 'in_app' && (
            <iframe
              src={inAppJitsiUrl}
              allow="camera; microphone; display-capture; fullscreen; autoplay; clipboard-write"
              title="In-App Live Video Session"
              className={cn(
                "w-full flex-1 border-0 bg-slate-950 min-h-[350px]",
                activeStageView !== 'session' && "hidden"
              )}
            />
          )}

          {activeStageView === 'resources' ? (
            <LessonResourcesWorkspace
              hasFixedCourse={hasFixedCourse}
              courseCatalog={courseCatalog}
              selectedCourseSlug={selectedCourseSlug}
              onSelectCourseSlug={onSelectCourseSlug}
              activeCourseData={activeCourseData}
              units={units}
              selectedUnitIdx={selectedUnitIdx}
              selectedLessonIdx={selectedLessonIdx}
              onSelectTargetLesson={onSelectTargetLesson}
              currentLesson={currentLesson}
              lessonData={lessonData}
              loadingCourse={loadingCourse}
              loadingLesson={loadingLesson}
              resourceSummary={resourceSummary}
              activeKind={activeResourceKind}
              onChangeActiveKind={onChangeActiveResourceKind}
              isSoloMode={isSoloMode}
              onShareTargetSync={onShareTargetSync}
              incomingTargetSync={incomingTargetSync}
              onFollowTargetSync={onFollowTargetSync}
              onDismissTargetSync={onDismissTargetSync}
              onAskDeepTutor={onAskDeepTutor}
            />
          ) : videoProvider === 'solo' ? (
            <div className="w-full flex-1 flex flex-col justify-between p-5 sm:p-7 space-y-5 overflow-y-auto">
              <StudyTaskList
                tasks={tasks}
                sessionTitle={sessionTitle}
                onAddTask={onAddTask}
                onToggleTask={onToggleTask}
                onRemoveTask={onRemoveTask}
                variant="workspace"
              />

              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  استعرض أنشطة الدرس أثناء التركيز أو ادعُ زميلاً للمذاكرة معك:
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setActiveStageView('resources')}
                    className="px-3 py-1.5 min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>موارد وأنشطة الدرس</span>
                  </button>
                  <button
                    type="button"
                    onClick={onShareWhatsAppMeet}
                    className="px-3 py-1.5 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>دعوة واتساب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVideoProvider('native_voice')}
                    className="px-3 py-1.5 min-h-[38px] rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold cursor-pointer"
                  >
                    فتح غرفة صوتية 🎙️
                  </button>
                </div>
              </div>
            </div>
          ) : videoProvider === 'native_voice' ? (
            <NativeVoiceRoom
              peers={peers}
              sessionSpeedKbps={sessionSpeedKbps}
              sessionPingMs={sessionPingMs}
              sessionBytes={sessionBytes}
            />
          ) : null}

          {/* Bottom Session Metrics Bar */}
          <div className="p-3 bg-slate-950/95 border-t border-slate-800/90 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 px-4 gap-2">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>
                  {isSoloMode
                    ? 'جلسة تركيز فردية بدون استهلاك بيانات'
                    : videoProvider === 'in_app'
                      ? 'فيديو تفاعلي مدمج'
                      : 'راديو صوتي Opus'}
                </span>
              </div>

              {!isSoloMode && (
                <span className="text-[11px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-emerald-400" />
                  <span>
                    {videoProvider === 'native_voice'
                      ? 'توفير 95% من الباقة (~6 MB/س)'
                      : networkProfile === '2g_voice'
                        ? 'توفير 92% (~8 MB/س)'
                        : networkProfile === '3g_saver'
                          ? 'توفير 80% (~30 MB/س)'
                          : 'WiFi (~150 MB/س)'}
                  </span>
                </span>
              )}
            </div>

            <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
              <Gem className="w-3.5 h-3.5" />
              +25 / +50 نقطة عند إتمام مؤقت بومودورو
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
            isSoloMode={isSoloMode}
            onSendMessage={onSendMessage}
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
                  type="button"
                  onClick={() => setIsMobileToolsOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 min-h-0 mt-3 overflow-hidden">
                <StudyToolsSidebar
                  initialSubject={initialSubject}
                  messages={messages}
                  setMessages={setMessages}
                  peers={peers}
                  isSoloMode={isSoloMode}
                  onSendMessage={onSendMessage}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};
