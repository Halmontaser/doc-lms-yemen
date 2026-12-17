import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { LogIn, UserPlus, Mail, Lock, Loader2, GraduationCap, User, Sparkles, Smartphone, BookOpen, MessageCircle, ShieldCheck, AlertTriangle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { cn, toApiUrl } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { AnimatedLogo } from '../components/AnimatedLogo';
import { WhatsAppIcon } from '../components/ui';
import {
  useSupportContact,
  OFFICIAL_WEBSITE_URL,
  OFFICIAL_FACEBOOK_URL,
  OFFICIAL_TELEGRAM_URL,
  OFFICIAL_YOUTUBE_URL,
  OFFICIAL_DOCS_URL,
  OFFICIAL_MOE_PORTAL_URL,
  OFFICIAL_MOE_ELEARNING_URL,
  NON_AFFILIATION_DISCLAIMER_AR,
} from '../lib/supportContact';
import { CopyrightPolicyModal } from '../components/Legal/CopyrightPolicyModal';
import { GranularConsentModal } from '../components/Privacy/GranularConsentModal';
import { PlatformInfoStrip } from '../components/common/PlatformInfoHub';
import { COPYRIGHT_POLICY_VERSION } from '../docs/privacyPolicyContent';
import {
  getMobilePlatform,
  isMobileApp,
  onNativeMessage,
  requestNativeAuthRestore,
  requestNativeGoogleSignIn,
  startNativeGoogleCustomTab,
  saveCredentialToNative,
  requestCredentialFromNative,
} from '../lib/mobileBridge';
import {
  RememberedAccount,
  clearSignupDraft,
  getRememberedAccounts,
  loadSignupDraft,
  mergeRememberedAccounts,
  removeRememberedAccount,
  saveRememberedAccount,
  saveSignupDraft,
} from '../lib/rememberedAccounts';

/** Friendly, kid-safe label for a saved account: strips internal email domains. */
export function formatAccountHandle(identifier?: string | null): string {
  if (!identifier) return '';
  const raw = String(identifier).trim();
  if (raw.includes('@')) {
    return raw.split('@')[0].replace(/^parent_/i, '').replace(/^sup_/i, '');
  }
  return raw;
}

export const AuthPage: React.FC = () => {
  const { user, profile, memberships, loading: authLoading, loginAsGuest, isGuest } = useAuth();
  const { getWhatsappUrl } = useSupportContact();
  const navigate = useNavigate();
  const location = useLocation();

  // Extract query parameters robustly across both BrowserRouter (?...) and HashRouter (#/...?... or ?...#/...)
  const queryParams = useMemo(() => {
    let search = location.search;
    if (!search && location.hash.includes('?')) {
      search = '?' + location.hash.split('?')[1];
    } else if (!search && typeof window !== 'undefined' && window.location.search) {
      search = window.location.search;
    }
    return new URLSearchParams(search);
  }, [location.search, location.hash]);

  const initialMode = queryParams.get('mode');
  const redirectPath = queryParams.get('redirect');
  const initialRef = queryParams.get('ref') || queryParams.get('invite') || '';

  const [isLogin, setIsLogin] = useState(initialMode !== 'signup' && initialMode !== 'register');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(true);
  const googleAuthAttemptRef = useRef(0);
  const googleFocusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const googleFocusListenerRef = useRef<(() => void) | null>(null);

  const clearGoogleFocusGuard = () => {
    if (googleFocusTimerRef.current !== null) {
      clearTimeout(googleFocusTimerRef.current);
      googleFocusTimerRef.current = null;
    }
    if (googleFocusListenerRef.current && typeof window !== 'undefined') {
      window.removeEventListener('focus', googleFocusListenerRef.current);
      googleFocusListenerRef.current = null;
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      googleAuthAttemptRef.current += 1;
      clearGoogleFocusGuard();
    };
  }, []);
  const initialAccounts = useMemo(() => getRememberedAccounts(), []);
  const initialDraft = useMemo(() => loadSignupDraft(), []);

  // Single unified credential identifier for login (handles email, student code, or parent phone)
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedAccount[]>(initialAccounts);
  const [loginIdentifier, setLoginIdentifier] = useState(initialAccounts[0]?.identifier || '');
  const [password, setPassword] = useState('');
  const [autoLoginPending, setAutoLoginPending] = useState(false);

  // Signup fields (hydrated from local draft so user doesn't lose typed info)
  const [fullName, setFullName] = useState(initialDraft?.fullName || '');
  const [role, setRole] = useState<'student' | 'parent' | 'teacher'>(initialDraft?.role || 'student');
  const [email, setEmail] = useState(initialDraft?.email || '');
  const [specialization, setSpecialization] = useState(initialDraft?.specialization || 'الفيزياء');
  const [gradesTaught, setGradesTaught] = useState<string[]>(['10', '11', '12']);
  const [governorate, setGovernorate] = useState(initialDraft?.governorate || 'صنعاء');
  const [schoolName, setSchoolName] = useState(initialDraft?.schoolName || '');
  const [whatsappNumber, setWhatsappNumber] = useState(initialDraft?.whatsappNumber || '');
  const [referralCode, setReferralCode] = useState(initialRef);
  const [studentGrade, setStudentGrade] = useState(initialDraft?.studentGrade || '10');
  const [agreedToPolicy, setAgreedToPolicy] = useState(false);
  const [isCopyrightModalOpen, setIsCopyrightModalOpen] = useState(false);
  const [isPdplModalOpen, setIsPdplModalOpen] = useState(false);

  // Safe SPA redirect calculator
  const resolveTargetRoute = (targetRole?: string | null, metaRole?: string | null, targetEmail?: string | null): string => {
    if (redirectPath && !redirectPath.startsWith('/auth')) return redirectPath;
    const isSupervisor =
      targetRole === 'supervisor' ||
      metaRole === 'supervisor' ||
      (!!targetEmail && targetEmail.startsWith('sup_') && targetEmail.endsWith('@moe.lms-yemen.com')) ||
      memberships.some(m => m.role === 'supervisor');
    const isTeacher =
      targetRole === 'teacher' ||
      metaRole === 'teacher' ||
      memberships.some(m => m.role === 'teacher');
    const isParent =
      !isSupervisor &&
      (targetRole === 'parent' ||
        metaRole === 'parent' ||
        memberships.some(m => m.role === 'parent'));
    const isSuperAdmin =
      targetRole === 'super_admin' ||
      metaRole === 'super_admin' ||
      memberships.some(m => m.role === 'super_admin');
    const isSchoolAdmin =
      targetRole === 'school_admin' ||
      memberships.some(m => m.role === 'school_admin');

    if (isSupervisor) return '/moe-inspection';
    if (isTeacher) return '/teacher-dashboard';
    if (isParent || isSuperAdmin || isSchoolAdmin) return '/dashboard';
    return '/courses-v2';
  };

  useEffect(() => {
    // Only redirect authenticated non-guest users away from auth
    if (user && !authLoading && !isGuest) {
      const target = resolveTargetRoute(
        profile?.role,
        user.user_metadata?.role as string | undefined,
        user.email
      );
      navigate(target, { replace: true });
    }
  }, [user, authLoading, redirectPath, profile, memberships, isGuest, navigate]);

  // Persist non-secret signup draft so user does not lose typed fields if interrupted
  useEffect(() => {
    if (isLogin) return;
    saveSignupDraft({
      fullName,
      role,
      email,
      studentGrade,
      specialization,
      governorate,
      schoolName,
      whatsappNumber,
    });
  }, [isLogin, fullName, role, email, studentGrade, specialization, governorate, schoolName, whatsappNumber]);

  // One-tap re-login: native vault returns the stored password for the tapped account (or falls back to focusing password).
  useEffect(() => {
    const unsub = onNativeMessage('NATIVE_CREDENTIAL_RESULT', (payload: any) => {
      try {
        const identifier = String(payload?.identifier || '').trim();
        const storedPassword = String(payload?.password || '');
        if (!identifier) return;
        setLoginIdentifier(identifier);
        if (!storedPassword || payload?.found === false) {
          setAutoLoginPending(false);
          setTimeout(() => passwordInputRef.current?.focus(), 30);
          return;
        }
        setError(null);
        setPassword(storedPassword);
        setAutoLoginPending(true);
      } catch {}
    });
    return () => {
      try { unsub?.(); } catch {}
    };
  }, []);

  // Receive remembered accounts and native Google Auth callbacks from Expo shell
  useEffect(() => {
    const unsubRestore = onNativeMessage('NATIVE_AUTH_RESTORE', (payload) => {
      if (Array.isArray(payload?.rememberedAccounts) && payload.rememberedAccounts.length > 0) {
        const merged = mergeRememberedAccounts(payload.rememberedAccounts);
        setRememberedAccounts(merged);
        setLoginIdentifier((prev) => prev || merged[0]?.identifier || '');
      }
    });

    const unsubGoogleResult = onNativeMessage('NATIVE_GOOGLE_AUTH_RESULT', async (payload) => {
      if (payload?.cancelled) {
        googleAuthAttemptRef.current += 1;
        clearGoogleFocusGuard();
        setLoading(false);
        return;
      }

      if (payload?.fallbackToCustomTab) {
        try {
          const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
              skipBrowserRedirect: true,
              redirectTo: 'com.lmsyemen.expo://auth-callback',
            },
          });
          if (oauthErr || !data?.url) {
            googleAuthAttemptRef.current += 1;
            clearGoogleFocusGuard();
            setError(oauthErr?.message || 'تعذر بدء تسجيل الدخول عبر Google.');
            setLoading(false);
            return;
          }
          startNativeGoogleCustomTab(data.url);
        } catch (err: any) {
          googleAuthAttemptRef.current += 1;
          clearGoogleFocusGuard();
          setError(err?.message || 'تعذر بدء تسجيل الدخول عبر Google.');
          setLoading(false);
        }
        return;
      }

      if (payload?.error) {
        googleAuthAttemptRef.current += 1;
        clearGoogleFocusGuard();
        setError(payload.error);
        setLoading(false);
        return;
      }

      if (payload?.idToken) {
        googleAuthAttemptRef.current += 1;
        clearGoogleFocusGuard();
        try {
          localStorage.removeItem('lms_guest_session');
          const { data: authData, error: idTokenErr } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: payload.idToken,
          });
          if (idTokenErr) throw idTokenErr;

          if (authData?.user?.email) {
            const updated = saveRememberedAccount({
              identifier: authData.user.email,
              fullName: authData.user.user_metadata?.full_name || payload.name || null,
              role: authData.user.user_metadata?.role || 'student',
              lastProvider: 'google',
            });
            setRememberedAccounts(updated);
          }
        } catch (err: any) {
          setError(err?.message || 'تعذر إتمام تسجيل الدخول عبر Google.');
        } finally {
          setLoading(false);
        }
      }
    });

    const unsubGoogleCode = onNativeMessage('NATIVE_GOOGLE_AUTH_CODE', async (payload) => {
      googleAuthAttemptRef.current += 1;
      clearGoogleFocusGuard();
      if (payload?.cancelled) {
        setLoading(false);
        return;
      }
      if (payload?.error) {
        setError(payload.error);
        setLoading(false);
        return;
      }
      try {
        localStorage.removeItem('lms_guest_session');
        let authUser = null;
        if (payload?.code) {
          const { data: exData, error: exErr } = await supabase.auth.exchangeCodeForSession(payload.code);
          if (exErr) throw exErr;
          authUser = exData?.user || null;
        } else if (payload?.accessToken && payload?.refreshToken) {
          const { data: sessData, error: sessErr } = await supabase.auth.setSession({
            access_token: payload.accessToken,
            refresh_token: payload.refreshToken,
          });
          if (sessErr) throw sessErr;
          authUser = sessData?.user || null;
        }
        if (authUser?.email) {
          const updated = saveRememberedAccount({
            identifier: authUser.email,
            fullName: authUser.user_metadata?.full_name || null,
            role: authUser.user_metadata?.role || 'student',
            lastProvider: 'google',
          });
          setRememberedAccounts(updated);
        }
      } catch (err: any) {
        setError(err?.message || 'تعذر تأكيد جلسة Google.');
      } finally {
        setLoading(false);
      }
    });

    if (isMobileApp()) {
      requestNativeAuthRestore();
    }

    return () => {
      unsubRestore();
      unsubGoogleResult();
      unsubGoogleCode();
    };
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      localStorage.removeItem('lms_guest_session');
    } catch (_) {}

    try {
      if (isLogin) {
        const arabicDigitMap: Record<string, string> = {
          '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
          '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
          '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
          '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
        };
        const raw = loginIdentifier
          .trim()
          .replace(/[٠-٩۰-۹]/g, (ch) => arabicDigitMap[ch] ?? ch)
          .replace(/[–—−]/g, '-');
        if (!raw) throw new Error('يرجى إدخال البريد الإلكتروني، كود الطالب، أو رقم الهاتف.');

        // Smart auto-detection of credential type (used for route hint + offline fallback)
        let finalEmail = raw;
        if (raw.includes('@')) {
          finalEmail = raw;
        } else if (raw.toLowerCase().startsWith('sup_')) {
          finalEmail = `${raw.toLowerCase()}@moe.lms-yemen.com`;
        } else if (raw.toUpperCase().startsWith('MOE-SUP') || raw.toUpperCase().startsWith('SUP-')) {
          finalEmail = 'sup_phy_official@moe.lms-yemen.com';
        } else if (!/[a-zA-Z]/.test(raw) && /^\d{7,14}$/.test(raw.replace(/[^\d]/g, ''))) {
          const cleanDigits = raw.replace(/[^\d]/g, '');
          finalEmail = `parent_${cleanDigits}@lms-yemen.com`;
        } else {
          finalEmail = `${raw.toLowerCase()}@nexus-internal.com`;
        }

        let loggedUser: any = null;
        let rememberedIdentifier = raw;
        let usedApiLogin = false;

        try {
          const apiRes = await fetch(toApiUrl('/api/auth/login'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: raw, password }),
          });

          if (apiRes.status === 400 || apiRes.status === 401) {
            const errJson = await apiRes.json().catch(() => ({}));
            throw new Error(errJson?.error || 'بيانات الدخول غير صحيحة، يرجى التحقق من المدخلات.');
          }

          if (apiRes.ok) {
            const loginJson = await apiRes.json().catch(() => null);
            if (loginJson?.success && loginJson?.session?.access_token && loginJson?.session?.refresh_token) {
              const { data: sessionData, error: setSessionErr } = await supabase.auth.setSession({
                access_token: loginJson.session.access_token,
                refresh_token: loginJson.session.refresh_token,
              });
              if (setSessionErr) throw setSessionErr;
              loggedUser = sessionData?.user || loginJson.user;
              // MOBILE-ONLY: children type a name/code, so keep exactly that — never the
              // server-resolved internal email (student11@nexus-internal.com). Web keeps
              // its previous behaviour untouched.
              rememberedIdentifier = isMobileApp() ? raw : loginJson.identifier || raw;
              usedApiLogin = true;
            }
          }
        } catch (apiErr: any) {
          if (apiErr?.message && apiErr.message.includes('بيانات الدخول غير صحيحة')) {
            throw apiErr;
          }
          // Fall back to direct Supabase auth if API route is offline or temporarily unreachable
        }

        if (!usedApiLogin) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: finalEmail,
            password,
          });
          if (error) throw error;
          loggedUser = data.user;
        }

        const userMetaRole = loggedUser?.user_metadata?.role;
        let roleToRedirect = userMetaRole;
        let fullNameFromProfile: string | null = loggedUser?.user_metadata?.full_name || null;
        if (loggedUser) {
          let prof: { role?: string | null; full_name?: string | null; grade?: string | null } | null = null;
          try {
            const { data } = await supabase.from('profiles').select('role, full_name, grade').eq('id', loggedUser.id).maybeSingle();
            prof = data;
          } catch (_) {}
          if (prof?.role) roleToRedirect = prof.role;
          if (prof?.full_name) fullNameFromProfile = prof.full_name;
          try {
            const updatedAccounts = saveRememberedAccount({
              identifier: rememberedIdentifier,
              fullName: fullNameFromProfile,
              role: roleToRedirect || 'student',
              grade: prof?.grade || null,
              lastProvider: 'password',
            });
            setRememberedAccounts(updatedAccounts);
            // Remember the password by default (native SecureStore) so tapping the saved
            // name signs the child in again. Native honours the "remember password" setting.
            if (isMobileApp()) {
              // MOBILE-ONLY: password remembering lives in the native SecureStore vault.
              saveCredentialToNative({ identifier: rememberedIdentifier, password });
              if (loggedUser.email && loggedUser.email.toLowerCase() !== rememberedIdentifier.toLowerCase()) {
                saveCredentialToNative({ identifier: loggedUser.email, password });
              }
            }
          } catch (_) {}
        }

        const target = resolveTargetRoute(roleToRedirect, userMetaRole, loggedUser?.email || finalEmail);
        navigate(target, { replace: true });
      } else {
        // Sign Up Mode
        if (!agreedToPolicy) {
          throw new Error('يرجى قراءة والموافقة على ميثاق حقوق الملكية الفكرية وسياسة الخصوصية للمتابعة.');
        }

        if (role === 'student' && parseInt(studentGrade, 10) < 7) {
          throw new Error('وفقاً لمعايير حماية بيانات الأطفال القاصرين، حسابات طلاب الصفوف (1 إلى 6) تتطلب إشراف ولي الأمر ويجب إنشاؤها عبر حساب ولي أمر.');
        }

        const trimmedEmail = email.trim();
        if (!trimmedEmail.includes('@')) {
          throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
        }

        const { data: signUpData, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              role: role,
              grade: role === 'student' ? studentGrade : null,
              specialization: role === 'teacher' ? specialization : null,
              grades_taught: role === 'teacher' ? gradesTaught : null,
              governorate: role === 'teacher' ? governorate : null,
              school_name: role === 'teacher' ? schoolName.trim() : null,
              whatsapp: role === 'teacher' ? whatsappNumber.trim() : null,
              referral_code: referralCode ? referralCode.trim() : null,
              privacy_accepted_at: new Date().toISOString(),
              privacy_version: COPYRIGHT_POLICY_VERSION
            },
          },
        });
        if (error) throw error;

        if (signUpData.user && role === 'teacher') {
          try {
            await supabase.from('teacher_profiles').upsert({
              id: signUpData.user.id,
              specialization,
              grades_taught: gradesTaught,
              governorate,
              school_name: schoolName.trim() || 'مدارس الرواد',
              whatsapp_number: whatsappNumber.trim(),
              slug: (fullName.trim().toLowerCase().replace(/\s+/g, '-') || `teacher-${signUpData.user.id.slice(0, 6)}`),
              is_verified: true,
              reputation_points: 150
            });
          } catch (tErr) {
            console.warn('Teacher profile provisioning note:', tErr);
          }
        }

        if (referralCode && signUpData.user) {
          try {
            await fetch(toApiUrl('/api/referrals/claim'), {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(signUpData.session?.access_token ? { 'Authorization': `Bearer ${signUpData.session.access_token}` } : {})
              },
              body: JSON.stringify({ referralCode: referralCode.trim() })
            });
          } catch (_) {}
        }

        clearSignupDraft();
        const updatedAccounts = saveRememberedAccount({
          identifier: trimmedEmail,
          fullName: fullName.trim() || null,
          role,
          grade: role === 'student' ? studentGrade : null,
          lastProvider: 'password',
        });
        setRememberedAccounts(updatedAccounts);
        if (isMobileApp() && password) {
          try {
            saveCredentialToNative({ identifier: trimmedEmail, password });
          } catch {}
        }
        alert('تم إنشاء الحساب بنجاح! يرجى تسجيل الدخول.');
        setIsLogin(true);
        setLoginIdentifier(trimmedEmail);
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      const errorMsg = (err.message || '').toLowerCase();
      let arabicError = err.message;
      if (errorMsg.includes('invalid login credentials')) arabicError = 'بيانات الدخول غير صحيحة، يرجى التحقق من المدخلات.';
      if (errorMsg.includes('user already registered')) arabicError = 'هذا الحساب مسجل مسبقاً، يرجى تسجيل الدخول.';
      if (errorMsg.includes('password should be')) arabicError = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
      setError(arabicError);
      setLoading(false);
    } finally {
      if (!error) setLoading(false);
    }
  };

  // Fires after the vault fills identifier+password, so the saved-name tap signs in directly.
  useEffect(() => {
    if (!autoLoginPending || !password) return;
    setAutoLoginPending(false);
    try {
      handleAuth({ preventDefault() {} } as any);
    } catch {}
  }, [autoLoginPending, password]);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      if (isMobileApp()) {
        if (getMobilePlatform() === 'android') {
          const attemptId = ++googleAuthAttemptRef.current;
          clearGoogleFocusGuard();
          const sent = requestNativeGoogleSignIn();
          if (sent) {
            // Guard against stuck loading spinner if user backs out of Custom Tab without callback
            const onReturnFocus = () => {
              if (googleFocusListenerRef.current === onReturnFocus && typeof window !== 'undefined') {
                window.removeEventListener('focus', onReturnFocus);
                googleFocusListenerRef.current = null;
              }
              if (googleFocusTimerRef.current !== null) {
                clearTimeout(googleFocusTimerRef.current);
              }
              googleFocusTimerRef.current = setTimeout(() => {
                googleFocusTimerRef.current = null;
                if (!isMountedRef.current || googleAuthAttemptRef.current !== attemptId) return;
                setLoading((prev) => (prev ? false : prev));
              }, 1800);
            };
            if (typeof window !== 'undefined') {
              googleFocusListenerRef.current = onReturnFocus;
              window.addEventListener('focus', onReturnFocus);
            }
            return;
          }
        }
        setError('تسجيل الدخول عبر Google متاح في تطبيق أندرويد والويب.');
        setLoading(false);
        return;
      }

      const isFile = typeof window !== 'undefined' && window.location.protocol === 'file:';
      const origin = isFile ? 'https://lms-yemen.com' : window.location.origin;
      const redirectTo = redirectPath 
        ? `${origin}/auth?redirect=${encodeURIComponent(redirectPath)}` 
        : `${origin}/`;
      
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
        },
      });

      if (error) {
        setError(error.message);
        setLoading(false);
      }
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const canShowGoogleLogin = !isMobileApp() || getMobilePlatform() === 'android';

  const handleGuestEntry = () => {
    // 1-Click instantaneous guest entry with default 10th grade (seamless catalog filter handles grade switches)
    loginAsGuest('10');
    const target = (redirectPath && !redirectPath.startsWith('/auth')) ? redirectPath : '/courses-v2';
    navigate(target, { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4 sm:p-6 relative overflow-hidden" dir="rtl">
      {/* Ambient background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-slate-900/95 border border-white/10 rounded-3xl shadow-2xl p-6 sm:p-7 z-10 text-slate-100 backdrop-blur-xl"
      >
        {/* Header: Clean & focused identity */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-white/20 overflow-hidden">
              <AnimatedLogo />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 mb-2">
            <span>🇾🇪</span>
            <span>منصة تعليمية مستقلة • المناهج اليمنية العامة</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-white">
            المدرسة الرقمية الذكية
          </h1>
          <p className="text-slate-400 text-xs mt-1">
            خفيف وسريع • يعمل على كافة الهواتف وباقات الإنترنت
          </p>
        </div>

        {/* 1. HERO ACTION: 1-Click Instant Guest Entry (No grade selector friction) */}
        <div className="mb-4">
          <button
            type="button"
            onClick={handleGuestEntry}
            className="w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-black rounded-2xl flex items-center justify-center gap-2.5 text-sm sm:text-base transition-all cursor-pointer group"
          >
            <GraduationCap className="w-5 h-5 text-slate-950 group-hover:scale-110 transition-transform" />
            <span>الدخول كـ طالب زائر (تجربة الدرس الأول مجاناً)</span>
          </button>
          <p className="text-[11px] text-slate-400 text-center font-medium mt-1.5">
            ⚡ دخول فوري بنقرة واحدة • بدون تسجيل أو كلمة مرور
          </p>
        </div>

        {/* 2. SECONDARY ACTION: 1-Tap Google Sign-In (Web & Android Native — hidden on iOS per Apple 4.8) */}
        {canShowGoogleLogin && (
          <div className="mb-5">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full py-3 px-4 bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-900 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-3 transition-all shadow-sm active:scale-[0.98] cursor-pointer border border-slate-200"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>المتابعة السريعة بواسطة Google</span>
            </button>
            <p className="text-[10px] text-slate-400 text-center mt-1.5 font-medium">
              المتابعة تعني موافقتك على{' '}
              <button
                type="button"
                onClick={() => setIsCopyrightModalOpen(true)}
                className="inline-flex items-center min-h-[32px] py-1 px-1 text-emerald-400 hover:text-emerald-300 underline font-bold cursor-pointer"
              >
                سياسة الخصوصية وشروط الاستخدام
              </button>
            </p>
          </div>
        )}

        {/* Divider */}
        <div className="relative my-4 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/10" />
          </div>
          <span className="relative bg-slate-900 px-3 text-[11px] font-bold text-slate-400">
            أو تسجيل الدخول بالبيانات
          </span>
        </div>

        {/* 3. MODE SWITCHER: تسجيل الدخول vs إنشاء حساب جديد */}
        <div className="flex p-1 bg-slate-950/80 rounded-xl mb-4 border border-white/5">
          <button
            type="button"
            onClick={() => {
              setIsLogin(true);
              setError(null);
            }}
            className={cn(
              "flex-1 py-2 text-xs font-bold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer",
              isLogin 
                ? "bg-slate-800 text-white shadow-xs border border-white/10" 
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>تسجيل الدخول</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsLogin(false);
              setError(null);
            }}
            className={cn(
              "flex-1 py-2 text-xs font-bold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer",
              !isLogin 
                ? "bg-slate-800 text-white shadow-xs border border-white/10" 
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>إنشاء حساب</span>
          </button>
        </div>

        {/* 4. CLEAN CREDENTIALS FORM */}
        {isLogin && rememberedAccounts.length > 0 && (
          <div className="mb-3.5 space-y-1.5" dir="rtl">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold">
              <span>الحسابات المحفوظة على هذا الجهاز</span>
              <span className="text-[10px] text-emerald-400/90">اختيار سريع</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {rememberedAccounts.map((acc) => {
                const isSelected = loginIdentifier.trim().toLowerCase() === acc.identifier.toLowerCase();
                return (
                  <div
                    key={acc.identifier}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition-all",
                      isSelected
                        ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-200"
                        : "bg-slate-950/80 border-white/10 text-slate-300 hover:border-white/25"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (acc.lastProvider === 'google' && canShowGoogleLogin) {
                          setLoginIdentifier(acc.identifier);
                          handleGoogleLogin();
                          return;
                        }
                        setLoginIdentifier(acc.identifier);
                        if (isMobileApp()) {
                          // Ask the native vault for the remembered password -> one-tap login.
                          requestCredentialFromNative(acc.identifier);
                          return;
                        }
                        setTimeout(() => passwordInputRef.current?.focus(), 30);
                      }}
                      className="flex items-center gap-1.5 text-right cursor-pointer"
                    >
                      <span className="font-bold truncate max-w-[160px]">
                        {acc.fullName || (isMobileApp() ? formatAccountHandle(acc.identifier) : acc.identifier)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono" dir="ltr">
                        {acc.lastProvider === 'google'
                          ? 'Google'
                          : isMobileApp()
                            ? formatAccountHandle(acc.identifier)
                            : acc.identifier}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = removeRememberedAccount(acc.identifier);
                        setRememberedAccounts(next);
                        if (isSelected) {
                          setLoginIdentifier(next[0]?.identifier || '');
                        }
                      }}
                      title="إزالة من هذا الجهاز"
                      aria-label="إزالة الحساب المحفوظ"
                      className="text-slate-500 hover:text-rose-400 p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-3.5">
          {isLogin ? (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">
                  البريد الإلكتروني، كود الطالب، أو رقم الهاتف
                </label>
                <div className="relative">
                  <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    name="username"
                    autoComplete="username"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none transition-all text-right shadow-2xs"
                    placeholder="البريد أو الهاتف أو كود الطالب"
                    dir="auto"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">كلمة المرور</label>
                <div className="relative">
                  <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    ref={passwordInputRef}
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none transition-all text-right shadow-2xs"
                    placeholder="••••••••"
                    dir="ltr"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Role Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">نوع الحساب</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={cn(
                      "flex-1 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                      role === 'student' ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" : "bg-slate-950 text-slate-400 border-white/10"
                    )}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    طالب
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('teacher')}
                    className={cn(
                      "flex-1 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                      role === 'teacher' ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" : "bg-slate-950 text-slate-400 border-white/10"
                    )}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    معلم
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('parent')}
                    className={cn(
                      "flex-1 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                      role === 'parent' ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" : "bg-slate-950 text-slate-400 border-white/10"
                    )}
                  >
                    <User className="w-3.5 h-3.5" />
                    ولي أمر
                  </button>
                </div>
              </div>

              {/* Student Grade Picker & Child Protection Notice */}
              {role === 'student' && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 text-right">الصف الدراسي</label>
                  <select
                    value={studentGrade}
                    onChange={(e) => setStudentGrade(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950/90 border border-white/15 rounded-xl text-white text-sm focus:border-emerald-500 outline-none text-right cursor-pointer"
                  >
                    <option value="12">الصف الثالث الثانوي (12)</option>
                    <option value="11">الصف الثاني الثانوي (11)</option>
                    <option value="10">الصف الأول الثانوي (10)</option>
                    <option value="9">الصف التاسع الأساسي (9)</option>
                    <option value="8">الصف الثامن الأساسي (8)</option>
                    <option value="7">الصف السابع الأساسي (7)</option>
                    <option value="6">الصف السادس الأساسي (6) - يتطلب إشراف ولي أمر</option>
                    <option value="5">الصف الخامس الأساسي (5) - يتطلب إشراف ولي أمر</option>
                    <option value="4">الصف الرابع الأساسي (4) - يتطلب إشراف ولي أمر</option>
                    <option value="3">الصف الثالث الأساسي (3) - يتطلب إشراف ولي أمر</option>
                    <option value="2">الصف الثاني الأساسي (2) - يتطلب إشراف ولي أمر</option>
                    <option value="1">الصف الأول الأساسي (1) - يتطلب إشراف ولي أمر</option>
                  </select>

                  {parseInt(studentGrade, 10) < 7 && (
                    <div className="mt-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2 text-right">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                      <div className="space-y-1">
                        <p className="font-bold">تنبيه حماية خصوصية الأطفال (الصفوف 1 - 6):</p>
                        <p className="text-[11px] text-amber-200/90 leading-relaxed">
                          وفقاً للمعايير التربوية لحماية القاصرين، حسابات المرحلة الابتدائية يجب إنشاؤها عبر حساب (ولي أمر) لضمان الخصوصية والإشراف المباشر.
                        </p>
                        <button
                          type="button"
                          onClick={() => setRole('parent')}
                          className="text-[11px] font-bold text-emerald-400 hover:underline inline-block mt-0.5 cursor-pointer"
                        >
                          ← التبديل إلى حساب "ولي أمر" لإنشاء الحساب
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">الاسم الكامل</label>
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm focus:border-emerald-500 outline-none text-right"
                  placeholder="مثال: أحمد عبد الله"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">البريد الإلكتروني</label>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm focus:border-emerald-500 outline-none text-right"
                  placeholder="name@example.com"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">كلمة المرور</label>
                <input
                  type="password"
                  name="new-password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm focus:border-emerald-500 outline-none text-right"
                  placeholder="••••••••"
                  dir="ltr"
                />
              </div>

              {/* Referral Bonus */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-300">كود الإحالة (اختياري)</label>
                  <span className="text-[10px] font-bold text-emerald-400">+50 نقطة فوراً!</span>
                </div>
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 bg-purple-500/10 border border-purple-500/30 rounded-xl text-purple-200 placeholder:text-purple-400 text-sm font-mono uppercase text-right"
                  placeholder="AHMED2026 أو اتركه فارغاً"
                  dir="ltr"
                />
              </div>

              {/* Mandatory Copyright & Privacy Consent Checkbox */}
              <div className="pt-2 pb-1">
                <label className="flex items-start gap-2.5 cursor-pointer select-none text-right" dir="rtl">
                  <input
                    type="checkbox"
                    checked={agreedToPolicy}
                    onChange={(e) => setAgreedToPolicy(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-white/20 bg-slate-950 text-emerald-500 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-slate-300 leading-snug">
                    أوافق على{' '}
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); setIsCopyrightModalOpen(true); }}
                      className="text-emerald-400 hover:text-emerald-300 font-bold underline cursor-pointer"
                    >
                      ميثاق الملكية الفكرية وسياسة الخصوصية
                    </button>
                    {' '}وشروط الاستخدام وحماية بيانات الطلاب
                  </span>
                </label>
              </div>
            </>
          )}

          {error && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold rounded-xl text-right">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold rounded-xl shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-70 mt-2 cursor-pointer text-sm"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isLogin ? (
              <>
                <LogIn className="w-4 h-4" />
                <span>تسجيل الدخول</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>إنشاء الحساب والبدء</span>
              </>
            )}
          </button>
        </form>

        {/* 5. MINIMAL LIGHTWEIGHT FOOTER */}
        <div className="mt-5 pt-3 border-t border-white/10 text-center flex items-center justify-center gap-1.5 flex-wrap text-xs">
          {!isMobileApp() && (
            <>
              <Link
                to="/download"
                className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-sky-400 font-bold transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>تحميل التطبيق (Google Play)</span>
              </Link>

              <span className="text-slate-600">•</span>
            </>
          )}

          <a
            href={getWhatsappUrl('مرحباً فريق الدعم في LMS Yemen')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-emerald-400 font-bold transition-colors"
          >
            <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
            <span>واتساب الدعم</span>
          </a>

          <span className="text-slate-600">•</span>

          <a
            href="mailto:support@lms-yemen.com?subject=LMS%20Yemen%20Support"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-emerald-400 font-bold transition-colors"
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>البريد</span>
          </a>

          <span className="text-slate-600">•</span>

          <Link
            to="/privacy-policy"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-emerald-400 font-bold transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>سياسة الخصوصية</span>
          </Link>

          <span className="text-slate-600">•</span>

          <a
            href={OFFICIAL_WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-emerald-400 font-bold transition-colors"
          >
            <span>lms-yemen.com</span>
          </a>

          <span className="text-slate-600">•</span>

          <a
            href={OFFICIAL_FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-blue-400 font-bold transition-colors"
          >
            <span>فيسبوك</span>
          </a>

          <span className="text-slate-600">•</span>

          <a
            href={OFFICIAL_TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-sky-400 font-bold transition-colors"
          >
            <span>تيليجرام</span>
          </a>

          <span className="text-slate-600">•</span>

          <a
            href={OFFICIAL_YOUTUBE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-rose-400 font-bold transition-colors"
          >
            <span>يوتيوب</span>
          </a>

          <span className="text-slate-600">•</span>

          <a
            href={OFFICIAL_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-amber-400 font-bold transition-colors"
          >
            <span>دليل الاستخدام</span>
          </a>

          <span className="text-slate-600">•</span>

          <Link
            to="/terms"
            className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg text-slate-400 hover:text-amber-400 font-bold transition-colors"
          >
            <span>شروط الاستخدام (EULA)</span>
          </Link>
        </div>

        {/* Non-Government Entity Disclaimer & Public Curriculum Sources (Always Visible) */}
        <div className="mt-3 rounded-xl border border-amber-500/20 bg-slate-950/65 px-3 py-2 text-[11px] leading-relaxed text-slate-300 text-center space-y-1">
          <p>{NON_AFFILIATION_DISCLAIMER_AR}</p>
          <p className="text-[10px] text-slate-400">
            مصادر المناهج العامة:{' '}
            <a
              href={OFFICIAL_MOE_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-sky-400 hover:text-sky-300"
            >
              moe-ye.net
            </a>{' '}
            •{' '}
            <a
              href={OFFICIAL_MOE_ELEARNING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-sky-400 hover:text-sky-300"
            >
              e-learning-moe.edu.ye (اليمن)
            </a>
          </p>
        </div>

        {/* Subtle Platform Info & Community Strip */}
        {!isMobileApp() && (
          <div className="dark mt-3">
            <PlatformInfoStrip className="bg-slate-950/55 border-white/10" />
          </div>
        )}

        {/* Legal Copyright & Privacy Modal */}
        <GranularConsentModal
          isOpen={isPdplModalOpen}
          onClose={() => setIsPdplModalOpen(false)}
          onConsentAccepted={(consents) => {
            if (consents.essential) setAgreedToPolicy(true);
          }}
        />

        <CopyrightPolicyModal
          isOpen={isCopyrightModalOpen}
          onClose={() => setIsCopyrightModalOpen(false)}
          onAccept={() => setAgreedToPolicy(true)}
          showAcceptButton={!isLogin}
        />
      </motion.div>
    </div>
  );
};
