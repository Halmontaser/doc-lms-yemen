export type ActivityType =
  | 'video' | 'classroom' | 'pages' | 'html' | 'slides'
  | 'flashcards' | 'simulation' | 'game' | 'exercises'
  | 'quiz' | 'challenge' | 'solutions' | 'exam'
  | 'tutor' | 'notes' | 'party' | 'offline'
  | 'contentreader' | 'questionbank' | 'whiteboard' | 'engyup';

export type ActivityPhase = 'learn' | 'practice' | 'apply' | 'support';

export interface LessonActivity {
  id: string;
  type: ActivityType;
  phase: ActivityPhase;
  title: string;
  meta: string;
  emoji: string;
  tint: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface Lesson {
  id: string;
  title: string;
  duration: string;
  status: 'done' | 'current' | 'locked';
  progress: number;
}

export interface Unit {
  id: string;
  title: string;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  title: string;
  grade: string;
  emoji: string;
  tint: string;
  progress: number;
  lessonsCount: number;
  units: Unit[];
}

export const MOCK_COURSE: Course = {
  id: 'phy10',
  title: 'الفيزياء — الصف العاشر',
  grade: 'الصف العاشر',
  emoji: '⚛️',
  tint: 'rgba(14,165,233,0.15)',
  progress: 62,
  lessonsCount: 24,
  units: [
    {
      id: 'u1',
      title: 'الوحدة الأولى: المدخل إلى علم الفيزياء',
      lessons: [
        { id: 'l1', title: 'القياس والوحدات', duration: '12 دقيقة', status: 'done', progress: 100 },
        { id: 'l2', title: 'الحركة في خط مستقيم', duration: '15 دقيقة', status: 'current', progress: 62 },
        { id: 'l3', title: 'القوى والحركة', duration: '18 دقيقة', status: 'locked', progress: 0 },
      ],
    },
    {
      id: 'u2',
      title: 'الوحدة الثانية: قوانين الحركة',
      lessons: [
        { id: 'l4', title: 'قوانين نيوتن للحركة', duration: '20 دقيقة', status: 'locked', progress: 0 },
        { id: 'l5', title: 'تطبيقات على قوانين نيوتن', duration: '16 دقيقة', status: 'locked', progress: 0 },
      ],
    },
  ],
};

export const MOCK_LESSON_ACTIVITIES: LessonActivity[] = [
  { id: 'a1', type: 'video', phase: 'learn', title: 'فيديو شرح الدرس', meta: '8 دقائق · معتمد وزارياً', emoji: '🎬', tint: 'rgba(14,165,233,0.15)' },
  { id: 'a2', type: 'classroom', phase: 'learn', title: 'الحصة الافتراضية', meta: 'بث مباشر · 28 طالباً', emoji: '🏫', tint: 'rgba(16,185,129,0.15)' },
  { id: 'a3', type: 'pages', phase: 'learn', title: 'الكتاب المدرسي', meta: 'الصفحات المقررة · 68 صفحة', emoji: '📖', tint: 'rgba(14,165,233,0.15)' },
  { id: 'a4', type: 'html', phase: 'learn', title: 'الدرس التفاعلي', meta: 'شرح تفاعلي مع تحقق من الفهم', emoji: '💻', tint: 'rgba(167,139,250,0.15)' },
  { id: 'a5', type: 'slides', phase: 'learn', title: 'الشرائح والعروض', meta: '4 شرائح تلخيصية', emoji: '📊', tint: 'rgba(251,191,36,0.15)' },
  { id: 'a6', type: 'flashcards', phase: 'practice', title: 'بطاقات المفاهيم', meta: '4 بطاقات مراجعة', emoji: '🃏', tint: 'rgba(251,191,36,0.15)' },
  { id: 'a7', type: 'simulation', phase: 'practice', title: 'المعمل الافتراضي', meta: 'محاكاة الحركة · PhET', emoji: '🔬', tint: 'rgba(16,185,129,0.15)' },
  { id: 'a8', type: 'game', phase: 'practice', title: 'الألعاب التعليمية', meta: 'تحدي صح أم خطأ', emoji: '🎮', tint: 'rgba(244,63,94,0.15)' },
  { id: 'a9', type: 'exercises', phase: 'practice', title: 'التمارين والأنشطة', meta: '3 تمارين مع الحل', emoji: '✏️', tint: 'rgba(14,165,233,0.15)' },
  { id: 'a10', type: 'quiz', phase: 'apply', title: 'الاختبار التقييمي', meta: '5 أسئلة · 25 نقطة', emoji: '📝', tint: 'rgba(167,139,250,0.15)' },
  { id: 'a11', type: 'challenge', phase: 'apply', title: 'التحديات التنافسية', meta: 'تحدي مع زملائك', emoji: '🏆', tint: 'rgba(251,191,36,0.15)' },
  { id: 'a12', type: 'solutions', phase: 'apply', title: 'حلول الكتاب', meta: 'حلول خطوة بخطوة', emoji: '📘', tint: 'rgba(16,185,129,0.15)' },
  { id: 'a13', type: 'exam', phase: 'apply', title: 'الاختبار الوزاري المتأهب', meta: '20 سؤالاً · 30 دقيقة', emoji: '🎓', tint: 'rgba(14,165,233,0.15)' },
  { id: 'a14', type: 'tutor', phase: 'support', title: 'المعلم الذكي', meta: 'شرح فوري بالذكاء الاصطناعي', emoji: '🧠', tint: 'rgba(167,139,250,0.15)' },
  { id: 'a15', type: 'notes', phase: 'support', title: 'ملاحظاتي', meta: 'دوّن ملاحظاتك على الدرس', emoji: '📝', tint: 'rgba(251,191,36,0.15)' },
  { id: 'a16', type: 'party', phase: 'support', title: 'سهرة مذاكرة', meta: 'غرفة صوتية جماعية خفيفة', emoji: '🎉', tint: 'rgba(244,63,94,0.15)' },
  { id: 'a17', type: 'offline', phase: 'support', title: 'تحميل أوفلاين', meta: 'اعمل بدون إنترنت', emoji: '📥', tint: 'rgba(16,185,129,0.15)' },
  { id: 'a18', type: 'contentreader', phase: 'practice', title: 'قارئ المحتوى', meta: 'مذكرات ونصوص بصيغة مريحة', emoji: '📄', tint: 'rgba(14,165,233,0.15)' },
  { id: 'a19', type: 'questionbank', phase: 'apply', title: 'بنك الأسئلة', meta: 'أسئلة وزارية مع الحلول', emoji: '❓', tint: 'rgba(167,139,250,0.15)' },
  { id: 'a20', type: 'whiteboard', phase: 'learn', title: 'السبورة التفاعلية', meta: 'ارسم واشرح بحرية', emoji: '🖊️', tint: 'rgba(251,191,36,0.15)' },
  { id: 'a21', type: 'engyup', phase: 'learn', title: 'عارض Engyup', meta: 'محتوى تفاعلي خارجي', emoji: '🧪', tint: 'rgba(16,185,129,0.15)' },
];
