import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { StickyNote, Plus, Trash2, Lock, Globe, Save, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface Note {
  id: string;
  content: string;
  is_private: boolean;
  created_at: string;
}

interface NoteSectionProps {
  targetId: string;
  targetType: string;
}

export const NoteSection: React.FC<NoteSectionProps> = ({ targetId, targetType }) => {
  const { user, activeTenant } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [newNote, setNewNote] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      fetchNotes();
    }
  }, [user, activeTenant, targetId, targetType]);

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
      setNotes(data || []);
    } catch (err) {
      console.error('Error fetching notes:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newNote.trim()) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('notes')
        .insert([{
          user_id: user.id,
          tenant_id: activeTenant?.id || null,
          target_type: targetType,
          target_id: targetId,
          content: newNote,
          is_private: isPrivate
        }])
        .select()
        .single();

      if (error) throw error;
      setNotes([data, ...notes]);
      setNewNote('');
    } catch (err) {
      console.error('Error adding note:', err);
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
      setNotes(notes.filter(n => n.id !== id));
    } catch (err) {
      console.error('Error deleting note:', err);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-1">
        <h3 className="text-xl font-black text-white flex items-center gap-2">
          <StickyNote className="w-6 h-6 text-emerald-400" />
          الملاحظات والتعليقات
        </h3>
        <p className="text-sm text-slate-400 font-medium">
          هل لديك فكرة أو تعليق؟ شاركنا رأيك وملاحظاتك حول هذا الدرس لمساعدة زملائك وتطوير المحتوى!
        </p>
      </div>

      <form onSubmit={handleAddNote} className="bg-slate-900/50 p-4 sm:p-6 rounded-3xl border border-white/10 shadow-lg space-y-4">
        <textarea
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          placeholder="اكتب ملاحظاتك أو تعليقك هنا..."
          className="w-full p-4 rounded-2xl bg-slate-950/50 border border-white/5 focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all min-h-[100px] text-white font-medium resize-none placeholder:text-slate-500"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIsPrivate(!isPrivate)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border",
              isPrivate 
                ? "bg-slate-800 border-white/10 text-slate-300 hover:bg-slate-700" 
                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
            )}
          >
            {isPrivate ? <Lock className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
            {isPrivate ? 'ملاحظة خاصة' : 'تعليق عام'}
          </button>
          <button
            type="submit"
            disabled={saving || !newNote.trim()}
            className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-emerald-500 transition-all shadow-lg shadow-emerald-600/20 disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            حفظ الملاحظة
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-8 text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto" />
          </div>
        ) : notes.length === 0 ? (
          <div className="text-center py-8 bg-slate-900/30 rounded-3xl border border-white/5 border-dashed">
            <p className="text-slate-400 text-sm font-medium">كن أول من يكتب ملاحظة هنا! ✨</p>
          </div>
        ) : (
          <AnimatePresence>
            {notes.map((note) => (
              <motion.div
                key={note.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-slate-900/40 p-5 rounded-2xl border border-white/5 shadow-sm group hover:border-white/10 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    {note.is_private ? (
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <Globe className="w-3.5 h-3.5 text-emerald-500/80" />
                    )}
                    <span className="text-[10px] font-bold text-slate-500 tracking-wider font-mono">
                      {new Date(note.created_at).toLocaleString('ar-SA', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <button
                    onClick={() => deleteNote(note.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-400/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                    title="حذف الملاحظة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-slate-300 font-medium whitespace-pre-wrap leading-relaxed">
                  {note.content}
                </p>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};
