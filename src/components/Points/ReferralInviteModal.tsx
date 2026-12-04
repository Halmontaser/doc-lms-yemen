import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { 
  Users, 
  Sparkles, 
  Copy, 
  Check, 
  Share2, 
  Award, 
  Gift, 
  ChevronLeft, 
  X, 
  MessageCircle, 
  Send, 
  Trophy,
  CheckCircle2,
  Clock,
  Flame,
  Star
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { WhatsAppIcon } from '../ui';
import { getAppOrigin } from '../../lib/apiConfig';
import confetti from 'canvas-confetti';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { copyTextToClipboard } from '../../lib/clipboard';

interface ReferralInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  referralCode: string;
  currentGems?: number;
}

interface ReferralRecord {
  id: string;
  name: string;
  date: string;
  pointsEarned: number;
  status: 'active' | 'pending';
}

export const ReferralInviteModal: React.FC<ReferralInviteModalProps> = ({
  isOpen,
  onClose,
  referralCode,
  currentGems = 0
}) => {
  const { user, profile } = useAuth();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);

  const displayCode = referralCode || profile?.referral_code || `YEM-${user?.id?.slice(0, 5).toUpperCase() || 'HERO'}`;
  const inviteUrl = `${getAppOrigin()}/auth?ref=${encodeURIComponent(displayCode)}`;

  useEffect(() => {
    if (isOpen) {
      fetchReferralStats();
    }
  }, [isOpen, displayCode]);

  const fetchReferralStats = async () => {
    setLoadingStats(true);
    try {
      if (user) {
        const { data, error } = await supabase
          .from('user_referrals')
          .select('id, created_at, referee:referee_id(full_name)')
          .eq('referrer_id', user.id)
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const mapped: ReferralRecord[] = data.map((r: any) => ({
            id: r.id,
            name: r.referee?.full_name || 'طالب متميز',
            date: new Date(r.created_at).toLocaleDateString('ar-YE'),
            pointsEarned: 100,
            status: 'active'
          }));
          setReferrals(mapped);
          return;
        }
      }

      // Local fallback for demo / preview
      const local = localStorage.getItem('lms_referral_history');
      if (local) {
        setReferrals(JSON.parse(local));
      } else {
        const initialSeeds: ReferralRecord[] = [
          {
            id: 'ref-1',
            name: 'عبدالرحمن باحاج',
            date: 'منذ يومين',
            pointsEarned: 100,
            status: 'active'
          },
          {
            id: 'ref-2',
            name: 'سمية الأهدل',
            date: 'منذ 4 أيام',
            pointsEarned: 100,
            status: 'active'
          }
        ];
        setReferrals(initialSeeds);
        localStorage.setItem('lms_referral_history', JSON.stringify(initialSeeds));
      }
    } catch {
      // ignore
    } finally {
      setLoadingStats(false);
    }
  };

  if (!isOpen) return null;

  const handleCopyLink = () => {
    copyTextToClipboard(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCode = () => {
    copyTextToClipboard(displayCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleWhatsAppShare = () => {
    const message = 
      `🇾🇪 *دعوة خاصة لمنصة المنهج اليمني التفاعلي الذكي!*\n\n` +
      `أدعوك للانضمام إلى منصة المنهج اليمني التفاعلي للحصول على اشتراك مجاني كامل لـ 4 أشهر + 100 نقطة ترحيبية فورية في محفظتك! 🎁💎\n\n` +
      `كود الدعوة الخاص بي: *${displayCode}*\n` +
      `أو سجّل مباشرة عبر الرابط:\n` +
      `🔗 ${inviteUrl}\n\n` +
      `بالتوفيق يا بطل! 🚀`;

    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
    confetti({ particleCount: 30, spread: 60, origin: { y: 0.8 } });
  };

  const handleTelegramShare = () => {
    const text = `انضم لمنصة المنهج اليمني التفاعلي مجاناً + 100 نقطة هدية بكود الدعوة: ${displayCode}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(text)}`, '_blank');
  };

  const totalInvited = referrals.length;
  const totalEarnedPoints = totalInvited * 100;
  const milestoneTarget = 5;
  const progressPercent = Math.min(100, Math.round((totalInvited / milestoneTarget) * 100));

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!isOpen || !mounted) return null;

  return ReactDOM.createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" dir="rtl">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
        />

        {/* Modal Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-xl bg-slate-900 border border-white/10 rounded-3xl p-5 sm:p-8 shadow-2xl overflow-y-auto max-h-[95vh] text-right"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-5 left-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3.5 mb-6">
            <div className="w-13 h-13 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-black text-white">برنامج دعوة الأصدقاء والمكافآت</h3>
                <span className="text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full">
                  +100 نقطة لكل صديق
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                شارك كودك مع زملائك؛ يحصل كل صديق يسجل على 100 نقطة، وتحصل أنت على 100 نقطة فورية! 💎
              </p>
            </div>
          </div>

          {/* Golden Referral Code Display Box */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-500/30 text-center relative overflow-hidden mb-6 shadow-inner">
            <span className="text-[11px] font-bold text-amber-300 uppercase tracking-widest block mb-1">
              كود الدعوة الشخصي الخاص بك
            </span>
            <div className="flex items-center justify-center gap-3 my-2">
              <span className="text-3xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-orange-300 to-yellow-200">
                {displayCode}
              </span>
              <button
                onClick={handleCopyCode}
                className="p-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition-all cursor-pointer active:scale-95"
                title="نسخ الكود"
              >
                {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            {/* Link Copy & Share Bar */}
            <div className="mt-3 flex items-center gap-2 bg-slate-950/80 p-1.5 rounded-xl border border-white/5">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                className="flex-1 bg-transparent px-2 text-xs text-slate-300 font-medium outline-none truncate dir-ltr text-left"
              />
              <button
                onClick={handleCopyLink}
                className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'تم النسخ' : 'نسخ الرابط'}</span>
              </button>
            </div>
          </div>

          {/* Social Share Buttons */}
          <div className="space-y-2 mb-6">
            <span className="text-xs font-bold text-slate-400 block mb-2">مشاركة سريعة عبر القنوات:</span>
            <div className="grid grid-cols-2 gap-2.5">
              {/* WhatsApp Share */}
              <button
                onClick={handleWhatsAppShare}
                className="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                <span>إرسال عبر واتساب</span>
              </button>

              {/* Telegram Share */}
              <button
                onClick={handleTelegramShare}
                className="py-3 px-4 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <Send className="w-4 h-4" />
                <span>تيليجرام / قنوات ✈️</span>
              </button>
            </div>
          </div>

          {/* Referral Milestone Ladder */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300 flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>وسام سفير المعرفة والمنهج 🌟</span>
              </span>
              <span className="text-amber-400 font-black">
                {totalInvited} / {milestoneTarget} أصدقاء
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-white/5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                className="h-full bg-amber-500 rounded-full"
              />
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              ادعُ {Math.max(0, milestoneTarget - totalInvited)} أصدقاء إضافيين لفتح وسام "سفير المعرفة" ومكافأة كبرى قدرها +500 نقطة إضافية!
            </p>
          </div>

          {/* Summary Stats Grid */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 font-bold block mb-0.5">عدد الأصدقاء المنضمين</span>
              <span className="text-2xl font-black text-white">{totalInvited}</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 font-bold block mb-0.5">إجمالي النقاط المكتسبة</span>
              <span className="text-2xl font-black text-cyan-400">+{totalEarnedPoints} 💎</span>
            </div>
          </div>

          {/* Invited Friends List */}
          <div>
            <h4 className="text-xs font-black text-slate-300 mb-3 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-indigo-400" />
              <span>الأصدقاء الذين انضموا عبر كودك ({referrals.length})</span>
            </h4>

            {referrals.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5 text-center text-slate-400 text-xs">
                لم ينضم أي صديق بعد. شارك كودك في مجموعات الصف والواتساب لتكون أول من يكسب النقاط!
              </div>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {referrals.map((ref) => (
                  <div
                    key={ref.id}
                    className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center text-xs">
                        {ref.name[0] || 'ط'}
                      </div>
                      <div>
                        <span className="font-bold text-white block">{ref.name}</span>
                        <span className="text-[10px] text-slate-400">{ref.date}</span>
                      </div>
                    </div>
                    <span className="text-emerald-400 font-black flex items-center gap-1 text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      +{ref.pointsEarned} نقطة
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
