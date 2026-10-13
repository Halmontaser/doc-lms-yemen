import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { LogIn, UserPlus, Mail, Lock, Loader2, GraduationCap, User, Gift, Sparkles, Check, Smartphone, BookOpen, School, Phone, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { AnimatedLogo } from '../components/AnimatedLogo';

export const AuthPage: React.FC = () => {
  const { user, profile, memberships, loading: authLoading, loginAsGuest } = useAuth();
  const searchParams = new URLSearchParams(window.location.search);
  const initialMode = searchParams.get('mode');
  const redirectPath = searchParams.get('redirect');
  const initialRef = searchParams.get('ref') || searchParams.get('invite') || '';

  const [isLogin, setIsLogin] = useState(initialMode !== 'signup');
  const [loginMode, setLoginMode] = useState<'email' | 'student' | 'parent_phone'>('email');
  const isStudentLogin = loginMode === 'student';
  const isParentPhoneLogin = loginMode === 'parent_phone';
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
    if (user && !authLoading) {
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

      // Basic validation to prevent common mistakes
      if (!isStudentLogin && !isLogin && trimmedEmail.includes(' ') ) {
        throw new Error('يجب ألا يحتوي البريد الإلكتروني على مسافات.');
      }

      // For students without email, we use a dummy domain suffix
      // For parents logging in with phone, we use deterministic parent_{cleanDigits}@lms-yemen.com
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
        // If there's a redirect query parameter, use it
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
        // Basic validation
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

        // Auto-provision teacher_profiles if registering as teacher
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

        // Claim referral reward if referralCode was used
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
        
        // After account creation, switch to login
        setIsLogin(true);
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      // Basic Arabic error translation mapping
      const errorMsg = err.message.toLowerCase();
      let arabicError = err.message;
      if (errorMsg.includes('invalid login credentials')) arabicError = 'بيانات الدخول غير صحيحة.';
      if (errorMsg.includes('user already registered')) arabicError = 'هذا المستخدم مسجل مسبقاً.';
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
  return (
    <div className="min-h-screen flex items-center justify-center bg-blue-900 p-4 relative overflow-hidden" dir="rtl">
        {/* Background decoration */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-sky-500/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-cyan-500/20 rounded-full blur-3xl pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-[2rem] shadow-2xl p-8 border border-slate-100 z-10 text-slate-900"
      >
        {/* Logo */}
        <div className="flex justify-center mb-3">
          <div className="w-40 h-40">
            <AnimatedLogo />
          </div>
        </div>

        {/* Main Mode Tabs: Sign In vs Sign Up */}
        <div className="flex p-1.5 bg-slate-100/90 rounded-2xl mb-6 border border-slate-200 shadow-inner">
          <button
            type="button"
            onClick={() => {
              setIsLogin(true);
              setError(null);
            }}
            className={cn(
              "flex-1 py-2.5 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-2",
              isLogin 
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/30" 
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <LogIn className="w-4 h-4" />
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setIsLogin(false);
              setError(null);
            }}
            className={cn(
              "flex-1 py-2.5 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-2",
              !isLogin 
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/30" 
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <UserPlus className="w-4 h-4" />
            إنشاء حساب جديد
          </button>
        </div>

        {/* Mode Header & Subtitle */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-2 bg-blue-50 text-blue-700 border border-blue-100">
            {isLogin ? '🔐 مرحباً بعودتك' : '✨ خطوة واحدة للبدء'}
          </div>
          <h2 className="text-xl font-black text-slate-800">
            {isLogin ? 'تسجيل الدخول إلى حسابك' : 'إنشاء حساب طالب / ولي أمر'}
          </h2>
          <p className="text-slate-500 font-medium text-xs mt-1">
            {isLogin 
              ? 'أدخل بياناتك للمتابعة إلى المنهج التفاعلي الذكي' 
              : 'املأ الحقول التالية للانضمام إلى منصة التعلم التفاعلية'}
          </p>
        </div>

        {/* In Sign In Mode: Switch between Email, Student ID, and Parent Phone */}
        {isLogin && (
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl mb-4 border border-slate-200">
            <button
              type="button"
              onClick={() => setLoginMode('email')}
              className={cn(
                "py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all text-center",
                loginMode === 'email' ? "bg-white text-blue-900 shadow-xs border border-slate-200" : "text-slate-500 hover:text-slate-800"
              )}
            >
              البريد الإلكتروني
            </button>
            <button
              type="button"
              onClick={() => setLoginMode('student')}
              className={cn(
                "py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all text-center",
                loginMode === 'student' ? "bg-white text-blue-900 shadow-xs border border-slate-200" : "text-slate-500 hover:text-slate-800"
              )}
            >
              كود الطالب
            </button>
            <button
              type="button"
              onClick={() => setLoginMode('parent_phone')}
              className={cn(
                "py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all text-center flex items-center justify-center gap-1",
                loginMode === 'parent_phone' ? "bg-white text-emerald-800 shadow-xs border border-slate-200" : "text-slate-500 hover:text-slate-800"
              )}
            >
              <Phone className="w-3 h-3 text-emerald-600" />
              هاتف ولي الأمر
            </button>
          </div>
        )}

        <div className="space-y-4">
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 bg-white border border-slate-300 rounded-xl font-bold text-slate-700 text-sm flex items-center justify-center gap-3 hover:bg-slate-50 hover:border-slate-400 transition-all shadow-2xs"
          >
            <img src="https://www.google.com/favicon.ico" className="w-4 h-4" alt="Google" referrerPolicy="no-referrer" />
            {isLogin ? 'المتابعة السريعة بواسطة Google' : 'التسجيل السريع بواسطة Google'}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-3 text-slate-400 text-[11px] font-bold uppercase tracking-wider">
              {isLogin ? (isParentPhoneLogin ? 'أو عبر هاتف ولي الأمر' : isStudentLogin ? 'أو عبر رقم الطالب' : 'أو عبر البريد') : 'أو بالبيانات الشخصية'}
            </span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          <form onSubmit={handleAuth} className="space-y-3.5">
            {/* SIGN UP EXCLUSIVE FIELDS */}
            {!isLogin && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 text-right">أنا أسجل كـ...</label>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRole('student')}
                      className={cn(
                        "flex-1 py-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                        role === 'student' 
                          ? "bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600 shadow-xs" 
                          : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"
                      )}
                    >
                      <GraduationCap className="w-4 h-4 text-blue-600" />
                      طالب
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRole('teacher');
                        setLoginMode('email');
                      }}
                      className={cn(
                        "flex-1 py-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                        role === 'teacher' 
                          ? "bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600 shadow-xs" 
                          : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"
                      )}
                    >
                      <BookOpen className="w-4 h-4 text-blue-600" />
                      معلم
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRole('parent');
                        setLoginMode('email');
                      }}
                      className={cn(
                        "flex-1 py-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                        role === 'parent' 
                          ? "bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600 shadow-xs" 
                          : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"
                      )}
                    >
                      <User className="w-4 h-4 text-blue-600" />
                      ولي أمر
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 text-right">الاسم الكامل</label>
                  <div className="relative">
                    <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all text-right shadow-2xs"
                      placeholder={role === 'teacher' ? 'مثال: أ. عبد الله الحميري' : 'مثال: أحمد عبد الله'}
                    />
                  </div>
                </div>

                {role === 'student' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 text-right">الصف الدراسي</label>
                    <div className="relative">
                      <GraduationCap className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      <select
                        value={grade}
                        onChange={(e) => setGrade(e.target.value)}
                        className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all text-right shadow-2xs cursor-pointer appearance-none"
                      >
                        <option value="1">الصف الأول الابتدائي</option>
                        <option value="2">الصف الثاني الابتدائي</option>
                        <option value="3">الصف الثالث الابتدائي</option>
                        <option value="4">الصف الرابع الابتدائي</option>
                        <option value="5">الصف الخامس الابتدائي</option>
                        <option value="6">الصف السادس الابتدائي</option>
                        <option value="7">الصف السابع (الأول متوسط)</option>
                        <option value="8">الصف الثامن (الثاني متوسط)</option>
                        <option value="9">الصف التاسع (الثالث متوسط)</option>
                        <option value="10">الصف العاشر (الأول ثانوي)</option>
                        <option value="11">الصف الحادي عشر (الثاني ثانوي)</option>
                        <option value="12">الصف الثاني عشر (الثالث ثانوي)</option>
                      </select>
                    </div>
                  </div>
                )}

                {role === 'teacher' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 text-right">التخصص والمادة الدراسية</label>
                        <div className="relative">
                          <BookOpen className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                          <select
                            value={specialization}
                            onChange={(e) => setSpecialization(e.target.value)}
                            className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all text-right shadow-2xs cursor-pointer appearance-none"
                          >
                            <option value="الفيزياء">الفيزياء</option>
                            <option value="الرياضيات">الرياضيات</option>
                            <option value="الكيمياء">الكيمياء</option>
                            <option value="الأحياء">الأحياء</option>
                            <option value="اللغة العربية">اللغة العربية</option>
                            <option value="اللغة الإنجليزية">اللغة الإنجليزية</option>
                            <option value="القرآن الكريم والتربية الإسلامية">التربية الإسلامية</option>
                            <option value="العلوم العامة">العلوم العامة</option>
                            <option value="الاجتماعيات والتاريخ">الاجتماعيات والتاريخ</option>
                            <option value="الحاسوب والذكاء الاصطناعي">الحاسوب والتقنية</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 text-right">المحافظة</label>
                        <div className="relative">
                          <School className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                          <select
                            value={governorate}
                            onChange={(e) => setGovernorate(e.target.value)}
                            className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all text-right shadow-2xs cursor-pointer appearance-none"
                          >
                            <option value="صنعاء">صنعاء / أمانة العاصمة</option>
                            <option value="عدن">عدن</option>
                            <option value="تعز">تعز</option>
                            <option value="إب">إب</option>
                            <option value="حضرموت">حضرموت</option>
                            <option value="الحديدة">الحديدة</option>
                            <option value="ذمار">ذمار</option>
                            <option value="مأرب">مأرب</option>
                            <option value="لحج">لحج</option>
                            <option value="حجة">حجة</option>
                            <option value="عمران">عمران</option>
                            <option value="صعدة">صعدة</option>
                            <option value="الضالع">الضالع</option>
                            <option value="شبوة">شبوة</option>
                            <option value="أبين">أبين</option>
                            <option value="البيضاء">البيضاء</option>
                            <option value="المهرة">المهرة</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 text-right">اسم المدرسة / المركز</label>
                        <div className="relative">
                          <School className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input
                            type="text"
                            value={schoolName}
                            onChange={(e) => setSchoolName(e.target.value)}
                            className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all text-right shadow-2xs"
                            placeholder="مثال: مدرسة الكويت"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 text-right">رقم واتساب للتواصل</label>
                        <div className="relative">
                          <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input
                            type="tel"
                            value={whatsappNumber}
                            onChange={(e) => setWhatsappNumber(e.target.value)}
                            className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all text-right shadow-2xs font-mono"
                            placeholder="770000000"
                            dir="ltr"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* Referral Invitation Code Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 text-right">كود الدعوة / الإحالة (اختياري)</label>
                    {referralCode && (
                      <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <Sparkles className="w-3 h-3 text-emerald-500" />
                        ستحصل على 50 نقطة فوراً!
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Gift className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-purple-500" />
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      className="w-full pr-10 pl-4 py-2.5 bg-purple-50/50 border border-purple-200 rounded-xl text-purple-900 placeholder:text-purple-300 text-sm font-bold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 outline-none transition-all text-right uppercase shadow-2xs font-mono"
                      placeholder="مثال: AHMED2026 أو اتركه فارغاً"
                      dir="ltr"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Email / Username / Parent Phone field */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 text-right">
                {isParentPhoneLogin && isLogin
                  ? 'رقم هاتف ولي الأمر (المسجل في المدرسة)'
                  : isStudentLogin && isLogin
                  ? 'رقم الطالب / اسم المستخدم'
                  : 'البريد الإلكتروني'}
              </label>
              <div className="relative">
                {isParentPhoneLogin && isLogin ? (
                  <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600" />
                ) : isStudentLogin && isLogin ? (
                  <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                ) : (
                  <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                )}
                <input
                  type={isParentPhoneLogin && isLogin ? "tel" : isStudentLogin && isLogin ? "text" : "email"}
                  required
                  value={
                    isParentPhoneLogin && isLogin
                      ? parentPhoneInput
                      : isStudentLogin && isLogin
                      ? username
                      : email
                  }
                  onChange={(e) => {
                    if (isParentPhoneLogin && isLogin) {
                      setParentPhoneInput(e.target.value);
                    } else if (isStudentLogin && isLogin) {
                      setUsername(e.target.value);
                    } else {
                      setEmail(e.target.value);
                    }
                  }}
                  className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all text-right shadow-2xs"
                  placeholder={
                    isParentPhoneLogin && isLogin
                      ? "مثال: 771234567"
                      : isStudentLogin && isLogin
                      ? "مثال: std_10293"
                      : "name@example.com"
                  }
                  dir="ltr"
                />
              </div>
              {isParentPhoneLogin && isLogin && (
                <p className="text-[11px] text-emerald-700 font-medium mt-1 text-right">
                  يتم تسجيل دخول أولياء الأمور مباشرة عبر رقم الهاتف المسجل لدى إدارة المدرسة.
                </p>
              )}
            </div>

            {/* Password field */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 text-right">كلمة المرور</label>
              <div className="relative">
                <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all text-right shadow-2xs"
                  placeholder="••••••••"
                  dir="ltr"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl text-right">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={cn(
                "w-full py-3 text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-70 mt-2 cursor-pointer text-sm",
                isLogin
                  ? "bg-blue-600 hover:bg-blue-700 active:bg-blue-800 shadow-blue-600/25"
                  : "bg-blue-600 hover:bg-blue-700 active:bg-blue-800 shadow-blue-600/25"
              )}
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

            {/* Divider */}
            <div className="relative my-3 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <span className="relative bg-white px-3 text-[11px] font-bold text-slate-400">
                أو استكشف المحتوى مباشرة
              </span>
            </div>

            {/* Guest Entry Button */}
            <button
              type="button"
              onClick={() => {
                loginAsGuest(grade || '10');
                if (redirectPath) {
                  window.location.href = redirectPath;
                } else {
                  window.location.href = '/courses-v2';
                }
              }}
              className="w-full py-2.5 px-4 bg-emerald-50 hover:bg-emerald-100/80 active:bg-emerald-200/80 text-emerald-800 border border-emerald-300/80 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer group"
            >
              <GraduationCap className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
              <span>الدخول كـ طالب زائر (تجربة الدرس الأول مجاناً)</span>
            </button>
          </form>
        </div>

        {/* Footer Toggle */}
        <div className="mt-5 pt-4 border-t border-slate-100 text-center space-y-2">
          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setError(null);
            }}
            className="text-blue-600 hover:text-blue-800 font-bold text-xs block w-full transition-colors cursor-pointer"
          >
            {isLogin ? (
              <span>ليس لديك حساب بعد؟ <span className="underline font-black mr-1">أنشئ حساباً جديداً</span></span>
            ) : (
              <span>لديك حساب بالفعل؟ <span className="underline font-black mr-1">تسجيل الدخول مباشرة</span></span>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-slate-400 hover:text-slate-600 text-[11px] font-medium cursor-pointer block w-full"
          >
            مسجل الدخول مسبقاً؟ تحديث الصفحة
          </button>

          <div className="pt-2 border-t border-slate-100/80">
            <Link
              to="/download"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 hover:text-sky-800 text-xs font-bold transition-all border border-sky-100"
            >
              <Smartphone className="w-3.5 h-3.5 text-sky-600" />
              <span>تحميل تطبيق الهاتف (iOS & Android)</span>
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
