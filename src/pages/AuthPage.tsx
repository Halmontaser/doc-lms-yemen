import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { LogIn, UserPlus, Mail, Lock, Loader2, GraduationCap, User, Sparkles, Smartphone, BookOpen, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { AnimatedLogo } from '../components/AnimatedLogo';

export const AuthPage: React.FC = () => {
  const { user, profile, memberships, loading: authLoading, loginAsGuest, isGuest } = useAuth();
  const searchParams = new URLSearchParams(window.location.search);
  const initialMode = searchParams.get('mode');
  const redirectPath = searchParams.get('redirect');
  const initialRef = searchParams.get('ref') || searchParams.get('invite') || '';

  const [isLogin, setIsLogin] = useState(initialMode !== 'signup');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Single unified credential identifier for login (handles email, student code, or parent phone)
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Signup fields
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'student' | 'parent' | 'teacher'>('student');
  const [grade, setGrade] = useState('10');
  const [email, setEmail] = useState('');
  const [specialization, setSpecialization] = useState('الفيزياء');
  const [gradesTaught, setGradesTaught] = useState<string[]>(['10', '11', '12']);
  const [governorate, setGovernorate] = useState('صنعاء');
  const [schoolName, setSchoolName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [referralCode, setReferralCode] = useState(initialRef);

  useEffect(() => {
    // Only redirect authenticated non-guest users away from auth
    if (user && !authLoading && !isGuest) {
      if (redirectPath) {
        window.location.href = redirectPath;
        return;
      }
      const admins = ['lms_yemen@outlook.com', 'halmontaser1@gmail.com'];
      const isDefaultAdmin = admins.includes(user.email || '');
      const isTeacher = profile?.role === 'teacher' || (user.user_metadata?.role as string | undefined) === 'teacher' || memberships.some(m => m.role === 'teacher');
      const isParent = profile?.role === 'parent' || (user.user_metadata?.role as string | undefined) === 'parent' || memberships.some(m => m.role === 'parent');
      const isSuperAdmin = isDefaultAdmin || profile?.role === 'super_admin' || memberships.some(m => m.role === 'super_admin');
      const isSchoolAdmin = profile?.role === 'school_admin' || memberships.some(m => m.role === 'school_admin');

      if (isTeacher) {
        window.location.href = '/teacher-dashboard';
      } else if (isParent || isSuperAdmin || isSchoolAdmin) {
        window.location.href = '/dashboard';
      } else {
        window.location.href = '/courses-v2';
      }
    }
  }, [user, authLoading, redirectPath, profile, memberships, isGuest]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        const raw = loginIdentifier.trim();
        if (!raw) throw new Error('يرجى إدخال البريد الإلكتروني، كود الطالب، أو رقم الهاتف.');

        // Smart auto-detection of credential type
        let finalEmail = raw;
        if (raw.includes('@')) {
          finalEmail = raw;
        } else if (/^\d{7,14}$/.test(raw.replace(/[^\d]/g, ''))) {
          // Parent phone (e.g. 771234567)
          const cleanDigits = raw.replace(/[^\d]/g, '');
          finalEmail = `parent_${cleanDigits}@lms-yemen.com`;
        } else {
          // Student code / username
          finalEmail = `${raw.toLowerCase()}@nexus-internal.com`;
        }

        const { data, error } = await supabase.auth.signInWithPassword({ 
          email: finalEmail, 
          password 
        });
        if (error) throw error;

        if (redirectPath) {
          window.location.href = redirectPath;
        } else {
          const loggedUser = data.user;
          const userMetaRole = loggedUser?.user_metadata?.role;
          let roleToRedirect = userMetaRole;
          if (loggedUser) {
            try {
              const { data: prof } = await supabase.from('profiles').select('role').eq('id', loggedUser.id).maybeSingle();
              if (prof?.role) roleToRedirect = prof.role;
            } catch (_) {}
          }

          if (roleToRedirect === 'teacher' || userMetaRole === 'teacher') {
            window.location.href = '/teacher-dashboard';
          } else if (roleToRedirect === 'parent' || userMetaRole === 'parent') {
            window.location.href = '/dashboard';
          } else if (roleToRedirect === 'super_admin' || roleToRedirect === 'school_admin') {
            window.location.href = '/dashboard';
          } else {
            window.location.href = '/courses-v2';
          }
        }
      } else {
        // Sign Up Mode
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
              grade: role === 'student' ? grade : null,
              specialization: role === 'teacher' ? specialization : null,
              grades_taught: role === 'teacher' ? gradesTaught : null,
              governorate: role === 'teacher' ? governorate : null,
              school_name: role === 'teacher' ? schoolName.trim() : null,
              whatsapp: role === 'teacher' ? whatsappNumber.trim() : null,
              referral_code: referralCode ? referralCode.trim() : null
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
            await fetch('/api/referrals/claim', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(signUpData.session?.access_token ? { 'Authorization': `Bearer ${signUpData.session.access_token}` } : {})
              },
              body: JSON.stringify({ referralCode: referralCode.trim() })
            });
          } catch (_) {}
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

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const origin = window.location.origin;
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

  const handleGuestEntry = () => {
    // 1-Click instantaneous guest entry with default 10th grade (seamless catalog filter handles grade switches)
    loginAsGuest('10');
    if (redirectPath) {
      window.location.href = redirectPath;
    } else {
      window.location.href = '/courses-v2';
    }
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
          <div className="flex justify-center mb-2">
            <div className="w-20 h-20 sm:w-24 sm:h-24">
              <AnimatedLogo />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 mb-2">
            <span>🇾🇪</span>
            <span>المنهج اليمني التفاعلي المعتمد</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-white">
            المنهج التفاعلي الذكي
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
            className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 hover:from-emerald-400 hover:to-teal-300 active:scale-[0.98] text-slate-950 font-black rounded-2xl shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2.5 text-sm sm:text-base transition-all cursor-pointer group"
          >
            <GraduationCap className="w-5 h-5 text-slate-950 group-hover:scale-110 transition-transform" />
            <span>الدخول كـ طالب زائر (تجربة الدرس الأول مجاناً)</span>
          </button>
          <p className="text-[11px] text-slate-400 text-center font-medium mt-1.5">
            ⚡ دخول فوري بنقرة واحدة • بدون تسجيل أو كلمة مرور
          </p>
        </div>

        {/* 2. SECONDARY ACTION: 1-Tap Google Sign-In */}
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
        </div>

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
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none transition-all text-right shadow-2xs"
                    placeholder="name@example.com أو 771234567 أو كود الطالب"
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">كلمة المرور</label>
                <div className="relative">
                  <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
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

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">الاسم الكامل</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm focus:border-emerald-500 outline-none text-right"
                  placeholder="مثال: أحمد عبد الله"
                />
              </div>

              {role === 'student' && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 text-right">الصف الدراسي</label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-white/15 rounded-xl text-white text-xs font-bold focus:border-emerald-500 outline-none text-right cursor-pointer"
                  >
                    <option value="7">الصف السابع (الأول متوسط)</option>
                    <option value="8">الصف الثامن (الثاني متوسط)</option>
                    <option value="9">الصف التاسع (الشهادة الأساسية - وزاري)</option>
                    <option value="10">الصف العاشر (الأول ثانوي)</option>
                    <option value="11">الصف الحادي عشر (الثاني ثانوي)</option>
                    <option value="12">الصف الثاني عشر (الشهادة الثانوية - وزاري)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">البريد الإلكتروني</label>
                <input
                  type="email"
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
        <div className="mt-5 pt-3.5 border-t border-white/10 text-center flex items-center justify-center gap-3 text-xs">
          <Link
            to="/download"
            className="inline-flex items-center gap-1 text-slate-400 hover:text-sky-400 font-bold transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>تحميل التطبيق (APK)</span>
          </Link>

          <span className="text-slate-600">•</span>

          <a
            href="https://wa.me/967770000000"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-400 hover:text-emerald-400 font-bold transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>مساعدة عبر واتساب</span>
          </a>
        </div>
      </motion.div>
    </div>
  );
};
