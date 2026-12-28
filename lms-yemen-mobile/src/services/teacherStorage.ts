import AsyncStorage from '@react-native-async-storage/async-storage';

const PLANS_KEY = 'lms_mobile_teacher_plans_v1';
const QUIZZES_KEY = 'lms_mobile_teacher_quizzes_v1';
const ATTENDANCE_KEY = 'lms_mobile_teacher_attendance_v1';

export interface SavedLessonPlan {
  id: string;
  title: string;
  subject: string;
  grade: string;
  objectives: string;
  strategies: string[];
  activities: string;
  assessment: string;
  status: 'جاهز' | 'مسودة';
  updatedAt: string;
}

export interface StudioQuestion {
  q: string;
  opts: string[];
  correct: number;
}

export interface SavedQuiz {
  id: string;
  title: string;
  meta: string;
  status: 'منشور' | 'مسودة';
  questions: StudioQuestion[];
  updatedAt: string;
}

export const DEFAULT_PLANS: SavedLessonPlan[] = [
  {
    id: 'plan-1',
    title: 'تحضير فيزياء 10 — قوانين الحركة',
    subject: 'الفيزياء',
    grade: 'الصف العاشر',
    objectives: '1. أن يعرّف الطالب السرعة المتوسطة واللحظية.\n2. أن يحسب السرعة من المعادلة ع = ف ÷ ز.\n3. أن يميز بين المسافة والإزاحة.',
    strategies: ['التعلم النشط', 'العمل الجماعي'],
    activities: 'تهيئة: سؤال عن سرعة سيارة.\nعرض: شرح قانون السرعة مع أمثلة.\nتطبيق: حل تمارين الكتاب.',
    assessment: 'ورقة عمل: 3 مسائل حسابية + سؤال مفهومي.',
    status: 'جاهز',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'plan-2',
    title: 'تحضير كيمياء 11 — الاتزان الكيميائي',
    subject: 'الكيمياء',
    grade: 'الحادي عشر',
    objectives: 'فهم مفهوم الاتزان الديناميكي والعوامل المؤثرة عليه.',
    strategies: ['الاستقصاء'],
    activities: 'عرض تجربة تفاعل عكوس ومناقشة النتائج.',
    assessment: 'سؤال تقويمي قصير.',
    status: 'مسودة',
    updatedAt: new Date().toISOString(),
  },
];

export const DEFAULT_QUIZZES: SavedQuiz[] = [
  {
    id: 'quiz-1',
    title: 'اختبار فيزياء 10 — الوحدة 3',
    meta: '28 طالباً · 14 أجابوا',
    status: 'منشور',
    questions: [
      { q: 'ما وحدة قياس السرعة في النظام الدولي؟', opts: ['كم/ساعة', 'م/ث', 'نيوتن', 'جول'], correct: 1 },
      { q: 'السرعة = المسافة ÷ الزمن', opts: ['صح', 'خطأ', 'لا ينطبق', 'غير ذلك'], correct: 0 },
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'quiz-2',
    title: 'اختبار كيمياء 11 — الاتزان',
    meta: 'لم يُنشر بعد',
    status: 'مسودة',
    questions: [
      { q: 'عند الاتزان تتساوى سرعتا التفاعل الأمامي والعكسي', opts: ['صح', 'خطأ', 'أحياناً', 'لا يمكن التحديد'], correct: 0 },
    ],
    updatedAt: new Date().toISOString(),
  },
];

export async function loadLessonPlans(): Promise<SavedLessonPlan[]> {
  try {
    const raw = await AsyncStorage.getItem(PLANS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_PLANS;
}

export async function saveLessonPlan(plan: SavedLessonPlan): Promise<SavedLessonPlan[]> {
  const existing = await loadLessonPlans();
  const idx = existing.findIndex((p) => p.id === plan.id || p.title === plan.title);
  const next = idx >= 0
    ? existing.map((p, i) => (i === idx ? plan : p))
    : [plan, ...existing];
  await AsyncStorage.setItem(PLANS_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

export async function deleteLessonPlan(id: string): Promise<SavedLessonPlan[]> {
  const existing = await loadLessonPlans();
  const next = existing.filter((p) => p.id !== id);
  await AsyncStorage.setItem(PLANS_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

export async function loadTeacherQuizzes(): Promise<SavedQuiz[]> {
  try {
    const raw = await AsyncStorage.getItem(QUIZZES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_QUIZZES;
}

export async function saveTeacherQuiz(quiz: SavedQuiz): Promise<SavedQuiz[]> {
  const existing = await loadTeacherQuizzes();
  const idx = existing.findIndex((q) => q.id === quiz.id || q.title === quiz.title);
  const next = idx >= 0
    ? existing.map((q, i) => (i === idx ? quiz : q))
    : [quiz, ...existing];
  await AsyncStorage.setItem(QUIZZES_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

export async function deleteTeacherQuiz(id: string): Promise<SavedQuiz[]> {
  const existing = await loadTeacherQuizzes();
  const next = existing.filter((q) => q.id !== id);
  await AsyncStorage.setItem(QUIZZES_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

export async function loadAttendance(classKey: string): Promise<Record<string, boolean>> {
  try {
    const raw = await AsyncStorage.getItem(`${ATTENDANCE_KEY}:${classKey}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function saveAttendance(classKey: string, map: Record<string, boolean>): Promise<void> {
  await AsyncStorage.setItem(`${ATTENDANCE_KEY}:${classKey}`, JSON.stringify(map)).catch(() => {});
}
