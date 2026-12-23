import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen, Layers, X, Gamepad2, Presentation, PenTool, Shield, Rocket,
  Compass, Award, Star, Dices, MessageSquare, Lock, Unlock, Gem, Radio,
  CheckSquare, FlaskConical, Check, CheckCircle2, Zap, ArrowRight, WifiOff,
  Sparkles, Eye, Navigation, Video, Trophy
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useSubscription } from '../hooks/useSubscription';
import { GifLoader } from './GifLoader';
import { FeatureGuard, useFeaturesMap, useUiSetting } from '../features/core';
import { EmptyState, PlaceholderSection } from './renderers/EmptyState';
import { useLessonPlanAssets } from '../hooks/useLessonPlanAssets';
import { TeacherLessonActionBar } from './TeacherDashboard/TeacherLessonActionBar';
import { ActivityResponsibilityActionBar } from './ActivityResponsibilityActionBar';
import { useLessonAllActivitiesState } from '../utils/lessonActivityStateManager';
import {
  getLessonOfflineStatus,
  verifyLessonOfflineAvailability,
  canOpenActivityNow,
  type LessonOfflineStatus,
} from '../services/unitOfflineManager';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import {
  resolveActivityAssetSource,
  resolveVerbFromInteraction,
  studentTrackingAgent,
} from '../features/student-tracking';
import { printMoeDocument } from '../lib/printHelper';
import { useModalBackHandler } from '../lib/modalBackStack';

// On-demand lazy renderers (avoids bundling heavy video/quiz/classroom/sim viewers upfront)
const PrintedPagesViewer = React.lazy(() =>
  import('./renderers/PrintedPagesViewer').then(m => ({ default: m.PrintedPagesViewer }))
);
const HtmlViewer = React.lazy(() =>
  import('./renderers/HtmlViewer').then(m => ({ default: m.HtmlViewer }))
);
const ContentReader = React.lazy(() =>
  import('./renderers/ContentReader').then(m => ({ default: m.ContentReader }))
);
const VideoPlayer = React.lazy(() =>
  import('./renderers/VideoPlayer').then(m => ({ default: m.VideoPlayer }))
);
const FlashcardDeck = React.lazy(() =>
  import('./renderers/FlashcardDeck').then(m => ({ default: m.FlashcardDeck }))
);
const QuestionBank = React.lazy(() =>
  import('./renderers/QuestionBank').then(m => ({ default: m.QuestionBank }))
);
const ClassroomViewer = React.lazy(() =>
  import('./renderers/ClassroomViewer').then(m => ({ default: m.ClassroomViewer }))
);
const SimulationViewer = React.lazy(() =>
  import('./renderers/SimulationViewer').then(m => ({ default: m.SimulationViewer }))
);
const EngyupLesson = React.lazy(() =>
  import('./renderers/EngyupViewer').then(m => ({ default: m.EngyupLesson }))
);
const NoteSection = React.lazy(() =>
  import('./NoteSection').then(m => ({ default: m.NoteSection }))
);
const LMSQuizEmbed = React.lazy(() =>
  import('./LMSQuizEmbed').then(m => ({ default: m.LMSQuizEmbed }))
);

const CreateAmendmentModal = React.lazy(() => 
  import('./MoeSupervision/modals/CreateAmendmentModal').then(m => ({ default: m.CreateAmendmentModal }))
);

const TeacherLessonStudio = React.lazy(() => 
  import('./TeacherDashboard/TeacherLessonStudio').then(m => ({ default: m.TeacherLessonStudio }))
);
const TeacherLessonPlanModal = React.lazy(() => 
  import('./TeacherDashboard/TeacherLessonPlanModal').then(m => ({ default: m.TeacherLessonPlanModal }))
);
const PrintableLessonPlan = React.lazy(() => 
  import('./TeacherDashboard/PrintableLessonPlan').then(m => ({ default: m.PrintableLessonPlan }))
);
import type { LessonPlan } from '../services/teacherService';
import type { SpecializationCode } from '../types/moeSupervision';
import { cleanUnitCode, cleanLessonCode, COURSE_FOLDERS, generateHtmlUrl, R2_HTML_BASE } from '../lib/utils';
import { getActivityCopyright } from '../lib/copyrightManager';
import { isMobileApp } from '../lib/mobileBridge';

export interface LessonActivityData {
  id?: string;
  lesson_code: string;
  lesson_name: string;
  lesson_id?: string;
  subject_code?: string;
  subject_name?: string;
  course_slug?: string;
  unit_code?: string;
  unit_id?: string;
  unit_name?: string;
  start_page?: number;
  end_page?: number;
  total_pages?: number;
  html_file_enabled?: boolean;
  html_view_enabled?: boolean;
  lesson_html?: string;
  html_url?: string;
  htmlfolder?: string;
  htmlbaseurl?: string;
  html_base_url?: string;
  classroomsid?: any[];
  content_pages?: any[];
  youtube_resources?: any[];
  generated_video?: any;
  slides?: any[];
  flashcards?: any[];
  edu_games?: any[];
  simulation?: any;
  simulations?: any[];
  practices?: any[];
  questions?: any[];
  challenges?: any[];
  test?: any;
  classrooms?: any[];
  classroom?: any;
  classroom_id?: string;
  engyup?: any; // Config for the engyup interactive player
  almotahib?: any;
}

type Phase = 'learn' | 'practice' | 'apply';
type ActivityType = 'printed' | 'html_file' | 'html_view' | 'content' | 'videos' | 'generated_video' | 'slides' | 'flashcards' | 'edu_games' | 'simulations' | 'practices' | 'questions' | 'challenges' | 'test' | 'classrooms' | 'engyup' | 'almotahib';
export type CoreActivityType = ActivityType;

export function LessonActivityViewer({ 
  data, 
  customBuckets = {},
  onBack,
}: { 
  data: LessonActivityData; 
  customBuckets?: Record<string, string>;
  onBack?: () => void;
}) {
  const appContext = useAppContext();
  const { user, profile, loading: authLoading } = useAuth();
  const userRole = appContext.userRole;
  const setUserRole = appContext.setUserRole;
  const markActivityVisited = appContext.markActivityVisited;
  const visitedActivities = appContext.visitedActivities;
  const getLessonMastery = appContext.getLessonMastery;
  const getViewCount = appContext.getViewCount || ((actId: string) => Object.keys(visitedActivities || {}).filter(k => k.endsWith(`_${actId}`)).length + 1);

  // Reactive multi-activity state management (Instant sync across cards, modal, & action bar)
  const { 
    getActivityState, 
    toggleActivityBookmark, 
    toggleActivityCompleted 
  } = useLessonAllActivitiesState(data?.lesson_code);
  
  const { canAccessClassroom, canAccessAlmotahib, gemsBalance, redeemFeature } = useSubscription();
  const { evaluate: evaluateFeature, refresh: refreshFeatures } = useFeaturesMap();
  const classroomAccess = evaluateFeature('classroom');
  const almotahibAccess = evaluateFeature('almotahib');
  const flashcardsAccess = evaluateFeature('flashcards');
  const bookSolutionsAccess = evaluateFeature('book-solutions');
  const [unlockingFeature, setUnlockingFeature] = useState<string | null>(null);
  const [featureUnlockError, setFeatureUnlockError] = useState<string | null>(null);

  const [activePhase, setActivePhase] = useState<Phase>('learn');
  const [activeActivity, setActiveActivity] = useState<ActivityType | null>(null);
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAdaptiveMode, setIsAdaptiveMode] = useState(true);
  const activityLayoutMobile = useUiSetting('activityLayoutMobile');
  const [isNotesSidebarOpen, setIsNotesSidebarOpen] = useState(false);
  const isMobileNative = isMobileApp();

  // Reactive listener for offline downloads & deletions
  const [offlineRev, setOfflineRev] = useState(0);
  useEffect(() => {
    const handleSync = () => setOfflineRev(r => r + 1);
    window.addEventListener('lms:offline-lesson-downloaded', handleSync);
    window.addEventListener('lms:offline-lesson-deleted', handleSync);
    window.addEventListener('lms:offline-unit-updated', handleSync);
    window.addEventListener('lms:offline-unit-deleted', handleSync);
    window.addEventListener('lms:offline-all-cleared', handleSync);
    return () => {
      window.removeEventListener('lms:offline-lesson-downloaded', handleSync);
      window.removeEventListener('lms:offline-lesson-deleted', handleSync);
      window.removeEventListener('lms:offline-unit-updated', handleSync);
      window.removeEventListener('lms:offline-unit-deleted', handleSync);
      window.removeEventListener('lms:offline-all-cleared', handleSync);
    };
  }, []);

  const lessonOffline = useMemo(() => {
    return getLessonOfflineStatus(
      data?.course_slug || data?.subject_code || '',
      data?.unit_code || data?.unit_id || '',
      data?.lesson_code || data?.lesson_id || '',
      data?.start_page,
      data?.end_page
    );
  }, [data?.course_slug, data?.subject_code, data?.unit_code, data?.unit_id, data?.lesson_code, data?.lesson_id, data?.start_page, data?.end_page, offlineRev]);

  const { isOnline } = useNetworkStatus();
  const [verifiedOffline, setVerifiedOffline] = useState<LessonOfflineStatus>(lessonOffline);
  const [offlineBlockedNotice, setOfflineBlockedNotice] = useState<string | null>(null);

  useEffect(() => {
    setVerifiedOffline(lessonOffline);
    let active = true;
    const courseSlugVal = data?.course_slug || data?.subject_code || '';
    const unitCodeVal = data?.unit_code || data?.unit_id || '';
    const lessonCodeVal = data?.lesson_code || data?.lesson_id || '';
    if (!courseSlugVal || !unitCodeVal || !lessonCodeVal) return;

    verifyLessonOfflineAvailability({
      courseSlug: courseSlugVal,
      subjectCode: data?.subject_code || courseSlugVal,
      unitCode: unitCodeVal,
      lessonCode: lessonCodeVal,
      startPage: data?.start_page,
      endPage: data?.end_page,
      classroomId: data?.classroom_id || data?.classroom,
      htmlUrl: data ? generateHtmlUrl(data) : undefined,
    }).then((res) => {
      if (active) {
        setVerifiedOffline({
          isDownloaded: Boolean(
            res.hasClassroom ||
            res.hasPages ||
            res.hasHtml ||
            res.hasQuizData ||
            res.hasFlashcardsData
          ),
          hasClassroom: res.hasClassroom,
          hasPages: res.hasPages,
          hasHtml: res.hasHtml,
          hasQuizData: res.hasQuizData,
          hasFlashcardsData: res.hasFlashcardsData,
        });
      }
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [lessonOffline, data?.course_slug, data?.subject_code, data?.unit_code, data?.unit_id, data?.lesson_code, data?.lesson_id, data?.start_page, data?.end_page, data?.classroom_id, data?.lesson_html, data?.html_file_enabled, data?.html_url]);

  useEffect(() => {
    if (isOnline && offlineBlockedNotice) {
      setOfflineBlockedNotice(null);
    }
  }, [isOnline, offlineBlockedNotice]);

  // Lesson Plan and Custom Activities integration (Scoped for Teacher and Students)
  const {
    isActualTeacher,
    isTeacher,
    plan,
    isMaster,
    effectiveFlashcards,
    effectiveQuestions,
    effectiveYoutube,
    customCounts,
    activityVisibility,
    teacherAnnouncement,
    recommendedActivity,
    saveCustomPlan
  } = useLessonPlanAssets(data);

  // Security Guard: Only when auth has finished loading, if unprivileged user, force role to student and block teacher access
  useEffect(() => {
    if (!authLoading && !isActualTeacher && userRole === 'teacher') {
      setUserRole('student');
    }
  }, [authLoading, isActualTeacher, userRole, setUserRole]);

  // When an actual teacher is logged in, default userRole to 'teacher' unless they explicitly switched
  useEffect(() => {
    if (!authLoading && isActualTeacher && (profile?.role === 'teacher' || profile?.role === 'super_admin')) {
      const explicitChoice = localStorage.getItem('userRole_explicit_student');
      if (!explicitChoice && userRole !== 'teacher') {
        setUserRole('teacher');
      }
    }
  }, [authLoading, isActualTeacher, profile?.role, userRole, setUserRole]);

  // Perspective state for actual teachers: 'studio' (Teacher Studio Workspace) vs 'student_preview' (Student perspective preview)
  const [teacherPerspective, setTeacherPerspective] = useState<'studio' | 'student_preview'>('studio');

  const [isTeacherPlanModalOpen, setIsTeacherPlanModalOpen] = useState(false);
  const [selectedPlanForPrint, setSelectedPlanForPrint] = useState<LessonPlan | null>(null);

  // Supervisor Contextual Amendments state & Pure RBAC Specialization
  const [isSupervisorAmendmentOpen, setIsSupervisorAmendmentOpen] = useState(false);
  const [supervisorAmendmentPrefill, setSupervisorAmendmentPrefill] = useState<any>(null);

  const supervisorSpecialization: SpecializationCode = useMemo(() => {
    const spec = (user?.user_metadata?.specialization || profile?.city || data?.course_slug || data?.subject_code || '').toLowerCase();
    if (spec.includes('فيزياء') || spec.includes('phy')) return 'phy';
    if (spec.includes('كيمياء') || spec.includes('chem')) return 'chem';
    if (spec.includes('أحياء') || spec.includes('احياء') || spec.includes('bio')) return 'bio';
    if (spec.includes('رياضيات') || spec.includes('math')) return 'math';
    if (spec.includes('عربي') || spec.includes('ar')) return 'ar';
    if (spec.includes('إنجليزي') || spec.includes('انجليزي') || spec.includes('eng')) return 'eng';
    if (spec.includes('قرآن') || spec.includes('qrn')) return 'qrn';
    if (spec.includes('إسلامية') || spec.includes('اسلامية') || spec.includes('islm')) return 'islm';
    if (spec.includes('علوم') || spec.includes('sci')) return 'sci';
    return 'phy';
  }, [user?.user_metadata?.specialization, profile?.city, data?.course_slug, data?.subject_code]);

  const effectiveOfflineStatus = useMemo<LessonOfflineStatus>(() => ({
    ...verifiedOffline,
    hasFlashcardsData: Boolean(
      verifiedOffline.hasFlashcardsData ||
      (Array.isArray(effectiveFlashcards) && effectiveFlashcards.length > 0)
    ),
    hasQuizData: Boolean(
      verifiedOffline.hasQuizData ||
      (Array.isArray(effectiveQuestions) && effectiveQuestions.length > 0)
    ),
  }), [verifiedOffline, effectiveFlashcards, effectiveQuestions]);

  const activityOpenedAtRef = useRef<number | null>(null);
  const explicitCompletionRef = useRef(false);
  const finalizedModalRef = useRef(false);

  const handleLearnerInteraction = useCallback((action: string, detail: Record<string, unknown>) => {
    if (!data?.lesson_code) return;
    markActivityVisited(data.lesson_code, action);
    window.dispatchEvent(new CustomEvent('lms:lesson-interaction', {
      detail: { lessonCode: data.lesson_code, subjectCode: data.subject_code, action, ...detail },
    }));

    const assetSource = resolveActivityAssetSource({
      isOnline,
      isOfflinePlaying: Boolean(detail?.isOfflinePlaying),
      hasLocalCache: Boolean(effectiveOfflineStatus?.isDownloaded),
      isExternal: action === 'video_played' || action === 'simulation_opened',
    });

    const xapiResolved = resolveVerbFromInteraction(action, detail);
    if (xapiResolved.completion) {
      explicitCompletionRef.current = true;
    }

    void studentTrackingAgent.recordXApiActivity({
      verb: xapiResolved.verb,
      activityId: `${data.course_slug || data.subject_code || 'course'}/${data.unit_code || 'u1'}/${data.lesson_code}/${String(detail?.activityType || activeActivity || action)}`,
      activityType: String(detail?.activityType || activeActivity || action),
      courseSlug: data.course_slug || data.subject_code,
      unitCode: data.unit_code,
      lessonCode: data.lesson_code,
      assetSource,
      connectivityMode: isOnline ? 'online' : 'offline',
      score: xapiResolved.score,
      maxScore: xapiResolved.maxScore,
      success: xapiResolved.success,
      completion: xapiResolved.completion,
      metadata: {
        lesson_title: data.lesson_name,
        subject_name: data.subject_name,
        action,
        ...detail,
      },
    });
  }, [data?.lesson_code, data?.subject_code, data?.course_slug, data?.unit_code, data?.lesson_name, data?.subject_name, markActivityVisited, isOnline, activeActivity, effectiveOfflineStatus]);

  const recordViewerUxEvent = useCallback((action: string, activityType: string, extra?: Record<string, unknown>) => {
    if (!data?.lesson_code) return;
    void studentTrackingAgent.recordXApiActivity({
      verb: 'interacted',
      activityId: `${data.course_slug || data.subject_code || 'course'}/${data.unit_code || 'u1'}/${data.lesson_code}/${action}`,
      activityType,
      courseSlug: data.course_slug || data.subject_code,
      unitCode: data.unit_code,
      lessonCode: data.lesson_code,
      connectivityMode: isOnline ? 'online' : 'offline',
      metadata: {
        lesson_title: data.lesson_name,
        subject_name: data.subject_name,
        action,
        ...extra,
      },
    });
  }, [data?.lesson_code, data?.course_slug, data?.subject_code, data?.unit_code, data?.lesson_name, data?.subject_name, isOnline]);

  const handlePhaseChange = useCallback((nextPhase: Phase) => {
    setActivePhase(nextPhase);
    recordViewerUxEvent(`phase_${nextPhase}`, 'phase', { phase: nextPhase });
  }, [recordViewerUxEvent]);

  const handleToggleBookmarkWithTracking = useCallback((actId: string) => {
    toggleActivityBookmark(actId);
    recordViewerUxEvent(`bookmark_${actId}`, actId, { activity_id: actId });
  }, [toggleActivityBookmark, recordViewerUxEvent]);

  const openActivityWithGate = useCallback((actId: string) => {
    const gate = canOpenActivityNow({
      activityId: actId,
      isOnline,
      offlineStatus: effectiveOfflineStatus,
    });
    if (!gate.allowed) {
      setOfflineBlockedNotice(gate.reason || 'هذا النشاط غير محفوظ للاستخدام بدون إنترنت.');
      return;
    }
    setOfflineBlockedNotice(null);
    if (data.lesson_code) markActivityVisited(data.lesson_code, actId);
    activityOpenedAtRef.current = Date.now();
    explicitCompletionRef.current = false;
    finalizedModalRef.current = false;
    const hasLocalForType =
      (actId === 'classrooms' && effectiveOfflineStatus.hasClassroom) ||
      (actId === 'printed' && effectiveOfflineStatus.hasPages) ||
      ((actId === 'html_file' || actId === 'html_view') && effectiveOfflineStatus.hasHtml) ||
      (actId === 'flashcards' && effectiveOfflineStatus.hasFlashcardsData) ||
      ((actId === 'questions' || actId === 'test') && effectiveOfflineStatus.hasQuizData);
    const assetSource = resolveActivityAssetSource({
      isOnline,
      isOfflinePlaying: !isOnline && hasLocalForType,
      hasLocalCache: hasLocalForType,
      isExternal: actId === 'videos' || actId === 'simulations',
    });

    void studentTrackingAgent.recordXApiActivity({
      verb: 'experienced',
      activityId: `${data.course_slug || data.subject_code || 'course'}/${data.unit_code || 'u1'}/${data.lesson_code || 'l1'}/${actId}`,
      activityType: actId,
      courseSlug: data.course_slug || data.subject_code,
      unitCode: data.unit_code,
      lessonCode: data.lesson_code,
      assetSource,
      connectivityMode: isOnline ? 'online' : 'offline',
      metadata: {
        lesson_title: data.lesson_name,
        subject_name: data.subject_name,
        has_local_cache: hasLocalForType,
      },
    });
    setActiveActivity(actId as ActivityType);
    setIsActivityModalOpen(true);
  }, [isOnline, effectiveOfflineStatus, data?.lesson_code, data?.course_slug, data?.subject_code, data?.unit_code, data?.lesson_name, data?.subject_name, markActivityVisited]);

  const handleTriggerAmendment = useCallback((prefill: any) => {
    setSupervisorAmendmentPrefill(prefill);
    setIsSupervisorAmendmentOpen(true);
  }, []);

  const handlePrintLessonPlan = useCallback((planToPrint?: LessonPlan) => {
    const target = planToPrint || plan;
    if (!target) return;
    setSelectedPlanForPrint(target);
    void printMoeDocument({
      elementId: 'moe-printable-lesson-plan',
      title: `دفتر تحضير الدرس: ${target.title}`,
      bodyClass: 'printing-moe-plan',
      onAfterPrint: () => {
        setSelectedPlanForPrint(null);
      },
    });
  }, [plan]);

  useEffect(() => {
    setIsLoaded(true);
  }, []);

  const finalizeActiveActivity = useCallback(() => {
    if (finalizedModalRef.current || !activeActivity || !data?.lesson_code) return;
    finalizedModalRef.current = true;

    const elapsedSec = activityOpenedAtRef.current
      ? Math.max(1, Math.round((Date.now() - activityOpenedAtRef.current) / 1000))
      : undefined;
    activityOpenedAtRef.current = null;
    const isQualifiedCompletion = Boolean(
      explicitCompletionRef.current || (elapsedSec !== undefined && elapsedSec >= 15)
    );
    explicitCompletionRef.current = false;

    void studentTrackingAgent.recordXApiActivity({
      verb: isQualifiedCompletion ? 'completed' : 'suspended',
      activityId: `${data.course_slug || data.subject_code || 'course'}/${data.unit_code || 'u1'}/${data.lesson_code}/${activeActivity}`,
      activityType: activeActivity,
      courseSlug: data.course_slug || data.subject_code,
      unitCode: data.unit_code,
      lessonCode: data.lesson_code,
      assetSource: resolveActivityAssetSource({
        isOnline,
        hasLocalCache: Boolean(effectiveOfflineStatus?.isDownloaded),
      }),
      connectivityMode: isOnline ? 'online' : 'offline',
      durationSeconds: elapsedSec,
      completion: isQualifiedCompletion,
      metadata: {
        lesson_title: data.lesson_name,
        subject_name: data.subject_name,
      },
    });
    void studentTrackingAgent.heartbeat(
      isQualifiedCompletion ? { progressPercent: 100 } : {}
    );
  }, [activeActivity, data?.lesson_code, data?.course_slug, data?.subject_code, data?.unit_code, data?.lesson_name, data?.subject_name, isOnline, effectiveOfflineStatus?.isDownloaded]);

  const finalizeActiveActivityRef = useRef(finalizeActiveActivity);
  finalizeActiveActivityRef.current = finalizeActiveActivity;

  // Ensure open activity modal checks out xAPI cleanly if lesson changes or component unmounts
  useEffect(() => {
    return () => {
      finalizeActiveActivityRef.current();
    };
  }, [data?.lesson_code]);

  const closeActivityModal = useCallback(() => {
    finalizeActiveActivity();
    if (typeof window !== 'undefined' && window.location.hash === '#activity') {
      window.history.back();
    } else {
      setIsActivityModalOpen(false);
      setActiveActivity(null);
    }
  }, [finalizeActiveActivity]);

  // Register activity modal on global LIFO back/Escape stack (takes priority over CourseViewerV2)
  useModalBackHandler(isActivityModalOpen, closeActivityModal, 'lesson-activity-modal');

  // Handle browser back button to close & check out the activity modal cleanly
  useEffect(() => {
    const handlePopState = () => {
      if (isActivityModalOpen) {
        finalizeActiveActivity();
        setIsActivityModalOpen(false);
        setActiveActivity(null);
      }
    };

    if (isActivityModalOpen) {
      window.history.pushState({ modal: 'activity' }, '', window.location.pathname + window.location.search + '#activity');
      window.addEventListener('popstate', handlePopState);
    }

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isActivityModalOpen, finalizeActiveActivity]);

  const lessonMastery = data?.lesson_code ? getLessonMastery(data.lesson_code) : 0;

  const getMasteryLevel = (score: number) => {
    if (score >= 90) return { label: '🏆 خبير ممتاز', color: 'text-emerald-400' };
    if (score >= 70) return { label: '⭐ متقدم جيد', color: 'text-cyan-400' };
    if (score >= 40) return { label: '🚀 مبتدئ واعد', color: 'text-amber-400' };
    return { label: '🌱 البداية المشوقة', color: 'text-slate-400' };
  };

  const isEnglishCourse = data.subject_name === 'English' || (data.subject_code || '').toLowerCase().startsWith('en') || (data.course_slug || '').toLowerCase().startsWith('en');
  const gradeMatch = (data.course_slug || data.subject_code || '').match(/(\d+)/);
  const courseGrade = gradeMatch ? parseInt(gradeMatch[1], 10) : 0;
  const isPrimaryGrade = courseGrade >= 1 && courseGrade <= 6;

  const htmlAvailable = useMemo(
    () => !isPrimaryGrade && !isEnglishCourse && Boolean(generateHtmlUrl(data)),
    [isPrimaryGrade, isEnglishCourse, data]
  );

  const hasPrinted = Boolean((data?.start_page && data?.end_page) || (data?.subject_code && data?.unit_code && data?.lesson_code));
  const hasVideos = Boolean(effectiveYoutube && effectiveYoutube.length > 0);
  const hasGeneratedVideo = Boolean(data?.generated_video);
  const hasSlides = Boolean(data?.slides && data.slides.length > 0);
  const hasFlashcards = Boolean(effectiveFlashcards && effectiveFlashcards.length > 0);
  const hasGames = Boolean(data?.edu_games && data.edu_games.length > 0);
  const hasSimulations = Boolean((data?.simulations && data.simulations.length > 0) || data?.simulation);
  const hasPractices = Boolean(data?.practices && data.practices.length > 0);
  const hasQuestions = Boolean(effectiveQuestions && effectiveQuestions.length > 0);
  const hasChallenges = Boolean(data?.challenges && data.challenges.length > 0);
  const hasTest = Boolean(data?.test);
  const hasClassrooms = Boolean((data?.classrooms && data.classrooms.length > 0) || (data?.classroomsid && data.classroomsid.length > 0) || data?.classroom_id || data?.classroom);
  const effectiveHasHtml = htmlAvailable;
  const hasEngyup = isEnglishCourse;
  const hasAlmotahib = true;

  const phases = useMemo(() => [
    {
      id: 'learn' as Phase,
      label: '1. مرحلة التعلم والاستكشاف',
      shortLabel: '1. التعلم',
      Icon: Compass,
      activeColor: 'bg-emerald-600',
      shadowColor: 'shadow-emerald-500/20',
      borderColor: 'border-emerald-400/40',
      textColor: 'text-emerald-400',
      activities: [
        { id: 'classrooms', label: 'الحصة الافتراضية', shortLabel: 'الحصة الافتراضية', icon: Radio, color: 'emerald', available: hasClassrooms && !classroomAccess.isHidden },
        { id: 'printed', label: 'الكتاب المدرسي', shortLabel: 'الكتاب المدرسي', icon: BookOpen, color: 'emerald', available: hasPrinted },
        { id: 'html_file', label: 'الدرس التفاعلي', shortLabel: 'الدرس التفاعلي', icon: Sparkles, color: 'sky', available: effectiveHasHtml },
        { id: 'videos', label: 'فيديوهات شروحات', shortLabel: 'فيديوهات', icon: Video, color: 'rose', available: hasVideos },
        { id: 'generated_video', label: 'فيديو توليدي AI', shortLabel: 'فيديو ذكي', icon: Sparkles, color: 'purple', available: hasGeneratedVideo },
        { id: 'slides', label: 'الشرائح والعروض', shortLabel: 'الشرائح', icon: Presentation, color: 'indigo', available: hasSlides },
      ],
    },
    {
      id: 'practice' as Phase,
      label: '2. مرحلة التدريب والتفاعل',
      shortLabel: '2. التدريب',
      Icon: Gamepad2,
      activeColor: 'bg-amber-500',
      shadowColor: 'shadow-amber-500/20',
      borderColor: 'border-amber-400/40',
      textColor: 'text-amber-400',
      activities: [
        { id: 'engyup', label: 'تطبيقات لغوية تفاعلية', shortLabel: 'تطبيقات لغوية', icon: Gamepad2, color: 'cyan', available: hasEngyup },
        { id: 'flashcards', label: 'البطاقات التعليمية', shortLabel: 'البطاقات', icon: Layers, color: 'amber', available: hasFlashcards && !flashcardsAccess.isHidden },
        { id: 'edu_games', label: 'الألعاب التعليمية', shortLabel: 'الألعاب', icon: Dices, color: 'purple', available: hasGames },
        { id: 'simulations', label: 'المعمل الافتراضي', shortLabel: 'المعمل الافتراضي', icon: FlaskConical, color: 'cyan', available: hasSimulations },
        { id: 'practices', label: 'التمارين والأنشطة', shortLabel: 'التمارين', icon: PenTool, color: 'emerald', available: hasPractices },
      ],
    },
    {
      id: 'apply' as Phase,
      label: '3. مرحلة التطبيق والتقييم',
      shortLabel: '3. التقييم',
      Icon: Rocket,
      activeColor: 'bg-rose-600',
      shadowColor: 'shadow-rose-500/20',
      borderColor: 'border-rose-400/40',
      textColor: 'text-rose-400',
      activities: [
        { id: 'questions', label: 'حلول الكتاب', shortLabel: 'حلول الكتاب', icon: CheckSquare, color: 'sky', available: hasQuestions && !bookSolutionsAccess.isHidden },
        { id: 'challenges', label: 'تحديات تنافسية', shortLabel: 'التحديات', icon: Award, color: 'amber', available: hasChallenges },
        { id: 'test', label: 'الاختبار التقييمي', shortLabel: 'الاختبار', icon: Star, color: 'rose', available: hasTest },
        { id: 'almotahib', label: 'اختبار المتأهب', shortLabel: 'المتأهب', icon: Trophy, color: 'rose', available: hasAlmotahib && !almotahibAccess.isHidden },
      ],
    },
  ], [
    hasClassrooms, classroomAccess.isHidden, hasPrinted, effectiveHasHtml, hasVideos,
    hasGeneratedVideo, hasSlides, hasEngyup, hasFlashcards, flashcardsAccess.isHidden,
    hasGames, hasSimulations, hasPractices, hasQuestions, bookSolutionsAccess.isHidden,
    hasChallenges, hasTest, hasAlmotahib, almotahibAccess.isHidden,
  ]);

  const currentPhase = phases.find(p => p.id === activePhase) || phases[0];
  const recommendedActivityId = isAdaptiveMode ? (currentPhase?.activities[0]?.id || null) : null;

  const { allAvailableCount, completedActivitiesCount, progressPct, masteryInfo } = useMemo(() => {
    const available = phases.flatMap(p => p.activities).filter(a => a.available);
    const completed = available.filter(a => {
      const s = getActivityState(a.id);
      return s.completed || Boolean(visitedActivities[`${data.lesson_code}_${a.id}`]);
    }).length;
    const pct = available.length > 0 ? Math.min(100, Math.round((completed / available.length) * 100)) : 0;
    return {
      allAvailableCount: available.length,
      completedActivitiesCount: completed,
      progressPct: pct,
      masteryInfo: getMasteryLevel(pct),
    };
  }, [phases, getActivityState, visitedActivities, data.lesson_code]);

  const renderActivityContent = () => {
    if (!data) return <EmptyState icon={BookOpen} message="لا توجد بيانات للدرس" color="text-slate-400" />;
    switch (activeActivity) {
      case 'printed': return <PrintedPagesViewer data={data} customBuckets={customBuckets} />;
      case 'html_file': return <HtmlViewer data={data} customBuckets={customBuckets} mode="file" onInteraction={handleLearnerInteraction} />;
      case 'html_view': return <HtmlViewer data={data} customBuckets={customBuckets} mode="view" onInteraction={handleLearnerInteraction} />;
      case 'content': return <ContentReader pages={data.content_pages || []} data={data} customBuckets={customBuckets} />;
      case 'videos': return <VideoPlayer videos={effectiveYoutube} onInteraction={handleLearnerInteraction} />;
      case 'generated_video': return <VideoPlayer videos={data.generated_video ? [data.generated_video] : []} onInteraction={handleLearnerInteraction} />;
      case 'slides': return <PlaceholderSection icon={Presentation} title="الشرائح التعليمية" message="عرض ملخص المفاهيم والشرائح" color="text-purple-400" />;
      case 'flashcards':
        return (
          <FeatureGuard feature="flashcards" mode="inline">
            <FlashcardDeck flashcards={effectiveFlashcards} onInteraction={handleLearnerInteraction} />
          </FeatureGuard>
        );
      case 'edu_games': return <PlaceholderSection icon={Dices} title="الألعاب التعليمية" message="ألعاب تفاعلية لترسيخ المعلومات" color="text-purple-400" />;
      case 'simulations': return <SimulationViewer simulations={data?.simulations || (data?.simulation ? (Array.isArray(data.simulation) ? data.simulation : [data.simulation]) : [])} />;
      case 'practices': return <PlaceholderSection icon={PenTool} title="التمارين" message="تدريبات عملية مخصصة للدرس" color="text-emerald-400" />;
      case 'questions':
        if (bookSolutionsAccess.isHidden) {
          return <FeatureGuard feature="book-solutions" mode="inline" />;
        }
        return <QuestionBank questions={effectiveQuestions} userRole={userRole} onInteraction={handleLearnerInteraction} />;
      case 'challenges': return <PlaceholderSection icon={Award} title="تحديات الدرس" message="أسئلة وتحديات تنافسية" color="text-amber-400" />;
      case 'test': return <QuestionBank questions={data.test?.questions || effectiveQuestions} userRole={userRole} isTest={true} onInteraction={handleLearnerInteraction} />;
      case 'classrooms': {
        if (classroomAccess.isHidden) {
          return <FeatureGuard feature="classroom" mode="inline" />;
        }
        const lessonTargetId = data.id || data.lesson_code;
        const isExplicitlyLocked =
          classroomAccess.isLocked &&
          (classroomAccess.stateSource === 'override' || classroomAccess.stateSource === 'plan');
        const hasClassroomAccess =
          classroomAccess.isEnabled || (!isExplicitlyLocked && canAccessClassroom(lessonTargetId));
        const classroomCost = classroomAccess.unlockCost > 0 ? classroomAccess.unlockCost : 100;
        if (!hasClassroomAccess) {
          return (
            <div className="p-6 sm:p-8 max-w-lg mx-auto my-12 text-center bg-slate-900/90 border border-purple-500/30 rounded-3xl space-y-4 shadow-2xl backdrop-blur-xl">
              <div className="w-16 h-16 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center mx-auto text-purple-400">
                <Lock className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-white">الحصة الافتراضية</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                عش تجربة الحصة الافتراضية التفاعلية مع السبورة التوضيحية والشروحات الصوتية المتزامنة والمشاهد التفاعلية. يمكنك فتح الحصة الافتراضية لهذا الدرس بـ {classroomCost} نقطة إنجاز أو الاشتراك في الباقة لفتح كافة الحصص!
              </p>
              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-white/5 flex items-center justify-between text-xs">
                <span className="text-slate-400">رصيدك الحالي:</span>
                <span className="font-black text-cyan-400 flex items-center gap-1">
                  <Gem className="w-4 h-4" />
                  {gemsBalance} نقطة
                </span>
              </div>
              {featureUnlockError && <p className="text-xs text-rose-400 font-bold">{featureUnlockError}</p>}
              <button
                disabled={unlockingFeature === 'classroom' || gemsBalance < classroomCost}
                onClick={async () => {
                  setUnlockingFeature('classroom');
                  setFeatureUnlockError(null);
                  const res = await redeemFeature('classroom', lessonTargetId, classroomCost);
                  if (res.success) await refreshFeatures();
                  setUnlockingFeature(null);
                  if (!res.success) setFeatureUnlockError(res.error || 'تعذر الخصم من النقاط');
                }}
                className="w-full py-3.5 rounded-2xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <Unlock className="w-4 h-4" />
                {unlockingFeature === 'classroom' ? 'جارٍ الفتح...' : gemsBalance < classroomCost ? `نقاطك غير كافية (المطلوب ${classroomCost} نقطة)` : `فتح الحصة الافتراضية بـ ${classroomCost} نقطة`}
              </button>
            </div>
          );
        }
        return <ClassroomViewer data={data} customBuckets={customBuckets} />;
      }
      case 'engyup': 
        return <EngyupLesson
          lessonId={data.id || data.lesson_code}
          userId={user?.id || 'anonymous'}
          displayName={profile?.full_name || user?.user_metadata?.full_name || user?.email || 'طالب'}
          unitCode={data.unit_code}
          courseSlug={data.course_slug}
          onExit={closeActivityModal}
        />;
      case 'almotahib': {
        if (almotahibAccess.isHidden) {
          return <FeatureGuard feature="almotahib" mode="inline" />;
        }
        const lessonTargetId = data.id || data.lesson_code;
        const isExplicitlyLocked =
          almotahibAccess.isLocked &&
          (almotahibAccess.stateSource === 'override' || almotahibAccess.stateSource === 'plan');
        const hasAlmotahibAccess =
          almotahibAccess.isEnabled || (!isExplicitlyLocked && canAccessAlmotahib(lessonTargetId));
        const almotahibCost = almotahibAccess.unlockCost > 0 ? almotahibAccess.unlockCost : 50;
        if (!hasAlmotahibAccess) {
          return (
            <div className="p-6 sm:p-8 max-w-lg mx-auto my-12 text-center bg-slate-900/90 border border-rose-500/30 rounded-3xl space-y-4 shadow-2xl backdrop-blur-xl">
              <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
                <Trophy className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-white">اختبار المتأهب الوزاري المؤتمت</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                محاكاة واقعية لنماذج الاختبارات الوزارية المؤتمتة مع التصحيح الفوري وتحديد نقاط القوة والضعف. يمكنك فتحه بـ {almotahibCost} نقطة إنجاز أو عبر الاشتراك المميز!
              </p>
              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-white/5 flex items-center justify-between text-xs">
                <span className="text-slate-400">رصيدك الحالي:</span>
                <span className="font-black text-cyan-400 flex items-center gap-1">
                  <Gem className="w-4 h-4" />
                  {gemsBalance} نقطة
                </span>
              </div>
              {featureUnlockError && <p className="text-xs text-rose-400 font-bold">{featureUnlockError}</p>}
              <button
                disabled={unlockingFeature === 'almotahib' || gemsBalance < almotahibCost}
                onClick={async () => {
                  setUnlockingFeature('almotahib');
                  setFeatureUnlockError(null);
                  const res = await redeemFeature('almotahib', lessonTargetId, almotahibCost);
                  if (res.success) await refreshFeatures();
                  setUnlockingFeature(null);
                  if (!res.success) setFeatureUnlockError(res.error || 'تعذر الخصم من النقاط');
                }}
                className="w-full py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <Unlock className="w-4 h-4" />
                {unlockingFeature === 'almotahib' ? 'جارٍ الفتح...' : gemsBalance < almotahibCost ? `نقاطك غير كافية (المطلوب ${almotahibCost} نقطة)` : `فتح الاختبار بـ ${almotahibCost} نقطة`}
              </button>
            </div>
          );
        }
        return <LMSQuizEmbed
          lessonId={data.id || data.lesson_code}
          courseId={data.course_slug}
          unitId={data.unit_code}
          externalUserId={user?.id || 'anonymous'}
          displayName={profile?.full_name || 'طالب متميز'}
          courseTitle={data.subject_name ? `${data.subject_name} - ${data.lesson_name}` : data.lesson_name}
          grade={profile?.grade ? String(profile.grade) : undefined}
          onInteraction={handleLearnerInteraction}
        />;
      }
      default: return <EmptyState icon={BookOpen} message="اختر نشاطاً لبدء العرض" color="text-slate-400" />;
    }
  };

  const isMediaHeavyActivity = activeActivity === 'classrooms' || activeActivity === 'videos' || activeActivity === 'engyup' || activeActivity === 'almotahib';

  return (
    <div className={`w-full min-h-[85vh] bg-slate-950 text-slate-100 font-sans ${isMediaHeavyActivity ? 'p-0.5 sm:p-4 md:p-6' : 'p-2 sm:p-4 md:p-8'} transition-all duration-700 ease-out relative overflow-hidden ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`} dir="rtl">
      {/* Static High-Performance Ambient Glow background */}
      <div className="hidden md:block absolute top-[-25%] right-[-15%] w-[850px] h-[850px] bg-gradient-to-br from-cyan-500/10 via-emerald-500/10 to-transparent rounded-full blur-[80px] pointer-events-none mix-blend-screen" />
      <div className="hidden md:block absolute bottom-[-15%] left-[-15%] w-[700px] h-[700px] bg-gradient-to-tr from-purple-500/10 via-pink-500/10 to-transparent rounded-full blur-[80px] pointer-events-none mix-blend-screen" />

      <div className={`${isMediaHeavyActivity ? 'max-w-full sm:max-w-6xl' : 'max-w-6xl'} mx-auto space-y-4 sm:space-y-6 relative z-10`}>

        {/* Dedicated Teacher Role Toggle on Mobile (View as Teacher vs View as Student) */}
        {isActualTeacher && (
          <div className="block sm:hidden bg-slate-900 border border-purple-500/30 p-2 rounded-2xl shadow-lg">
            <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setUserRole('teacher');
                  setTeacherPerspective('studio');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] ${
                  userRole === 'teacher' && teacherPerspective === 'studio'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shield size={15} className="shrink-0" />
                <span>عرض كمعلم</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserRole('teacher');
                  setTeacherPerspective('student_preview');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] ${
                  userRole === 'teacher' && teacherPerspective === 'student_preview'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Eye size={15} className="shrink-0" />
                <span>عرض كطالب 🎓</span>
              </button>
            </div>
            <div className="text-[10px] text-center pt-1.5 text-slate-300 font-semibold">
              {teacherPerspective === 'studio' 
                ? 'استوديو المعلم: تحضير الدرس، التحكم بالأنشطة، وطباعة الخطة الوزارية' 
                : 'معاينة كطالب: تجربة الدرس التفاعلي والأنشطة كما تظهر للطلاب'}
            </div>
          </div>
        )}

        {/* Streamlined Lesson Utilities Bar (Desktop only — mobile stays clean & focused without duplicate back/toggle controls) */}
        {!isMobileNative && (
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-2 sm:gap-3 bg-slate-900/90 border border-white/10 p-2.5 sm:px-4 rounded-2xl shadow-md">
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-1.5 bg-slate-800/90 hover:bg-slate-700/90 px-3 py-1.5 rounded-xl border border-white/10 text-slate-200 hover:text-white transition-all text-xs font-bold active:scale-95 cursor-pointer shadow-sm shrink-0"
                title="العودة إلى قائمة الدروس"
                aria-label="العودة إلى قائمة الدروس"
              >
                <ArrowRight size={15} className="text-sky-400" />
                <span>قائمة الدروس</span>
              </button>
            )}
            <button 
              onClick={() => setIsNotesSidebarOpen(true)} 
              className="flex items-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 rounded-xl border border-emerald-500/30 cursor-pointer shadow-xs transition-all text-emerald-400 hover:text-emerald-300 active:scale-95 group text-xs font-bold"
            >
              <span className="inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              <MessageSquare size={15} className="group-hover:scale-110 transition-transform" />
              <span className="hidden xs:inline sm:inline">النقاشات والملاحظات</span>
              <span className="xs:hidden sm:hidden">النقاشات</span>
            </button>
          </div>

          {/* Middle: Actions based on Activity Type & Responsibility */}
          <div className="flex-1 min-w-[200px] max-w-xl mx-auto order-last sm:order-none w-full sm:w-auto">
            <ActivityResponsibilityActionBar
              activityType={activeActivity || (currentPhase?.activities[0]?.id as any) || 'printed'}
              lessonData={data}
              userRole={userRole}
              user={user}
              profile={profile}
              compact={false}
              onTriggerAmendment={handleTriggerAmendment}
              onOpenNotes={() => setIsNotesSidebarOpen(true)}
            />
          </div>

          <div className="flex items-center gap-2">
            {isActualTeacher && (
              <div className="hidden sm:flex bg-slate-950 p-1 rounded-xl border border-white/10 shadow-inner">
                <button 
                  onClick={() => {
                    setUserRole('teacher');
                    setTeacherPerspective('studio');
                  }} 
                  className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all flex items-center gap-1 cursor-pointer ${
                    userRole === 'teacher' && teacherPerspective === 'studio' 
                      ? 'bg-amber-500 text-slate-950' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Shield size={12} />
                  <span>عرض كمعلم</span>
                </button>
                <button 
                  onClick={() => {
                    setUserRole('teacher');
                    setTeacherPerspective('student_preview');
                  }} 
                  className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all flex items-center gap-1 cursor-pointer ${
                    userRole === 'teacher' && teacherPerspective === 'student_preview' 
                      ? 'bg-emerald-500 text-white' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Eye size={12} />
                  <span>عرض كطالب</span>
                </button>
              </div>
            )}

            <div 
              className="flex items-center gap-2 bg-slate-950/70 hover:bg-slate-950 px-3 py-1.5 rounded-xl border border-white/10 cursor-pointer shadow-xs transition-colors" 
              onClick={() => {
                const next = !isAdaptiveMode;
                setIsAdaptiveMode(next);
                recordViewerUxEvent(next ? 'adaptive_on' : 'adaptive_off', 'settings', { enabled: next });
              }}
            >
              <Navigation size={14} className={isAdaptiveMode ? 'text-emerald-400' : 'text-slate-500'} />
              <span className="text-xs font-bold text-slate-300 hidden sm:inline">التوجيه الذكي</span>
              <div className={`w-7 h-4 rounded-full transition-colors p-0.5 ${isAdaptiveMode ? 'bg-emerald-500' : 'bg-slate-700'}`}>
                <div className={`w-3 h-3 rounded-full bg-white transition-transform ${isAdaptiveMode ? 'translate-x-3' : 'translate-x-0'}`} />
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Notes Sidebar / Mobile Bottom Sheet Overlay — Portaled with top z-index so it displays over modal */}
        {typeof document !== 'undefined' && isNotesSidebarOpen && createPortal(
          <div className="fixed inset-0 z-[100001] pointer-events-auto" dir="rtl">
            <div 
              onClick={() => setIsNotesSidebarOpen(false)} 
              className="fixed inset-0 bg-slate-950/80 z-[100001]" 
            />
            <div 
              className="fixed bottom-0 left-0 right-0 sm:top-0 sm:right-0 sm:left-auto sm:bottom-auto h-[90dvh] sm:h-full w-full sm:w-[460px] bg-slate-950 border-t sm:border-t-0 sm:border-l border-white/10 rounded-t-[2.2rem] sm:rounded-none shadow-2xl z-[100002] flex flex-col overflow-hidden"
            >
              <React.Suspense fallback={<GifLoader size="sm" dark label="جاري تحميل الملاحظات..." className="p-8" />}>
                <NoteSection targetId={data.id || data.lesson_code} targetType="lesson" onClose={() => setIsNotesSidebarOpen(false)} inSidebar={true} />
              </React.Suspense>
            </div>
          </div>,
          document.body
        )}

        {/* TEACHER STUDIO MODE: Dedicated, attractive, handy workspace for verified teachers */}
        {isTeacher && teacherPerspective === 'studio' && plan ? (
          <React.Suspense fallback={
            <GifLoader size="md" dark label="جاري تحميل استوديو تحضير المعلم..." className="p-12" />
          }>
            <TeacherLessonStudio
              data={data}
              plan={plan}
              isMaster={isMaster}
              effectiveFlashcards={effectiveFlashcards}
              effectiveQuestions={effectiveQuestions}
              effectiveYoutube={effectiveYoutube}
              customCounts={customCounts}
              activityVisibility={activityVisibility}
              teacherAnnouncement={teacherAnnouncement}
              recommendedActivity={recommendedActivity}
              onPreviewAsStudent={() => setTeacherPerspective('student_preview')}
              onLaunchActivity={(actId) => openActivityWithGate(actId)}
              onPrintPlan={() => handlePrintLessonPlan(plan)}
              onSavePlan={saveCustomPlan}
              onStartLiveSession={() => openActivityWithGate('classrooms')}
            />
          </React.Suspense>
        ) : (
          /* STUDENT PERSPECTIVE VIEW: Rendered for students and teacher preview mode */
          <div className="space-y-4 sm:space-y-6">
            {/* Sticky Floating Return Banner for Teacher in Preview Mode */}
            {isTeacher && teacherPerspective === 'student_preview' && (
              <div
                className="sticky top-2 z-[60] bg-emerald-600 text-white p-3 sm:px-5 rounded-2xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 border border-emerald-400/40"
              >
                <div className="flex items-center gap-2 self-start sm:self-center">
                  <Eye size={18} className="text-white shrink-0" />
                  <span className="text-xs sm:text-sm font-black">
                    أنت الآن في وضع المعاينة كطالب — تشاهد الدرس تماماً كما يظهر لطلابك
                  </span>
                </div>
                <button
                  onClick={() => setTeacherPerspective('studio')}
                  className="w-full sm:w-auto px-4 py-2 min-h-[44px] rounded-xl bg-slate-950/90 hover:bg-slate-950 text-emerald-300 hover:text-white font-black text-xs flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95 cursor-pointer shrink-0"
                >
                  <Sparkles size={14} className="text-amber-400" />
                  <span>العودة إلى وضع المعلم 👨‍🏫</span>
                </button>
              </div>
            )}

            {/* Teacher Guidance / Announcement Banner for Students */}
            {teacherAnnouncement && (
              <div className="bg-indigo-950/90 border border-indigo-500/40 p-4 sm:p-5 rounded-3xl space-y-1.5 text-right">
                <div className="flex items-center justify-between">
                  <span className="text-xs sm:text-sm font-black text-indigo-300 flex items-center gap-2">
                    <MessageSquare size={16} className="text-indigo-400" />
                    <span>توجيهات أستاذ المادة للدرس</span>
                  </span>
                  <span className="text-[10px] font-bold text-indigo-400 bg-indigo-950 px-2.5 py-0.5 rounded-full border border-indigo-500/20">
                    إرشاد تعليمي
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed font-medium">
                  {teacherAnnouncement}
                </p>
              </div>
            )}

            {/* Lesson Activities Mastery & Progress Tracker Banner (Desktop/Tablet only; top header shows % badge on mobile) */}
            {!isMobileNative && (
              <div className="hidden sm:flex flex-wrap items-center justify-between gap-3 bg-slate-950/85 border border-white/10 p-2.5 sm:px-4 rounded-2xl shadow-md">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-400/30 flex items-center justify-center shrink-0">
                    <CheckCircle2 size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-white">إنجاز أنشطة الدرس</span>
                      <span className="text-[10px] font-black text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-500/30">
                        {completedActivitiesCount} من {allAvailableCount} مكتمل
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 max-w-xs mx-2 hidden md:block">
                  <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden p-0.5 border border-white/5">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 rounded-full transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-400 hidden sm:inline">{progressPct}% استيعاب</span>
                  <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${progressPct >= 70 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40' : 'bg-slate-900 text-slate-300 border-white/10'}`}>
                    {masteryInfo.label}
                  </span>
                </div>
              </div>
            )}

            {/* Phases Navigator Tabs (Steps) */}
            <div className="flex overflow-x-auto gap-2 sm:gap-4 pb-2 pt-1 justify-start sm:justify-center no-scrollbar px-1 items-center">
              {phases.map((phase) => {
                const isActive = activePhase === phase.id;
                const PhaseIcon = phase.Icon;
                return (
                  <button
                    key={phase.id}
                    onClick={() => handlePhaseChange(phase.id)}
                    className={`flex items-center gap-1.5 sm:gap-2.5 px-3 sm:px-5 py-2 sm:py-3 rounded-xl sm:rounded-2xl font-black transition-colors text-xs sm:text-sm border shadow-md shrink-0 active:scale-95 cursor-pointer ${
                      isActive
                        ? `${phase.activeColor} text-white ${phase.shadowColor} ${phase.borderColor}`
                        : 'bg-slate-900/80 border-white/10 text-slate-400 hover:bg-slate-800/90 hover:text-white'
                    }`}
                  >
                    <div className={`p-1 sm:p-1.5 rounded-lg sm:rounded-xl ${isActive ? 'bg-black/20 text-white' : 'bg-slate-800 text-slate-400'}`}>
                      <PhaseIcon className="w-3.5 h-3.5 sm:w-5 sm:h-5" strokeWidth={2.5} />
                    </div>
                    <span>
                      <span className="inline sm:hidden">{phase.shortLabel}</span>
                      <span className="hidden sm:inline">{phase.label}</span>
                    </span>
                  </button>
                );
              })}
              {/* Mobile-friendly compact Notes action right beside Phase tabs */}
              <button
                type="button"
                onClick={() => setIsNotesSidebarOpen(true)}
                className="sm:hidden min-w-[40px] min-h-[40px] px-2.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 active:scale-95 mr-auto"
                title="النقاشات والملاحظات"
                aria-label="النقاشات والملاحظات"
              >
                <MessageSquare size={16} />
              </button>
            </div>

            {offlineBlockedNotice && (
              <div
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-amber-950/70 border border-amber-500/40 text-amber-200 text-xs sm:text-sm font-bold shadow-lg"
                dir="rtl"
              >
                <div className="flex items-center gap-2">
                  <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{offlineBlockedNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOfflineBlockedNotice(null)}
                  className="p-1 rounded-lg hover:bg-white/10 text-amber-300 shrink-0"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Activity Cards Grid with Visibility Filtering */}
            <div
              className={`grid ${
                activityLayoutMobile === 'compact_list' ? 'grid-cols-1' : 'grid-cols-2'
              } sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5 pb-10`}
              dir="rtl"
            >
              {currentPhase?.activities.filter((act) => {
                if (!act.available) return false;
                // If ordinary student, respect teacher's visibility settings
                if (!isActualTeacher && activityVisibility && activityVisibility[act.id] === false) {
                  return false;
                }
                return true;
              }).map((act) => {
                const ActIcon = act.icon;
                const isAvailable = act.available;
                const offlineGate = canOpenActivityNow({
                  activityId: act.id,
                  isOnline,
                  offlineStatus: effectiveOfflineStatus,
                });
                const isBlockedOffline = !offlineGate.allowed;
                const isActOfflineReady = isOnline
                  ? canOpenActivityNow({
                      activityId: act.id,
                      isOnline: false,
                      offlineStatus: effectiveOfflineStatus,
                    }).allowed
                  : offlineGate.allowed;
                const actState = getActivityState(act.id);
                const isCompleted = actState.completed || Boolean(visitedActivities[`${data.lesson_code}_${act.id}`]);
                const isBookmarked = actState.bookmarked;
                const isEndorsed = actState.endorsed;
                const isAssigned = actState.assigned;
                const vv = getViewCount(act.id);
                const isTeacherRecommended = recommendedActivity === act.id;
                const isRec = isTeacherRecommended || (isAdaptiveMode && recommendedActivityId === act.id && isAvailable);
                const isFeatureLockedCard =
                  (act.id === 'classrooms' && classroomAccess.isLocked && !canAccessClassroom(data.id || data.lesson_code)) ||
                  (act.id === 'almotahib' && almotahibAccess.isLocked && !canAccessAlmotahib(data.id || data.lesson_code)) ||
                  (act.id === 'flashcards' && flashcardsAccess.isLocked) ||
                  (act.id === 'questions' && bookSolutionsAccess.isLocked);

                const clr: Record<string, any> = {
                  emerald: { bg: 'from-emerald-500/20 via-emerald-600/10 to-transparent', icon: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30', ring: 'ring-emerald-500/30', text: 'group-hover:text-emerald-300' },
                  sky: { bg: 'from-sky-500/20 via-sky-600/10 to-transparent', icon: 'bg-sky-500/20 text-sky-300 border-sky-400/30', ring: 'ring-sky-500/30', text: 'group-hover:text-sky-300' },
                  cyan: { bg: 'from-cyan-500/20 via-cyan-600/10 to-transparent', icon: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30', ring: 'ring-cyan-500/30', text: 'group-hover:text-cyan-300' },
                  amber: { bg: 'from-amber-500/20 via-amber-600/10 to-transparent', icon: 'bg-amber-500/20 text-amber-300 border-amber-400/30', ring: 'ring-amber-500/30', text: 'group-hover:text-amber-300' },
                  rose: { bg: 'from-rose-500/20 via-rose-600/10 to-transparent', icon: 'bg-rose-500/20 text-rose-300 border-rose-400/30', ring: 'ring-rose-500/30', text: 'group-hover:text-rose-300' },
                  purple: { bg: 'from-purple-500/20 via-purple-600/10 to-transparent', icon: 'bg-purple-500/20 text-purple-300 border-purple-400/30', ring: 'ring-purple-500/30', text: 'group-hover:text-purple-300' },
                  indigo: { bg: 'from-indigo-500/20 via-indigo-600/10 to-transparent', icon: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30', ring: 'ring-indigo-500/30', text: 'group-hover:text-indigo-300' },
                };

                const cc = clr[(act as any).color] || clr.emerald;
                const isBig = act.id === 'classrooms';

                return (
                  <div
                    key={act.id}
                    role="button"
                    tabIndex={isAvailable ? 0 : -1}
                    onClick={() => {
                      if (!isAvailable) return;
                      openActivityWithGate(act.id);
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && isAvailable) {
                        e.preventDefault();
                        openActivityWithGate(act.id);
                      }
                    }}
                    className={`group relative flex flex-col items-center gap-2 p-3 sm:p-5 rounded-2xl sm:rounded-[2rem] transition-transform duration-150 ${isBig ? 'col-span-full max-w-md mx-auto sm:p-6' : ''} ${
                      isAvailable && !isBlockedOffline
                        ? `cursor-pointer bg-gradient-to-b ${cc.bg} bg-slate-900/70 border ${
                            isEndorsed
                              ? 'border-emerald-400/60'
                              : isCompleted
                                ? 'border-emerald-500/40'
                                : 'border-white/10 hover:border-white/25'
                          } shadow-md sm:hover:-translate-y-0.5 active:scale-[0.98] ring-1 ring-inset ${
                            isEndorsed ? 'ring-emerald-400/40' : isCompleted ? 'ring-emerald-500/30' : cc.ring
                          }`
                        : 'cursor-not-allowed bg-slate-900/40 border border-white/5 opacity-45'
                    }`}
                  >
                    {/* Quick Bookmark Star Button in card header */}
                    {isAvailable && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleBookmarkWithTracking(act.id);
                        }}
                        className={`absolute top-2.5 right-2.5 z-20 p-1.5 rounded-full transition-colors active:scale-90 cursor-pointer ${
                          isBookmarked
                            ? 'bg-amber-500/25 text-amber-400 border border-amber-400/50 opacity-100'
                            : 'bg-black/30 text-white/40 hover:text-white hover:bg-black/60 border border-white/5 opacity-60 sm:opacity-0 group-hover:opacity-100 focus:opacity-100'
                        }`}
                        title={isBookmarked ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                      >
                        <Star size={11} className={isBookmarked ? 'fill-amber-400' : ''} />
                      </button>
                    )}

                    {/* Official MOE Endorsement Shield Badge */}
                    {isEndorsed && (
                      <div
                        className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1 bg-emerald-950/90 border border-emerald-400/50 text-emerald-300 px-1.5 py-0.5 rounded-full text-[9px] font-black"
                        title="معتمد وموثق وزارياً 🇾🇪"
                      >
                        <Shield size={10} className="text-emerald-400" />
                        <span className="hidden xs:inline">معتمد 🇾🇪</span>
                      </div>
                    )}

                    <div className={`relative z-10 rounded-xl sm:rounded-2xl flex items-center justify-center border transition-colors ${isBig ? 'w-14 h-14 sm:w-20 sm:h-20' : 'w-10 h-10 sm:w-14 sm:h-14'} ${
                      isAvailable ? cc.icon : 'bg-slate-800/80 text-slate-500 border-white/5'
                    }`}>
                      <ActIcon size={isBig ? 26 : 20} strokeWidth={2.2} />
                    </div>

                    <h4 className={`relative z-10 font-black text-center leading-tight transition-colors ${isBig ? 'text-sm sm:text-lg' : 'text-xs sm:text-sm'} ${
                      isAvailable ? `text-white ${cc.text}` : 'text-slate-500'
                    }`}>
                      <span className="inline sm:hidden">{act.shortLabel || act.label}</span>
                      <span className="hidden sm:inline">{act.label}</span>
                    </h4>

                    {/* Discreet View Count (Desktop only) */}
                    <div className="relative z-10 hidden sm:flex items-center gap-1.5 text-[10px] font-medium bg-slate-900/60 px-2 py-0.5 rounded-full border border-white/5 text-slate-400">
                      <Eye size={10} className={isAvailable ? 'text-sky-400' : 'text-slate-600'} />
                      <span>{isAvailable ? `${vv} مشاهدة` : 'غير متوفر'}</span>
                    </div>

                    {/* Single Unified High-Signal Status Chip */}
                    <div className="relative z-10 flex flex-wrap justify-center items-center gap-1 mt-0.5">
                      {isBlockedOffline && (
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-950/90 border border-amber-500/40 text-amber-300 flex items-center gap-1">
                          <WifiOff size={9} className="text-amber-400" />
                          <span>يتطلب إنترنت</span>
                        </span>
                      )}
                      {isFeatureLockedCard && (
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-950/90 border border-amber-500/40 text-amber-300 flex items-center gap-1">
                          <Lock size={9} className="text-amber-400" />
                          <span>مقفل</span>
                        </span>
                      )}
                      {isActOfflineReady && (
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-teal-950/90 border border-teal-400/50 text-teal-300 flex items-center gap-1" title="متاح للمذاكرة بدون إنترنت">
                          <Zap size={9} className="text-teal-400" />
                          <span>أوفلاين</span>
                        </span>
                      )}
                      {isEndorsed ? (
                        <span className="text-[9px] font-black px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-400/50 text-emerald-300 flex items-center gap-1">
                          <Shield size={9} className="text-emerald-400" />
                          <span>معتمد وزارياً 🇾🇪</span>
                        </span>
                      ) : isAssigned ? (
                        <span className="text-[9px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-950/90 border border-indigo-400/50 text-indigo-300 flex items-center gap-1">
                          <BookOpen size={9} />
                          <span>واجب صفي 📚</span>
                        </span>
                      ) : isTeacherRecommended || isRec ? (
                        <span className="text-[9px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 flex items-center gap-1">
                          <Sparkles size={9} />
                          <span>موصى به ✨</span>
                        </span>
                      ) : isCompleted ? (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center gap-1">
                          <Check size={9} />
                          <span>تم الإنجاز ✓</span>
                        </span>
                      ) : isAvailable ? (
                        <span className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                          جاهز للبدء
                        </span>
                      ) : (
                        <span className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-slate-800/80 border border-white/5 text-slate-500">
                          قريباً
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inline Discussion & Notes Section (Web only; mobile uses slide-up drawer to keep view lightweight) */}
            {!isMobileNative && (
              <div className="w-full mt-8 sm:mt-12 bg-slate-900/75 p-4 sm:p-7 rounded-2xl sm:rounded-3xl border border-white/10 shadow-lg">
                <React.Suspense fallback={<GifLoader size="sm" dark label="جاري تحميل النقاشات..." className="p-6" />}>
                  <NoteSection targetId={data.id || data.lesson_code} targetType="lesson" inSidebar={false} />
                </React.Suspense>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full-screen Dialogue / Modal for Activity viewing */}
      {typeof document !== 'undefined' && isActivityModalOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={currentPhase?.activities.find(a => a.id === activeActivity)?.label || 'النشاط'}
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/95 p-0"
          dir="rtl"
        >
          <div
            className="w-full h-full max-w-none max-h-none rounded-none border-none bg-slate-900 shadow-2xl flex flex-col overflow-hidden relative"
          >
            {/* Unified Modal Topbar */}
            <div className="h-12 sm:h-14 bg-slate-950 px-3 sm:px-6 border-b border-white/10 flex items-center justify-between shrink-0 z-30">
              {/* Right: Lesson badge + Activity title */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                {!isMobileNative && (
                  <span className="text-[10px] sm:text-xs font-bold text-cyan-400 bg-cyan-950/80 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full border border-cyan-500/30 truncate max-w-[120px] sm:max-w-[240px]">
                    {data.lesson_name || 'الدرس'}
                  </span>
                )}
                <h3 className="text-xs sm:text-sm font-black text-white truncate">
                  {currentPhase?.activities.find(a => a.id === activeActivity)?.label || 'النشاط'}
                </h3>
                {!isMobileNative && (() => {
                  const cp = getActivityCopyright(activeActivity || undefined);
                  return (
                    <span
                      className={`hidden md:inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${cp.colorClass} transition-all`}
                      title={cp.legalNotice}
                    >
                      <span>{cp.owner === 'moe' ? '🇾🇪' : cp.owner === 'lms' ? '🖥️' : '📺'}</span>
                      <span>{cp.badgeLabel}</span>
                    </span>
                  );
                })()}
              </div>

              {/* Left: Actions based on Activity Type & Responsibility + Comment Button + Close Button */}
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {(!isMobileNative || isActualTeacher) && (
                  <>
                    <ActivityResponsibilityActionBar
                      activityType={activeActivity}
                      lessonData={data}
                      userRole={userRole}
                      user={user}
                      profile={profile}
                      compact={true}
                      onTriggerAmendment={handleTriggerAmendment}
                      onOpenNotes={() => setIsNotesSidebarOpen(true)}
                    />
                    <div className="h-5 w-px bg-white/10 hidden sm:block" />
                  </>
                )}

                <button
                  onClick={() => setIsNotesSidebarOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-all text-[11px] sm:text-xs font-bold active:scale-95 shadow-sm"
                  title="النقاشات والملاحظات"
                >
                  <MessageSquare size={15} />
                  <span className="hidden sm:inline">النقاشات والملاحظات</span>
                </button>

                <div className="h-5 w-px bg-white/10" />

                <button
                  onClick={closeActivityModal}
                  data-modal-close="true"
                  aria-label="إغلاق النشاط"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-800/90 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 border border-white/10 flex items-center justify-center transition-all active:scale-95 shadow-md group"
                  title="إغلاق النشاط"
                >
                  <X size={18} className="group-hover:scale-110 transition-transform" />
                </button>
              </div>
            </div>

            {/* Modal Body (On-demand lazy renderer) */}
            <div className="flex-1 overflow-y-auto custom-scrollbar bg-slate-950 p-0 relative">
              <React.Suspense fallback={
                <div className="flex items-center justify-center min-h-[300px] p-8">
                  <GifLoader variant="card" size="md" dark label="جاري تحميل النشاط..." />
                </div>
              }>
                {renderActivityContent()}
              </React.Suspense>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Teacher Lesson Plan & Custom Assets Modal — Teacher Only */}
      {isTeacher && plan && isTeacherPlanModalOpen && (
        <React.Suspense fallback={null}>
          <TeacherLessonPlanModal
            plan={plan}
            isMaster={isMaster}
            isOpen={isTeacherPlanModalOpen}
            onClose={() => setIsTeacherPlanModalOpen(false)}
            onSave={saveCustomPlan}
            onPrint={handlePrintLessonPlan}
          />
        </React.Suspense>
      )}

      {/* Supervisor In-Context Curriculum Amendment Modal */}
      {isSupervisorAmendmentOpen && (
        <React.Suspense fallback={null}>
          <CreateAmendmentModal
            isOpen={isSupervisorAmendmentOpen}
            onClose={() => setIsSupervisorAmendmentOpen(false)}
            supervisorSpecialization={supervisorSpecialization}
            supervisorName={profile?.full_name || user?.user_metadata?.full_name || 'مشرف وزارة التربية والتعليم'}
            prefill={supervisorAmendmentPrefill}
            onCreated={(amendment) => {
              console.log('In-context amendment created from LessonActivityViewer:', amendment);
              setIsSupervisorAmendmentOpen(false);
            }}
          />
        </React.Suspense>
      )}

      {/* Official MoE Lesson Plan Printable Sheet */}
      <React.Suspense fallback={null}>
        <PrintableLessonPlan plan={selectedPlanForPrint} />
      </React.Suspense>
    </div>
  );
}
