import { supabase } from '../lib/supabase';

/**
 * Public quiz participation + analytics.
 *
 * Everything here goes through SECURITY DEFINER RPCs so that:
 *  - the public runner never receives `correct_answer` (grading is server-side),
 *  - a guest (no session) can submit without any table-level INSERT grant,
 *  - a teacher can only read analytics/submissions for quizzes they own.
 */

export interface PublicQuizQuestion {
  question_id: string;
  question_text: string;
  question_type: string;
  options: string[];
  points: number;
  order_index: number;
}

export interface PublicQuizMeta {
  quiz_id: string;
  quiz_title: string;
  description?: string | null;
  passing_score?: number | null;
  subject?: string | null;
  grade?: string | null;
  difficulty?: string | null;
  is_public?: boolean | null;
  is_ministerial_style?: boolean | null;
  teacher_id?: string | null;
  time_limit_seconds?: number | null;
  time_limit_minutes?: number | null;
}

export interface PublicQuizPayload {
  quiz: PublicQuizMeta;
  questions: PublicQuizQuestion[];
}

export interface QuizAnswerDetail {
  question_id: string;
  question_type: string;
  given: string | null;
  correct: string;
  is_correct: boolean;
  points: number;
  graded: boolean;
}

export interface QuizSubmissionResult {
  submission_id: string;
  score: number;
  max_score: number;
  percentage: number;
  passed: boolean;
  passing_score: number;
  detail: QuizAnswerDetail[];
}

export interface QuizAnalyticsSummary {
  total_attempts: number;
  registered_attempts: number;
  guest_attempts: number;
  unique_participants: number;
  avg_percentage: number;
  best_percentage: number;
  lowest_percentage: number;
  pass_rate: number;
  avg_time_taken: number;
}

export interface QuizAnalyticsRecent {
  submission_id: string;
  participant_name: string;
  participant_type: 'guest' | 'registered';
  participant_contact?: string | null;
  score: number;
  max_score: number;
  percentage: number;
  passed: boolean;
  time_taken?: number | null;
  submitted_at: string;
}

export interface QuizAnalyticsQuestion {
  question_id: string;
  question_text: string;
  question_type: string;
  order_index: number;
  attempts: number;
  correct_count: number;
  correct_rate: number;
}

export interface QuizAnalytics {
  quiz_id: string;
  summary: QuizAnalyticsSummary;
  distribution: {
    b_0_49: number;
    b_50_59: number;
    b_60_69: number;
    b_70_79: number;
    b_80_89: number;
    b_90_100: number;
  };
  recent: QuizAnalyticsRecent[];
  per_question: QuizAnalyticsQuestion[];
}

const GUEST_TOKEN_KEY = 'lms_quiz_guest_token';
const GUEST_NAME_KEY = 'lms_quiz_guest_name';

/** Stable per-device identifier so a guest's several attempts can be grouped. */
export function getGuestToken(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let token = window.localStorage.getItem(GUEST_TOKEN_KEY);
    if (!token) {
      token =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(GUEST_TOKEN_KEY, token);
    }
    return token;
  } catch {
    return `guest-${Date.now()}`;
  }
}

export function getRememberedGuestName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(GUEST_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function rememberGuestName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_NAME_KEY, name);
  } catch {
    /* storage unavailable — non-fatal */
  }
}

/** Maps the RPC's RAISE EXCEPTION codes to Arabic, user-facing messages. */
export function toArabicError(rawMessage: string): string {
  const msg = rawMessage || '';
  // The RPCs ship with 20261010000000_public_quiz_results_and_analytics.sql.
  // If the migration has not been applied yet, say so plainly instead of
  // showing an opaque PostgREST error.
  if (
    msg.includes('PGRST202') ||
    /could not find the function/i.test(msg) ||
    /function .* does not exist/i.test(msg)
  ) {
    return 'ميزة نتائج الاختبارات تحتاج تحديثاً لقاعدة البيانات. طبّق أحدث ترقية (migration) ثم أعد المحاولة.';
  }
  if (msg.includes('QUIZ_NOT_FOUND')) return 'لم يتم العثور على هذا الاختبار.';
  if (msg.includes('QUIZ_NOT_PUBLIC')) return 'هذا الاختبار غير متاح للمشاركة العامة.';
  if (msg.includes('NOT_QUIZ_OWNER')) return 'هذه التحليلات متاحة لصاحب الاختبار فقط.';
  if (msg.includes('SUBMISSION_NOT_FOUND')) return 'لم يتم العثور على نتيجة هذه المحاولة.';
  if (msg.includes('NOT_ALLOWED')) return 'لا تملك صلاحية الوصول إلى هذه النتيجة.';
  return 'تعذّر إكمال العملية. تحقق من الاتصال ثم حاول مرة أخرى.';
}

export async function fetchPublicQuiz(quizId: string): Promise<PublicQuizPayload> {
  const { data, error } = await supabase.rpc('get_public_quiz', { p_quiz_id: quizId });
  if (error) throw new Error(toArabicError(error.message));
  const payload = data as PublicQuizPayload | null;
  if (!payload || !payload.quiz) throw new Error('لم يتم العثور على هذا الاختبار.');
  return { quiz: payload.quiz, questions: payload.questions || [] };
}

export async function submitQuizAttempt(
  quizId: string,
  answers: Record<string, string>,
  options: {
    participantName?: string;
    participantContact?: string;
    timeTakenSeconds?: number;
  } = {}
): Promise<QuizSubmissionResult> {
  const isGuest = !options.participantContact && !!options.participantName;

  const { data, error } = await supabase.rpc('submit_quiz_attempt', {
    p_quiz_id: quizId,
    p_answers: answers,
    p_participant_name: options.participantName || null,
    p_participant_contact: options.participantContact || null,
    p_guest_token: isGuest ? getGuestToken() : null,
    p_time_taken: options.timeTakenSeconds ?? null
  });

  if (error) throw new Error(toArabicError(error.message));
  const result = data as QuizSubmissionResult | null;
  if (!result || !result.submission_id) throw new Error('تعذّر حفظ نتيجة الاختبار. حاول مرة أخرى.');
  return result;
}

export async function fetchQuizAnalytics(quizId: string): Promise<QuizAnalytics> {
  const { data, error } = await supabase.rpc('get_quiz_analytics', { p_quiz_id: quizId });
  if (error) throw new Error(toArabicError(error.message));
  return data as QuizAnalytics;
}

/** Builds the public share URL for a quiz. */
export function buildQuizShareUrl(quizId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/quiz/${quizId}`;
}
