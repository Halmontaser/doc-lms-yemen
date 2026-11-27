import React, { useState } from 'react';
import { Flag, Ban, X, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUgcSafety } from '../../hooks/useUgcSafety';

interface UgcModerationControlsProps {
  targetType: 'post' | 'comment' | 'note' | 'chat' | 'user' | 'study_room';
  targetId: string;
  authorId?: string | null;
  authorName?: string;
  compact?: boolean;
  onBlocked?: (blockedUserId: string) => void;
  onReported?: (message: string) => void;
}

const REPORT_REASONS = [
  'محتوى غير لائق أو مسيء (Objectionable Content)',
  'تنمر أو إساءة أو تحرش (Harassment)',
  'رسائل مزعجة أو احتيال (Spam / Scam)',
  'محتوى خارج السياق التعليمي (Off-topic)',
];

/**
 * Shared Report & Block controls for Apple Guideline 1.2 & Google Play UGC Safety.
 */
export const UgcModerationControls: React.FC<UgcModerationControlsProps> = ({
  targetType,
  targetId,
  authorId,
  authorName,
  compact = false,
  onBlocked,
  onReported,
}) => {
  const { user } = useAuth();
  const { blockUser, reportContent } = useUgcSafety(user?.id);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (authorId && user?.id && String(authorId) === String(user.id)) {
    return null;
  }

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await reportContent({
      targetType,
      targetId,
      reportedUserId: authorId || null,
      reason: selectedReason,
      details,
    });
    setSubmitting(false);
    setStatusMsg(res.message);
    onReported?.(res.message);
    setTimeout(() => {
      setIsReportOpen(false);
      setStatusMsg(null);
      setDetails('');
    }, 1500);
  };

  const handleBlock = async () => {
    const target = authorId || `anon-${targetId}`;
    const label = authorName || 'هذا المستخدم';
    if (!window.confirm(`هل تريد حظر ${label} وإخفاء جميع منشوراته فوراً؟`)) return;
    await blockUser(target, 'Blocked by user via UGC controls');
    onBlocked?.(target);
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setIsReportOpen(true)}
          className={
            compact
              ? 'p-1 bg-slate-900/95 text-slate-400 hover:text-amber-400 rounded-full border border-white/10 shadow-md cursor-pointer'
              : 'p-2 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-slate-400 hover:text-amber-500 rounded-xl transition-all cursor-pointer'
          }
          title="إبلاغ عن محتوى مسيء (Report)"
        >
          <Flag className={compact ? 'w-2.5 h-2.5' : 'w-4 h-4'} />
        </button>

        {authorId && (
          <button
            type="button"
            onClick={handleBlock}
            className={
              compact
                ? 'p-1 bg-slate-900/95 text-slate-400 hover:text-rose-400 rounded-full border border-white/10 shadow-md cursor-pointer'
                : 'p-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 rounded-xl transition-all cursor-pointer'
            }
            title="حظر المستخدم (Block User)"
          >
            <Ban className={compact ? 'w-2.5 h-2.5' : 'w-4 h-4'} />
          </button>
        )}
      </div>

      {isReportOpen && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" dir="rtl">
          <div className="w-full max-w-md bg-slate-900 border border-amber-500/30 rounded-3xl p-5 shadow-2xl space-y-4 text-right">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400">
                <ShieldAlert className="w-5 h-5" />
                <h4 className="text-sm font-black text-white">إبلاغ عن محتوى مخالف (24h Moderation)</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsReportOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {statusMsg ? (
              <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            ) : (
              <form onSubmit={handleSubmitReport} className="space-y-3 text-xs">
                <p className="text-slate-300 leading-relaxed">
                  نطبق سياسة صارمة ضد أي إساءة. يراجع فريق الإشراف البلاغات ويزيل المحتوى المخالف خلال 24 ساعة كحد أقصى.
                </p>

                <div className="space-y-1.5">
                  {REPORT_REASONS.map((r) => (
                    <label
                      key={r}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950 border border-white/10 cursor-pointer hover:border-amber-500/40"
                    >
                      <input
                        type="radio"
                        name={`report-reason-${targetId}`}
                        checked={selectedReason === r}
                        onChange={() => setSelectedReason(r)}
                        className="accent-amber-500"
                      />
                      <span className="text-slate-200 font-semibold">{r}</span>
                    </label>
                  ))}
                </div>

                <textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  rows={2}
                  placeholder="تفاصيل إضافية (اختياري)..."
                  className="w-full p-2.5 rounded-xl bg-slate-950 border border-white/10 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsReportOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
                  >
                    {submitting ? 'جاري الإرسال...' : 'إرسال البلاغ'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};
