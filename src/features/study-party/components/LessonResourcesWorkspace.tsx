import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Sparkles,
  Video,
  Layers,
  FlaskConical,
  HelpCircle,
  LayoutGrid,
  Loader2,
  Brain,
  Radio,
  Check
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { CourseData } from '../../../components/CourseCard';
import type {
  CourseStructureData,
  LessonActivityData,
  LessonStructureSummary,
  UnitStructureSummary
} from '../../../services/courseApi';
import { useAppContext } from '../../../context/AppContext';
import type { LessonResourceKind, TargetLessonSyncPayload } from '../types';
import type { LessonResourcesSummary } from '../hooks/useTargetLessonResources';

const PrintedPagesViewer = lazy(() =>
  import('../../../components/renderers/PrintedPagesViewer').then(m => ({ default: m.PrintedPagesViewer }))
);
const HtmlViewer = lazy(() =>
  import('../../../components/renderers/HtmlViewer').then(m => ({ default: m.HtmlViewer }))
);
const VideoPlayer = lazy(() =>
  import('../../../components/renderers/VideoPlayer').then(m => ({ default: m.VideoPlayer }))
);
const FlashcardDeck = lazy(() =>
  import('../../../components/renderers/FlashcardDeck').then(m => ({ default: m.FlashcardDeck }))
);
const SimulationViewer = lazy(() =>
  import('../../../components/renderers/SimulationViewer').then(m => ({ default: m.SimulationViewer }))
);
const QuestionBank = lazy(() =>
  import('../../../components/renderers/QuestionBank').then(m => ({ default: m.QuestionBank }))
);
const LessonActivityViewer = lazy(() =>
  import('../../../components/LessonActivityViewer').then(m => ({ default: m.LessonActivityViewer }))
);

interface ResourceTabMeta {
  id: LessonResourceKind;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const RESOURCE_TABS: ResourceTabMeta[] = [
  { id: 'printed', label: 'صفحات الكتاب', icon: BookOpen },
  { id: 'html_view', label: 'الدرس التفاعلي', icon: Sparkles },
  { id: 'videos', label: 'فيديو الشرح', icon: Video },
  { id: 'flashcards', label: 'البطاقات', icon: Layers },
  { id: 'simulations', label: 'المحاكاة', icon: FlaskConical },
  { id: 'practices', label: 'التمارين', icon: HelpCircle },
  { id: 'all_activities', label: 'كل الأنشطة', icon: LayoutGrid }
];

const ViewerLoading = () => (
  <div className="flex flex-col items-center justify-center h-64 gap-2 text-slate-400">
    <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
    <span className="text-xs font-bold">جاري تحميل النشاط...</span>
  </div>
);

interface LessonResourcesWorkspaceProps {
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
  activeKind: LessonResourceKind;
  onChangeActiveKind: (kind: LessonResourceKind) => void;
  isSoloMode: boolean;
  onShareTargetSync?: (kind: LessonResourceKind) => void;
  incomingTargetSync?: TargetLessonSyncPayload | null;
  onFollowTargetSync?: () => void;
  onDismissTargetSync?: () => void;
  onAskDeepTutor?: () => void;
}

export const LessonResourcesWorkspace: React.FC<LessonResourcesWorkspaceProps> = ({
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
  activeKind,
  onChangeActiveKind,
  isSoloMode,
  onShareTargetSync,
  incomingTargetSync,
  onFollowTargetSync,
  onDismissTargetSync,
  onAskDeepTutor
}) => {
  const { userRole } = useAppContext();
  const [syncSentFlash, setSyncSentFlash] = useState(false);

  const visibleTabs = useMemo(
    () => RESOURCE_TABS.filter(tab => resourceSummary.availableKinds.includes(tab.id)),
    [resourceSummary.availableKinds]
  );

  // Auto-select first available resource kind if activeKind is unavailable for new lesson
  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.some(t => t.id === activeKind)) {
      onChangeActiveKind(visibleTabs[0].id);
    }
  }, [visibleTabs, activeKind, onChangeActiveKind]);

  const currentUnit = units[selectedUnitIdx] || null;
  const currentUnitLessons = currentUnit?.lessons || [];

  const uniqueCatalogCourses = useMemo(() => {
    const seen = new Set<string>();
    return courseCatalog.filter(c => {
      const key = c.subject_code || c.filename;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [courseCatalog]);

  const videosList = useMemo(() => {
    if (!lessonData) return [];
    return [
      ...(Array.isArray(lessonData.youtube_resources) ? lessonData.youtube_resources : []),
      ...(lessonData.generated_video ? [lessonData.generated_video] : [])
    ];
  }, [lessonData]);

  const simsList = useMemo(() => {
    if (!lessonData) return [];
    if (Array.isArray(lessonData.simulations)) return lessonData.simulations;
    if (lessonData.simulation) {
      return Array.isArray(lessonData.simulation) ? lessonData.simulation : [lessonData.simulation];
    }
    return [];
  }, [lessonData]);

  const questionsList = useMemo(() => {
    if (!lessonData) return [];
    if (Array.isArray(lessonData.questions) && lessonData.questions.length > 0) return lessonData.questions;
    if (Array.isArray(lessonData.test?.questions) && lessonData.test.questions.length > 0) {
      return lessonData.test.questions;
    }
    return [];
  }, [lessonData]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-950 p-3 sm:p-4 space-y-3 overflow-y-auto" dir="rtl">
      {/* Peer Lesson Sync Notification Banner */}
      {incomingTargetSync && !isSoloMode && (
        <div className="p-2.5 sm:px-3.5 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-200 min-w-0">
            <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">
              ينصح <strong>{incomingTargetSync.senderName || 'زميلك'}</strong> بفتح:{' '}
              <strong>{incomingTargetSync.lessonName || incomingTargetSync.lessonCode || 'الدرس'}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onFollowTargetSync}
              className="px-3 py-1.5 min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
            >
              متابعة الآن
            </button>
            <button
              type="button"
              onClick={onDismissTargetSync}
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              تجاهل
            </button>
          </div>
        </div>
      )}

      {/* Target Course / Unit / Lesson Selector Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          {!hasFixedCourse && (
            <select
              aria-label="اختر المقرر"
              value={selectedCourseSlug}
              onChange={(e) => onSelectCourseSlug(e.target.value)}
              className="min-h-[40px] max-w-[220px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white outline-none focus:border-indigo-500"
            >
              <option value="">-- اختر المقرر الدراسي --</option>
              {uniqueCatalogCourses.map(c => {
                const slug = c.subject_code || c.filename;
                return (
                  <option key={slug} value={slug}>
                    {c.title}
                  </option>
                );
              })}
            </select>
          )}

          {units.length > 0 && (
            <select
              aria-label="اختر الوحدة"
              value={selectedUnitIdx}
              onChange={(e) => onSelectTargetLesson(Number(e.target.value), 0)}
              className="min-h-[40px] max-w-[210px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white outline-none focus:border-indigo-500"
            >
              {units.map((u, idx) => (
                <option key={u.id || idx} value={idx}>
                  {u.unit_name || `الوحدة ${idx + 1}`}
                </option>
              ))}
            </select>
          )}

          {currentUnitLessons.length > 0 && (
            <select
              aria-label="اختر الدرس المستهدف"
              value={selectedLessonIdx}
              onChange={(e) => onSelectTargetLesson(selectedUnitIdx, Number(e.target.value))}
              className="min-h-[40px] max-w-[240px] bg-slate-950 border border-indigo-500/40 rounded-xl px-2.5 py-1.5 text-xs font-bold text-indigo-200 outline-none focus:border-indigo-400"
            >
              {currentUnitLessons.map((l, idx) => (
                <option key={l.id || idx} value={idx}>
                  {l.lesson_name || `الدرس ${idx + 1}`}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {!isSoloMode && currentLesson && onShareTargetSync && (
            <button
              type="button"
              onClick={() => {
                onShareTargetSync(activeKind);
                setSyncSentFlash(true);
                setTimeout(() => setSyncSentFlash(false), 1800);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              title="دعوة الزملاء في الغرفة لفتح نفس الدرس والنشاط"
            >
              {syncSentFlash ? <Check className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
              <span>{syncSentFlash ? 'تم الإرسال' : 'مشاركة العرض مع الغرفة'}</span>
            </button>
          )}

          {lessonData && onAskDeepTutor && (
            <button
              type="button"
              onClick={onAskDeepTutor}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/35 text-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-3.5 h-3.5 text-purple-300" />
              <span>اسأل DeepTutor</span>
            </button>
          )}
        </div>
      </div>

      {/* Resource Option Tabs */}
      {visibleTabs.length > 0 && (
        <div
          role="tablist"
          aria-label="أنشطة وموارد الدرس"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
        >
          {visibleTabs.map(tab => {
            const Icon = tab.icon;
            const isSelected = activeKind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onChangeActiveKind(tab.id)}
                className={cn(
                  "min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer",
                  isSelected
                    ? "bg-indigo-600 border-indigo-400 text-white shadow-sm"
                    : "bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700"
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Resource / Activity Viewport */}
      <div className="flex-1 min-h-[380px] rounded-2xl border border-slate-800 bg-slate-900/50 overflow-y-auto p-2 sm:p-3">
        {loadingCourse || loadingLesson ? (
          <ViewerLoading />
        ) : !lessonData ? (
          <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center p-6 space-y-2 text-slate-400">
            <BookOpen className="w-9 h-9 text-indigo-400/70" />
            <p className="text-sm font-bold text-slate-200">
              {activeCourseData ? 'اختر الدرس المستهدف من القائمة أعلاه' : 'اختر المقرر والدرس المستهدف للبدء'}
            </p>
            <p className="text-xs text-slate-500 max-w-md">
              ستظهر هنا صفحات الكتاب، الشرح التفاعلي، الفيديوهات، البطاقات التعليمية، والتمارين مع بقاء الصوت والمؤقت نشطين.
            </p>
          </div>
        ) : visibleTabs.length === 0 ? (
          <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center p-6 space-y-2 text-slate-400">
            <BookOpen className="w-9 h-9 text-slate-500" />
            <p className="text-sm font-bold text-slate-300">لا توجد موارد رقمية مسجلة لهذا الدرس حالياً</p>
            <p className="text-xs text-slate-500">يمكنك اختيار درس آخر من القائمة أعلاه أو استخدام المؤقت والملاحظات.</p>
          </div>
        ) : (
          <Suspense fallback={<ViewerLoading />}>
            {activeKind === 'printed' && <PrintedPagesViewer data={lessonData} />}
            {activeKind === 'html_view' && <HtmlViewer data={lessonData} mode="file" />}
            {activeKind === 'videos' && <VideoPlayer videos={videosList} />}
            {activeKind === 'flashcards' && <FlashcardDeck flashcards={lessonData.flashcards || []} />}
            {activeKind === 'simulations' && <SimulationViewer simulations={simsList} />}
            {activeKind === 'practices' && (
              <QuestionBank questions={questionsList} userRole={userRole} />
            )}
            {activeKind === 'all_activities' && <LessonActivityViewer data={lessonData} />}
          </Suspense>
        )}
      </div>
    </div>
  );
};
