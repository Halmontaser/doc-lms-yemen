import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { AnimatePresence } from 'motion/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  StudyPartyProps,
  VideoProvider,
  NetworkProfile,
  StudyPartyMode,
  PartyStageView,
  LessonResourceKind,
  TargetLessonSyncPayload,
  Message,
  SubjectType
} from './types';
import { LobbyView } from './components/LobbyView';
import { PartyView } from './components/PartyView';
import { StudyPartyOnboarding, STUDY_PARTY_ONBOARDING_KEY } from './components/StudyPartyOnboarding';
import { useStudyPartyData } from './hooks/useStudyPartyData';
import { useRoomRealtime } from './hooks/useRoomRealtime';
import { useTargetLessonResources, type DeepLinkLessonTarget } from './hooks/useTargetLessonResources';
import { GuestLockModal } from '../../components/Subscription/GuestLockModal';
import { resolveShareOrigin } from '../../lib/apiOrigin';
import { cleanLessonCode, cleanUnitCode } from '../../lib/utils';
import { openWhatsAppShare } from '../../lib/mobileBridge';
import { ParentalGateModal, isMinorGradeProfile, isParentalGatePassed } from '../../components/Privacy/ParentalGateModal';
import { copyTextToClipboard } from '../../lib/clipboard';

const DeepTutorPlugin = lazy(() =>
  import('../../components/DeepTutor').then(m => ({ default: m.DeepTutorPlugin }))
);

const generateRoomCode = () =>
  `yem-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 5)}`;

export function resolveGroupSwitchAction({
  nextProvider,
  isGuest,
  meetCode
}: {
  nextProvider: VideoProvider;
  isGuest: boolean;
  meetCode: string;
}): { kind: 'set_provider' | 'guest_lock' | 'launch_room' } {
  if (nextProvider === 'solo') {
    return { kind: 'set_provider' };
  }
  if (isGuest) {
    return { kind: 'guest_lock' };
  }
  if (meetCode === 'yem-study-lms') {
    return { kind: 'launch_room' };
  }
  return { kind: 'set_provider' };
}

export function buildStudyPartyInviteUrl({
  origin,
  roomCode,
  provider,
  courseSlug,
  unitCode,
  lessonCode
}: {
  origin?: string;
  roomCode: string;
  provider: VideoProvider;
  courseSlug?: string | null;
  unitCode?: string | null;
  lessonCode?: string | null;
}): string {
  const baseOrigin = (origin || resolveShareOrigin()).replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('room', roomCode);
  params.set('provider', provider);
  if (courseSlug) params.set('course', courseSlug);
  if (unitCode) params.set('unit', cleanUnitCode(unitCode));
  if (lessonCode) params.set('lesson', cleanLessonCode(lessonCode));
  return `${baseOrigin}/study-party?${params.toString()}`;
}

export const StudyParty: React.FC<StudyPartyProps> = ({
  initialSubject,
  initialTitle,
  initialMode = 'lobby',
  initialPartyView = 'session',
  courseData,
  initialUnitIdx = 0,
  initialLessonIdx = 0,
  initialLessonData = null,
  onClose
}) => {
  const { profile, isGuest } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [guestLockModal, setGuestLockModal] = useState<{ isOpen: boolean; title?: string; description?: string } | null>(null);
  const [isParentalGateOpen, setIsParentalGateOpen] = useState(false);
  const [pendingGroupAction, setPendingGroupAction] = useState<(() => void) | null>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    try {
      return localStorage.getItem(STUDY_PARTY_ONBOARDING_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  const [mode, setMode] = useState<StudyPartyMode>(initialMode);
  const [activeStageView, setActiveStageView] = useState<PartyStageView>(initialPartyView);
  const [activeResourceKind, setActiveResourceKind] = useState<LessonResourceKind>('printed');
  const [sessionTitle] = useState<string>(initialTitle || '');
  const [activeSubject] = useState<SubjectType>(initialSubject || 'physics');
  const [isDeepTutorModalOpen, setIsDeepTutorModalOpen] = useState(false);

  // Room & Media State (Strictly In-Platform: Solo, Native Voice, In-App Video)
  const [videoProvider, setVideoProvider] = useState<VideoProvider>('solo');
  const [meetCode, setMeetCode] = useState<string>('yem-study-lms');
  const [isCreatingMeet] = useState<boolean>(false);
  const [customMeetInput, setCustomMeetInput] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [networkProfile, setNetworkProfile] = useState<NetworkProfile>('3g_saver');

  // Deep-linked Target Lesson state
  const [deepLinkTarget, setDeepLinkTarget] = useState<DeepLinkLessonTarget | null>(null);
  const [incomingTargetSync, setIncomingTargetSync] = useState<TargetLessonSyncPayload | null>(null);

  // Low-Bandwidth Telemetry Estimate
  const [sessionBytes, setSessionBytes] = useState<number>(0);
  const [sessionPingMs, setSessionPingMs] = useState<number>(85);
  const [sessionSpeedKbps, setSessionSpeedKbps] = useState<number>(1.8);

  // Room Chat Messages (live via Supabase Realtime)
  const [messages, setMessages] = useState<Message[]>([]);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const processedDeepLinkSearchRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleIncomingMessage = useCallback((msg: Message) => {
    setMessages(prev => (prev.some(m => m.id === msg.id) ? prev : [...prev, msg]));
  }, []);

  const handleIncomingTargetSync = useCallback((payload: TargetLessonSyncPayload) => {
    setIncomingTargetSync(payload);
  }, []);

  const { peers, broadcastMessage, broadcastTargetSync } = useRoomRealtime({
    enabled: mode === 'party' && videoProvider !== 'solo',
    roomCode: meetCode,
    onMessageReceived: handleIncomingMessage,
    onTargetSyncReceived: handleIncomingTargetSync
  });

  const studyData = useStudyPartyData();
  const targetResources = useTargetLessonResources({
    courseData,
    initialUnitIdx,
    initialLessonIdx,
    initialLessonData,
    deepLinkTarget
  });

  const requireMinorParentalCheck = useCallback(
    (action: () => void) => {
      if (isMinorGradeProfile(profile?.grade) && !isParentalGatePassed()) {
        setPendingGroupAction(() => action);
        setIsParentalGateOpen(true);
        return true;
      }
      return false;
    },
    [profile?.grade]
  );

  const launchGroupRoom = useCallback(
    (provider: VideoProvider, initialView: PartyStageView = 'session') => {
      setVideoProvider(provider);
      setMessages([]);
      setSessionBytes(0);
      setMeetCode(generateRoomCode());
      setActiveStageView(initialView);
      setMode('party');
    },
    []
  );

  const handleStartMeet = useCallback(
    (provider: VideoProvider = 'solo', initialView: PartyStageView = 'session') => {
      if (provider === 'solo') {
        setVideoProvider('solo');
        setActiveStageView(initialView);
        setMode('party');
        return;
      }

      if (isGuest) {
        setGuestLockModal({
          isOpen: true,
          title: 'الغرف الصوتية والمرئية الجماعية متاحة للطلاب المسجلين',
          description: 'يمكنك استخدام جلسة التركيز الفردية وموارد الدرس مجاناً، أو تسجيل حسابك المجاني في ثوانٍ للتواصل مع زملائك!'
        });
        return;
      }

      if (requireMinorParentalCheck(() => launchGroupRoom(provider, initialView))) {
        return;
      }

      launchGroupRoom(provider, initialView);
    },
    [isGuest, requireMinorParentalCheck, launchGroupRoom]
  );

  const handleSwitchVideoProvider = useCallback(
    (nextProvider: VideoProvider) => {
      const action = resolveGroupSwitchAction({ nextProvider, isGuest, meetCode });
      if (action.kind === 'guest_lock') {
        setGuestLockModal({
          isOpen: true,
          title: 'الغرف الصوتية والمرئية الجماعية متاحة للطلاب المسجلين',
          description: 'يمكنك استخدام جلسة التركيز الفردية وموارد الدرس مجاناً، أو تسجيل حسابك المجاني في ثوانٍ للتواصل مع زملائك!'
        });
        return;
      }

      const applySwitch = () => {
        if (action.kind === 'launch_room') {
          launchGroupRoom(nextProvider, activeStageView);
        } else {
          setVideoProvider(nextProvider);
        }
      };

      if (nextProvider !== 'solo' && requireMinorParentalCheck(applySwitch)) {
        return;
      }

      applySwitch();
    },
    [isGuest, meetCode, requireMinorParentalCheck, launchGroupRoom, activeStageView]
  );

  const joinRoomWithInput = useCallback(
    (input: string, preferredProvider?: VideoProvider, stageView: PartyStageView = 'session') => {
      const clean = input.trim();
      if (!clean) return;

      let code = clean;
      let resolvedProvider: VideoProvider = preferredProvider || 'native_voice';

      if (clean.includes('room=')) {
        try {
          const parsed = new URL(clean, resolveShareOrigin());
          code = parsed.searchParams.get('room') || clean;
          const p = parsed.searchParams.get('provider');
          if (p === 'native_voice' || p === 'in_app') {
            resolvedProvider = p;
          }
          const cParam = parsed.searchParams.get('course');
          const uParam = parsed.searchParams.get('unit');
          const lParam = parsed.searchParams.get('lesson');
          if (cParam || uParam || lParam) {
            setDeepLinkTarget({ courseSlug: cParam, unitCode: uParam, lessonCode: lParam });
          }
        } catch {
          // Fallback to raw code
        }
      }

      setVideoProvider(resolvedProvider);
      setMeetCode(code);
      setMessages([]);
      setSessionBytes(0);
      setActiveStageView(stageView);
      setMode('party');
    },
    []
  );

  const handleJoinCustomMeet = useCallback(
    (input: string, preferredProvider?: VideoProvider) => {
      if (isGuest) {
        setGuestLockModal({
          isOpen: true,
          title: 'الانضمام للجلسات متاح للطلاب المسجلين',
          description: 'سجّل حسابك المجاني في ثوانٍ للانضمام إلى جلسات المذاكرة الجماعية مع زملائك!'
        });
        return;
      }
      if (requireMinorParentalCheck(() => joinRoomWithInput(input, preferredProvider))) {
        return;
      }
      joinRoomWithInput(input, preferredProvider);
    },
    [isGuest, requireMinorParentalCheck, joinRoomWithInput]
  );

  // Support deep-link /study-party?room=...&provider=...&course=...&unit=...&lesson=...
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const roomParam = params.get('room');
    if (!roomParam) {
      processedDeepLinkSearchRef.current = null;
      return;
    }
    if (processedDeepLinkSearchRef.current === location.search) return;

    const providerParam = params.get('provider');
    const resolved: VideoProvider =
      providerParam === 'in_app' || providerParam === 'native_voice'
        ? providerParam
        : 'native_voice';

    const courseParam = params.get('course');
    const unitParam = params.get('unit');
    const lessonParam = params.get('lesson');
    const resourceParam = params.get('resource') as LessonResourceKind | null;

    if (courseParam || unitParam || lessonParam || resourceParam) {
      setDeepLinkTarget({
        courseSlug: courseParam,
        unitCode: unitParam,
        lessonCode: lessonParam,
        resourceKind: resourceParam
      });
      if (resourceParam) setActiveResourceKind(resourceParam);
    }

    setCustomMeetInput(roomParam);

    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'الانضمام للجلسات متاح للطلاب المسجلين',
        description: 'سجّل حسابك المجاني في ثوانٍ للانضمام تلقائياً إلى جلسة المذاكرة المدعو إليها!'
      });
      return;
    }

    processedDeepLinkSearchRef.current = location.search;
    const initialView: PartyStageView = (courseParam || lessonParam) ? 'resources' : 'session';
    if (!requireMinorParentalCheck(() => joinRoomWithInput(roomParam, resolved, initialView))) {
      joinRoomWithInput(roomParam, resolved, initialView);
    }
  }, [location.search, isGuest, requireMinorParentalCheck, joinRoomWithInput]);

  const handleCopyLink = async () => {
    const appInviteUrl = buildStudyPartyInviteUrl({
      roomCode: meetCode,
      provider: videoProvider === 'solo' ? 'native_voice' : videoProvider,
      courseSlug: targetResources.selectedCourseSlug || undefined,
      unitCode: targetResources.currentUnit?.unit_code,
      lessonCode: targetResources.currentLesson?.lesson_code
    });
    const linkToCopy = videoProvider === 'in_app' ? appInviteUrl : meetCode;

    try {
      if (navigator.clipboard?.writeText) {
        await copyTextToClipboard(linkToCopy);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopiedLink(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleShareWhatsAppMeet = () => {
    const isLobbyOrSolo = mode === 'lobby' || videoProvider === 'solo';
    if (isLobbyOrSolo && isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'دعوة الأصدقاء لغرف المذاكرة متاحة للطلاب المسجلين',
        description: 'سجّل حسابك المجاني في ثوانٍ لإنشاء غرفة مذاكرة ومشاركة رابطها مع زملائك!'
      });
      return;
    }

    const performShare = () => {
      const targetRoomCode = isLobbyOrSolo && meetCode === 'yem-study-lms' ? generateRoomCode() : meetCode;
      if (isLobbyOrSolo) {
        setMeetCode(targetRoomCode);
        setVideoProvider('native_voice');
        setMessages([]);
        setSessionBytes(0);
        setMode('party');
      }

      const shareProvider: VideoProvider = isLobbyOrSolo ? 'native_voice' : videoProvider;
      const appInviteUrl = buildStudyPartyInviteUrl({
        roomCode: targetRoomCode,
        provider: shareProvider,
        courseSlug: targetResources.selectedCourseSlug || undefined,
        unitCode: targetResources.currentUnit?.unit_code,
        lessonCode: targetResources.currentLesson?.lesson_code
      });

      const resolvedTopic = targetResources.currentLesson?.lesson_name || sessionTitle || targetResources.activeCourseData?.title;
      const topicLine = resolvedTopic ? `الدرس / المادة: *${resolvedTopic}*\n` : '';

      const message =
        `📚 *دعوة لجلسة المذاكرة التفاعلية* 🇾🇪\n` +
        `يدعوك زميلك: *${profile?.full_name || 'طالب متميز'}* للانضمام إلى جلسة مراجعة وتركيز مباشرة!\n` +
        topicLine +
        `-----------------------------------------\n` +
        `🔗 *رابط الدخول المباشر:*\n${appInviteUrl}\n` +
        `كود الغرفة: *${targetRoomCode}*\n` +
        `-----------------------------------------\n` +
        `✨ منصة LMS Yemen`;

      openWhatsAppShare(message);
    };

    if (isLobbyOrSolo && requireMinorParentalCheck(performShare)) {
      return;
    }

    performShare();
  };

  const handleBackToLobby = useCallback(() => {
    setVideoProvider('solo');
    setMeetCode('yem-study-lms');
    setActiveStageView('session');
    setIncomingTargetSync(null);
    setMode('lobby');
  }, []);

  const handleShareTargetSync = useCallback(
    (kind: LessonResourceKind) => {
      if (!targetResources.currentLesson) return;
      broadcastTargetSync({
        courseSlug: targetResources.selectedCourseSlug || undefined,
        unitCode: cleanUnitCode(targetResources.currentUnit?.unit_code),
        lessonCode: cleanLessonCode(targetResources.currentLesson.lesson_code),
        lessonName: targetResources.currentLesson.lesson_name,
        resourceKind: kind
      });
    },
    [
      broadcastTargetSync,
      targetResources.selectedCourseSlug,
      targetResources.currentUnit?.unit_code,
      targetResources.currentLesson
    ]
  );

  const handleFollowTargetSync = useCallback(() => {
    if (!incomingTargetSync) return;
    targetResources.selectTargetByCodes(
      incomingTargetSync.unitCode,
      incomingTargetSync.lessonCode,
      incomingTargetSync.courseSlug
    );
    if (incomingTargetSync.resourceKind) {
      setActiveResourceKind(incomingTargetSync.resourceKind);
    }
    setActiveStageView('resources');
    setIncomingTargetSync(null);
  }, [incomingTargetSync, targetResources]);

  const inAppJitsiUrl = useMemo(() => {
    const cleanRoom = `LMS_Yemen_${meetCode.replace(/[^a-zA-Z0-9]/g, '')}`;
    const displayName = encodeURIComponent(profile?.full_name || 'طالب متميز');

    const configParams = [
      'config.prejoinPageEnabled=false',
      `userInfo.displayName="${displayName}"`,
      'config.disableDeepLinking=true',
      'config.p2p.enabled=true',
      'config.enableLayerSuspension=true'
    ];

    if (networkProfile === '2g_voice') {
      configParams.push(
        'config.startAudioOnly=true',
        'config.startWithVideoMuted=true',
        'config.resolution=180',
        'config.constraints.video.height.ideal=0',
        'config.constraints.video.max=0',
        'config.channelLastN=0'
      );
    } else if (networkProfile === '3g_saver') {
      configParams.push(
        'config.resolution=180',
        'config.constraints.video.height.ideal=180',
        'config.constraints.video.max=240',
        'config.channelLastN=3'
      );
    } else {
      configParams.push(
        'config.resolution=360',
        'config.constraints.video.height.ideal=360',
        'config.channelLastN=8',
        'config.startWithAudioMuted=false',
        'config.startWithVideoMuted=false'
      );
    }

    return `https://meet.jit.si/${cleanRoom}#${configParams.join('&')}`;
  }, [meetCode, profile?.full_name, networkProfile]);

  useEffect(() => {
    if (mode !== 'party' || videoProvider === 'solo') return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      let bytesPerSec = 1800;
      if (videoProvider === 'in_app') {
        if (networkProfile === '2g_voice') bytesPerSec = 2500;
        else if (networkProfile === '3g_saver') bytesPerSec = 8500;
        else bytesPerSec = 42000;
      }
      setSessionBytes(prev => prev + bytesPerSec);
      setSessionSpeedKbps(Number((bytesPerSec / 1024).toFixed(1)));
      setSessionPingMs(75 + Math.floor(Math.random() * 25));
    }, 1000);
    return () => clearInterval(interval);
  }, [mode, videoProvider, networkProfile]);

  const effectiveSessionTitle =
    targetResources.currentLesson?.lesson_name ||
    sessionTitle ||
    targetResources.activeCourseData?.title ||
    '';

  return (
    <div
      className="bg-slate-950 text-white min-h-[82vh] rounded-[2rem] p-4 sm:p-6 lg:p-8 border border-slate-800 shadow-2xl overflow-hidden font-sans relative"
      dir="rtl"
    >
      <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Guest Observe Mode Banner */}
      {isGuest && (
        <div className="mb-5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs relative z-10">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0 text-sm">👁️</span>
            <div>
              <span className="font-black text-emerald-300">وضع الزائر: </span>
              <span className="text-slate-300">
                يمكنك استخدام جلسة التركيز الفردية ومؤقت بومودورو مجاناً. للغرف الجماعية، سجّل حسابك مجاناً!
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setGuestLockModal({
                isOpen: true,
                title: 'غرف المذاكرة الجماعية متاحة للطلاب المسجلين',
                description: 'سجّل حسابك المجاني في ثوانٍ لتأسيس غرف المذاكرة الصوتية والمرئية مع زملائك!'
              })
            }
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shrink-0 cursor-pointer active:scale-95 transition-all"
          >
            إنشاء حساب مجاني
          </button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {mode === 'lobby' && (
          <LobbyView
            key="lobby"
            initialTitle={initialTitle}
            sessionTitle={effectiveSessionTitle}
            onClose={onClose}
            isCreatingMeet={isCreatingMeet}
            onStartMeet={handleStartMeet}
            networkProfile={networkProfile}
            setNetworkProfile={setNetworkProfile}
            customMeetInput={customMeetInput}
            setCustomMeetInput={setCustomMeetInput}
            onJoinCustomMeet={(val) => handleJoinCustomMeet(val)}
            onJoinLiveSession={(token) => navigate(`/session/${token}`)}
            userXp={studyData.userXp}
            userStreak={studyData.userStreak}
            gemsBalance={studyData.gemsBalance}
            todaySessions={studyData.todaySessions}
            activeGrade={studyData.activeGrade}
            liveSessions={studyData.liveSessions}
            loadingSessions={studyData.loadingSessions}
            onRefreshSessions={studyData.refreshSessions}
            honorBoard={studyData.honorBoard}
            loadingHonor={studyData.loadingHonor}
            isGuest={isGuest}
            hasFixedCourse={Boolean(courseData)}
            courseCatalog={targetResources.courseCatalog}
            selectedCourseSlug={targetResources.selectedCourseSlug}
            onSelectCourseSlug={targetResources.setSelectedCourseSlug}
            activeCourseData={targetResources.activeCourseData}
            units={targetResources.units}
            selectedUnitIdx={targetResources.selectedUnitIdx}
            selectedLessonIdx={targetResources.selectedLessonIdx}
            onSelectTargetLesson={targetResources.selectTargetLesson}
            currentLesson={targetResources.currentLesson}
            loadingCourse={targetResources.loadingCourse}
            loadingLesson={targetResources.loadingLesson}
            resourceSummary={targetResources.resourceSummary}
            tasks={studyData.tasks}
            onAddTask={studyData.addTask}
            onToggleTask={studyData.toggleTask}
            onRemoveTask={studyData.removeTask}
            onClearCompletedTasks={studyData.clearCompletedTasks}
            onOpenGuide={() => setIsOnboardingOpen(true)}
            onShareWhatsApp={handleShareWhatsAppMeet}
          />
        )}

        {mode === 'party' && (
          <PartyView
            key="party"
            sessionTitle={effectiveSessionTitle}
            meetCode={meetCode}
            videoProvider={videoProvider}
            setVideoProvider={handleSwitchVideoProvider}
            activeStageView={activeStageView}
            setActiveStageView={setActiveStageView}
            networkProfile={networkProfile}
            setNetworkProfile={setNetworkProfile}
            inAppJitsiUrl={inAppJitsiUrl}
            copiedLink={copiedLink}
            onCopyLink={handleCopyLink}
            onShareWhatsAppMeet={handleShareWhatsAppMeet}
            onBackToLobby={handleBackToLobby}
            peers={peers}
            messages={messages}
            setMessages={setMessages}
            onSendMessage={broadcastMessage}
            sessionSpeedKbps={sessionSpeedKbps}
            sessionPingMs={sessionPingMs}
            sessionBytes={sessionBytes}
            initialSubject={activeSubject}
            tasks={studyData.tasks}
            onAddTask={studyData.addTask}
            onToggleTask={studyData.toggleTask}
            onRemoveTask={studyData.removeTask}
            hasFixedCourse={Boolean(courseData)}
            courseCatalog={targetResources.courseCatalog}
            selectedCourseSlug={targetResources.selectedCourseSlug}
            onSelectCourseSlug={targetResources.setSelectedCourseSlug}
            activeCourseData={targetResources.activeCourseData}
            units={targetResources.units}
            selectedUnitIdx={targetResources.selectedUnitIdx}
            selectedLessonIdx={targetResources.selectedLessonIdx}
            onSelectTargetLesson={targetResources.selectTargetLesson}
            currentLesson={targetResources.currentLesson}
            lessonData={targetResources.lessonData}
            loadingCourse={targetResources.loadingCourse}
            loadingLesson={targetResources.loadingLesson}
            resourceSummary={targetResources.resourceSummary}
            activeResourceKind={activeResourceKind}
            onChangeActiveResourceKind={setActiveResourceKind}
            onShareTargetSync={handleShareTargetSync}
            incomingTargetSync={incomingTargetSync}
            onFollowTargetSync={handleFollowTargetSync}
            onDismissTargetSync={() => setIncomingTargetSync(null)}
            onAskDeepTutor={() => setIsDeepTutorModalOpen(true)}
          />
        )}
      </AnimatePresence>

      {/* DeepTutor Shortcut Inside StudyParty Target Lesson */}
      {isDeepTutorModalOpen && targetResources.lessonData && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-4xl h-[85vh] bg-slate-900 border border-purple-500/40 rounded-3xl overflow-hidden flex flex-col shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <span className="text-xs sm:text-sm font-black text-purple-300">
                المعلم الذكي DeepTutor • {targetResources.lessonData.lesson_name}
              </span>
              <button
                type="button"
                onClick={() => setIsDeepTutorModalOpen(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                aria-label="إغلاق المعلم الذكي"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <Suspense
                fallback={
                  <div className="h-full flex items-center justify-center text-slate-400 gap-2 text-xs font-bold">
                    <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
                    <span>جاري فتح المعلم الذكي DeepTutor...</span>
                  </div>
                }
              >
                <DeepTutorPlugin
                  courseData={{
                    subject_name: targetResources.lessonData.subject_name,
                    subject_code: targetResources.lessonData.subject_code,
                    unit_name: targetResources.lessonData.unit_name,
                    unit_code: targetResources.lessonData.unit_code,
                    lesson_name: targetResources.lessonData.lesson_name,
                    lesson_code: targetResources.lessonData.lesson_code,
                    content_pages: targetResources.lessonData.content_pages,
                    questions: targetResources.lessonData.questions,
                    flashcards: targetResources.lessonData.flashcards,
                    lesson_html: targetResources.lessonData.lesson_html
                  }}
                  mode="embed"
                  isOpen={true}
                  onClose={() => setIsDeepTutorModalOpen(false)}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {guestLockModal && (
        <GuestLockModal
          isOpen={guestLockModal.isOpen}
          onClose={() => setGuestLockModal(null)}
          title={guestLockModal.title}
          description={guestLockModal.description}
        />
      )}

      <ParentalGateModal
        isOpen={isParentalGateOpen}
        onClose={() => {
          setIsParentalGateOpen(false);
          setPendingGroupAction(null);
        }}
        onVerified={() => {
          setIsParentalGateOpen(false);
          const pending = pendingGroupAction;
          setPendingGroupAction(null);
          pending?.();
        }}
        featureLabel="غرف المذاكرة الصوتية والمرئية"
      />

      <AnimatePresence>
        {isOnboardingOpen && !isParentalGateOpen && !guestLockModal?.isOpen && (
          <StudyPartyOnboarding
            isOpen={isOnboardingOpen && !isParentalGateOpen && !guestLockModal?.isOpen}
            onClose={() => setIsOnboardingOpen(false)}
            onStartSolo={() => handleStartMeet('solo')}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
