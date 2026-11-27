import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { 
  StudyPartyProps, 
  VideoProvider, 
  NetworkProfile, 
  StudyPartyMode, 
  Peer, 
  Message, 
  SubjectType 
} from './types';
import { DEFAULT_PEERS, DEFAULT_MESSAGES } from './constants';
import { LobbyView } from './components/LobbyView';
import { PartyView } from './components/PartyView';
import { BattleQuizView } from './components/BattleQuizView';
import { AnimatePresence } from 'motion/react';
import { GuestLockModal } from '../../components/Subscription/GuestLockModal';
import { resolveApiUrl } from '../../lib/apiOrigin';
import { ParentalGateModal, isMinorGradeProfile, isParentalGatePassed } from '../../components/Privacy/ParentalGateModal';

export const StudyParty: React.FC<StudyPartyProps> = ({
  initialSubject,
  initialTitle,
  initialMode = 'lobby',
  onClose,
  isModal = false
}) => {
  const { profile, isGuest } = useAuth();
  const [guestLockModal, setGuestLockModal] = useState<{ isOpen: boolean; title?: string; description?: string } | null>(null);
  const [isParentalGateOpen, setIsParentalGateOpen] = useState(
    () => isMinorGradeProfile(profile?.grade) && !isParentalGatePassed()
  );
  
  // High-level navigation: 'lobby' | 'party' | 'battle'
  const [mode, setMode] = useState<StudyPartyMode>(initialMode);
  
  // Video Meeting State
  const [videoProvider, setVideoProvider] = useState<VideoProvider>('in_app');
  const [meetUri, setMeetUri] = useState<string>('https://meet.google.com/yem-study-lms');
  const [meetCode, setMeetCode] = useState<string>('yem-study-lms');
  const [isCreatingMeet, setIsCreatingMeet] = useState<boolean>(false);
  const [customMeetInput, setCustomMeetInput] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [networkProfile, setNetworkProfile] = useState<NetworkProfile>('3g_saver'); // Default 3G low-data mode

  // Native Low-Bandwidth Voice State Simulation
  const [sessionBytes, setSessionBytes] = useState<number>(450000); // 450 KB initial seed
  const [sessionPingMs, setSessionPingMs] = useState<number>(85); // 85ms typical Yemen ping
  const [sessionSpeedKbps, setSessionSpeedKbps] = useState<number>(1.8); // 1.8 KB/s in voice mode

  // Party State
  const [peers] = useState<Peer[]>(DEFAULT_PEERS);
  const [messages, setMessages] = useState<Message[]>(DEFAULT_MESSAGES);

  // Peer Challenge / Battle State
  const [selectedOpponent, setSelectedOpponent] = useState<Peer | null>(null);
  const [battleSubject, setBattleSubject] = useState<SubjectType>(initialSubject || 'chemistry');

  // Google Meet API Trigger
  const handleStartMeet = async (provider: VideoProvider = 'in_app') => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'بدء جلسات المذاكرة متاح للطلاب المسجلين',
        description: 'سجّل حسابك المجاني في ثوانٍ لبدء غرف مذاكرة تفاعلية بالصوت والفيديو، ومراجعة الدروس مع زملائك!'
      });
      return;
    }
    setIsCreatingMeet(true);
    setVideoProvider(provider);
    try {
      const res = await fetch(resolveApiUrl('/api/meet/create-space'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: initialTitle || 'سهرة المذاكرة الجماعية',
          subject: initialSubject || 'المنهج اليمني',
          hostName: profile?.full_name || 'طالب متميز'
        })
      });

      const data = await res.json();
      if (data.success && data.meetingUri) {
        setMeetUri(data.meetingUri);
        setMeetCode(data.meetingCode || 'yem-study-lms');
      } else {
        const fallbackCode = `yem-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 5)}`;
        setMeetUri(`https://meet.google.com/${fallbackCode}`);
        setMeetCode(fallbackCode);
      }
      setMode('party');
    } catch (e) {
      console.error('Error starting meeting session:', e);
      const fallbackCode = `yem-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 5)}`;
      setMeetUri(`https://meet.google.com/${fallbackCode}`);
      setMeetCode(fallbackCode);
      setMode('party');
    } finally {
      setIsCreatingMeet(false);
    }
  };

  const handleJoinCustomMeet = (input: string) => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'الانضمام للجلسات متاح للطلاب المسجلين',
        description: 'سجّل حسابك المجاني في ثوانٍ للانضمام إلى جلسات المذاكرة الجماعية ومنافسة زملائك!'
      });
      return;
    }
    const clean = input.trim();
    if (!clean) return;
    let code = clean;
    if (clean.includes('meet.google.com/')) {
      code = clean.split('meet.google.com/')[1].split('?')[0].trim();
      setVideoProvider('google_meet');
    } else {
      setVideoProvider('in_app');
    }
    const uri = clean.startsWith('http') ? clean : `https://meet.google.com/${code}`;
    setMeetUri(uri);
    setMeetCode(code);
    setMode('party');
  };

  const handleCopyLink = () => {
    const linkToCopy = videoProvider === 'in_app' 
      ? `https://meet.jit.si/LMS_Yemen_${meetCode.replace(/[^a-zA-Z0-9]/g, '')}` 
      : meetUri;
    navigator.clipboard.writeText(linkToCopy);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShareWhatsAppMeet = () => {
    const activeLink = videoProvider === 'in_app'
      ? `https://meet.jit.si/LMS_Yemen_${meetCode.replace(/[^a-zA-Z0-9]/g, '')}`
      : meetUri;

    const message = 
`📚 *دعوة لسهرة المذاكرة التفاعلية بالصوت والفيديو* 🇾🇪\n` +
`يدعوك زميلك: *${profile?.full_name || 'طالب متميز'}* للانضمام إلى جلسة مراجعة وتركيز مباشرة!\n` +
`-----------------------------------------\n` +
`🔗 *رابط الانضمام للجلسة:*\n${activeLink}\n` +
`كود الغرفة: *${meetCode}*\n` +
`نوع الغرفة: *${videoProvider === 'in_app' ? 'فيديو مدمج فوري (In-App Live)' : 'Google Meet'}*\n` +
`-----------------------------------------\n` +
`✨ منصة LMS Yemen - معملك وأستاذك الخصوصي في بيتك`;

    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  // Adaptive in-app WebRTC URL optimized for Yemen weak networks, cellular 2G/3G and limited data packages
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
      // 🚀 Audio-Only Mode: 0 video, audio-first, silent channel suspend. Saves ~92% data (~8-12 MB/hour)
      configParams.push(
        'config.startAudioOnly=true',
        'config.startWithVideoMuted=true',
        'config.resolution=180',
        'config.constraints.video.height.ideal=0',
        'config.constraints.video.max=0',
        'config.channelLastN=0'
      );
    } else if (networkProfile === '3g_saver') {
      // ⚡ 180p Low-Res Video Mode: 80% data savings (~25-35 MB/hour), limits active video to 3 speakers
      configParams.push(
        'config.resolution=180',
        'config.constraints.video.height.ideal=180',
        'config.constraints.video.max=240',
        'config.channelLastN=3'
      );
    } else {
      // 📶 Standard 360p Adaptive Video: For Wi-Fi / fast connections (~120-180 MB/hour)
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

  // Bandwidth Usage Simulator & Network Health Monitor (Yemen Low-Speed Optimization)
  useEffect(() => {
    let interval: any = null;
    if (mode === 'party') {
      interval = setInterval(() => {
        let bytesPerSec = 1800; // ~1.8 KB/s in native_voice
        if (videoProvider === 'in_app') {
          if (networkProfile === '2g_voice') bytesPerSec = 2500;
          else if (networkProfile === '3g_saver') bytesPerSec = 8500;
          else bytesPerSec = 42000;
        } else if (videoProvider === 'google_meet') {
          bytesPerSec = 15000;
        }
        
        setSessionBytes(prev => prev + bytesPerSec);
        setSessionSpeedKbps(Number((bytesPerSec / 1024).toFixed(1)));
        setSessionPingMs(75 + Math.floor(Math.random() * 25));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [mode, videoProvider, networkProfile]);

  const startBattle = (opponent: Peer, subject: SubjectType) => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'تحديات الطلاب المباشرة متاحة للطلاب المسجلين',
        description: 'سجّل حسابك المجاني في ثوانٍ لمنافسة أصدقائك في تحديات الأسئلة السريعة واعتلاء لوحة الصدارة!'
      });
      return;
    }
    setSelectedOpponent(opponent);
    setBattleSubject(subject);
    setMode('battle');
  };

  return (
    <div className="bg-slate-950 text-white min-h-[85vh] rounded-[2.5rem] p-4 sm:p-6 lg:p-8 border border-slate-800 shadow-3xl overflow-hidden font-sans relative bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px]" dir="rtl">
      <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Guest Observe Mode Banner */}
      {isGuest && (
        <div className="mb-6 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs relative z-10">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0 text-base">👁️</span>
            <div>
              <span className="font-black text-emerald-300">وضع المشاهدة (الزائر): </span>
              <span className="text-slate-300">يمكنك استعراض غرف المذاكرة والزملاء المتصلين. لبدء جلسة أو خوض التحديات، سجّل حسابك مجاناً!</span>
            </div>
          </div>
          <button
            onClick={() => setGuestLockModal({
              isOpen: true,
              title: 'جلسات المذاكرة والتحدي متاحة للطلاب المسجلين',
              description: 'سجّل حسابك المجاني في ثوانٍ لتأسيس غرف المذاكرة الصوتية ومنافسة زملائك في التحديات المباشرة!'
            })}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shrink-0 cursor-pointer active:scale-95 transition-all"
          >
            إنشاء حساب مجاني 🚀
          </button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {/* ── LOBBY MODE ── */}
        {mode === 'lobby' && (
          <LobbyView
            key="lobby"
            initialTitle={initialTitle}
            onClose={onClose}
            isCreatingMeet={isCreatingMeet}
            onStartMeet={handleStartMeet}
            networkProfile={networkProfile}
            setNetworkProfile={setNetworkProfile}
            customMeetInput={customMeetInput}
            setCustomMeetInput={setCustomMeetInput}
            onJoinCustomMeet={handleJoinCustomMeet}
            peers={peers}
            onStartBattle={startBattle}
          />
        )}

        {/* ── LIVE VIDEO PARTY MODE ── */}
        {mode === 'party' && (
          <PartyView
            key="party"
            meetCode={meetCode}
            meetUri={meetUri}
            videoProvider={videoProvider}
            setVideoProvider={setVideoProvider}
            networkProfile={networkProfile}
            setNetworkProfile={setNetworkProfile}
            inAppJitsiUrl={inAppJitsiUrl}
            copiedLink={copiedLink}
            onCopyLink={handleCopyLink}
            onShareWhatsAppMeet={handleShareWhatsAppMeet}
            onBackToLobby={() => setMode('lobby')}
            peers={peers}
            messages={messages}
            setMessages={setMessages}
            sessionSpeedKbps={sessionSpeedKbps}
            sessionPingMs={sessionPingMs}
            sessionBytes={sessionBytes}
            initialSubject={initialSubject}
          />
        )}

        {/* ── BATTLE QUIZ MODE ── */}
        {mode === 'battle' && selectedOpponent && (
          <BattleQuizView
            key="battle"
            selectedOpponent={selectedOpponent}
            battleSubject={battleSubject}
            onBackToLobby={() => setMode('lobby')}
            onRestartBattle={startBattle}
          />
        )}
      </AnimatePresence>

      {/* Guest Lock Modal */}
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
        onClose={() => setIsParentalGateOpen(false)}
        onVerified={() => setIsParentalGateOpen(false)}
        featureLabel="غرف المذاكرة الصوتية والتحديات المباشرة"
      />
    </div>
  );
};
