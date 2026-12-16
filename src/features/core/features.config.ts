import {
  FeatureAccessState,
  FeatureCategory,
  FeatureId,
  RedeemFeatureType,
  ResolvedFeature,
  ResolvedFeaturesMap,
} from './types';

export interface FeatureConfigItem {
  id: FeatureId;
  defaultEnabled: boolean;
  defaultState: FeatureAccessState;
  envVar?: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  icon: string;
  category: FeatureCategory;
  unlockCost: number;
  requiresSubscription: boolean;
  redeemFeatureType?: RedeemFeatureType;
  isCore: boolean;
  sortOrder: number;
  routes?: string[];
  apiPrefixes?: string[];
}

export const FEATURES_CONFIG: Record<string, FeatureConfigItem> = {
  'student-tracking': {
    id: 'student-tracking',
    defaultEnabled: true,
    defaultState: 'enabled',
    envVar: 'VITE_FEATURE_STUDENT_TRACKING',
    name: 'Student Activity & Session Tracking',
    nameAr: 'تتبع نشاط وجلسات الطالب',
    description: 'Core xAPI-powered student activity and online/offline session tracking synced with CourseViewer2 assets and Parent/Student dashboards',
    descriptionAr: 'نظام تتبع الجلسات والأنشطة الدراسية (متصل وبدون إنترنت) عبر xAPI ومزامنته مع لوحة الطالب وولي الأمر وCourseViewer2',
    icon: 'Activity',
    category: 'analytics',
    unlockCost: 0,
    requiresSubscription: false,
    isCore: true,
    sortOrder: 0,
    routes: ['/progress'],
    apiPrefixes: ['/api/tracking', '/api/xapi'],
  },
  'social-hub': {
    id: 'social-hub',
    defaultEnabled: true,
    defaultState: 'enabled',
    envVar: 'VITE_FEATURE_SOCIAL_HUB',
    name: 'Social Hub',
    nameAr: 'ملتقى الطلاب',
    description: 'Student social feed, resource sharing, friendships, and peer points gifting',
    descriptionAr: 'مجتمع طلابي تفاعلي، تبادل المذكرات والملخصات المنهجية، الصداقة وإهداء النقاط',
    icon: 'MessagesSquare',
    category: 'social',
    unlockCost: 0,
    requiresSubscription: false,
    isCore: false,
    sortOrder: 1,
    routes: ['/social'],
    apiPrefixes: ['/api/social'],
  },
  'chat': {
    id: 'chat',
    defaultEnabled: true,
    defaultState: 'enabled',
    envVar: 'VITE_FEATURE_CHAT',
    name: 'Chat & Contacts',
    nameAr: 'المحادثات والتواصل',
    description: 'Direct messaging and contacts directory across students, teachers, and parents',
    descriptionAr: 'المحادثات المباشرة الفورية، دليل جهات الاتصال، والتواصل بين الطلاب والمعلمين وأولياء الأمور',
    icon: 'MessageSquare',
    category: 'social',
    unlockCost: 0,
    requiresSubscription: false,
    isCore: false,
    sortOrder: 2,
    routes: ['/chat', '/messages', '/contacts'],
  },
  'study-party': {
    id: 'study-party',
    defaultEnabled: true,
    defaultState: 'enabled',
    envVar: 'VITE_FEATURE_STUDY_PARTY',
    name: 'Study Party',
    nameAr: 'غرف المذاكرة الجماعية',
    description: 'Solo and peer study focus rooms with Pomodoro timer and low-bandwidth voice',
    descriptionAr: 'غرف التركيز والاستذكار الفردي والجماعي بمؤقت بومودورو وغرف صوتية وخطة مذاكرة',
    icon: 'Timer',
    category: 'collaboration',
    unlockCost: 0,
    requiresSubscription: false,
    isCore: false,
    sortOrder: 3,
    routes: ['/study-party'],
    apiPrefixes: ['/api/meet'],
  },
  'deeptutor': {
    id: 'deeptutor',
    defaultEnabled: false,
    defaultState: 'locked',
    envVar: 'VITE_FEATURE_DEEPTUTOR',
    name: 'DeepTutor AI',
    nameAr: 'المعلم الذكي DeepTutor',
    description: 'Curriculum-grounded AI tutor for Yemen textbooks with mastery paths',
    descriptionAr: 'مساعد ذكي تفاعلي مرتبط بالمنهج اليمني للإجابة عن الأسئلة وبناء مسار الإتقان',
    icon: 'Bot',
    category: 'ai',
    unlockCost: 40,
    requiresSubscription: true,
    redeemFeatureType: 'deeptutor_unit',
    isCore: false,
    sortOrder: 4,
    routes: ['/deeptutor'],
    apiPrefixes: ['/api/deeptutor', '/api/ai'],
  },
  'classroom': {
    id: 'classroom',
    defaultEnabled: false,
    defaultState: 'locked',
    envVar: 'VITE_FEATURE_CLASSROOM',
    name: 'Virtual Classrooms',
    nameAr: 'الفصول الافتراضية',
    description: 'Interactive virtual classroom sessions aligned to curriculum lessons',
    descriptionAr: 'دروس وشروحات مرئية وصوتية تفاعلية متزامنة مع المنهج',
    icon: 'School',
    category: 'content',
    unlockCost: 100,
    requiresSubscription: true,
    redeemFeatureType: 'classroom',
    isCore: false,
    sortOrder: 5,
    routes: ['/classroom'],
  },
  'almotahib': {
    id: 'almotahib',
    defaultEnabled: false,
    defaultState: 'locked',
    envVar: 'VITE_FEATURE_ALMOTAHIB',
    name: 'Almotahib Exam Bank',
    nameAr: 'بنك المتأهب',
    description: 'Ministerial automated exam bank and timed practice tests',
    descriptionAr: 'بنك الاختبارات الوزارية والأتمتة الذكية لمراجعة الاختبارات النهائية',
    icon: 'ShieldCheck',
    category: 'content',
    unlockCost: 50,
    requiresSubscription: true,
    redeemFeatureType: 'almotahib',
    isCore: false,
    sortOrder: 6,
  },
  'book-solutions': {
    id: 'book-solutions',
    defaultEnabled: false,
    defaultState: 'locked',
    envVar: 'VITE_FEATURE_BOOK_SOLUTIONS',
    name: 'Book Solutions',
    nameAr: 'حلول الكتب النموذجية',
    description: 'Model step-by-step solutions for textbook exercises',
    descriptionAr: 'كشف الإجابات النموذجية والخطوات التفصيلية لأسئلة الكتاب المدرسي',
    icon: 'BookOpenCheck',
    category: 'content',
    unlockCost: 30,
    requiresSubscription: true,
    redeemFeatureType: 'book_answers',
    isCore: false,
    sortOrder: 7,
  },
  'flashcards': {
    id: 'flashcards',
    defaultEnabled: true,
    defaultState: 'enabled',
    envVar: 'VITE_FEATURE_FLASHCARDS',
    name: 'Flashcards',
    nameAr: 'البطاقات التعليمية',
    description: 'Spaced repetition flashcards for rapid concept revision',
    descriptionAr: 'بطاقات المراجعة السريعة وتثبيت المفاهيم الأساسية',
    icon: 'Layers',
    category: 'gamification',
    unlockCost: 0,
    requiresSubscription: false,
    isCore: false,
    sortOrder: 8,
  },
  'contacts': {
    id: 'contacts',
    defaultEnabled: true,
    defaultState: 'enabled',
    envVar: 'VITE_FEATURE_CONTACTS',
    name: 'Contacts Directory',
    nameAr: 'دليل جهات الاتصال والتواصل',
    description: 'Student, teacher, and parent contacts directory',
    descriptionAr: 'دليل جهات الاتصال والتواصل',
    icon: 'Users',
    category: 'social',
    unlockCost: 0,
    requiresSubscription: false,
    isCore: false,
    sortOrder: 9,
  },
};

export const PLATFORM_FEATURE_IDS = [
  'student-tracking',
  'social-hub',
  'chat',
  'study-party',
  'deeptutor',
  'classroom',
  'almotahib',
  'book-solutions',
  'flashcards',
  'contacts',
] as const;

export const DEFAULT_RESOLVED_FEATURES: ResolvedFeaturesMap = PLATFORM_FEATURE_IDS.reduce(
  (acc, id) => {
    const cfg = FEATURES_CONFIG[id];
    const resolved: ResolvedFeature = {
      id: cfg.id,
      state: cfg.defaultState,
      stateSource: 'default',
      nameAr: cfg.nameAr,
      nameEn: cfg.name,
      descriptionAr: cfg.descriptionAr,
      descriptionEn: cfg.description,
      icon: cfg.icon,
      category: cfg.category,
      unlockCost: cfg.unlockCost,
      requiresSubscription: cfg.requiresSubscription,
      isCore: cfg.isCore,
      sortOrder: cfg.sortOrder,
    };
    acc[id] = resolved;
    return acc;
  },
  {} as ResolvedFeaturesMap
);
