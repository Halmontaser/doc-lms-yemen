import React, { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  StickyNote, Trash2, Lock, Globe, RefreshCw, MessageSquare, 
  Send, User, X, Search, Copy, Check, ThumbsUp, Heart, Sparkles,
  Flame, ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useUgcSafety, containsObjectionableContent } from '../hooks/useUgcSafety';
import { UgcModerationControls } from './Privacy/UgcModerationControls';
import { copyTextToClipboard } from '../lib/clipboard';

interface Note {
  id: string;
  user_id: string;
  content: string;
  is_private: boolean;
  created_at: string;
  is_pending_sync?: boolean;
}

interface NoteSectionProps {
  targetId: string;
  targetType: string;
  onClose?: () => void;
  inSidebar?: boolean;
}

const DISCUSSION_STARTERS = [
  { label: 'سؤال 💡', prefix: '💡 استفسار: ' },
  { label: 'فائدة مهمة ✨', prefix: '✨ فائدة مستفادة: ' },
  { label: 'تلخيص 📝', prefix: '📝 تلخيص سريع: ' },
  { label: 'توضيح 🔍', prefix: '🔍 توضيح نقطة: ' },
];

const PRIVATE_NOTE_STARTERS = [
  { label: 'مراجعة للاختبار 🎯', prefix: '🎯 للاختبار: ' },
  { label: 'قاعدة مهمة 📌', prefix: '📌 قاعدة: ' },
  { label: 'سؤال للمراجعة ❓', prefix: '❓ بحاجة لمراجعة: ' },
];

export const NoteSection: React.FC<NoteSectionProps> = ({ targetId, targetType, onClose, inSidebar = false }) => {
  const { user, activeTenant } = useAuth();
  const { isUserBlocked } = useUgcSafety(user?.id);
  const [notes, setNotes] = useState<Note[]>([]);
  const [moderationWarning, setModerationWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [newNote, setNewNote] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'public' | 'private'>('public');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const [reactions, setReactions] = useState<Record<string, Record<string, number>>>({});
  const [userReactions, setUserReactions] = useState<Record<string, boolean>>({});

  const feedBottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 1. Initial Fetch with Offline LocalStorage Cache First
  useEffect(() => {
    if (targetId) {
      // Immediate instant load from offline cache
      try {
        const cached = localStorage.getItem(`lms_cached_notes_${targetId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setNotes(parsed);
            setLoading(false);
          }
        }
      } catch (e) {}

      if (user) {
        fetchNotes();
      }
    }
  }, [user, activeTenant, targetId, targetType]);

  // 2. Realtime Subscription
  useEffect(() => {
    if (!targetId) return;

    const channelName = `notes-live-${targetId.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Math.random().toString(36).substring(7)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notes',
          filter: `target_id=eq.${targetId}`,
        },
        (payload) => {
          const newRow = payload.new as Note;
          if (!newRow.is_private || newRow.user_id === user?.id) {
            setNotes((prev) => {
              if (prev.some((n) => n.id === newRow.id)) return prev;
              const updated = [newRow, ...prev];
              try {
                localStorage.setItem(`lms_cached_notes_${targetId}`, JSON.stringify(updated.slice(0, 100)));
              } catch (e) {}
              return updated;
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notes',
          filter: `target_id=eq.${targetId}`,
        },
        (payload) => {
          const deletedId = (payload.old as Note)?.id;
          if (deletedId) {
            setNotes((prev) => {
              const updated = prev.filter((n) => n.id !== deletedId);
              try {
                localStorage.setItem(`lms_cached_notes_${targetId}`, JSON.stringify(updated));
              } catch (e) {}
              return updated;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [targetId, user?.id]);

  // 3. Auto-sync offline pending notes whenever internet is restored
  const syncPendingNotes = async () => {
    if (!user || !targetId || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    try {
      const rawQueue = localStorage.getItem('lms_pending_notes_queue');
      if (!rawQueue) return;

      const queue: any[] = JSON.parse(rawQueue);
      if (!Array.isArray(queue) || queue.length === 0) return;

      const remaining: any[] = [];

      for (const item of queue) {
        if (item.target_id === targetId) {
          try {
            const { data, error } = await supabase
              .from('notes')
              .insert([{
                user_id: item.user_id,
                tenant_id: item.tenant_id,
                target_type: item.target_type,
                target_id: item.target_id,
                content: item.content,
                is_private: item.is_private
              }])
              .select()
              .single();

            if (!error && data) {
              setNotes(prev => prev.map(n => n.id === item.tempId ? data : n));
            } else {
              remaining.push(item);
            }
          } catch (err) {
            remaining.push(item);
          }
        } else {
          remaining.push(item);
        }
      }

      if (remaining.length > 0) {
        localStorage.setItem('lms_pending_notes_queue', JSON.stringify(remaining));
      } else {
        localStorage.removeItem('lms_pending_notes_queue');
      }
    } catch (e) {}
  };

  useEffect(() => {
    const handleOnlineSync = () => {
      syncPendingNotes();
    };
    window.addEventListener('online', handleOnlineSync);
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      syncPendingNotes();
    }
    return () => {
      window.removeEventListener('online', handleOnlineSync);
    };
  }, [targetId, user?.id]);

  // Auto-resize textarea on input
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewNote(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  };

  const fetchNotes = async () => {
    setLoading(true);
    try {
      const query = supabase
        .from('notes')
        .select('*')
        .eq('target_id', targetId)
        .eq('target_type', targetType)
        .or(`is_private.eq.false,user_id.eq.${user?.id}`)
        .order('created_at', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;
      if (data) {
        setNotes(data);
        try {
          localStorage.setItem(`lms_cached_notes_${targetId}`, JSON.stringify(data));
        } catch (e) {}
      }
    } catch (err) {
      console.warn('Could not fetch latest notes from network (serving cached):', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !newNote.trim()) return;

    const trimmed = newNote.trim();
    if (containsObjectionableContent(trimmed)) {
      setModerationWarning('عذراً، يحتوي النص على عبارات غير مناسبة ومخالفة لقواعد النشر التربوي.');
      return;
    }
    setModerationWarning(null);
    const tempId = 'offline-' + Date.now();
    const isCurrentlyOffline = typeof navigator !== 'undefined' && !navigator.onLine;

    const offlineItem: Note = {
      id: tempId,
      user_id: user.id,
      content: trimmed,
      is_private: isPrivate,
      created_at: new Date().toISOString(),
      is_pending_sync: isCurrentlyOffline
    };

    // If offline, queue immediately without blocking
    if (isCurrentlyOffline) {
      try {
        const rawQueue = localStorage.getItem('lms_pending_notes_queue');
        const queue = rawQueue ? JSON.parse(rawQueue) : [];
        queue.push({
          tempId,
          user_id: user.id,
          tenant_id: activeTenant?.id || null,
          target_type: targetType,
          target_id: targetId,
          content: trimmed,
          is_private: isPrivate
        });
        localStorage.setItem('lms_pending_notes_queue', JSON.stringify(queue));
      } catch (e) {}

      setNotes((prev) => [offlineItem, ...prev]);
      setNewNote('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
      setActiveTab(isPrivate ? 'private' : 'public');
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('notes')
        .insert([{
          user_id: user.id,
          tenant_id: activeTenant?.id || null,
          target_type: targetType,
          target_id: targetId,
          content: trimmed,
          is_private: isPrivate
        }])
        .select()
        .single();

      if (error) throw error;
      setNotes((prev) => [data, ...prev.filter(n => n.id !== data.id)]);
      setNewNote('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
      setActiveTab(isPrivate ? 'private' : 'public');

      try {
        const currentCached = localStorage.getItem(`lms_cached_notes_${targetId}`);
        const parsed = currentCached ? JSON.parse(currentCached) : [];
        localStorage.setItem(`lms_cached_notes_${targetId}`, JSON.stringify([data, ...parsed]));
      } catch (e) {}

      setTimeout(() => {
        feedBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } catch (err) {
      console.warn('Network error while saving note, queuing offline:', err);
      // Fallback: save to offline queue if network died mid-request
      offlineItem.is_pending_sync = true;
      try {
        const rawQueue = localStorage.getItem('lms_pending_notes_queue');
        const queue = rawQueue ? JSON.parse(rawQueue) : [];
        queue.push({
          tempId,
          user_id: user.id,
          tenant_id: activeTenant?.id || null,
          target_type: targetType,
          target_id: targetId,
          content: trimmed,
          is_private: isPrivate
        });
        localStorage.setItem('lms_pending_notes_queue', JSON.stringify(queue));
      } catch (e) {}

      setNotes((prev) => [offlineItem, ...prev]);
      setNewNote('');
    } finally {
      setSaving(false);
    }
  };

  const deleteNote = async (id: string) => {
    try {
      const { error } = await supabase
        .from('notes')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setNotes((prev) => {
        const updated = prev.filter((n) => n.id !== id);
        try {
          localStorage.setItem(`lms_cached_notes_${targetId}`, JSON.stringify(updated));
        } catch (e) {}
        return updated;
      });
    } catch (err) {
      console.error('Error deleting note:', err);
    }
  };

  const handleCopy = (note: Note) => {
    copyTextToClipboard(note.content);
    setCopiedId(note.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleToggleReaction = (noteId: string, emoji: string) => {
    const key = `${noteId}_${emoji}`;
    const alreadyReacted = userReactions[key];

    setUserReactions(prev => ({ ...prev, [key]: !alreadyReacted }));
    setReactions(prev => {
      const noteRecs = prev[noteId] || {};
      const currentCount = noteRecs[emoji] || 0;
      const newCount = alreadyReacted ? Math.max(0, currentCount - 1) : currentCount + 1;
      return {
        ...prev,
        [noteId]: {
          ...noteRecs,
          [emoji]: newCount
        }
      };
    });
  };

  const handleChipClick = (prefix: string) => {
    if (!newNote.startsWith(prefix)) {
      setNewNote(prefix + newNote);
    }
    textareaRef.current?.focus();
  };

  const publicNotesCount = useMemo(() => notes.filter(n => !n.is_private).length, [notes]);
  const privateNotesCount = useMemo(() => notes.filter(n => n.is_private).length, [notes]);

  const filteredNotes = useMemo(() => {
    return notes
      .filter(n => !isUserBlocked(n.user_id))
      .filter(n => activeTab === 'private' ? n.is_private : !n.is_private)
      .filter(n => searchQuery ? n.content.toLowerCase().includes(searchQuery.toLowerCase().trim()) : true);
  }, [notes, activeTab, searchQuery, isUserBlocked]);

  const starters = activeTab === 'public' ? DISCUSSION_STARTERS : PRIVATE_NOTE_STARTERS;

  return (
    <div className={cn("flex flex-col h-full select-none touch-manipulation", inSidebar ? "p-0" : "space-y-3 sm:space-y-6")} dir="rtl">
      {/* Mobile Drawer Grab & Drag Bar */}
      {inSidebar && (
        <div 
          className="sm:hidden w-full pt-2.5 pb-1.5 flex justify-center bg-slate-900/90 shrink-0 cursor-pointer active:opacity-75 transition-opacity" 
          onClick={onClose}
          title="سحب للأسفل أو النقر للإغلاق"
        >
          <div className="w-14 h-1.5 rounded-full bg-slate-600/80 shadow-sm" />
        </div>
      )}

      {/* Header Bar */}
      <div className={cn(
        "flex items-center justify-between shrink-0",
        inSidebar 
          ? "px-3.5 sm:px-6 py-2.5 sm:py-4 border-b border-white/10 bg-slate-900/70 backdrop-blur-md" 
          : "flex-col sm:flex-row items-start sm:items-center gap-2 pb-2 border-b border-white/5"
      )}>
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-md">
            <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h3 className="text-sm sm:text-lg font-black text-white">النقاشات والملاحظات</h3>
              <span className="flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 sm:px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                مباشر
              </span>
            </div>
            <p className="text-[10px] sm:text-xs text-slate-400 font-medium line-clamp-1">
              {inSidebar ? 'شارك استفسارك أو دوّن مذكراتك أثناء التعلم' : 'مجتمع الدرس ومساحتك الشخصية للتدوين'}
            </p>
          </div>
        </div>

        {inSidebar && onClose && (
          <button 
            onClick={onClose} 
            className="p-1.5 sm:p-2 bg-slate-800/80 hover:bg-slate-700 rounded-xl sm:rounded-2xl transition-all text-slate-300 hover:text-white border border-white/10 flex items-center gap-1 active:scale-90 shadow-sm"
            title="إغلاق"
          >
            <span className="text-[11px] font-bold sm:hidden px-1">إغلاق</span>
            <X size={16} className="sm:w-[18px] sm:h-[18px]" />
          </button>
        )}
      </div>

      {/* Tabs & Search Row */}
      <div className={cn("px-3 sm:px-6 space-y-2 shrink-0", inSidebar ? "mt-2.5" : "mt-2")}>
        {/* Segmented Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-950/80 border border-white/10 rounded-xl sm:rounded-2xl shadow-inner">
          <button
            onClick={() => { setActiveTab('public'); setIsPrivate(false); }}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-black transition-all active:scale-95",
              activeTab === 'public'
                ? "bg-emerald-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>نقاشات عامة</span>
            <span className={cn(
              "text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold",
              activeTab === 'public' ? "bg-black/40 text-white" : "bg-slate-800 text-slate-400"
            )}>
              {publicNotesCount}
            </span>
          </button>
          
          <button
            onClick={() => { setActiveTab('private'); setIsPrivate(true); }}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-black transition-all active:scale-95",
              activeTab === 'private'
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>ملاحظاتي</span>
            <span className={cn(
              "text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold",
              activeTab === 'private' ? "bg-black/40 text-white" : "bg-slate-800 text-slate-400"
            )}>
              {privateNotesCount}
            </span>
          </button>
        </div>

        {/* Search Input Bar */}
        {(publicNotesCount > 1 || privateNotesCount > 1) && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="البحث السريع في الرسائل..."
              className="w-full pr-8 pl-3 py-1.5 text-[11px] sm:text-xs rounded-xl bg-slate-900/60 border border-white/5 focus:border-emerald-500/40 outline-none text-slate-200 placeholder:text-slate-500 transition-all"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white p-1">
                <X size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Feed Container */}
      <div className={cn(
        "flex-1 overflow-y-auto custom-scrollbar overscroll-contain",
        inSidebar ? "px-3 sm:px-6 py-2" : "px-0.5 sm:px-1 py-2 max-h-[440px]"
      )}>
        <div className="space-y-3 pb-2 select-text">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400 space-y-2">
              <RefreshCw className="w-5 h-5 animate-spin text-emerald-400" />
              <p className="text-[11px] font-bold text-slate-400">جاري التحديث...</p>
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="text-center py-8 sm:py-12 px-3 bg-slate-900/30 rounded-2xl sm:rounded-3xl border border-white/5 border-dashed flex flex-col items-center gap-2">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-slate-800/80 flex items-center justify-center text-slate-500 shadow-inner">
                {activeTab === 'public' ? <MessageSquare className="w-5 h-5 text-emerald-400" /> : <StickyNote className="w-5 h-5 text-purple-400" />}
              </div>
              <h4 className="text-white text-xs sm:text-base font-black">
                {searchQuery 
                  ? 'لا توجد نتائج مطابقة'
                  : activeTab === 'public' 
                    ? 'كن أول من يشارك! 🚀' 
                    : 'دفترك خالي حالياً 📝'}
              </h4>
              <p className="text-slate-400 text-[11px] sm:text-xs font-medium max-w-xs leading-relaxed">
                {searchQuery
                  ? 'جرب البحث بكلمة أخرى.'
                  : activeTab === 'public' 
                    ? 'اطرح سؤالاً أو شارك معلومة مفيدة حول الدرس مع زملائك.' 
                    : 'سجّل هنا القوانين أو الملاحظات للرجوع إليها وقت الاختبار.'}
              </p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {filteredNotes.map((note) => {
                const isMine = note.user_id === user?.id;
                const noteRecs = reactions[note.id] || {};

                return (
                  <motion.div
                    key={note.id}
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className={cn(
                      "flex gap-2 sm:gap-2.5 w-full",
                      isMine ? "flex-row" : "flex-row-reverse"
                    )}
                  >
                    {/* Compact Touch Avatar */}
                    <div className="shrink-0 pt-0.5">
                      <div className={cn(
                        "w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-black shadow-md text-[10px] sm:text-xs",
                        isMine 
                          ? "bg-emerald-500 text-slate-950 font-black ring-1 ring-emerald-400/40" 
                          : "bg-cyan-600 text-white font-bold ring-1 ring-cyan-400/30"
                      )}>
                        {isMine ? <User size={13} /> : <span>طالب</span>}
                      </div>
                    </div>
                    
                    {/* Message Bubble */}
                    <div className={cn(
                      "flex flex-col max-w-[89%] sm:max-w-[80%] group",
                      isMine ? "items-start" : "items-end"
                    )}>
                      {/* Sender Info & Time */}
                      <div className="flex items-center gap-1.5 mb-1 px-1">
                        <span className="text-[10px] sm:text-[11px] font-black text-slate-300">
                          {isMine ? 'أنت' : 'زميل'}
                        </span>
                        {note.is_pending_sync ? (
                          <span className="text-[8px] sm:text-[9px] font-bold text-amber-400 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                            في انتظار الاتصال
                          </span>
                        ) : (
                          <span className="text-[8px] sm:text-[9px] text-slate-500 font-mono">
                            {new Date(note.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      
                      {/* Message Bubble Box */}
                      <div className={cn(
                        "relative px-3 py-2 sm:px-4 sm:py-2.5 rounded-2xl text-[12px] sm:text-[13px] font-medium whitespace-pre-wrap leading-relaxed border transition-all shadow-sm",
                        activeTab === 'private' 
                          ? "bg-purple-950/45 border-purple-500/30 text-purple-100 rounded-tr-xs shadow-purple-950/30"
                          : isMine
                            ? "bg-emerald-950/50 border-emerald-500/30 text-emerald-50 rounded-tr-xs shadow-emerald-950/30"
                            : "bg-slate-900/90 border-white/10 text-slate-200 rounded-tl-xs shadow-black/30"
                      )}>
                        {note.content}

                        {/* Card Actions (Always accessible on touch, hover on desktop) */}
                        <div className={cn(
                          "absolute -top-2 flex items-center gap-0.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity z-10",
                          isMine ? "-right-2" : "-left-2"
                        )}>
                          <button
                            onClick={() => handleCopy(note)}
                            className="p-1 bg-slate-900/95 text-slate-400 hover:text-emerald-400 active:scale-90 rounded-full border border-white/10 shadow-md"
                            title="نسخ النص"
                          >
                            {copiedId === note.id ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                          </button>

                          {isMine ? (
                            <button
                              onClick={() => deleteNote(note.id)}
                              className="p-1 bg-slate-900/95 text-slate-400 hover:text-rose-400 active:scale-90 rounded-full border border-white/10 shadow-md"
                              title="حذف"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          ) : activeTab === 'public' ? (
                            <UgcModerationControls
                              compact
                              targetType="note"
                              targetId={note.id}
                              authorId={note.user_id}
                            />
                          ) : null}
                        </div>
                      </div>

                      {/* Touch-Optimized Emoji Reactions (For Public Discussions) */}
                      {activeTab === 'public' && (
                        <div className="flex items-center gap-1 mt-1 px-0.5">
                          {[
                            { emoji: '👍' },
                            { emoji: '❤️' },
                            { emoji: '💡' },
                            { emoji: '🔥' },
                          ].map(({ emoji }) => {
                            const key = `${note.id}_${emoji}`;
                            const isSelected = userReactions[key];
                            const count = noteRecs[emoji] || 0;

                            return (
                              <button
                                key={emoji}
                                onClick={() => handleToggleReaction(note.id, emoji)}
                                className={cn(
                                  "flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border transition-all active:scale-90 touch-manipulation",
                                  isSelected
                                    ? "bg-emerald-500/25 border-emerald-500/60 text-emerald-300 font-black scale-105"
                                    : count > 0
                                      ? "bg-slate-900 border-white/10 text-slate-300 font-medium"
                                      : "bg-slate-950/40 border-white/5 text-slate-500 hover:border-white/10 hover:bg-slate-900"
                                )}
                              >
                                <span>{emoji}</span>
                                {count > 0 && <span className="font-mono text-[9px] font-bold">{count}</span>}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
          <div ref={feedBottomRef} />
        </div>
      </div>

      {/* Input Bar with Keyboard & Safe-Area Support */}
      <div className={cn(
        "shrink-0",
        inSidebar 
          ? "p-2.5 sm:p-4 border-t border-white/10 bg-slate-900/95 backdrop-blur-md pb-[max(0.75rem,env(safe-area-inset-bottom))]" 
          : "pt-2 border-t border-white/5"
      )}>
        {/* Quick Starters Carousel */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 touch-pan-x">
          <span className="text-[10px] font-bold text-slate-500 shrink-0 ml-1">سريع:</span>
          {starters.map((starter) => (
            <button
              key={starter.label}
              type="button"
              onClick={() => handleChipClick(starter.prefix)}
              className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-slate-950 border border-white/10 text-slate-300 hover:text-white hover:border-emerald-500/40 shrink-0 transition-all active:scale-95"
            >
              {starter.label}
            </button>
          ))}
        </div>

        {/* Moderation Warning */}
        {moderationWarning && (
          <div className="mb-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-bold">
            {moderationWarning}
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleAddNote} className="flex items-end gap-1.5 sm:gap-2">
          <div className="relative flex-1">
            <textarea
              ref={textareaRef}
              value={newNote}
              onChange={handleTextareaChange}
              placeholder={activeTab === 'public' ? "اكتب تعليقاً أو استفساراً..." : "اكتب ملاحظتك الخاصة هنا..."}
              rows={1}
              className={cn(
                "w-full p-2.5 sm:p-3.5 pl-9 rounded-xl sm:rounded-2xl bg-slate-950/90 border outline-none transition-all font-medium resize-none placeholder:text-slate-500 min-h-[42px] sm:min-h-[46px] max-h-[120px] text-xs sm:text-sm custom-scrollbar",
                activeTab === 'public' 
                  ? "border-emerald-500/25 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 text-emerald-50" 
                  : "border-purple-500/25 focus:border-purple-500/60 focus:ring-2 focus:ring-purple-500/20 text-purple-50"
              )}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleAddNote();
                }
              }}
            />
            <div className="absolute left-2.5 bottom-2.5 text-slate-500 pointer-events-none">
              {activeTab === 'public' ? <Globe className="w-3.5 h-3.5 opacity-60" /> : <Lock className="w-3.5 h-3.5 opacity-60" />}
            </div>
          </div>
          
          <button
            type="submit"
            disabled={saving || !newNote.trim()}
            className={cn(
              "w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl font-bold transition-all shadow-md flex items-center justify-center shrink-0 disabled:opacity-40 active:scale-90",
              activeTab === 'public'
                ? "bg-emerald-500 text-slate-950"
                : "bg-indigo-500 text-white"
            )}
            title="إرسال"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" /> : <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 rotate-180" />}
          </button>
        </form>
        
        {inSidebar && (
          <div className="flex items-center justify-between text-[9px] text-slate-500 mt-1.5 px-1">
            <span>اضغط <kbd className="font-sans px-1 rounded bg-slate-800 border border-white/10">Enter</kbd> للإرسال</span>
            <span>{newNote.length > 0 && `${newNote.length} حرف`}</span>
          </div>
        )}
      </div>
    </div>
  );
};
