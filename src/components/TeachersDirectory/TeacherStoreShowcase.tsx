import React, { useState, useEffect } from 'react';
import { 
  ShoppingBag, 
  Sparkles, 
  Users, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  Zap, 
  Coins, 
  Radio, 
  Sliders, 
  Layers, 
  ArrowRight,
  ShieldCheck,
  Video,
  Award
} from 'lucide-react';
import { motion } from 'motion/react';
import { 
  TeacherProfile, 
  TeacherTutoringOffering, 
  TeacherAvailabilitySlot, 
  teacherService 
} from '../../services/teacherService';
import { Button } from '../ui';

interface TeacherStoreShowcaseProps {
  teacher: TeacherProfile;
  isOwner?: boolean;
  onOpenBooking: (offering?: TeacherTutoringOffering) => void;
  onManageStore?: () => void;
}

const ARABIC_DAYS: Record<string, string> = {
  saturday: 'السبت',
  sunday: 'الأحد',
  monday: 'الإثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة'
};

export const TeacherStoreShowcase: React.FC<TeacherStoreShowcaseProps> = ({
  teacher,
  isOwner = false,
  onOpenBooking,
  onManageStore
}) => {
  const [offerings, setOfferings] = useState<TeacherTutoringOffering[]>([]);
  const [availability, setAvailability] = useState<TeacherAvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadStore() {
      try {
        const [offData, availData] = await Promise.all([
          teacherService.getTeacherOfferings(teacher.id),
          teacherService.getTeacherAvailability(teacher.id)
        ]);
        if (isMounted) {
          setOfferings(offData);
          setAvailability(availData);
        }
      } catch (err) {
        console.warn('TeacherStoreShowcase load error:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadStore();
    return () => { isMounted = false; };
  }, [teacher.id]);

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* ── 1. Hero Store Header ────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-sky-950 via-slate-900 to-indigo-950 border border-sky-500/20 p-5 sm:p-7 shadow-xl">
        <div className="absolute top-0 left-0 w-72 h-72 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold">
              <ShoppingBag className="w-3.5 h-3.5 text-sky-400" />
              <span>متجر الجلسات الخصوصية والاستذكار التفاعلي المباشر</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-white">
              باقات التدريس والمراجعة المركزة مع {teacher.full_name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              احجز موعد جلستك التعليمية مباشرة وفق جدول الأستاذ المتاح. نوفر خيارات الجلسات الفردية الخاصة (1-on-1)، المجموعات التفاعلية، وورش مراجعة الأتمتة الوزارية بالريال اليمني أو بنقاط المنصة.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 w-full sm:w-auto">
            <Button
              variant="primary"
              size="md"
              onClick={() => onOpenBooking()}
              className="font-black shadow-lg shadow-sky-600/30 min-h-[44px]"
            >
              <Zap className="w-4 h-4 ml-1.5 text-amber-300 fill-amber-300" />
              <span>احجز جلستك الآن ⚡</span>
            </Button>

            {isOwner && onManageStore && (
              <button
                type="button"
                onClick={onManageStore}
                className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 border border-white/10 shadow-sm cursor-pointer active:scale-95 min-h-[44px]"
              >
                <Sliders className="w-3.5 h-3.5 text-sky-400" />
                <span>إدارة المتجر والمواعيد ⚙️</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── 2. Pricing & Tutoring Packages ──────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-5 rounded-full bg-sky-500" />
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              باقات الجلسات التعليمية المتاحة:
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            تُعقد الجلسات عبر <strong className="text-sky-600 dark:text-sky-400">قاعة البث التفاعلية المباشرة</strong>
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-400">جاري تحميل باقات المتجر...</div>
        ) : offerings.length === 0 ? (
          <div className="p-8 text-center rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              لم يتم إضافة باقات محددة حالياً. يمكنك طلب موعد استذكار وتقوية مخصص مباشرة مع الأستاذ.
            </p>
            <div className="flex justify-center pt-1">
              <Button
                variant="primary"
                size="sm"
                onClick={() => onOpenBooking()}
                className="font-bold min-h-[44px]"
              >
                <Zap className="w-3.5 h-3.5 ml-1.5 text-amber-300" />
                <span>حجز جلسة استذكار مخصصة</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {offerings.map(offering => {
              const isOneOnOne = offering.session_type === 'one_on_one';
              const isGroup = offering.session_type === 'small_group';

              return (
                <motion.div
                  key={offering.id}
                  whileHover={{ y: -3 }}
                  className={`bg-white dark:bg-slate-900 border rounded-3xl p-5 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between ${
                    isOneOnOne
                      ? 'border-sky-500/30 ring-1 ring-sky-500/20'
                      : isGroup
                        ? 'border-emerald-500/30 ring-1 ring-emerald-500/20'
                        : 'border-purple-500/30'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Header badge & title */}
                    <div className="flex items-start justify-between gap-2">
                      <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${
                        isOneOnOne
                          ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-800'
                          : isGroup
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                            : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-800'
                      }`}>
                        {isOneOnOne ? 'جلسة خصوصية 1-on-1 🎯' : isGroup ? 'مجموعة تفاعلية (2-6) 👥' : 'ورشة أتمتة وزارية 🏆'}
                      </span>

                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{offering.duration_minutes} دقيقة</span>
                      </span>
                    </div>

                    <div>
                      <h4 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                        {offering.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-3 leading-relaxed font-normal">
                        {offering.description}
                      </p>
                    </div>

                    {/* Pricing Box (Dual Currency) */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold block">خيارات الدفع المتاحة:</span>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 flex items-baseline gap-1">
                          <span>{offering.price_yer.toLocaleString('ar-YE')}</span>
                          <span className="text-[11px] font-bold text-slate-500">ر.ي</span>
                        </div>
                        <div className="text-xs sm:text-sm font-black text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          <span>{offering.price_points}</span>
                          <span className="text-[10px] text-slate-400 font-bold">نقطة 💎</span>
                        </div>
                      </div>
                    </div>

                    {/* Features checklist */}
                    {offering.features && offering.features.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {offering.features.map((feat, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            <span className="leading-tight">{feat}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Booking CTA button */}
                  <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
                    <Button
                      variant={isOneOnOne ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => onOpenBooking(offering)}
                      className="w-full font-black min-h-[44px] justify-center"
                    >
                      <Zap className="w-3.5 h-3.5 ml-1 text-amber-400" />
                      <span>احجز هذه الجلسة الآن</span>
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── 3. Weekly Availability Schedule ─────────────────────────────────── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-sky-500" />
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                جدول التوفر ومواعيد التدريس الأسبوعية
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                المواعيد الثابتة المعتمدة للأستاذ خلال الأسبوع لإقامة الجلسات وحل الاستفسارات.
              </p>
            </div>
          </div>

          <span className="text-[11px] px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/20">
            متاح للحجز عبر المعالج ✓
          </span>
        </div>

        {availability.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">لم يتم تحديد مواعيد أسبوعية بعد.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {availability.map(slot => (
              <div
                key={slot.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 space-y-1.5 text-center"
              >
                <span className="text-xs font-black text-slate-900 dark:text-white block">
                  {ARABIC_DAYS[slot.day_of_week] || slot.day_of_week}
                </span>
                <span className="text-xs font-bold text-sky-600 dark:text-sky-400 block font-mono" dir="ltr">
                  {slot.start_time} - {slot.end_time}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold block">
                  مفتوح للحجز
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── 4. Clarified Terminology Callout ─────────────────────────────────── */}
      <div className="p-4 rounded-2xl bg-sky-500/5 border border-sky-500/20 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
        <Radio className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-bold text-slate-900 dark:text-white">
            بيئة البث التفاعلي المعتمدة:
          </p>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            تُعقد الجلسات الخصوصية في <strong>قاعة البث التفاعلية الذكية</strong> المجهزة بالصوت الخفيف (المناسب لشبكات 2G/3G في اليمن) والسبورة وحلول الأتمتة الوزارية، وتختلف عن <strong>الفصول المدرسية وشعب المقررات</strong> واستوديو <strong>محاكاة الدرس OpenMAIC</strong> المخصص لتشغيل الدروس التفاعلية الذكية.
          </p>
        </div>
      </div>
    </div>
  );
};
