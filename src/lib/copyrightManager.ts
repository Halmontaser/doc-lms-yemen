/**
 * Copyright Policy & Asset Management for LMS Yemen / MoE Yemen / OpenMAIC.
 * 
 * Central registry mapping curriculum assets, printable documents, and lesson activities
 * to their authoritative intellectual property owners.
 */

export type CopyrightOwner = 'moe' | 'lms' | 'external_directory';

export interface CopyrightBadge {
  owner: CopyrightOwner;
  badgeLabel: string;
  legalNotice: string;
  isExternalDirectory: boolean;
  colorClass: string;
}

export const COPYRIGHT_POLICIES: Record<CopyrightOwner, { label: string; notice: string; microNotice: string }> = {
  moe: {
    label: 'وزارة التربية والتعليم - الجمهورية اليمنية',
    notice: '© جميع حقوق المناهج والكتب المدرسية والاختبارات محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية 🇾🇪',
    microNotice: '© وزارة التربية والتعليم 🇾🇪'
  },
  lms: {
    label: 'منصة مدرستي الذكية LMS Yemen / OpenMAIC',
    notice: '© جميع حقوق الأنشطة التفاعلية والبرمجيات مطورة ومحمية بواسطة LMS Yemen / OpenMAIC 🖥️',
    microNotice: '© LMS Yemen / OpenMAIC 🖥️'
  },
  external_directory: {
    label: 'المؤلفون وقنوات النشر الأصلية (دليل تعليمي)',
    notice: '© حقوق المحتوى محفوظة لمؤلفيه وقنوات النشر الأصلية • تعمل المنصة كدليل ومفهرس تعليمي 📺',
    microNotice: '© دليل يوتيوب للمؤلفين 📺'
  }
};

/**
 * 7 Core Lesson Activity Categories and their copyright attribution
 */
export const ACTIVITY_COPYRIGHT_REGISTRY: Record<string, CopyrightBadge> = {
  // 1. Printed Pages extracted from MoE PDF Books
  printed: {
    owner: 'moe',
    badgeLabel: 'كتاب وزاري رسمي',
    legalNotice: '© جميع حقوق الكتب والمناهج المدرسية محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية 🇾🇪',
    isExternalDirectory: false,
    colorClass: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
  },

  // 2. Interactive HTML Courseware
  html_file: {
    owner: 'lms',
    badgeLabel: 'محتوى تفاعلي رقمي',
    legalNotice: '© حقوق المحتوى التفاعلي والبرمجي محفوظة لمنصة مدرستي الذكية LMS Yemen / OpenMAIC 🖥️',
    isExternalDirectory: false,
    colorClass: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
  },
  html_view: {
    owner: 'lms',
    badgeLabel: 'عرض تفاعلي',
    legalNotice: '© حقوق العرض التفاعلي محفوظة لمنصة LMS Yemen / OpenMAIC 🖥️',
    isExternalDirectory: false,
    colorClass: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
  },
  engyup: {
    owner: 'lms',
    badgeLabel: 'مشغل إنجي أب الذكي',
    legalNotice: '© حقوق المشغل التفاعلي محفوظة لمنصة LMS Yemen 🖥️',
    isExternalDirectory: false,
    colorClass: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
  },

  // 3. Virtual 3D Classrooms
  classrooms: {
    owner: 'lms',
    badgeLabel: 'فصل 3D تفاعلي',
    legalNotice: '© تكنولوجيا الفصول الافتراضية ثلاثية الأبعاد مطورة بواسطة LMS Yemen / OpenMAIC 🎓',
    isExternalDirectory: false,
    colorClass: 'bg-purple-500/10 text-purple-300 border-purple-500/30'
  },

  // 4. STEM Labs & Simulations
  simulations: {
    owner: 'lms',
    badgeLabel: 'معمل ومحاكاة علمية',
    legalNotice: '© بيئة المحاكاة التفاعلية مدمجة ومؤتمتة عبر منصة مدرستي الذكية LMS Yemen 🔬',
    isExternalDirectory: false,
    colorClass: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
  },
  edu_games: {
    owner: 'lms',
    badgeLabel: 'نشاط تفاعلي ممتع',
    legalNotice: '© الأنشطة التفاعلية مرخصة ومطورة لمنصة مدرستي الذكية LMS Yemen 🎮',
    isExternalDirectory: false,
    colorClass: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
  },

  // 5. Flashcards & Interactive Slides
  flashcards: {
    owner: 'lms',
    badgeLabel: 'بطاقات استذكار ذكية',
    legalNotice: '© تصميم وبطاقات الاستذكار محفوظة لمنصة مدرستي الذكية LMS Yemen 💡',
    isExternalDirectory: false,
    colorClass: 'bg-amber-500/10 text-amber-300 border-amber-500/30'
  },
  slides: {
    owner: 'lms',
    badgeLabel: 'عروض تقديمية',
    legalNotice: '© العروض التقديمية التفاعلية محفوظة لمنصة LMS Yemen 📊',
    isExternalDirectory: false,
    colorClass: 'bg-amber-500/10 text-amber-300 border-amber-500/30'
  },

  // 6. Quizzes & Tests
  questions: {
    owner: 'lms',
    badgeLabel: 'أسئلة وتقويم مؤتمت',
    legalNotice: '© نظام التقييم والأسئلة التفاعلية مؤتمت عبر منصة مدرستي الذكية LMS Yemen 📝',
    isExternalDirectory: false,
    colorClass: 'bg-blue-500/10 text-blue-300 border-blue-500/30'
  },
  practices: {
    owner: 'lms',
    badgeLabel: 'تدريبات وتمارين',
    legalNotice: '© التمارين والتدريبات التفاعلية مطورة ومؤتمتة عبر منصة مدرستي الذكية LMS Yemen ✍️',
    isExternalDirectory: false,
    colorClass: 'bg-blue-500/10 text-blue-300 border-blue-500/30'
  },
  challenges: {
    owner: 'lms',
    badgeLabel: 'تحديات ومسابقات',
    legalNotice: '© تحديات التنافس المعرفي مطورة حصرياً عبر منصة مدرستي الذكية LMS Yemen ⚔️',
    isExternalDirectory: false,
    colorClass: 'bg-purple-500/10 text-purple-300 border-purple-500/30'
  },
  test: {
    owner: 'lms',
    badgeLabel: 'اختبار تجريبي مؤتمت',
    legalNotice: '© اختبار مؤتمت رقمياً عبر منصة LMS Yemen ⏱️',
    isExternalDirectory: false,
    colorClass: 'bg-blue-500/10 text-blue-300 border-blue-500/30'
  },
  almotahib: {
    owner: 'lms',
    badgeLabel: 'بنك أسئلة المتأهب',
    legalNotice: '© أسئلة التقويم الوزاري مؤتمتة رقمياً عبر بنك المتأهب - LMS Yemen 🏆',
    isExternalDirectory: false,
    colorClass: 'bg-blue-500/10 text-blue-300 border-blue-500/30'
  },

  // 7. Educational Videos & External Media
  videos: {
    owner: 'external_directory',
    badgeLabel: 'فيديو تعليمي خارجي',
    legalNotice: '© حقوق الفيديو محفوظة لقنوات النشر والمؤلفين الأصليين • المنصة دليل ومفهرس تعليمي 📺',
    isExternalDirectory: true,
    colorClass: 'bg-rose-500/10 text-rose-300 border-rose-500/30'
  },
  generated_video: {
    owner: 'lms',
    badgeLabel: 'فيديو شارح مولد',
    legalNotice: '© المقاطع الإرشادية والمولدة بالذكاء الاصطناعي تابعة لمنصة مدرستي الذكية LMS Yemen 🎬',
    isExternalDirectory: false,
    colorClass: 'bg-purple-500/10 text-purple-300 border-purple-500/30'
  },
  youtube_resources: {
    owner: 'external_directory',
    badgeLabel: 'قناة يوتيوب تربوية',
    legalNotice: '© حقوق المحتوى محفوظة لأصحاب القنوات • منصة LMS Yemen دليل تعليمي غير تجاري 🎥',
    isExternalDirectory: true,
    colorClass: 'bg-rose-500/10 text-rose-300 border-rose-500/30'
  }
};

/**
 * Returns the copyright badge details for a given activity key
 */
export function getActivityCopyright(activityKey?: string): CopyrightBadge {
  if (!activityKey) {
    return ACTIVITY_COPYRIGHT_REGISTRY.html_file;
  }
  const cleanKey = activityKey.toLowerCase().trim();
  return ACTIVITY_COPYRIGHT_REGISTRY[cleanKey] || {
    owner: 'lms',
    badgeLabel: 'نشاط تعليمي',
    legalNotice: COPYRIGHT_POLICIES.lms.notice,
    isExternalDirectory: false,
    colorClass: 'bg-slate-500/10 text-slate-300 border-slate-500/30'
  };
}
