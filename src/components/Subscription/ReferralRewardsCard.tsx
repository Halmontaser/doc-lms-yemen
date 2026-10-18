import React, { useState } from 'react';
import { Gift, Copy, Check, Send, Users, Sparkles, Share2 } from 'lucide-react';
import { motion } from 'motion/react';
import { WhatsAppIcon } from '../ui';

interface ReferralRewardsCardProps {
  referralCode?: string;
}

export const ReferralRewardsCard: React.FC<ReferralRewardsCardProps> = ({ referralCode }) => {
  const [copied, setCopied] = useState(false);

  const code = referralCode || 'YEMEN2026';
  const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
  const inviteUrl = `${appOrigin}/auth?ref=${code}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      `سلام يا غالي 👋\nلقيت لك أفضل منصة تعليمية للمنهج اليمني التفاعلي فيها معامل ومعلم ذكي وبنك امتحانات الأتمتة الوزارية! 🔥\n\nوالأجمل: أول 5,000 طالب مسجلين بيحصلوا على اشتراك سنوي مجاني شامل لعام كامل! 🎁\n\nسجل واستخدم كود الدعوة حقي عشان تاخذ 50 نقطة ترحيبية فوراً:\nكود الدعوة: ${code}\nرابط التسجيل: ${inviteUrl}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <div className="bg-gradient-to-br from-indigo-950/80 via-slate-900 to-purple-950/80 rounded-3xl border border-indigo-500/30 p-5 sm:p-7 shadow-xl text-right relative overflow-hidden" dir="rtl">
      <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -z-0" />

      <div className="relative z-10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-purple-500/30 shrink-0">
              <Gift className="w-6 h-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-black mb-1">
                <Sparkles className="w-3 h-3" />
                <span>برنامج مكافآت الإحالة والمشاركة (Win-Win)</span>
              </div>
              <h3 className="text-lg font-black text-white">ادعُ زملاءك للدراسة واكسبوا معاً 🎁</h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <span className="text-[10px] text-slate-400 block font-bold">لكل صديق يسجل</span>
              <span className="text-sm font-black text-amber-400">+100 نقطة إنجاز</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <span className="text-[10px] text-slate-400 block font-bold">لصديقك المنضم</span>
              <span className="text-sm font-black text-emerald-400">+50 نقطة ترحيبية</span>
            </div>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          شارك كود الدعوة أو الرابط المباشر مع زملائك في المدرسة أو في مجموعات واتساب وتيليجرام. فور تسجيل أي صديق، يضاف لرصيدك 100 نقطة وتضاف 50 نقطة لحسابه لفتح الدروس فوراً!
        </p>

        {/* Code Bar & Share Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
          <div className="w-full sm:flex-1 bg-slate-950/80 border border-white/10 rounded-2xl p-2.5 px-4 flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold">كود الدعوة الخاص بك:</span>
            <span className="font-mono text-sm font-black text-cyan-300 tracking-wider bg-cyan-500/10 px-3 py-1 rounded-lg border border-cyan-500/20">
              {code}
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleCopyLink}
              className="flex-1 sm:flex-none px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 border border-white/10"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'تم نسخ الرابط!' : 'نسخ الرابط'}</span>
            </button>

            <button
              onClick={handleWhatsAppShare}
              className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black transition-all shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span>مشاركة عبر واتساب</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
