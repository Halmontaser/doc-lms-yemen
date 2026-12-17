import { useState, useRef, useEffect } from 'react';
import {
  Send, Bot, User, Volume2, VolumeX, Sparkles, Copy, Check,
  Lightbulb, Zap, Award, Brain, Mic, MicOff, Code2, RotateCcw, Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { ChatMessage, CourseLessonContext, TutorPersona, SelectedUnitContext } from './deeptutor-types';
import { DeepTutorClient } from './deeptutor-api-client';
import { DeepTutorMemoryManager } from './deeptutor-memory';
import { copyTextToClipboard } from '../../lib/clipboard';
import { aiClient } from '../../services/aiClient';

interface DeepTutorChatProps {
  courseData?: CourseLessonContext;
  selectedContexts?: SelectedUnitContext[];
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  persona: TutorPersona;
  setPersona: (p: TutorPersona) => void;
  onXPEarned?: (amount: number) => void;
  pendingPrompt?: string | null;
  onPendingPromptHandled?: () => void;
}

export function DeepTutorChat({
  courseData,
  selectedContexts,
  messages,
  setMessages,
  persona,
  setPersona,
  onXPEarned,
  pendingPrompt,
  onPendingPromptHandled,
}: DeepTutorChatProps) {
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showSim, setShowSim] = useState(false);
  const [creditBalance, setCreditBalance] = useState<number | null>(null);
  const [showVoucherBar, setShowVoucherBar] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherMsg, setVoucherMsg] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [historyReady, setHistoryReady] = useState(false);

  // Interactive Physics Simulator Sandbox State (F = m * a)
  const [mass, setMass] = useState(5); // kg
  const [force, setForce] = useState(20); // N
  const acceleration = (force / mass).toFixed(2);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const loadedLessonRef = useRef<string>('');

  const lessonCode = courseData?.lesson_code || 'general';

  // Auto-load MathJax v3 Script
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!(window as any).MathJax) {
      (window as any).MathJax = {
        tex: {
          inlineMath: [['$', '$'], ['\\(', '\\)']],
          displayMath: [['$$', '$$'], ['\\[', '\\]']]
        },
        svg: { fontCache: 'global' }
      };

      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
      script.async = true;
      document.head.appendChild(script);
    }
  }, []);

  // Typeset MathJax equations on message stream updates
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).MathJax && (window as any).MathJax.typesetPromise) {
      (window as any).MathJax.typesetPromise([messagesContainerRef.current]).catch((err: any) => {
        console.warn("MathJax typeset error:", err);
      });
    }
  }, [messages, isTyping, showSim]);

  // Isolate and load chat history per lesson (local cache + cross-device Supabase history)
  useEffect(() => {
    let active = true;
    setHistoryReady(false);
    setConversationId(undefined);
    const savedMessages = DeepTutorMemoryManager.loadSessionChat(lessonCode);
    if (savedMessages && savedMessages.length > 0) {
      setMessages(savedMessages);
      loadedLessonRef.current = lessonCode;
      setHistoryReady(true);
      return;
    }
    setMessages([]);
    aiClient
      .listConversations({
        courseSlug: courseData?.subject_code,
        lessonCode: lessonCode !== 'general' ? lessonCode : undefined,
        limit: 1,
      })
      .then(async (res) => {
        if (!active || !res.ok || !res.data?.conversations?.length) return;
        const latest = res.data.conversations[0];
        const msgsRes = await aiClient.getConversationMessages(latest.id);
        if (!active || !msgsRes.ok || !Array.isArray(msgsRes.data?.messages)) return;
        setConversationId(latest.id);
        setMessages(
          msgsRes.data.messages.map((m) => ({
            id: m.id,
            sender: m.role === 'user' ? 'user' : m.role === 'system' ? 'system' : 'tutor',
            text: m.content,
            citations: Array.isArray(m.citations) ? m.citations : [],
            sourceMode: 'bridge',
            timestamp: m.created_at ? Date.parse(m.created_at) : Date.now(),
          }))
        );
      })
      .catch(() => {})
      .finally(() => {
        if (active) {
          loadedLessonRef.current = lessonCode;
          setHistoryReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, [lessonCode, courseData?.subject_code]);

  // Dispatch external prompts (e.g. from MindMap concept cards) once history hydration settles
  useEffect(() => {
    if (historyReady && pendingPrompt && pendingPrompt.trim() && !isTyping) {
      const q = pendingPrompt.trim();
      onPendingPromptHandled?.();
      handleSend(q);
    }
  }, [historyReady, pendingPrompt, isTyping]);

  // Persist chat history to browser memory only after current lesson hydration finishes
  useEffect(() => {
    if (loadedLessonRef.current === lessonCode && messages.length > 0) {
      DeepTutorMemoryManager.saveSessionChat(lessonCode, messages);
    }
  }, [messages, lessonCode]);

  useEffect(() => {
    aiClient.fetchCredits().then((res) => {
      if (res.ok && typeof res.data?.balance === 'number') setCreditBalance(res.data.balance);
    }).catch(() => {});
    const onOnline = () => { aiClient.syncOfflineHistory().catch(() => {}); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const handleRedeemVoucher = async () => {
    const clean = voucherCode.trim();
    if (!clean) return;
    const res = await aiClient.redeemCreditVoucher(clean);
    if (res.ok && res.data?.ok) {
      setCreditBalance(Number(res.data.balance ?? 0));
      setVoucherCode('');
      setVoucherMsg(`تم شحن ${res.data.credits} نقطة بنجاح ✅`);
      setShowVoucherBar(false);
    } else {
      setVoucherMsg(res.data?.error || 'تعذر تفعيل القسيمة');
    }
  };

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleClearChat = () => {
    if (confirm("هل تريد إفراغ محادثة الجلسة الحالية وبدء محادثة جديدة؟")) {
      setMessages([]);
      setConversationId(undefined);
      DeepTutorMemoryManager.saveSessionChat(lessonCode, []);
    }
  };

  // Speech-to-Text Microphone Handler
  const toggleSpeechRecognition = () => {
    if (isListening) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("خاصية التعرف على الصوت غير مدعومة في متصفحك الحالي.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'ar-SA';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputText(prev => (prev ? `${prev} ${transcript}` : transcript));
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim()) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: text.trim(),
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setInputText('');
    setIsTyping(true);

    try {
      const streamingId = `tutor-${Date.now()}`;
      const responseData = await DeepTutorClient.queryTutor(text, courseData, persona, conversationId, selectedContexts, (partialText) => {
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === streamingId);
          const nextMsg: ChatMessage = { id: streamingId, sender: 'tutor', text: partialText, sourceMode: 'bridge', timestamp: Date.now() };
          return exists ? prev.map((m) => (m.id === streamingId ? nextMsg : m)) : [...prev, nextMsg];
        });
      });
      const aiMsg: ChatMessage = {
        id: streamingId,
        sender: 'tutor',
        text: responseData.text || 'شرح غير متوفر حالياً.',
        suggestions: responseData.suggestions || [],
        concepts: responseData.concepts || [],
        citations: responseData.citations,
        sourceMode: responseData.sourceMode,
        isUnavailable: responseData.isUnavailable,
        timestamp: Date.now()
      };

      if (responseData.concepts && responseData.concepts.length > 0) {
        DeepTutorMemoryManager.addMemory('tutor', responseData.concepts.join(', '), 'concept', lessonCode);
      }

      setMessages((prev) => {
        const exists = prev.some((m) => m.id === streamingId);
        return exists ? prev.map((m) => (m.id === streamingId ? aiMsg : m)) : [...prev, aiMsg];
      });
      if (responseData.conversationId) setConversationId(responseData.conversationId);
      if (onXPEarned && !responseData.isUnavailable && responseData.text) {
        onXPEarned(5);
      }
      if (responseData.needsVoucher) setShowVoucherBar(true);
      if (typeof responseData.creditsCharged === 'number' && creditBalance !== null) {
        setCreditBalance((b) => (b !== null ? Math.max(0, b - responseData.creditsCharged!) : b));
      }
    } catch (e) {
      console.error("Failed to query DeepTutor:", e);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'tutor',
          text: 'تعذر الاتصال بالمعلم الذكي حالياً؛ يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
          isUnavailable: true,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSpeech = (msgId: string, text: string) => {
    if (speakingId === msgId) {
      window.speechSynthesis?.cancel();
      setSpeakingId(null);
      return;
    }

    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const cleanText = text.replace(/[*#_`$]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.95;

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopy = (msgId: string, text: string) => {
    copyTextToClipboard(text);
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  /**
   * Render Message Content with Multi-line Code Blocks, RTL Markdown Tables & MathJax Support
   */
  const renderMessageContent = (text: string) => {
    const lines = String(text || '').split('\n');
    const nodes: any[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      if (line.trim().startsWith('```')) {
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i++;
        }
        i++;
        nodes.push(
          <div key={`code-${i}`} className="my-2 p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 font-mono text-[11px] overflow-x-auto" dir="ltr">
            <Code2 className="w-3.5 h-3.5 text-purple-400 mb-1" />
            <pre className="whitespace-pre-wrap">{codeLines.join('\n')}</pre>
          </div>
        );
        continue;
      }

      if (line.trim().startsWith('|') && line.includes('|', 1) && i + 1 < lines.length && /^\s*\|?[\s:-]+\|/.test(lines[i + 1])) {
        const parseCells = (row: string) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        const headers = parseCells(line);
        i += 2;
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(parseCells(lines[i]));
          i++;
        }
        nodes.push(
          <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-xl border border-slate-700/70">
            <table className="w-full text-[11px] text-right border-collapse">
              <thead className="bg-slate-800/90 text-cyan-300">
                <tr>{headers.map((h, hi) => <th key={hi} className="px-2.5 py-1.5 border border-slate-700/70 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri} className="odd:bg-slate-950/60 even:bg-slate-900/60">
                    {r.map((cell, ci) => <td key={ci} className="px-2.5 py-1.5 border border-slate-800/80">{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      nodes.push(<p key={`p-${i}`} className="mb-1">{line}</p>);
      i++;
    }

    return <div className="whitespace-pre-wrap leading-relaxed font-sans text-xs">{nodes}</div>;
  };

  const personasList: { id: TutorPersona; name: string; icon: any; color: string }[] = [
    { id: 'socratic', name: 'سقراط', icon: Brain, color: 'text-amber-400' },
    { id: 'explainer', name: 'الشارح', icon: Bot, color: 'text-cyan-400' },
    { id: 'quizmaster', name: 'التحدي', icon: Zap, color: 'text-rose-400' },
    { id: 'simplified', name: 'المبسط', icon: Lightbulb, color: 'text-emerald-400' },
    { id: 'coach', name: 'المدرب', icon: Award, color: 'text-purple-400' }
  ];

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-3 font-sans dir-rtl">
      {/* Top Header Controls: Persona Selector + Simulator Button + Clear Chat */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-2 overflow-x-auto scrollbar-none gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-extrabold text-slate-400 ml-1">نمط المعلم:</span>
          {personasList.map((p) => {
            const Icon = p.icon;
            const isSelected = persona === p.id;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setPersona(p.id);
                  DeepTutorMemoryManager.saveProfile({ favoritePersona: p.id });
                }}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 border ${
                  isSelected
                    ? 'bg-slate-800 border-cyan-500/60 text-white shadow-md'
                    : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? p.color : 'text-slate-500'}`} />
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>

        {/* Credit Balance / Voucher Bar Toggle */}
        {creditBalance !== null && (
          <button
            onClick={() => setShowVoucherBar((v) => !v)}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors ${
              creditBalance === 0
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
            }`}
            title="رصيد نقاط الذكاء الاصطناعي / شحن قسيمة"
          >
            ⚡ {creditBalance} {creditBalance === 0 ? '(شحن قسيمة)' : ''}
          </button>
        )}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setShowSim(!showSim)}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border flex items-center gap-1 ${
              showSim ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
            title="محاكي الفيزياء التفاعلي"
          >
            <Sliders className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">المحاكي</span>
          </button>
          <button
            onClick={handleClearChat}
            className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 transition-colors"
            title="محادثة جديدة / تفريغ"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showVoucherBar && (
        <div className="mb-2 p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/40 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={voucherCode}
            onChange={(e) => setVoucherCode(e.target.value)}
            placeholder="أدخل رمز قسيمة الذكاء الاصطناعي (مثال: DEMO-AI-100)..."
            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-xs"
          />
          <button
            onClick={handleRedeemVoucher}
            className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400"
          >
            شحن الرصيد
          </button>
          {voucherMsg && <span className="text-[11px] text-amber-200 w-full">{voucherMsg}</span>}
        </div>
      )}

      {/* Physics Interactive Simulation Box Drawer */}
      <AnimatePresence>
        {showSim && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 p-3 bg-slate-900/90 border border-cyan-500/30 rounded-2xl space-y-2 text-xs"
          >
            <div className="flex items-center justify-between font-bold text-cyan-300">
              <span className="flex items-center gap-1.5">
                ⚡ محاكي قانون نيوتن الثاني التفاعلي ($F = m \cdot a$)
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                GeoGebra Sandbox
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">الكتلة ($m$ = {mass} kg):</label>
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={mass}
                  onChange={(e) => setMass(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">القوة ($F$ = {force} N):</label>
                <input
                  type="range"
                  min="5"
                  max="100"
                  value={force}
                  onChange={(e) => setForce(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-center items-center text-center">
                <span className="text-[10px] text-slate-400">التسارع المحسوب ($a$):</span>
                <span className="text-sm font-extrabold text-emerald-400">{acceleration} $m/s^2$</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages Stream with MathJax Ref Container */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto space-y-4 px-1 py-2 min-h-0">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-200">مرحباً بك في المساحة التعليمية الذكية!</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                {selectedContexts && selectedContexts.length > 0 ? (
                  <>
                    تم اختيار{' '}
                    <span className="text-cyan-300 font-semibold">{selectedContexts.length} وحدات</span>
                    {' '}من{' '}
                    <span className="text-cyan-300 font-semibold">
                      {[...new Set(selectedContexts.map(c => c.subject_name))].join('، ')}
                    </span>
                    . اسأل عن أي نقطة وسيساعدك المعلم الذكي.
                  </>
                ) : (
                  <>
                    اسأل عن أي نقطة غامضة في درس{' '}
                    <span className="text-cyan-300 font-semibold">{courseData?.lesson_name || 'الحالي'}</span>
                    {' '}وسيساعدك المعلم الذكي.
                  </>
                )}
              </p>
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          const isSystem = msg.sender === 'system';

          if (isSystem) {
            return (
              <div key={msg.id} className="text-center my-2">
                <span className="text-[11px] px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-cyan-300 font-medium">
                  {msg.text}
                </span>
              </div>
            );
          }

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                isUser
                  ? 'bg-indigo-600 text-white'
                  : 'bg-cyan-600 text-white'
              }`}>
                {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed space-y-2 border ${
                isUser
                  ? 'bg-indigo-600 text-white border-indigo-400/30 rounded-tr-none'
                  : 'bg-slate-900/90 text-slate-100 border-slate-800 rounded-tl-none'
              }`}>
                {renderMessageContent(msg.text)}

                {/* Concepts badges */}
                {msg.concepts && msg.concepts.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-800/60">
                    {msg.concepts.map((c, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-300 text-[10px] font-semibold">
                        #{c}
                      </span>
                    ))}
                  </div>
                )}

                {/* Grounded Lesson Citations & Mode Indicator */}
                {!isUser && ((msg.citations && msg.citations.length > 0) || msg.sourceMode) && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
                    {msg.citations?.map((cit, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                        📖 {cit.label}
                      </span>
                    ))}
                    {msg.sourceMode === 'offline-fallback' && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300">
                        وضع عدم الاتصال المحلي
                      </span>
                    )}
                  </div>
                )}

                {/* Follow-up suggestions */}
                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {msg.suggestions.map((sug, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSend(sug)}
                        className="px-2.5 py-1 rounded-xl bg-slate-950/80 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20 text-[11px] font-bold transition-all text-right"
                      >
                        💡 {sug}
                      </button>
                    ))}
                  </div>
                )}

                {/* Speech & Copy Action Bar */}
                {!isUser && (
                  <div className="flex items-center justify-end gap-2 pt-1 text-slate-400 opacity-80 hover:opacity-100">
                    <button
                      onClick={() => handleSpeech(msg.id, msg.text)}
                      className="p-1 hover:text-cyan-300 transition-colors"
                      title="قراءة صوتية"
                    >
                      {speakingId === msg.id ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => handleCopy(msg.id, msg.text)}
                      className="p-1 hover:text-cyan-300 transition-colors"
                      title="نسخ"
                    >
                      {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}

        {isTyping && (
          <div className="flex items-center gap-2 text-slate-400 text-xs">
            <div className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-cyan-400">
              <Bot className="w-4 h-4 animate-bounce" />
            </div>
            <div className="px-3 py-2 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping"></span>
              <span>المعلم الذكي AI يفكر ويعد الإجابة...</span>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Input Box with Voice Mic Button */}
      <div className="pt-2 border-t border-slate-800/80 flex items-center gap-2">
        <button
          onClick={toggleSpeechRecognition}
          className={`p-2.5 rounded-xl border transition-all ${
            isListening
              ? 'bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
          }`}
          title="الإدخال الصوتي (Microphone)"
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder={isListening ? 'جاري الاستماع لصوتك...' : 'اسأل المعلم الذكي AI عن أي شيء في الدرس...'}
          className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-slate-100 text-xs focus:outline-none focus:border-cyan-500/60 transition-all placeholder:text-slate-500"
        />

        <button
          onClick={() => handleSend()}
          disabled={!inputText.trim() || isTyping}
          className="p-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white transition-all cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
