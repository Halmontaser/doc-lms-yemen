import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Building2, 
  Users, 
  GraduationCap, 
  BookOpen, 
  Printer, 
  Inbox, 
  Settings, 
  Sparkles, 
  ShieldCheck, 
  ExternalLink, 
  Phone, 
  UserPlus, 
  Layers, 
  Loader2, 
  CheckCircle2,
  Share2,
  TrendingUp,
  Eye,
  Award,
  Activity,
  Clock,
  Target,
  CreditCard,
  Trophy,
  Gem,
  AlertTriangle,
  ChevronLeft,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { 
  schoolAdminService, 
  SchoolProfile, 
  SchoolTeacher, 
  SchoolStudent,
  SchoolAcademicPulse
} from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';

// Sub Tabs (Lazy Loaded for ultra-fast initial portal rendering)
const SchoolSetupWizard = React.lazy(() => 
  import('./SchoolSetupWizard').then(m => ({ default: m.SchoolSetupWizard }))
);
const SchoolTeachersTab = React.lazy(() => 
  import('./SchoolTeachersTab').then(m => ({ default: m.SchoolTeachersTab }))
);
const SchoolStudentsTab = React.lazy(() => 
  import('./SchoolStudentsTab').then(m => ({ default: m.SchoolStudentsTab }))
);
const SchoolEnrollmentsTab = React.lazy(() => 
  import('./SchoolEnrollmentsTab').then(m => ({ default: m.SchoolEnrollmentsTab }))
);
const SchoolParentsTab = React.lazy(() => 
  import('./SchoolParentsTab').then(m => ({ default: m.SchoolParentsTab }))
);
const SchoolInquiriesTab = React.lazy(() => 
  import('./SchoolInquiriesTab').then(m => ({ default: m.SchoolInquiriesTab }))
);
const SchoolPrintCenter = React.lazy(() => 
  import('./SchoolPrintCenter').then(m => ({ default: m.SchoolPrintCenter }))
);
const SchoolSettingsTab = React.lazy(() => 
  import('./SchoolSettingsTab').then(m => ({ default: m.SchoolSettingsTab }))
);
const SchoolSubscriptionTab = React.lazy(() => 
  import('./SchoolSubscriptionTab').then(m => ({ default: m.SchoolSubscriptionTab }))
);
const SchoolPointsHub = React.lazy(() => 
  import('./SchoolPointsHub').then(m => ({ default: m.SchoolPointsHub }))
);

export const SchoolAdminDashboard: React.FC = () => {
  const { activeTenant, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tenantId = searchParams.get('tenantId') || searchParams.get('tenant') || activeTenant?.slug || activeTenant?.id || 'al-rowad';

  const validTabs: Record<string, 'overview' | 'wizard' | 'teachers' | 'students' | 'enrollments' | 'parents' | 'inquiries' | 'print-center' | 'settings' | 'subscription' | 'points'> = {
    overview: 'overview',
    wizard: 'wizard',
    teachers: 'teachers',
    students: 'students',
    enrollments: 'enrollments',
    parents: 'parents',
    inquiries: 'inquiries',
    'print-center': 'print-center',
    print: 'print-center',
    settings: 'settings',
    subscription: 'subscription',
    sub: 'subscription',
    points: 'points',
    rewards: 'points'
  };

  const initialTabParam = searchParams.get('tab');
  const [activeTab, setActiveTabState] = useState<'overview' | 'wizard' | 'teachers' | 'students' | 'enrollments' | 'parents' | 'inquiries' | 'print-center' | 'settings' | 'subscription' | 'points'>(
    (initialTabParam && validTabs[initialTabParam]) || 'overview'
  );

  const setActiveTab = (tab: 'overview' | 'wizard' | 'teachers' | 'students' | 'enrollments' | 'parents' | 'inquiries' | 'print-center' | 'settings' | 'subscription' | 'points') => {
    setActiveTabState(tab);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && validTabs[tabParam] && validTabs[tabParam] !== activeTab) {
      setActiveTabState(validTabs[tabParam]);
    } else if (!tabParam && activeTab !== 'overview') {
      setActiveTabState('overview');
    }
  }, [searchParams, activeTab]);
  const [profile, setProfile] = useState<SchoolProfile | null>(null);
  const [teachers, setTeachers] = useState<SchoolTeacher[]>([]);
  const [students, setStudents] = useState<SchoolStudent[]>([]);
  const [inquiriesCount, setInquiriesCount] = useState(0);
  const [pulse, setPulse] = useState<SchoolAcademicPulse | null>(null);
  const [subData, setSubData] = useState<any>(null);
  const [isQuotaDismissed, setIsQuotaDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(`lms_quota_alert_snoozed_${tenantId}`) === 'true';
    } catch (_) {
      return false;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAllSchoolData();
  }, [tenantId]);

  const loadAllSchoolData = async () => {
    setLoading(true);
    try {
      const [profData, teachData, studData, inqData, pulseData, subRes] = await Promise.all([
        schoolAdminService.getSchoolProfile(tenantId),
        schoolAdminService.getTeachers(tenantId),
        schoolAdminService.getStudents(tenantId),
        schoolAdminService.getInquiries(tenantId),
        schoolAdminService.getSchoolAcademicPulse(tenantId),
        schoolAdminService.getSchoolSubscriptionAndQuota(tenantId)
      ]);

      setProfile(profData);
      setTeachers(teachData);
      setStudents(studData);
      setInquiriesCount(inqData.filter(i => i.status === 'pending').length);
      setPulse(pulseData);
      setSubData(subRes);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center text-slate-400 gap-3" dir="rtl">
        <Loader2 className="w-8 h-8 text-sky-500 animate-spin" />
        <span className="text-xs font-bold">جارٍ تجهيز بيئة إدارة الفرع المدرسي الذكية...</span>
      </div>
    );
  }

  const tabsConfig = [
    { id: 'overview', label: 'لوحة التحكم والموجز', icon: Building2 },
    { id: 'inquiries', label: `طلبات التسجيل (${inquiriesCount})`, icon: Inbox, badge: inquiriesCount > 0 ? inquiriesCount : undefined },
    { id: 'teachers', label: 'إدارة المعلمين والمقررات', icon: Users },
    { id: 'students', label: 'شؤون الطلاب وقيد الصفوف', icon: GraduationCap },
    { id: 'enrollments', label: 'إدارة التسجيل والمواد', icon: BookOpen },
    { id: 'subscription', label: 'ترخيص المدرسة والكوتة', icon: CreditCard },
    { id: 'points', label: 'إدارة النقاط والتحفيز', icon: Trophy },
    { id: 'parents', label: 'أولياء الأمور بالهاتف (Phone ID)', icon: Phone },
    { id: 'print-center', label: 'مركز الطباعة والوثائق الرسمية', icon: Printer },
    { id: 'wizard', label: 'معالج التهيئة (5 خطوات)', icon: Sparkles },
    { id: 'settings', label: 'إعدادات وهوية المدرسة', icon: Settings }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 text-right font-sans" dir="rtl">
      {/* Institutional Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute left-0 top-0 w-80 h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute right-0 bottom-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700/80 p-1 flex items-center justify-center text-xl font-black text-sky-400 shrink-0 shadow-md">
              {profile.logo_url ? (
                <img src={profile.logo_url} alt="Logo" className="w-full h-full object-cover rounded-xl" />
              ) : (
                <Building2 className="w-8 h-8 text-sky-400" />
              )}
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[11px] font-black mb-1">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                <span>فرع مدرسي معتمد وموثق رسمياً</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white">{profile.name}</h1>
              <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-3">
                <span>المدير المسؤول: <strong className="text-slate-200">{profile.manager_name}</strong></span>
                <span>•</span>
                <span>المحافظة: <strong className="text-slate-200">{profile.governorate} - {profile.city}</strong></span>
                <span>•</span>
                <span className="font-mono text-sky-400">lms-yemen.com/s/{profile.slug}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <a
              href={`/s/${profile.slug}`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-sky-400 rounded-xl text-xs font-black flex items-center gap-2 border border-slate-700 transition-all shadow-sm"
              title="معاينة الواجهة الترويجية العامة للمدرسة"
            >
              <ExternalLink className="w-4 h-4" />
              <span>معاينة الواجهة العامة</span>
            </a>

            <button
              onClick={() => setActiveTab('wizard')}
              className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-md shadow-sky-600/25"
            >
              <Sparkles className="w-4 h-4" />
              <span>معالج التدشين</span>
            </button>
          </div>
        </div>
      </div>

      {/* Proactive Quota Warning Banner */}
      {subData?.metrics?.usagePercent >= 85 && (!isQuotaDismissed || subData.metrics.usagePercent >= 95) && (
        <div className={cn(
          "p-4 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all shadow-lg animate-in fade-in duration-300 relative",
          subData.metrics.usagePercent >= 95
            ? "bg-rose-500/15 border-rose-500/30 text-rose-200"
            : "bg-amber-500/15 border-amber-500/30 text-amber-200"
        )}>
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 font-bold",
              subData.metrics.usagePercent >= 95 ? "bg-rose-500/20 text-rose-400" : "bg-amber-500/20 text-amber-400"
            )}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-black flex items-center gap-2">
                <span>{subData.metrics.usagePercent >= 95 ? '⚠️ تنبيه حرج: كوتة مقاعد المدرسة شارفت على الامتلاء التام!' : '⚠️ تنبيه سعة المقاعد المرخصة'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-black/30">
                  {subData.metrics.usagePercent}% مستخدم
                </span>
              </h4>
              <p className="text-xs opacity-90 mt-0.5">
                تم استهلاك {subData.subscription?.active_seats || students.length} من أصل {subData.subscription?.max_seats || 500} مقعداً مرخصاً للمدرسة.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              onClick={() => setActiveTab('subscription')}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs border border-white/20 shrink-0 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <span>شحن كود أو ترقية السعة</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
            {subData.metrics.usagePercent < 95 && (
              <button
                onClick={() => {
                  try { sessionStorage.setItem(`lms_quota_alert_snoozed_${tenantId}`, 'true'); } catch (_) {}
                  setIsQuotaDismissed(true);
                }}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-900/60 rounded-xl transition-colors cursor-pointer"
                title="إخفاء التنبيه مؤقتاً"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation Tabs Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800">
        {tabsConfig.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "px-4 py-3 rounded-2xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-2 relative",
                isActive
                  ? "bg-slate-800 text-sky-400 shadow-sm"
                  : "text-slate-400 hover:text-white hover:bg-slate-900"
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                  {tab.badge}
                </span>
              )}
              {isActive && (
                <motion.div
                  layoutId="activeSchoolTabIndicator"
                  className="absolute bottom-0 inset-x-3 h-0.5 bg-sky-400 rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="pt-2">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Top Stat Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-2">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div className="text-2xl font-black text-white">{teachers.length}</div>
                <div className="text-xs font-bold text-slate-400">معلمين معتمدين بالفرع</div>
              </div>

              <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-2">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="text-2xl font-black text-white">{students.length}</div>
                <div className="text-xs font-bold text-slate-400">طلاب مقيدين نظامياً</div>
              </div>

              <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-2">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <Phone className="w-5 h-5" />
                </div>
                <div className="text-2xl font-black text-white">{students.filter(s => s.parent_phone).length}</div>
                <div className="text-xs font-bold text-slate-400">أولياء أمور موثقين بالهاتف</div>
              </div>

              <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-2">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
                  <Inbox className="w-5 h-5" />
                </div>
                <div className="text-2xl font-black text-white">{inquiriesCount}</div>
                <div className="text-xs font-bold text-slate-400">طلبات التحاق جديدة</div>
              </div>
            </div>

            {/* Academic Pulse Widget */}
            {pulse && (
              <div className="p-6 bg-slate-900 border border-slate-800 rounded-3xl space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
                      <Activity className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-white">نبض النشاط الأكاديمي الرقمي والتحصيل</h3>
                        <span className="bg-emerald-500/10 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                          مؤشرات حية
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        تحليلات التفاعل مع بنك الأسئلة والأنشطة التفاعلية لكافة صفوف المدرسة
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-400 bg-slate-800/50 px-3 py-1.5 rounded-xl border border-slate-700/50">
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                    <span>متوسط التحصيل العام: <strong className="text-emerald-400 font-black">{pulse.averageScore}%</strong></span>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
                  <div className="p-3.5 bg-slate-950/50 rounded-2xl border border-slate-800/60">
                    <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 mb-1">
                      <Target className="w-3.5 h-3.5 text-cyan-400" />
                      <span>اختبارات منجزة</span>
                    </div>
                    <div className="text-xl font-black text-white">{pulse.totalQuizzesCompleted.toLocaleString('ar-EG')}</div>
                    <div className="text-[10px] text-cyan-400 font-medium mt-0.5">تقييم مؤتمت ناجح</div>
                  </div>

                  <div className="p-3.5 bg-slate-950/50 rounded-2xl border border-slate-800/60">
                    <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 mb-1">
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                      <span>تفاعل هذا الأسبوع</span>
                    </div>
                    <div className="text-xl font-black text-white">{pulse.activeStudentsThisWeek.toLocaleString('ar-EG')}</div>
                    <div className="text-[10px] text-indigo-400 font-medium mt-0.5">طالب نشط بالمنهاج</div>
                  </div>

                  <div className="p-3.5 bg-slate-950/50 rounded-2xl border border-slate-800/60">
                    <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 mb-1">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span>ساعات التعلم الذاتي</span>
                    </div>
                    <div className="text-xl font-black text-white">{pulse.hoursSpentLearning.toLocaleString('ar-EG')} س</div>
                    <div className="text-[10px] text-amber-400 font-medium mt-0.5">في المعامل والمقررات</div>
                  </div>

                  <div className="p-3.5 bg-slate-950/50 rounded-2xl border border-slate-800/60">
                    <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 mb-1">
                      <Award className="w-3.5 h-3.5 text-emerald-400" />
                      <span>المادة الأكثر تميزاً</span>
                    </div>
                    <div className="text-xs font-black text-emerald-300 truncate" title={pulse.topPerformingSubject}>
                      {pulse.topPerformingSubject}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate" title={pulse.topEngagedGrade}>
                      الصف: {pulse.topEngagedGrade}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Action Hub for Private Schools */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div 
                onClick={() => setActiveTab('students')}
                className="p-6 bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 rounded-3xl cursor-pointer transition-all space-y-3 group"
              >
                <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-white">قيد وقبول طالب جديد</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  توليد معرف الطالب، قيده بالصف الدراسي، وتوليد حساب ولي الأمر برقم هاتفه تلقائياً
                </p>
              </div>

              <div 
                onClick={() => setActiveTab('teachers')}
                className="p-6 bg-slate-900/60 border border-slate-800 hover:border-indigo-500/40 rounded-3xl cursor-pointer transition-all space-y-3 group"
              >
                <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-white">تعيين المعلمين والمقررات</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  إسناد مواد المنهج الوطني لمعلمي المدرسة وربطهم بجداول الحصص والطلاب
                </p>
              </div>

              <div 
                onClick={() => setActiveTab('print-center')}
                className="p-6 bg-slate-900/60 border border-slate-800 hover:border-sky-500/40 rounded-3xl cursor-pointer transition-all space-y-3 group"
              >
                <div className="w-11 h-11 rounded-2xl bg-sky-500/10 text-sky-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Printer className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-white">طباعة الوثائق والبطاقات</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  طباعة الشهادة الرسمية المعتمدة للمدرسة وبطاقات تسجيل دخول الطلاب للعام الدراسي
                </p>
              </div>
            </div>

            {/* Public Flywheel Showcase Teaser */}
            <div className="p-6 bg-sky-950/30 border border-sky-900/40 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-black text-sky-400 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>محرك استقطاب وترويج المدرسة الخاص</span>
                </div>
                <h4 className="text-sm font-black text-white">صفحتكم العامة لاستقطاب الطلاب والترويج لأولياء الأمور نشطة الآن</h4>
                <p className="text-xs text-slate-400">
                  انشر رابط المدرسة على مجموعات واتساب وفيسبوك لاستقبال طلبات التسجيل الفورية
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`/s/${profile.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-md shadow-sky-600/25"
                >
                  <Eye className="w-4 h-4" />
                  <span>زيارة الواجهة العامة</span>
                </a>
              </div>
            </div>
          </div>
        )}

        <React.Suspense fallback={
          <div className="flex flex-col items-center justify-center p-12 text-slate-400">
            <Loader2 className="w-8 h-8 text-sky-400 animate-spin mb-2" />
            <p className="text-xs font-bold">جاري تحميل لوحة التحكم...</p>
          </div>
        }>
          {/* TAB: WIZARD */}
          {activeTab === 'wizard' && (
            <SchoolSetupWizard
              tenantId={tenantId}
              initialProfile={profile}
              onComplete={() => {
                loadAllSchoolData();
                setActiveTab('overview');
              }}
            />
          )}

          {/* TAB: INQUIRIES */}
          {activeTab === 'inquiries' && (
            <SchoolInquiriesTab
              tenantId={tenantId}
              onStudentAdmitted={loadAllSchoolData}
            />
          )}

          {/* TAB: TEACHERS */}
          {activeTab === 'teachers' && (
            <SchoolTeachersTab tenantId={tenantId} />
          )}

          {/* TAB: STUDENTS */}
          {activeTab === 'students' && (
            <SchoolStudentsTab tenantId={tenantId} />
          )}

          {/* TAB: ENROLLMENTS */}
          {activeTab === 'enrollments' && (
            <SchoolEnrollmentsTab tenantId={tenantId} />
          )}

          {/* TAB: SUBSCRIPTION & QUOTA */}
          {activeTab === 'subscription' && (
            <SchoolSubscriptionTab tenantId={tenantId} />
          )}

          {/* TAB: POINTS & GAMIFICATION HUB */}
          {activeTab === 'points' && (
            <SchoolPointsHub tenantId={tenantId} />
          )}

          {/* TAB: PARENTS */}
          {activeTab === 'parents' && (
            <SchoolParentsTab tenantId={tenantId} />
          )}

          {/* TAB: PRINT CENTER */}
          {activeTab === 'print-center' && (
            <SchoolPrintCenter profile={profile} students={students} />
          )}

          {/* TAB: SETTINGS */}
          {activeTab === 'settings' && (
            <SchoolSettingsTab
              tenantId={tenantId}
              profile={profile}
              onUpdate={updated => setProfile(updated)}
              onLaunchWizard={() => setActiveTab('wizard')}
            />
          )}
        </React.Suspense>
      </div>
    </div>
  );
};
