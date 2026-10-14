import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { LogIn, UserPlus, Mail, Lock, Loader2, GraduationCap, User, Gift, Sparkles, Smartphone, BookOpen, School, Phone, CheckCircle2, ShieldCheck, MessageCircle, ChevronLeft } from 'lucide-react';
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
  const [loginMode, setLoginMode] = useState<'email' | 'student' | 'parent_phone'>('student');
  const isStudentLogin = loginMode === 'student';
  const isParentPhoneLogin = loginMode === 'parent_phone';

  // Guest quick selection grade
  const [guestGrade, setGuestGrade] = useState('10');

  // Alternative accounts accordion/tab state
  const [activeTab, setActiveTab] = useState<'student_phone' | 'email' | 'signup'>(
    initialMode === 'signup' ? 'signup' : 'student_phone'
  );

  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [parentPhoneInput, setParentPhoneInput] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'student' | 'parent' | 'teacher'>('student');
  const [grade, setGrade] = useState('10');
  const [specialization, setSpecialization] = useState('الفيزياء');
  const [gradesTaught, setGradesTaught] = useState<string[]>(['10', '11', '12']);
  const [governorate, setGovernorate] = useState('صنعاء');
  const [schoolName, setSchoolName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [referralCode, setReferralCode] = useState(initialRef);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Guests should NEVER be auto-redirected away when accessing /auth or /auth?mode=signup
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
  }, [user, authLoading, redirectPath, profile, memberships]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const trimmedEmail = email.trim();
      const trimmedUsername = username.trim();

      if (!isStudentLogin && !isLogin && trimmedEmail.includes(' ')) {
        throw new Error('يجب ألا يحتوي البريد الإلكتروني على مسافات.');
      }

      let finalEmail = trimmedEmail;
      if (isLogin) {
        if (isStudentLogin) {
          finalEmail = trimmedUsername.includes('@') ? trimmedUsername : `${trimmedUsername.toLowerCase()}@nexus-internal.com`;
        } else if (isParentPhoneLogin) {
          const cleanDigits = (parentPhoneInput || trimmedUsername || trimmedEmail).replace(/[^\d]/g, '');
          finalEmail = `parent_${cleanDigits}@lms-yemen.com`;
        }
      }

      console.log('Attempting auth with:', { isLogin, loginMode, finalEmail, role });

      if (isLogin) {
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
        if (!isStudentLogin && !trimmedEmail.includes('@')) {
          throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
        }

        const { data: signUpData, error } = await supabase.auth.signUp({
          email: finalEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              username: isStudentLogin ? trimmedUsername : null,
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
        setActiveTab('email');
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      const errorMsg = err.message.toLowerCase();
      let arabicError = err.message;
      if (errorMsg.includes('invalid login credentials')) arabicError = 'بيانات الدخول غير صحيحة، يرجى التأكد من كلمة المرور.';
      if (errorMsg.includes('user already registered')) arabicError = 'هذا المستخدم مسجل مسبقاً، يمكنك تسجيل الدخول مباشرة.';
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
    loginAsGuest(guestGrade);
    if (redirectPath) {
      window.location.href = redirectPath;
    } else {
      window.location.href = '/courses-v2';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-3 sm:p-4 md:p-6 relative overflow-hidden" dir="rtl">
      {/* Background Ambience */}
      <div className="absolute top-[-15%] left-[-15%] w-[500px] h-[500px] bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[-15%] w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg bg-slate-900/90 border border-white/10 rounded-3xl shadow-2xl p-4 sm:p-6 md:p-7 z-10 text-slate-100 backdrop-blur-xl"
      >
        {/* Brand & Cultural Trust Header */}
        <div className="text-center mb-5">
          <div className="flex justify-center mb-2">
            <div className="w-24 h-24 sm:w-28 sm:h-28">
              <AnimatedLogo />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 mb-2 shadow-xs">
            <span>🇾🇪</span>
            <span>بوابة التعليم التفاعلي المعتمدة - وزارة التربية والتعليم</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            المنهج اليمني التفاعلي الذكي
          </h1>
          <p className="text-slate-400 font-medium text-xs mt-1">
            معملك وأستاذك التفاعلي في جيبك • خفيف وسريع على باقات 3G و 4G
          </p>
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            1. HERO PRIMARY ACTION: Instant Guest Student Access (خيار الزائر أولاً)
            ════════════════════════════════════════════════════════════════════ */}
        <div className="mb-5 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-teal-500/10 to-slate-900 border-2 border-emerald-500/40 p-4 sm:p-5 relative shadow-lg shadow-emerald-950/30 overflow-hidden">
          <div className="absolute top-0 left-0 w-24 h-24 bg-emerald-400/10 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-emerald-400" />
              الخيار الأسرع • بدون تسجيل
            </span>
            <span className="text-[10px] font-bold text-slate-400">⚡ دخول فوري بنقرة واحدة</span>
          </div>

          <h2 className="text-base sm:text-lg font-black text-white mb-1">
            ابدأ التعلّم الآن كـ طالب زائر
          </h2>
          <p className="text-xs text-slate-300 mb-3.5 leading-relaxed">
            الدرس الأول متاح مجاناً في جميع المواد والمعامل الافتراضية PhET بدون طلب أي كلمة مرور.
          </p>

          {/* Quick Grade Selector for Guest */}
          <div className="mb-3.5">
            <label className="block text-[11px] font-bold text-slate-300 mb-1.5 text-right">
              اختر صفك الدراسي لبدء التصفح الفوري:
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: '7', label: 'الصف 7' },
                { id: '8', label: 'الصف 8' },
                { id: '9', label: 'الصف 9 (وزاري)' },
                { id: '10', label: 'الأول ثانوي (10)' },
                { id: '11', label: 'الثاني ثانوي (11)' },
                { id: '12', label: 'الثالث ثانوي (12)' }
              ].map(g => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGuestGrade(g.id)}
                  className={cn(
                    "py-1.5 px-2 text-[11px] font-bold rounded-lg transition-all text-center border cursor-pointer",
                    guestGrade === g.id
                      ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm"
                      : "bg-slate-900/80 text-slate-300 border-white/10 hover:border-emerald-500/30 hover:bg-slate-800"
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {/* Primary 1-Click Guest Button */}
          <button
            type="button"
            onClick={handleGuestEntry}
            className="w-full py-3 sm:py-3.5 px-4 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 hover:from-emerald-400 hover:to-teal-300 active:scale-[0.98] text-slate-950 font-black rounded-xl shadow-md shadow-emerald-500/25 flex items-center justify-center gap-2 text-sm sm:text-base transition-all cursor-pointer group"
          >
            <GraduationCap className="w-5 h-5 text-slate-950 group-hover:scale-110 transition-transform" />
            <span>الدخول كـ طالب زائر (تجربة الدرس الأول مجاناً)</span>
          </button>

          {/* Value Highlights */}
          <div className="mt-3 pt-2.5 border-t border-emerald-500/20 flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-slate-300">
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" /> فوري وبدون انتظار
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" /> معامل PhET العلمية
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" /> خفيف على باقة 3G
            </span>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            2. SECONDARY HERO: 1-Tap Google Access (المصادقة السريعة عبر Google)
            ════════════════════════════════════════════════════════════════════ */}
        <div className="mb-5 bg-slate-900/60 border border-white/10 rounded-2xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-400">للحفظ الدائم للنقاط والشهادات</span>
            <span className="text-[10px] font-bold text-sky-400 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> موثوق ومباشر
            </span>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-2.5 sm:py-3 px-4 bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-900 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-3 transition-all shadow-sm active:scale-[0.98] cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>{isLogin ? 'المتابعة السريعة بواسطة Google' : 'التسجيل السريع بواسطة Google'}</span>
          </button>
          
          <p className="text-[10px] text-slate-400 text-center font-medium mt-1.5">
            الدخول بنقرة واحدة بحساب أندرويد لحفظ تقدمك الدراسي ومشاركتك في مجتمع الطلاب
          </p>
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            3. ALTERNATIVE CREDENTIALS TABS: كود الطالب / هاتف ولي الأمر / بريد / تسجيل
            ════════════════════════════════════════════════════════════════════ */}
        <div className="pt-2 border-t border-white/10">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold text-slate-400">أو استخدام بوابات الدخول البديلة:</span>
          </div>

          {/* Tab Selector */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950/80 rounded-xl mb-3.5 border border-white/5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('student_phone');
                setIsLogin(true);
                setError(null);
              }}
              className={cn(
                "py-1.5 px-1 text-[11px] font-bold rounded-lg transition-all text-center",
                activeTab === 'student_phone' ? "bg-slate-800 text-emerald-400 shadow-xs border border-white/10" : "text-slate-400 hover:text-slate-200"
              )}
            >
              كود الطالب / الهاتف
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('email');
                setIsLogin(true);
                setLoginMode('email');
                setError(null);
              }}
              className={cn(
                "py-1.5 px-1 text-[11px] font-bold rounded-lg transition-all text-center",
                activeTab === 'email' ? "bg-slate-800 text-blue-400 shadow-xs border border-white/10" : "text-slate-400 hover:text-slate-200"
              )}
            >
              البريد الإلكتروني
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('signup');
                setIsLogin(false);
                setError(null);
              }}
              className={cn(
                "py-1.5 px-1 text-[11px] font-bold rounded-lg transition-all text-center flex items-center justify-center gap-1",
                activeTab === 'signup' ? "bg-slate-800 text-purple-400 shadow-xs border border-white/10" : "text-slate-400 hover:text-slate-200"
              )}
            >
              <UserPlus className="w-3 h-3" />
              حساب جديد
            </button>
          </div>

          {/* Form for Active Tab */}
          <form onSubmit={handleAuth} className="space-y-3">
            {/* Student Code / Parent Phone Mode */}
            {activeTab === 'student_phone' && (
              <>
                <div className="flex gap-2 p-1 bg-slate-950/60 rounded-xl border border-white/5 mb-2">
                  <button
                    type="button"
                    onClick={() => setLoginMode('student')}
                    className={cn(
                      "flex-1 py-1.5 text-[11px] font-bold rounded-lg transition-all",
                      loginMode === 'student' ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "text-slate-400"
                    )}
                  >
                    كود الطالب المدرسي
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginMode('parent_phone')}
                    className={cn(
                      "flex-1 py-1.5 text-[11px] font-bold rounded-lg transition-all flex items-center justify-center gap-1",
                      loginMode === 'parent_phone' ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "text-slate-400"
                    )}
                  >
                    <Phone className="w-3 h-3 text-emerald-400" />
                    هاتف ولي الأمر
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 text-right">
                    {loginMode === 'parent_phone' ? 'رقم هاتف ولي الأمر (المسجل لدى المدرسة)' : 'كود أو رقم الطالب'}
                  </label>
                  <div className="relative">
                    {loginMode === 'parent_phone' ? (
                      <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400" />
                    ) : (
                      <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    )}
                    <input
                      type={loginMode === 'parent_phone' ? "tel" : "text"}
                      required
                      value={loginMode === 'parent_phone' ? parentPhoneInput : username}
                      onChange={(e) => {
                        if (loginMode === 'parent_phone') setParentPhoneInput(e.target.value);
                        else setUsername(e.target.value);
                      }}
                      className="w-full pr-10 pl-4 py-2.5 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none transition-all text-right shadow-2xs"
                      placeholder={loginMode === 'parent_phone' ? "مثال: 771234567" : "مثال: std_10293"}
                      dir="ltr"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Email Mode */}
            {activeTab === 'email' && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1 text-right">البريد الإلكتروني</label>
                <div className="relative">
                  <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm font-medium focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all text-right shadow-2xs"
                    placeholder="name@example.com"
                    dir="ltr"
                  />
                </div>
              </div>
            )}

            {/* Sign Up Mode Fields */}
            {activeTab === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 text-right">التسجيل كـ...</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('student')}
                      className={cn(
                        "flex-1 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                        role === 'student' ? "bg-blue-600 text-white border-blue-500" : "bg-slate-950 text-slate-400 border-white/10"
                      )}
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      طالب
                    </button>
                    <button
                      type="button"
                      onClick={() => { setRole('teacher'); setLoginMode('email'); }}
                      className={cn(
                        "flex-1 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                        role === 'teacher' ? "bg-blue-600 text-white border-blue-500" : "bg-slate-950 text-slate-400 border-white/10"
                      )}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      معلم
                    </button>
                    <button
                      type="button"
                      onClick={() => { setRole('parent'); setLoginMode('email'); }}
                      className={cn(
                        "flex-1 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                        role === 'parent' ? "bg-blue-600 text-white border-blue-500" : "bg-slate-950 text-slate-400 border-white/10"
                      )}
                    >
                      <User className="w-3.5 h-3.5" />
                      ولي أمر
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 text-right">الاسم الكامل</label>
                  <div className="relative">
                    <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pr-10 pl-4 py-2 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm focus:border-blue-500 outline-none text-right"
                      placeholder={role === 'teacher' ? 'مثال: أ. عبد الله الحميري' : 'مثال: أحمد عبد الله'}
                    />
                  </div>
                </div>

                {role === 'student' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1 text-right">الصف الدراسي</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-white/15 rounded-xl text-white text-xs font-bold focus:border-blue-500 outline-none text-right"
                    >
                      <option value="7">الصف السابع (الأول متوسط)</option>
                      <option value="8">الصف الثامن (الثاني متوسط)</option>
                      <option value="9">الصف التاسع (الشهادة الأساسية - الأتمتة)</option>
                      <option value="10">الصف العاشر (الأول ثانوي)</option>
                      <option value="11">الصف الحادي عشر (الثاني ثانوي)</option>
                      <option value="12">الصف الثاني عشر (الشهادة الثانوية - الأتمتة)</option>
                    </select>
                  </div>
                )}

                {role === 'teacher' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1 text-right">المحافظة</label>
                      <select
                        value={governorate}
                        onChange={(e) => setGovernorate(e.target.value)}
                        className="w-full px-2 py-2 bg-slate-950 border border-white/15 rounded-xl text-white text-xs font-bold"
                      >
                        <option value="صنعاء">صنعاء</option>
                        <option value="عدن">عدن</option>
                        <option value="تعز">تعز</option>
                        <option value="إب">إب</option>
                        <option value="حضرموت">حضرموت</option>
                        <option value="الحديدة">الحديدة</option>
                        <option value="ذمار">ذمار</option>
                        <option value="مأرب">مأرب</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1 text-right">المادة</label>
                      <select
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        className="w-full px-2 py-2 bg-slate-950 border border-white/15 rounded-xl text-white text-xs font-bold"
                      >
                        <option value="الفيزياء">الفيزياء</option>
                        <option value="الرياضيات">الرياضيات</option>
                        <option value="الكيمياء">الكيمياء</option>
                        <option value="الأحياء">الأحياء</option>
                        <option value="اللغة العربية">اللغة العربية</option>
                        <option value="اللغة الإنجليزية">اللغة الإنجليزية</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 text-right">البريد الإلكتروني للتسجيل</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm focus:border-blue-500 outline-none text-right"
                    placeholder="name@example.com"
                    dir="ltr"
                  />
                </div>

                {/* Referral bonus field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-300">كود الدعوة / الإحالة (اختياري)</label>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      +50 نقطة مكافأة!
                    </span>
                  </div>
                  <input
                    type="text"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-purple-500/10 border border-purple-500/30 rounded-xl text-purple-200 placeholder:text-purple-400 text-sm font-mono uppercase text-right"
                    placeholder="مثال: AHMED2026 أو اتركه فارغاً"
                    dir="ltr"
                  />
                </div>
              </>
            )}

            {/* Password input for all credentials forms */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1 text-right">كلمة المرور</label>
              <div className="relative">
                <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pr-10 pl-4 py-2.5 bg-slate-950/90 border border-white/15 rounded-xl text-white placeholder:text-slate-500 text-sm font-medium focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all text-right shadow-2xs"
                  placeholder="••••••••"
                  dir="ltr"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold rounded-xl text-right">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={cn(
                "w-full py-2.5 sm:py-3 text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-70 mt-1 cursor-pointer text-sm",
                activeTab === 'signup'
                  ? "bg-purple-600 hover:bg-purple-700 shadow-purple-600/25"
                  : "bg-blue-600 hover:bg-blue-700 shadow-blue-600/25"
              )}
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : activeTab === 'signup' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>إنشاء الحساب والبدء</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل الدخول</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            4. FOOTER & SUPPORT LINKS: Android APK & WhatsApp Assistance
            ════════════════════════════════════════════════════════════════════ */}
        <div className="mt-5 pt-3.5 border-t border-white/10 text-center space-y-2.5">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <Link
              to="/download"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all border border-white/10"
            >
              <Smartphone className="w-3.5 h-3.5 text-sky-400" />
              <span>تحميل تطبيق الأندرويد خفيف الحجم (APK)</span>
            </Link>

            <a
              href="https://wa.me/967770000000?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%AD%D8%AA%D8%A7%D8%AC%20%D9%85%D8%B3%D8%A7%D8%B9%D8%AF%D8%A9%20%D9%81%D9%8A%20%D8%AA%D8%B3%D8%AC%D9%8A%D9%84%20%D8%A7%D9%84%D8%AF%D8%AE%D9%88%D9%84%20%D9%81%D9%8A%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%A7%D9%84%D8%AA%D8%B9%D9%84%D9%8A%D9%85%20%D8%A7%D9%84%D9%8A%D9%85%D9%86%D9%8A"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-bold transition-all border border-emerald-500/20"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>مساعدة ودعم فني عبر واتساب</span>
            </a>
          </div>

          <p className="text-[10px] text-slate-500">
            جميع المقررات التعليمية والمعامل الافتراضية متوافقة مع الخطة الدراسية المعتمدة للجمهورية اليمنية
          </p>
        </div>
      </motion.div>
    </div>
  );
};
