import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { 
  Users, 
  Tv, 
  Flame, 
  MessageSquare, 
  Play, 
  Pause, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  Send, 
  Sparkles, 
  Trophy, 
  UserPlus, 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  Share2, 
  Award, 
  ChevronLeft, 
  Lock,
  Gamepad2,
  Sword,
  Clock,
  Music,
  CheckCircle2,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import confetti from 'canvas-confetti';

interface Message {
  id: string;
  sender: string;
  senderName: string;
  avatar?: string;
  text: string;
  time: string;
}

interface Peer {
  id: string;
  name: string;
  avatar?: string;
  status: 'active' | 'away' | 'focus';
  isMuted: boolean;
  isVideoOn: boolean;
  score: number;
}

interface BattleQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

export const StudyParty: React.FC = () => {
  const { user, profile } = useAuth();
  
  // High-level navigation: 'lobby' | 'party' | 'battle'
  const [mode, setMode] = useState<'lobby' | 'party' | 'battle'>('lobby');
  
  // Timer State
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<'focus' | 'break'>('focus');
  
  // Music State
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [musicTrack, setMusicTrack] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Background Lo-Fi Tracks
  const tracks = [
    { title: 'Chill Study Beats (Lo-Fi)', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
    { title: 'Synthwave Focus Drive', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
    { title: 'Calm Rainfall Piano', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3' }
  ];

  // Party State
  const [peers, setPeers] = useState<Peer[]>([
    { id: '1', name: 'أحمد صالح', avatar: '', status: 'active', isMuted: false, isVideoOn: true, score: 320 },
    { id: '2', name: 'سارة محمد', avatar: '', status: 'focus', isMuted: true, isVideoOn: false, score: 450 },
    { id: '3', name: 'خالد عبد الله', avatar: '', status: 'active', isMuted: false, isVideoOn: true, score: 280 }
  ]);
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', sender: '1', senderName: 'أحمد صالح', text: 'السلام عليكم، مستعدين للمذاكرة؟', time: '12:05 م' },
    { id: '2', sender: '2', senderName: 'سارة محمد', text: 'وعليكم السلام، نعم سنراجع درس الكيمياء العضوية اليوم.', time: '12:06 م' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [myMic, setMyMic] = useState(true);
  const [myVideo, setMyVideo] = useState(true);

  // Peer Challenge / Battle State
  const [selectedOpponent, setSelectedOpponent] = useState<Peer | null>(null);
  const [battleSubject, setBattleSubject] = useState<'chemistry' | 'physics' | 'math'>('chemistry');
  const [battleQuestionIdx, setBattleQuestionIdx] = useState(0);
  const [battleTimer, setBattleTimer] = useState(15);
  const [myScore, setMyScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [mySelectedAns, setMySelectedAns] = useState<number | null>(null);
  const [opponentSelectedAns, setOpponentSelectedAns] = useState<number | null>(null);
  const [battleStatus, setBattleStatus] = useState<'countdown' | 'playing' | 'result'>('countdown');
  const [battleCountdown, setBattleCountdown] = useState(3);

  // Battle Questions Mock Database
  const questionsDB: Record<'chemistry' | 'physics' | 'math', BattleQuestion[]> = {
    chemistry: [
      {
        question: 'ما هو العنصر الكيميائي الأكثر وفرة في الكون؟',
        options: ['الأكسجين', 'الهيدروجين', 'النيتروجين', 'الهيليوم'],
        correctIndex: 1
      },
      {
        question: 'ما هي صيغة غاز الميثان؟',
        options: ['CH4', 'C2H6', 'CO2', 'H2O'],
        correctIndex: 0
      },
      {
        question: 'الرابطة في جزيء كلوريد الصوديوم (NaCl) هي رابطة:',
        options: ['تساهمية', 'تساهمية قطبية', 'أيونية', 'فلزية'],
        correctIndex: 2
      }
    ],
    physics: [
      {
        question: 'ما هو ثابت الجاذبية الأرضية التقريبي؟',
        options: ['9.8 م/ث²', '8.9 م/ث²', '10.5 م/ث²', '7.2 م/ث²'],
        correctIndex: 0
      },
      {
        question: 'ما هو الجهاز المستخدم لقياس التيار الكهربائي؟',
        options: ['الفولتميتر', 'الأميتر', 'الأومتر', 'الترمومتر'],
        correctIndex: 1
      },
      {
        question: 'سرعة الضوء في الفراغ تساوي تقريباً:',
        options: ['300,000 كم/ث', '150,000 كم/ث', '500,000 كم/ث', '1,000,000 كم/ث'],
        correctIndex: 0
      }
    ],
    math: [
      {
        question: 'ما هي قيمة جذر (144)؟',
        options: ['11', '12', '13', '14'],
        correctIndex: 1
      },
      {
        question: 'ما هو حل المعادلة 3x + 5 = 20؟',
        options: ['x = 3', 'x = 4', 'x = 5', 'x = 6'],
        correctIndex: 2
      },
      {
        question: 'مجموع زوايا المثلث الداخية يساوي:',
        options: ['90 درجة', '180 درجة', '270 درجة', '360 درجة'],
        correctIndex: 1
      }
    ]
  };

  // Pomodoro Timer Logic
  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        if (timerSeconds > 0) {
          setTimerSeconds(timerSeconds - 1);
        } else if (timerSeconds === 0) {
          if (timerMinutes > 0) {
            setTimerMinutes(timerMinutes - 1);
            setTimerSeconds(59);
          } else {
            // Timer finished
            setIsTimerRunning(false);
            if (timerMode === 'focus') {
              alert('🎉 انتهت جلسة التركيز! خذ استراحة قصيرة.');
              setTimerMode('break');
              setTimerMinutes(5);
            } else {
              alert('💪 انتهت الاستراحة! لنعد للتركيز والدراسة.');
              setTimerMode('focus');
              setTimerMinutes(25);
            }
          }
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerSeconds, timerMinutes, timerMode]);

  // Audio Music Logic
  useEffect(() => {
    if (isMusicPlaying) {
      if (!audioRef.current) {
        audioRef.current = new Audio(tracks[musicTrack].url);
        audioRef.current.loop = true;
      } else {
        audioRef.current.src = tracks[musicTrack].url;
      }
      audioRef.current.play().catch(e => console.log('Audio playback prevented by browser settings', e));
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [isMusicPlaying, musicTrack]);

  // Battle Countdown and Live Timer Logic
  useEffect(() => {
    let timer: any = null;
    if (mode === 'battle') {
      if (battleStatus === 'countdown') {
        if (battleCountdown > 0) {
          timer = setTimeout(() => setBattleCountdown(battleCountdown - 1), 1000);
        } else {
          setBattleStatus('playing');
          setBattleTimer(15);
        }
      } else if (battleStatus === 'playing') {
        if (battleTimer > 0 && mySelectedAns === null) {
          timer = setTimeout(() => {
            setBattleTimer(battleTimer - 1);
            // Opponent simulated choice at random times
            if (battleTimer === 10 && opponentSelectedAns === null) {
              const currentQ = questionsDB[battleSubject][battleQuestionIdx];
              const randomChoice = Math.random() > 0.3 ? currentQ.correctIndex : Math.floor(Math.random() * 4);
              setOpponentSelectedAns(randomChoice);
            }
          }, 1000);
        } else if (battleTimer === 0 || mySelectedAns !== null) {
          // Resolve round
          timer = setTimeout(() => {
            const currentQ = questionsDB[battleSubject][battleQuestionIdx];
            // Check Answers
            let scoreAddMy = 0;
            let scoreAddOpp = 0;
            if (mySelectedAns === currentQ.correctIndex) {
              scoreAddMy = 100 + battleTimer * 5; // Fast response bonus
              setMyScore(prev => prev + scoreAddMy);
            }
            if (opponentSelectedAns === currentQ.correctIndex) {
              scoreAddOpp = 100 + 7 * 5;
              setOpponentScore(prev => prev + scoreAddOpp);
            }

            // Move to next or finish
            if (battleQuestionIdx < questionsDB[battleSubject].length - 1) {
              setBattleQuestionIdx(battleQuestionIdx + 1);
              setMySelectedAns(null);
              setOpponentSelectedAns(null);
              setBattleTimer(15);
            } else {
              setBattleStatus('result');
              // Celebrate if my score is higher
              if (myScore + scoreAddMy > opponentScore + scoreAddOpp) {
                confetti({ particleCount: 150, spread: 80 });
              }
            }
          }, 2000);
        }
      }
    }
    return () => clearTimeout(timer);
  }, [mode, battleStatus, battleCountdown, battleTimer, mySelectedAns, opponentSelectedAns, battleQuestionIdx]);

  // Handle send chat message
  const handleSendMessage = () => {
    if (!chatInput.trim()) return;
    const newMsg: Message = {
      id: Date.now().toString(),
      sender: 'me',
      senderName: profile?.full_name || 'أنت',
      text: chatInput.trim(),
      time: new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
    };
    setMessages(prev => [...prev, newMsg]);
    setChatInput('');

    // Simulate a response from peer after 2 seconds
    setTimeout(() => {
      const peer = peers[Math.floor(Math.random() * peers.length)];
      const response: Message = {
        id: Date.now().toString(),
        sender: peer.id,
        senderName: peer.name,
        text: 'رائع جداً! استمروا في التركيز والعمل الجاد 🚀',
        time: new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, response]);
    }, 2500);
  };

  const startBattle = (opponent: Peer, subject: 'chemistry' | 'physics' | 'math') => {
    setSelectedOpponent(opponent);
    setBattleSubject(subject);
    setBattleQuestionIdx(0);
    setMyScore(0);
    setOpponentScore(0);
    setMySelectedAns(null);
    setOpponentSelectedAns(null);
    setBattleCountdown(3);
    setBattleStatus('countdown');
    setMode('battle');
  };

  return (
    <div className="bg-slate-900 text-white min-h-[85vh] rounded-[2.5rem] p-6 lg:p-10 border border-slate-800 shadow-3xl overflow-hidden font-sans relative">
      <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

      {mode === 'lobby' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 relative z-10 text-right">
          {/* Header */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div>
              <div className="flex items-center gap-2 flex-row-reverse mb-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                <span className="text-xs font-black uppercase tracking-widest text-indigo-400">نظام المجموعات التفاعلي</span>
              </div>
              <h2 className="text-3xl lg:text-5xl font-black text-white leading-tight">سهرة الدراسة & تحدي الأقران</h2>
              <p className="text-slate-400 mt-2">انضم لغرفة دراسية تفاعلية أو تحدى زملاءك في مسابقة معلومات حية لربح الجوائز والأوسمة!</p>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={() => setMode('party')}
                className="bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white px-8 py-4 rounded-2xl font-black transition-all shadow-xl shadow-indigo-900/40 flex items-center gap-3 flex-row-reverse"
              >
                <Video className="w-5 h-5" />
                <span>بدء جلسة مذاكرة جماعية</span>
              </button>
            </div>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-slate-800/40 backdrop-blur-md p-6 rounded-3xl border border-slate-700/50 flex flex-col justify-between h-40">
              <div className="flex justify-between items-center flex-row-reverse">
                <div className="bg-indigo-500/10 p-3 rounded-2xl text-indigo-400"><Users className="w-6 h-6" /></div>
                <span className="text-slate-400 text-sm font-bold">الطلاب المتصلين حالياً</span>
              </div>
              <div className="text-3xl font-black mt-4">12 طالب</div>
            </div>

            <div className="bg-slate-800/40 backdrop-blur-md p-6 rounded-3xl border border-slate-700/50 flex flex-col justify-between h-40">
              <div className="flex justify-between items-center flex-row-reverse">
                <div className="bg-amber-500/10 p-3 rounded-2xl text-amber-400"><Trophy className="w-6 h-6" /></div>
                <span className="text-slate-400 text-sm font-bold">أفضل متسابق في التحدي</span>
              </div>
              <div className="text-3xl font-black mt-4">سارة محمد (450 xp)</div>
            </div>

            <div className="bg-slate-800/40 backdrop-blur-md p-6 rounded-3xl border border-slate-700/50 flex flex-col justify-between h-40">
              <div className="flex justify-between items-center flex-row-reverse">
                <div className="bg-rose-500/10 p-3 rounded-2xl text-rose-400"><Flame className="w-6 h-6" /></div>
                <span className="text-slate-400 text-sm font-bold">ساعات التركيز المنجزة</span>
              </div>
              <div className="text-3xl font-black mt-4">18 ساعة</div>
            </div>
          </div>

          {/* Peers / Friends List & Live Challenges */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-slate-800/20 backdrop-blur-md p-6 rounded-3xl border border-slate-800 space-y-6">
              <h3 className="text-xl font-black flex items-center gap-2 flex-row-reverse">
                <Gamepad2 className="w-5 h-5 text-sky-400" />
                <span>تحديات الأقران النشطة</span>
              </h3>
              
              <div className="space-y-4">
                {peers.map(peer => (
                  <div key={peer.id} className="p-4 bg-slate-800/40 rounded-2xl border border-slate-700/40 flex flex-col sm:flex-row items-center justify-between gap-4 flex-row-reverse text-right">
                    <div className="flex items-center gap-4 flex-row-reverse">
                      <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center border-2 border-indigo-500 font-bold text-indigo-400 text-lg">
                        {peer.name[0]}
                      </div>
                      <div>
                        <h4 className="font-bold text-white flex items-center gap-2 flex-row-reverse">
                          {peer.name}
                          <span className={cn(
                            "w-2.5 h-2.5 rounded-full",
                            peer.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'
                          )} />
                        </h4>
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 flex-row-reverse">
                          <Award className="w-3.5 h-3.5 text-amber-500" />
                          <span>إجمالي النقاط: {peer.score} XP</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button 
                        onClick={() => startBattle(peer, 'chemistry')}
                        className="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 flex-row-reverse"
                      >
                        <Sword className="w-4 h-4 text-indigo-400" />
                        <span>تحدي كيمياء</span>
                      </button>
                      <button 
                        onClick={() => startBattle(peer, 'physics')}
                        className="bg-sky-600/20 hover:bg-sky-600/40 text-sky-300 border border-sky-500/30 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 flex-row-reverse"
                      >
                        <Sword className="w-4 h-4 text-sky-400" />
                        <span>تحدي فيزياء</span>
                      </button>
                      <button 
                        onClick={() => startBattle(peer, 'math')}
                        className="bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 flex-row-reverse"
                      >
                        <Sword className="w-4 h-4 text-emerald-400" />
                        <span>تحدي رياضيات</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-800/20 backdrop-blur-md p-6 rounded-3xl border border-slate-800 space-y-6">
              <h3 className="text-xl font-black flex items-center gap-2 flex-row-reverse">
                <Clock className="w-5 h-5 text-indigo-400" />
                <span>لوحة الشرف اليومية</span>
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 flex-row-reverse">
                  <div className="flex items-center gap-3 flex-row-reverse">
                    <span className="font-black text-amber-400 text-lg">#1</span>
                    <div className="w-10 h-10 bg-amber-400/20 rounded-full flex items-center justify-center font-bold text-amber-400">س</div>
                    <span className="font-bold text-sm">سارة محمد</span>
                  </div>
                  <span className="text-xs bg-amber-400/20 text-amber-300 font-bold px-3 py-1 rounded-full">450 XP</span>
                </div>

                <div className="flex items-center justify-between p-3 bg-slate-800/40 rounded-2xl border border-slate-700/30 flex-row-reverse">
                  <div className="flex items-center gap-3 flex-row-reverse">
                    <span className="font-black text-slate-400 text-lg">#2</span>
                    <div className="w-10 h-10 bg-slate-400/20 rounded-full flex items-center justify-center font-bold text-slate-400">أ</div>
                    <span className="font-bold text-sm">أحمد صالح</span>
                  </div>
                  <span className="text-xs bg-slate-700 text-slate-300 font-bold px-3 py-1 rounded-full">320 XP</span>
                </div>

                <div className="flex items-center justify-between p-3 bg-slate-800/40 rounded-2xl border border-slate-700/30 flex-row-reverse">
                  <div className="flex items-center gap-3 flex-row-reverse">
                    <span className="font-black text-amber-700 text-lg">#3</span>
                    <div className="w-10 h-10 bg-amber-700/20 rounded-full flex items-center justify-center font-bold text-amber-600">خ</div>
                    <span className="font-bold text-sm">خالد عبد الله</span>
                  </div>
                  <span className="text-xs bg-slate-700 text-slate-300 font-bold px-3 py-1 rounded-full">280 XP</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {mode === 'party' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 relative z-10 text-right flex flex-col h-[75vh]">
          {/* Header */}
          <div className="flex justify-between items-center border-b border-slate-800 pb-4 flex-row-reverse">
            <div className="flex items-center gap-3 flex-row-reverse">
              <button 
                onClick={() => setMode('lobby')} 
                className="p-2 hover:bg-slate-800 rounded-xl transition-all"
              >
                <ChevronLeft className="w-6 h-6 rotate-180" />
              </button>
              <div>
                <h3 className="text-2xl font-black text-white">غرفة المذاكرة الجماعية #104</h3>
                <p className="text-xs text-slate-400 mt-1">تشارك بالدراسة والصوت والصورة مع زملائك مع مؤقت التركيز.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-xs text-slate-400 font-bold">بث مباشر نشط</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1 min-h-0">
            {/* Live Camera Grid */}
            <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto pr-2">
              {/* My Camera */}
              <div className="bg-slate-800 rounded-3xl overflow-hidden border border-slate-700 relative aspect-video flex items-center justify-center">
                {myVideo ? (
                  <div className="absolute inset-0 bg-slate-950 flex items-center justify-center">
                    <Video className="w-12 h-12 text-indigo-500 animate-pulse" />
                    <span className="absolute bottom-4 right-4 bg-black/60 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 flex-row-reverse">
                      <span>أنت (المضيف)</span>
                      {!myMic && <MicOff className="w-3.5 h-3.5 text-red-500" />}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-20 h-20 bg-indigo-600/20 rounded-full flex items-center justify-center border border-indigo-500/50 text-indigo-400 font-black text-2xl">
                      {profile?.full_name?.[0] || 'أ'}
                    </div>
                    <span className="text-xs text-slate-400">الكاميرا مغلقة</span>
                  </div>
                )}
              </div>

              {/* Peers */}
              {peers.map(peer => (
                <div key={peer.id} className="bg-slate-800 rounded-3xl overflow-hidden border border-slate-700 relative aspect-video flex items-center justify-center">
                  {peer.isVideoOn ? (
                    <div className="absolute inset-0 bg-slate-950 flex items-center justify-center">
                      <Video className="w-12 h-12 text-slate-600" />
                      <span className="absolute bottom-4 right-4 bg-black/60 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 flex-row-reverse">
                        <span>{peer.name}</span>
                        {peer.isMuted && <MicOff className="w-3.5 h-3.5 text-red-500" />}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-20 h-20 bg-slate-700/50 rounded-full flex items-center justify-center border border-slate-600/50 text-slate-400 font-black text-2xl">
                        {peer.name[0]}
                      </div>
                      <span className="text-xs text-slate-500">{peer.name} (الكاميرا مغلقة)</span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Sidebar Tools & Chat */}
            <div className="lg:col-span-1 flex flex-col gap-4 min-h-0">
              {/* Pomodoro Timer */}
              <div className="bg-slate-800/40 p-4 rounded-3xl border border-slate-700/50 flex flex-col items-center gap-3">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">مؤقت البومودورو التركيز</span>
                <div className="text-3xl font-black tracking-widest text-white">
                  {String(timerMinutes).padStart(2, '0')}:{String(timerSeconds).padStart(2, '0')}
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setIsTimerRunning(!isTimerRunning)}
                    className="p-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all"
                  >
                    {isTimerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  </button>
                  <button 
                    onClick={() => { setIsTimerRunning(false); setTimerMinutes(25); setTimerSeconds(0); }}
                    className="p-2 bg-slate-700 hover:bg-slate-600 rounded-xl transition-all"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Lo-Fi Background Music */}
              <div className="bg-slate-800/40 p-4 rounded-3xl border border-slate-700/50 flex flex-col gap-2">
                <span className="text-xs font-bold text-sky-400 uppercase tracking-widest flex items-center gap-2 justify-center">
                  <Music className="w-4 h-4" />
                  <span>موسيقى كلاسيكية للتركيز</span>
                </span>
                <div className="text-xs font-bold text-center truncate max-w-full text-slate-300">
                  {tracks[musicTrack].title}
                </div>
                <div className="flex gap-2 justify-center mt-1">
                  <button 
                    onClick={() => setIsMusicPlaying(!isMusicPlaying)}
                    className={cn(
                      "p-2 rounded-xl transition-all text-xs font-bold flex items-center gap-2",
                      isMusicPlaying ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'
                    )}
                  >
                    {isMusicPlaying ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    <span>{isMusicPlaying ? 'تشغيل' : 'كتم'}</span>
                  </button>
                  <button 
                    onClick={() => setMusicTrack((musicTrack + 1) % tracks.length)}
                    className="p-2 bg-slate-700 hover:bg-slate-600 rounded-xl transition-all text-xs font-bold"
                  >
                    تبديل
                  </button>
                </div>
              </div>

              {/* Chat Window */}
              <div className="flex-1 bg-slate-950 rounded-3xl border border-slate-800 p-4 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-right">
                  {messages.map(msg => (
                    <div key={msg.id} className={cn(
                      "flex flex-col max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed",
                      msg.sender === 'me' ? 'bg-indigo-600 text-white mr-auto' : 'bg-slate-800 text-slate-200 ml-auto'
                    )}>
                      <span className="font-black text-[10px] opacity-75 mb-1">{msg.senderName}</span>
                      <p>{msg.text}</p>
                      <span className="text-[8px] opacity-50 mt-1 self-end">{msg.time}</span>
                    </div>
                  ))}
                </div>
                
                <div className="flex gap-2 mt-4 pt-3 border-t border-slate-800">
                  <input 
                    type="text" 
                    placeholder="اكتب رسالة للغرفة..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button 
                    onClick={handleSendMessage}
                    className="p-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Lower Control Bar */}
          <div className="bg-slate-850 p-4 rounded-3xl border border-slate-700 flex justify-between items-center flex-row-reverse">
            <div className="flex gap-2">
              <button 
                onClick={() => setMyMic(!myMic)}
                className={cn(
                  "p-3 rounded-2xl transition-all shadow-md flex items-center gap-2 font-bold text-xs",
                  myMic ? 'bg-indigo-600 text-white' : 'bg-rose-600 text-white'
                )}
              >
                {myMic ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
                <span>{myMic ? 'كتم الميكروفون' : 'تشغيل الميكروفون'}</span>
              </button>
              <button 
                onClick={() => setMyVideo(!myVideo)}
                className={cn(
                  "p-3 rounded-2xl transition-all shadow-md flex items-center gap-2 font-bold text-xs",
                  myVideo ? 'bg-indigo-600 text-white' : 'bg-rose-600 text-white'
                )}
              >
                {myVideo ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
                <span>{myVideo ? 'إغلاق الكاميرا' : 'تشغيل الكاميرا'}</span>
              </button>
            </div>
            
            <button 
              onClick={() => setMode('lobby')}
              className="bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white px-6 py-3 rounded-2xl font-bold transition-all border border-rose-500/30 text-xs"
            >
              مغادرة الغرفة
            </button>
          </div>
        </motion.div>
      )}

      {mode === 'battle' && selectedOpponent && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 relative z-10 text-right flex flex-col h-[75vh]">
          {/* Header */}
          <div className="flex justify-between items-center border-b border-slate-800 pb-4 flex-row-reverse">
            <div className="flex items-center gap-3 flex-row-reverse">
              <h3 className="text-2xl font-black text-white flex items-center gap-2">
                <Sword className="w-6 h-6 text-indigo-400" />
                <span>مسابقة التحدي الحي</span>
              </h3>
            </div>
            <div className="text-xs text-slate-400 font-bold bg-slate-800 px-3 py-1.5 rounded-full uppercase tracking-widest">
              موضوع المسابقة: {battleSubject === 'chemistry' ? 'كيمياء' : battleSubject === 'physics' ? 'فيزياء' : 'رياضيات'}
            </div>
          </div>

          {battleStatus === 'countdown' && (
            <div className="flex-1 flex flex-col items-center justify-center gap-6">
              <motion.div 
                key={battleCountdown} 
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 1.5, opacity: 0 }}
                className="text-8xl font-black text-indigo-400"
              >
                {battleCountdown}
              </motion.div>
              <h3 className="text-2xl font-bold text-slate-300">يتم إعداد حلبة التحدي والمواجهة...</h3>
            </div>
          )}

          {battleStatus === 'playing' && (
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-8">
              {/* Question Area */}
              <div className="lg:col-span-3 flex flex-col gap-6">
                <div className="bg-slate-800 p-6 rounded-3xl border border-slate-700/80 space-y-4">
                  <div className="flex justify-between items-center flex-row-reverse">
                    <span className="text-xs text-slate-400 font-bold">السؤال {battleQuestionIdx + 1} من {questionsDB[battleSubject].length}</span>
                    <span className="bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full">المتبقي: {battleTimer} ثانية</span>
                  </div>
                  <h3 className="text-xl lg:text-2xl font-bold text-white leading-relaxed text-right">
                    {questionsDB[battleSubject][battleQuestionIdx].question}
                  </h3>
                </div>

                {/* Options Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {questionsDB[battleSubject][battleQuestionIdx].options.map((option, idx) => {
                    const isSelectedByMe = mySelectedAns === idx;
                    const isCorrect = questionsDB[battleSubject][battleQuestionIdx].correctIndex === idx;
                    const showFeedback = mySelectedAns !== null;
                    
                    return (
                      <button
                        key={idx}
                        disabled={mySelectedAns !== null}
                        onClick={() => setMySelectedAns(idx)}
                        className={cn(
                          "p-5 rounded-2xl border text-right font-bold transition-all flex items-center justify-between gap-4 flex-row-reverse",
                          showFeedback 
                            ? isCorrect 
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                              : isSelectedByMe 
                                ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                                : 'bg-slate-800 border-slate-700 text-slate-400'
                            : 'bg-slate-800 hover:bg-slate-750 border-slate-700 hover:border-slate-500 text-white'
                        )}
                      >
                        <span>{option}</span>
                        {showFeedback && isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                        {showFeedback && isSelectedByMe && !isCorrect && <XCircle className="w-5 h-5 text-rose-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Contestants Panel */}
              <div className="lg:col-span-1 flex flex-col gap-6 bg-slate-800/40 p-6 rounded-3xl border border-slate-800 justify-around">
                {/* My Stats */}
                <div className="text-center space-y-2">
                  <div className="w-16 h-16 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto border-2 border-indigo-500 font-bold text-indigo-400 text-xl">
                    أ
                  </div>
                  <h4 className="font-bold text-white">أنت</h4>
                  <div className="text-2xl font-black text-indigo-400">{myScore} XP</div>
                  {mySelectedAns !== null && (
                    <span className="text-xs bg-emerald-500/20 text-emerald-400 font-bold px-2 py-0.5 rounded-full">
                      تم اختيار الإجابة
                    </span>
                  )}
                </div>

                <div className="text-center font-black text-slate-500">VS</div>

                {/* Opponent Stats */}
                <div className="text-center space-y-2">
                  <div className="w-16 h-16 bg-rose-500/20 rounded-full flex items-center justify-center mx-auto border-2 border-rose-500 font-bold text-rose-400 text-xl">
                    {selectedOpponent.name[0]}
                  </div>
                  <h4 className="font-bold text-white">{selectedOpponent.name}</h4>
                  <div className="text-2xl font-black text-rose-400">{opponentScore} XP</div>
                  {opponentSelectedAns !== null && (
                    <span className="text-xs bg-emerald-500/20 text-emerald-400 font-bold px-2 py-0.5 rounded-full">
                      تم اختيار الإجابة
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {battleStatus === 'result' && (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-6">
              <Award className={cn(
                "w-24 h-24",
                myScore > opponentScore ? 'text-amber-400' : 'text-slate-400'
              )} />
              
              <h2 className="text-3xl lg:text-5xl font-black">
                {myScore > opponentScore ? '👑 تهانينا! لقد انتصرت بالتحدي' : '🤝 مواجهة رائعة! لقد تعادلت أو كسبت تجربة جديدة'}
              </h2>
              
              <p className="text-slate-400 max-w-md">
                لقد حصلت على {myScore} نقطة خبرة XP إضافية في رصيدك لتتصدر لوحة الشرف!
              </p>

              <div className="flex gap-6 mt-4">
                <div className="bg-slate-800 p-4 rounded-2xl border border-slate-700 min-w-[120px]">
                  <span className="text-xs text-slate-400 font-bold">نقاطك</span>
                  <div className="text-2xl font-black text-indigo-400">{myScore} XP</div>
                </div>
                <div className="bg-slate-800 p-4 rounded-2xl border border-slate-700 min-w-[120px]">
                  <span className="text-xs text-slate-400 font-bold">المنافس</span>
                  <div className="text-2xl font-black text-rose-400">{opponentScore} XP</div>
                </div>
              </div>

              <button 
                onClick={() => setMode('lobby')}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3 rounded-2xl font-bold transition-all shadow-lg"
              >
                العودة للرئيسية
              </button>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};
