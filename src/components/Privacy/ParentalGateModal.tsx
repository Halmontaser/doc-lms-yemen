import React, { useMemo, useState } from 'react';
import { ShieldCheck, Lock, X, AlertCircle } from 'lucide-react';

const PARENTAL_GATE_STORAGE_KEY = 'lms_parental_gate_verified_session';

export function isMinorGradeProfile(grade?: string | number | null): boolean {
  if (grade === undefined || grade === null || grade === '') return false;
  const num = parseInt(String(grade), 10);
  return !Number.isNaN(num) && num >= 1 && num <= 6;
}

export function isParentalGatePassed(): boolean {
  try {
    return sessionStorage.getItem(PARENTAL_GATE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface ParentalGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: () => void;
  featureLabel?: string;
}

/**
 * Adult-verification Parental Gate (COPPA / Apple Kids / Google Play Families).
 * Required when Grade 1-6 profiles attempt to enter SocialHub or external links.
 */
export const ParentalGateModal: React.FC<ParentalGateModalProps> = ({
  isOpen,
  onClose,
  onVerified,
  featureLabel = 'هذه الميزة التفاعلية أو الرابط الخارجي',
}) => {
  const challenge = useMemo(() => {
    const a = Math.floor(Math.random() * 5) + 6;
    const b = Math.floor(Math.random() * 6) + 4;
    return { a, b, answer: a * b };
  }, [isOpen]);

  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parseInt(input.trim(), 10) !== challenge.answer) {
      setError('الإجابة غير صحيحة. يُرجى طلب مساعدة ولي الأمر للمتابعة.');
      return;
    }
    try {
      sessionStorage.setItem(PARENTAL_GATE_STORAGE_KEY, '1');
    } catch {}
    setError(null);
    setInput('');
    onVerified();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm" dir="rtl">
      <div className="w-full max-w-sm bg-slate-900 border border-emerald-500/30 rounded-3xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-emerald-400">
            <ShieldCheck className="w-6 h-6" />
            <h3 className="text-sm font-black text-white">بوابة إشراف ولي الأمر (Parental Gate)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          لحماية الطلاب دون 13 عاماً (الصفوف 1–6)، يُشترط تأكيد ولي الأمر قبل فتح <strong>{featureLabel}</strong>.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 text-center space-y-2">
            <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>للبالغين: كم ناتج عملية الضرب التالية؟</span>
            </div>
            <div className="text-2xl font-black text-emerald-400 font-mono" dir="ltr">
              {challenge.a} × {challenge.b} = ?
            </div>
          </div>

          <input
            type="number"
            inputMode="numeric"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setError(null);
            }}
            placeholder="أدخل الناتج الصحيح..."
            className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-center text-sm font-bold focus:outline-none focus:border-emerald-500"
            autoFocus
          />

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
          >
            تأكيد هوية ولي الأمر والمتابعة
          </button>
        </form>
      </div>
    </div>
  );
};
