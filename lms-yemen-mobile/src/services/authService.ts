import * as SecureStore from 'expo-secure-store';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { apiRequest, setApiTokenProvider } from './apiClient';

const SESSION_KEY = 'lms_mobile_session_v2';

export interface AppSession {
  userId: string;
  email: string;
  role: 'student' | 'teacher' | 'parent';
  nameAr: string;
  identifier?: string;
  accessToken?: string;
  refreshToken?: string;
  isDemo: boolean;
}

const DEMO_SESSION: AppSession = {
  userId: 'demo-student',
  email: 'student@lms-yemen.com',
  role: 'student',
  nameAr: 'طالب تجريبي',
  isDemo: true,
};

const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function normalizeIdentifier(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGITS[ch] ?? ch)
    .replace(/[–—−]/g, '-');
}

function normalizeRole(raw: any): AppSession['role'] {
  const r = String(raw || 'student').toLowerCase();
  if (r.includes('teacher') || r.includes('instructor')) return 'teacher';
  if (r.includes('parent') || r.includes('guardian')) return 'parent';
  return 'student';
}

async function persistSession(session: AppSession) {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session)).catch(() => {});
}

export async function getSession(): Promise<AppSession | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppSession;
      if (parsed && parsed.userId) return parsed;
    }
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        const s: AppSession = {
          userId: data.session.user.id,
          email: data.session.user.email || '',
          role: normalizeRole(data.session.user.user_metadata?.role),
          nameAr: (data.session.user.user_metadata?.name_ar as string) || (data.session.user.user_metadata?.full_name as string) || 'مستخدم',
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          isDemo: false,
        };
        await persistSession(s);
        return s;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function enterDemoSession(role: AppSession['role'] = 'student'): Promise<AppSession> {
  const names: Record<AppSession['role'], string> = {
    student: 'طالب تجريبي',
    teacher: 'معلم تجريبي',
    parent: 'ولي أمر تجريبي',
  };
  const s: AppSession = {
    ...DEMO_SESSION,
    role,
    nameAr: names[role],
    isDemo: true,
  };
  await persistSession(s);
  return s;
}

export async function signIn(identifierRaw: string, password: string): Promise<{ ok: boolean; error?: string; session?: AppSession; isOffline?: boolean }> {
  const identifier = normalizeIdentifier(identifierRaw);
  if (!identifier || !password) return { ok: false, error: 'يرجى إدخال المعرف وكلمة المرور.' };

  // 1. Primary: Unified LMS Yemen backend login (supports email, STU-..., 6-digit student codes, Yemen phone numbers)
  const apiRes = await apiRequest<{ success?: boolean; session?: any; user?: any; identifier?: string; error?: string }>('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: { identifier, password },
  });

  if (apiRes.ok && apiRes.data?.user) {
    const user = apiRes.data.user;
    const s: AppSession = {
      userId: user.id,
      email: user.email || identifier,
      role: normalizeRole(user.user_metadata?.role || user.role),
      nameAr: user.user_metadata?.full_name || user.user_metadata?.name_ar || user.full_name || identifier,
      identifier: apiRes.data.identifier || identifier,
      accessToken: apiRes.data.session?.access_token,
      refreshToken: apiRes.data.session?.refresh_token,
      isDemo: false,
    };
    await persistSession(s);
    return { ok: true, session: s };
  }

  // Invalid credentials returned by backend
  if (!apiRes.isOffline && apiRes.status === 401) {
    return { ok: false, error: apiRes.error || 'بيانات الدخول غير صحيحة.' };
  }

  // 2. Fallback: Direct Supabase auth if configured and identifier looks like email
  if (isSupabaseConfigured && supabase && identifier.includes('@')) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: identifier, password });
    if (error) return { ok: false, error: error.message };
    const user = data.user;
    const s: AppSession = {
      userId: user.id,
      email: user.email || identifier,
      role: normalizeRole(user.user_metadata?.role),
      nameAr: (user.user_metadata?.name_ar as string) || (user.user_metadata?.full_name as string) || identifier,
      accessToken: data.session?.access_token,
      refreshToken: data.session?.refresh_token,
      isDemo: false,
    };
    await persistSession(s);
    return { ok: true, session: s };
  }

  return {
    ok: false,
    isOffline: apiRes.isOffline,
    error: apiRes.error || 'تعذر تسجيل الدخول حالياً. يمكنك المتابعة بالوضع التجريبي.',
  };
}

export async function signUp(email: string, password: string, nameAr: string): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'إنشاء الحساب الجديد متاح عبر الموقع lms-yemen.com حالياً، أو يمكنك الدخول بالوضع التجريبي.' };
  }
  const { error } = await supabase.auth.signUp({
    email: normalizeIdentifier(email),
    password,
    options: { data: { name_ar: nameAr, full_name: nameAr, role: 'student' } },
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured && supabase) await supabase.auth.signOut().catch(() => {});
  await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
}

export async function resetPassword(email: string): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'لاستعادة كلمة المرور يرجى زيارة lms-yemen.com أو التواصل مع ولي الأمر.' };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(normalizeIdentifier(email));
  return error ? { ok: false, error: error.message } : { ok: true };
}

// Register token provider for apiClient globally
setApiTokenProvider(async () => {
  const s = await getSession();
  return s && !s.isDemo ? s.accessToken || null : null;
});
