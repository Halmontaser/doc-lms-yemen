import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Gift,
  Flame,
  FlaskConical,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Gem,
  Award,
  Bot,
  Compass,
  Zap
} from 'lucide-react';

export interface AnimatedMotivationCardsProps {
  isGuest: boolean;
  userRole?: string;
  fullName?: string | null;
  selectedGrade?: string;
  gemsBalance?: number;
  isGracePeriodActive?: boolean;
  onNavigateSubscriptions?: () => void;
  onNavigateAuth?: () => void;
}

interface MotivationCardItem {
  id: string;
  category: string;
  categoryIcon: React.ElementType;
  badgeBg: string;
  badgeText: string;
  title: string;
  highlightText?: string;
  description: string;
  gradientBg: string;
  borderColor: string;
  glowColor: string;
  actionText?: string;
  actionIcon?: React.ElementType;
  onAction?: () => void;
  statBadge?: {
    icon: React.ElementType;
    label: string;
    value?: string | number;
    color: string;
  };
}

export const AnimatedMotivationCards: React.FC<AnimatedMotivationCardsProps> = ({
  isGuest,
  userRole = 'student',
  fullName,
  selectedGrade = '10',
  gemsBalance = 0,
  isGracePeriodActive = true,
  onNavigateSubscriptions,
  onNavigateAuth
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const displayName = fullName?.trim() || (isGuest ? 'بطل المستقبل' : 'طالب متميز');

  // Build the 5 dynamic cards
  const cards: MotivationCardItem[] = [
    // 1. هوية البطل والمنصة الوطنية
    {
      id: 'learner-identity',
      category: 'المنصة الوطنية للتعليم التفاعلي الذكي 🇾🇪',
      categoryIcon: Sparkles,
      badgeBg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
      badgeText: 'المنصة الوطنية للتعليم التفاعلي الذكي 🇾🇪',
      title: isGuest ? `أهلاً بك يا ${displayName} 🌟` : `مرحباً بك مجدداً يا ${displayName} 🌟`,
      description: isGuest
        ? 'طالب زائر • استمتع بالمعاينة المجانية المفتوحة للدرس الأول من كل مقرر دراسي. انضم الآن لتفعيل كامل المحفظة!'
        : `أنت في مسار الصف ${selectedGrade} • واصل رحلة التعلم التفاعلي والوصول إلى القمة الدراسية بثقة.`,
      gradientBg: 'from-emerald-950/70 via-slate-900/90 to-teal-950/70',
      borderColor: 'border-emerald-500/30 hover:border-emerald-400/60',
      glowColor: 'bg-emerald-500/15',
      actionText: isGuest ? 'انضم واحصل على +500 نقطة' : 'لوحة تقدمي الدراسي',
      actionIcon: isGuest ? Gift : ArrowRight,
      onAction: isGuest ? onNavigateAuth : onNavigateSubscriptions,
      statBadge: isGuest
        ? { icon: Gift, label: 'هدية التسجيل', value: '500 نقطة 💎', color: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20' }
        : { icon: Gem, label: 'رصيد النقاط', value: `${gemsBalance} نقطة 💎`, color: 'text-amber-300 bg-amber-500/10 border-amber-500/20' }
    },

    // 2. فترة الإطلاق الذهبية والاشتراكات
    {
      id: 'launch-offer',
      category: 'عرض الإطلاق الترويجي الذهبي 🎁',
      categoryIcon: Gift,
      badgeBg: 'bg-amber-500/15 border-amber-500/30 text-amber-300',
      badgeText: 'أول 4 أشهر مجاناً 100%',
      title: 'انطلاقة المدرسة الرقمية الذكية',
      description: 'كافة المناهج المطورة والكتب التفاعلية مفتوحة مجاناً لكافة طلاب اليمن مع حفظ نقاط الإنجاز دائماً في محفظتك!',
      gradientBg: 'from-amber-950/60 via-slate-900/90 to-slate-950/90',
      borderColor: 'border-amber-500/30 hover:border-amber-400/60',
      glowColor: 'bg-amber-500/15',
      actionText: 'استكشف محفظة النقاط ومزايا الرواد',
      actionIcon: Gem,
      onAction: onNavigateSubscriptions,
      statBadge: {
        icon: Zap,
        label: 'ميزة الرواد الأوائل',
        value: 'Pioneer VIP 🌟',
        color: 'text-amber-300 bg-amber-500/10 border-amber-500/20'
      }
    },

    // 3. حافز اليوم وعزيمة البطل
    {
      id: 'daily-motivation',
      category: 'حافز اليوم والعزيمة 🚀',
      categoryIcon: Flame,
      badgeBg: 'bg-rose-500/15 border-rose-500/30 text-rose-300',
      badgeText: 'طموحك يبني مستقبل اليمن 🇾🇪',
      title: 'كل درس تنجزه يقربك خطوة نحو حلمك',
      description: '«العلم نور وعزيمتك أقوى من كل الصعاب.. ثابر واجعل من كل دقيقة فرصة للتفوق والامتياز المشرف!»',
      gradientBg: 'from-rose-950/60 via-slate-900/90 to-purple-950/60',
      borderColor: 'border-rose-500/30 hover:border-rose-400/60',
      glowColor: 'bg-rose-500/15',
      actionText: 'تحدي اليوم: أكمل درساً وحقق 100%',
      actionIcon: Flame,
      statBadge: {
        icon: Flame,
        label: 'سلسلة الإنجاز',
        value: 'Daily Streak 🔥',
        color: 'text-rose-300 bg-rose-500/10 border-rose-500/20'
      }
    },

    // 4. تقنيات التعلم الحديثة ومعامل PhET
    {
      id: 'ai-and-labs',
      category: 'المعامل التفاعلية والذكاء الاصطناعي 🔬',
      categoryIcon: FlaskConical,
      badgeBg: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300',
      badgeText: 'المعمل الافتراضي & المعلم الذكي AI',
      title: 'محاكاة علمية وشرح فوري بالذكاء الاصطناعي',
      description: 'جرّب المعامل الافتراضية ثلاثية الأبعاد في الفيزياء والكيمياء، واطلب مساعدة المساعد الذكي لتبسيط المفاهيم الصعبة.',
      gradientBg: 'from-cyan-950/60 via-slate-900/90 to-blue-950/70',
      borderColor: 'border-cyan-500/30 hover:border-cyan-400/60',
      glowColor: 'bg-cyan-500/15',
      actionText: 'استكشف معامل العلوم والتجارب',
      actionIcon: FlaskConical,
      statBadge: {
        icon: Bot,
        label: 'مساعد دراسي فوري',
        value: 'المعلم الذكي AI ⚡',
        color: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/20'
      }
    },

    // 5. بنوك الأسئلة والأتمتة الوزارية
    {
      id: 'ministerial-exams',
      category: 'الشهادات العامة والأساسية 📚',
      categoryIcon: GraduationCap,
      badgeBg: 'bg-violet-500/15 border-violet-500/30 text-violet-300',
      badgeText: 'الصف التاسع والثالث الثانوي',
      title: 'أتمتة بنوك الأسئلة والتدريبات',
      description: 'تدرب على آلاف الأسئلة التفاعلية المتوافقة مع موضوعات المناهج الدراسية في اليمن، مع تصحيح ذكي فوري ومفصل.',
      gradientBg: 'from-violet-950/60 via-slate-900/90 to-indigo-950/70',
      borderColor: 'border-violet-500/30 hover:border-violet-400/60',
      glowColor: 'bg-violet-500/15',
      actionText: 'بدء اختبار تجريبي مؤتمت',
      actionIcon: GraduationCap,
      statBadge: {
        icon: Award,
        label: 'بنوك أسئلة شاملة',
        value: 'تدريب ذكي 100%',
        color: 'text-violet-300 bg-violet-500/10 border-violet-500/20'
      }
    }
  ];

  // Scroll to a specific card index
  const scrollToIndex = useCallback((index: number) => {
    if (!containerRef.current) return;
    const clampedIndex = (index + cards.length) % cards.length;
    const cardElement = containerRef.current.children[clampedIndex] as HTMLElement;
    if (cardElement) {
      containerRef.current.scrollTo({
        left: cardElement.offsetLeft - containerRef.current.offsetLeft,
        behavior: 'smooth'
      });
      setActiveIndex(clampedIndex);
    }
  }, [cards.length]);

  const handleNext = () => scrollToIndex(activeIndex + 1);
  const handlePrev = () => scrollToIndex(activeIndex - 1);

  // Auto-cycle through cards every 6 seconds when not hovered
  useEffect(() => {
    if (isHovered) return;
    const interval = setInterval(() => {
      setActiveIndex(prev => {
        const next = (prev + 1) % cards.length;
        if (containerRef.current) {
          const cardElement = containerRef.current.children[next] as HTMLElement;
          if (cardElement) {
            containerRef.current.scrollTo({
              left: cardElement.offsetLeft - containerRef.current.offsetLeft,
              behavior: 'smooth'
            });
          }
        }
        return next;
      });
    }, 6500);

    return () => clearInterval(interval);
  }, [isHovered, cards.length]);

  // Update active dot index on manual scroll
  const handleScroll = () => {
    if (!containerRef.current) return;
    const scrollLeft = containerRef.current.scrollLeft;
    const width = containerRef.current.clientWidth;
    // Calculate nearest card
    let closestIndex = 0;
    let minDistance = Infinity;
    Array.from(containerRef.current.children).forEach((child, idx) => {
      const el = child as HTMLElement;
      const distance = Math.abs(el.offsetLeft - containerRef.current!.offsetLeft - scrollLeft);
      if (distance < minDistance) {
        minDistance = distance;
        closestIndex = idx;
      }
    });
    setActiveIndex(closestIndex);
  };

  return (
    <div
      className="relative w-full select-none"
      dir="rtl"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={() => setIsHovered(true)}
      onTouchEnd={() => setIsHovered(false)}
    >
      {/* Cards Deck Container (Horizontal Snap Carousel) */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex items-stretch gap-3 sm:gap-4 overflow-x-auto scrollbar-none snap-x snap-mandatory py-1 px-1 scroll-smooth"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {cards.map((card, index) => {
          const CategoryIcon = card.categoryIcon;
          const ActionIcon = card.actionIcon || ArrowRight;
          const StatIcon = card.statBadge?.icon;

          return (
            <motion.div
              key={card.id}
              whileHover={{ y: -3, scale: 1.008 }}
              transition={{ duration: 0.2 }}
              className={`min-w-[290px] sm:min-w-[340px] md:min-w-[400px] flex-1 shrink-0 snap-center sm:snap-start relative rounded-2xl sm:rounded-3xl p-4 sm:p-5 bg-gradient-to-br ${card.gradientBg} border ${card.borderColor} shadow-xl backdrop-blur-xl flex flex-col justify-between overflow-hidden transition-all duration-300 group cursor-pointer`}
              onClick={() => card.onAction?.()}
            >
              {/* Ambient Glow in the background */}
              <div className={`absolute -top-12 -right-12 w-36 h-36 ${card.glowColor} rounded-full blur-2xl pointer-events-none group-hover:scale-125 transition-transform duration-500`} />
              <div className="absolute -bottom-10 -left-10 w-28 h-28 bg-white/5 rounded-full blur-xl pointer-events-none" />

              {/* Card Header: Category Badge + Stat Pill */}
              <div className="relative z-10 flex items-center justify-between gap-2 mb-2.5">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border ${card.badgeBg} shadow-2xs`}>
                  <CategoryIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[200px]">{card.badgeText}</span>
                </span>

                {card.statBadge && StatIcon && (
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black border ${card.statBadge.color}`}>
                    <StatIcon className="w-3 h-3 shrink-0" />
                    <span>{card.statBadge.value || card.statBadge.label}</span>
                  </span>
                )}
              </div>

              {/* Card Body: Title & Rich Description */}
              <div className="relative z-10 space-y-1.5 mb-3 flex-1">
                <h3 className="text-sm sm:text-base font-black text-white group-hover:text-emerald-300 transition-colors leading-snug">
                  {card.title}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed line-clamp-2 sm:line-clamp-3">
                  {card.description}
                </p>
              </div>

              {/* Card Footer: Action Micro-Link / Button */}
              {card.actionText && (
                <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-emerald-400 group-hover:text-emerald-300 group-hover:underline flex items-center gap-1 transition-all">
                    <span>{card.actionText}</span>
                    <ActionIcon className="w-3.5 h-3.5 group-hover:translate-x-[-2px] transition-transform" />
                  </span>
                  <span className="text-[10px] font-bold text-slate-400/80">
                    {index + 1} من {cards.length}
                  </span>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Navigation Controls: Floating Arrows & Pagination Dots */}
      <div className="flex items-center justify-between mt-2.5 px-2">
        {/* Pagination Dots */}
        <div className="flex items-center gap-1.5">
          {cards.map((card, idx) => (
            <button
              key={card.id}
              onClick={() => scrollToIndex(idx)}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                activeIndex === idx
                  ? 'w-6 bg-gradient-to-r from-emerald-400 to-cyan-400'
                  : 'w-2 bg-slate-700 hover:bg-slate-500'
              }`}
              title={card.category}
              aria-label={`انتقل إلى ${card.title}`}
            />
          ))}
        </div>

        {/* Carousel Arrow Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={handlePrev}
            className="w-7 h-7 rounded-lg bg-slate-900/80 border border-white/10 hover:border-emerald-500/40 text-slate-300 hover:text-white flex items-center justify-center transition-all shadow-md active:scale-95 cursor-pointer"
            title="البطاقة السابقة"
            aria-label="البطاقة السابقة"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={handleNext}
            className="w-7 h-7 rounded-lg bg-slate-900/80 border border-white/10 hover:border-emerald-500/40 text-slate-300 hover:text-white flex items-center justify-center transition-all shadow-md active:scale-95 cursor-pointer"
            title="البطاقة التالية"
            aria-label="البطاقة التالية"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
