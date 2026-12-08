import React, { useState, useEffect } from 'react';
import { Target, Clock, BookOpen, Phone, CheckCircle2, AlertCircle, X, Save } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../../lib/supabase';
import { toApiUrl } from '../../lib/apiConfig';

interface SetChildGoalsModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  currentGoalLessons: number;
  currentGoalMinutes: number;
  currentWhatsappPhone: string;
  onSuccess: () => void;
}

export const SetChildGoalsModal: React.FC<SetChildGoalsModalProps> = ({
  isOpen,
  onClose,
  studentId,
  studentName,
  currentGoalLessons,
  currentGoalMinutes,
  currentWhatsappPhone,
  onSuccess
}) => {
  const [lessons, setLessons] = useState(currentGoalLessons || 2);
  const [minutes, setMinutes] = useState(currentGoalMinutes || 60);
  const [phone, setPhone] = useState(currentWhatsappPhone || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLessons(currentGoalLessons || 2);
      setMinutes(currentGoalMinutes || 60);
      setPhone(currentWhatsappPhone || '');
      setError(null);
    }
  }, [isOpen, studentId, currentGoalLessons, currentGoalMinutes, currentWhatsappPhone]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(toApiUrl('/api/parent/set-goals'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({
          studentId,
          dailyGoalLessons: lessons,
          dailyGoalMinutes: minutes,
          whatsappPhone: phone
        })
      });

      const json = await res.json();
      if (json.success) {
        onSuccess();
        onClose();
      } else {
        setError(json.error || 'فشل حفظ الأهداف');
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء الحفظ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" dir="rtl">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl overflow-hidden text-right"
        >
          <button
            onClick={onClose}
            className="absolute top-5 left-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Target className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">تحديد الأهداف الدراسية 🎯</h3>
                <p className="text-xs text-slate-400">للطالب: <strong className="text-white">{studentName}</strong></p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Goal Lessons */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                هدف عدد الدروس اليومية:
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 5].map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLessons(l)}
                    className={`py-2 rounded-xl text-xs font-black border transition-all ${
                      lessons === l
                        ? 'bg-emerald-500/30 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {l} دروس
                  </button>
                ))}
              </div>
            </div>

            {/* Goal Minutes */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                وقت المذاكرة المستهدف يومياً:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[30, 60, 90].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMinutes(m)}
                    className={`py-2 rounded-xl text-xs font-black border transition-all ${
                      minutes === m
                        ? 'bg-cyan-500/30 border-cyan-500 text-cyan-300'
                        : 'bg-slate-950 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {m} دقيقة
                  </button>
                ))}
              </div>
            </div>

            {/* WhatsApp Phone */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                رقم واتساب ولي الأمر لإرسال التقارير:
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="مثال: 967770000000"
                className="w-full font-mono text-left px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs transition-all flex items-center justify-center gap-2"
            >
              {loading ? <span className="animate-pulse">جارٍ الحفظ...</span> : (
                <>
                  <Save className="w-4 h-4" />
                  <span>حفظ الأهداف وإعدادات التقارير</span>
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
