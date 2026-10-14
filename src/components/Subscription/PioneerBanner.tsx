import React, { useEffect, useState } from 'react';
import { Sparkles, Users, Clock, Award, CheckCircle2, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';

interface PioneerBannerProps {
  isPioneer?: boolean;
  pioneerNumber?: number;
  onExplorePlans?: () => void;
}

export const PioneerBanner: React.FC<PioneerBannerProps> = ({ isPioneer, pioneerNumber, onExplorePlans }) => {
  const [stats, setStats] = useState<{
    totalRegistered: number;
    totalPioneers: number;
    maxPioneers: number;
    remainingSeats: number;
    isAvailable: boolean;
  }>({
    totalRegistered: 3420,
    totalPioneers: 3420,
    maxPioneers: 5000,
    remainingSeats: 1580,
    isAvailable: true
  });

  useEffect(() => {
    fetch('/api/pioneer-status')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setStats({
            totalRegistered: data.totalRegistered,
            totalPioneers: data.totalPioneers,
            maxPioneers: data.maxPioneers,
            remainingSeats: data.remainingSeats,
            isAvailable: data.isAvailable
          });
        }
      })
      .catch(() => {});
  }, []);

  const progressPercent = Math.min(100, Math.round((stats.totalPioneers / stats.maxPioneers) * 100));

  if (isPioneer) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500/15 via-emerald-500/15 to-indigo-500/15 border-2 border-amber-400/40 p-5 sm:p-6 shadow-xl backdrop-blur-md"
        dir="rtl"
      >
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-right">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0">
              <Award className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  🌟 رائد المنصة {pioneerNumber ? `(#${pioneerNumber})` : ''}
                </span>
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  اشتراك سنوي شامل مجاني لمدة 365 يوماً
                </span>
              </div>
              <h3 className="text-lg font-black text-white mt-1">
                تهانينا! أنت من رواد التعليم الأوائل في منصة LMS Yemen
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                تتمتع بكامل ميزات المنصة مجاناً: كافة الدروس مفتوحة، الفصول الافتراضية، بنك المتأهب، وحلول الكتاب النموذجية!
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-emerald-950 border-2 border-emerald-500/40 p-5 sm:p-7 shadow-2xl"
      dir="rtl"
    >
      <div className="absolute top-0 left-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -z-0" />
      <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="text-right space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-black animate-pulse">
            <Sparkles className="w-3.5 h-3.5" />
            <span>منحة الرواد الأوائل لأبطال اليمن 🇾🇪</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white leading-tight">
            اشتراك سنوي شامل مجاناً لعام كامل لأول <span className="text-emerald-400">5,000 طالب وطالبة</span>!
          </h2>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            احصل فوراً على <strong>500 نقطة إنجاز هدية</strong> وافتح كافة الدروس، الفصول الافتراضية التفاعلية، بنك اختبارات المتأهب الوزاري، وحلول كتب المنهج مجاناً بدون دفع أي رسوم.
          </p>

          {/* Progress counter */}
          <div className="pt-2 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                المقاعد المحجوزة حتى الآن: <span className="text-white font-black">{stats.totalPioneers.toLocaleString()}</span>
              </span>
              <span className="text-amber-300 font-black flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                متبقي فقط: {stats.remainingSeats.toLocaleString()} مقعداً!
              </span>
            </div>

            <div className="w-full bg-slate-800/80 rounded-full h-2.5 overflow-hidden border border-white/10 p-0.5">
              <div 
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 transition-all duration-1000 shadow-sm shadow-emerald-500/50"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="shrink-0 flex flex-col items-center gap-2 w-full md:w-auto">
          <button
            onClick={onExplorePlans}
            className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-sm shadow-lg shadow-emerald-600/30 transition-all transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <span>احجز مقعدك واكسب 500 نقطة 🎁</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <span className="text-[10px] text-slate-400 font-bold">بدون بطاقة بنكية - تسجيل مباشر في 30 ثانية</span>
        </div>
      </div>
    </motion.div>
  );
};
