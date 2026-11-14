import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  ShieldCheck, 
  Clock, 
  BookOpen, 
  Sparkles, 
  Building2, 
  Users, 
  CheckCircle2, 
  AlertTriangle, 
  FileText, 
  Filter, 
  Layers, 
  PlusCircle, 
  RefreshCw, 
  Loader2,
  ExternalLink,
  ChevronLeft,
  GraduationCap,
  Lock
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SpecializationCode, AmendmentType, MoeDashboardKPIs, EducationalStage } from '../../types/moeSupervision';
import { StageTier, STAGE_TIERS } from '../../utils/curriculumTaxonomy';
import { moeSupervisionService } from '../../services/moeSupervisionService';

// Sub Tabs
import { MoeAmendmentsTrackerTab } from './tabs/MoeAmendmentsTrackerTab';
import { MoeCurriculumExplorerTab } from './tabs/MoeCurriculumExplorerTab';
import { MoeResourcesStudioTab } from './tabs/MoeResourcesStudioTab';
import { MoeTeacherVerificationTab } from './tabs/MoeTeacherVerificationTab';
import { MoeSchoolsAccreditationTab } from './tabs/MoeSchoolsAccreditationTab';
import { MoeSupervisorsManagementTab } from './tabs/MoeSupervisorsManagementTab';

// Modals & Printable
import { CreateAmendmentModal } from './modals/CreateAmendmentModal';
import { AddMoeResourceModal } from './modals/AddMoeResourceModal';
import { PrintableMoeInspectionReport } from './printable/PrintableMoeInspectionReport';

export interface MoeSupervisionDashboardProps {
  initialSpecialization?: SpecializationCode;
  initialStage?: StageTier;
}

export const MoeSupervisionDashboard: React.FC<MoeSupervisionDashboardProps> = ({
  initialSpecialization,
  initialStage
}) => {
  const { user, profile, loading: authLoading } = useAuth();

  // Determine supervisor authorization & roles via Pure RBAC
  const isSuperAdmin = profile?.role === 'super_admin' || user?.user_metadata?.role === 'super_admin';
  const isSupervisor = profile?.role === 'supervisor' || user?.user_metadata?.role === 'supervisor' || (!!user?.email && user.email.startsWith('sup_') && user.email.endsWith('@moe.lms-yemen.com'));
  const isAuthorized = isSuperAdmin || isSupervisor;
  
  // Extract user specialization if supervisor
  const detectedSpecialization: SpecializationCode = initialSpecialization || (() => {
    if (isSuperAdmin) return 'all';
    const spec = (user?.user_metadata?.specialization || profile?.city || '').toLowerCase();
    if (spec.includes('فيزياء') || spec.includes('phy')) return 'phy';
    if (spec.includes('كيمياء') || spec.includes('chem')) return 'chem';
    if (spec.includes('قرآن') || spec.includes('إسلام') || spec.includes('qrn')) return 'qrn';
    if (spec.includes('رياضيات') || spec.includes('math')) return 'math';
    if (spec.includes('أحياء') || spec.includes('bio')) return 'bio';
    if (spec.includes('عربي') || spec.includes('ar')) return 'ar';
    if (spec.includes('إنجليزي') || spec.includes('eng')) return 'eng';
    if (spec.includes('علوم') || spec.includes('sci')) return 'sci';
    if (spec.includes('اجتماع') || spec.includes('soc')) return 'soc';
    return 'phy';
  })();

  // Extract user stage scope if supervisor
  const detectedStage: StageTier = initialStage || (() => {
    if (isSuperAdmin) return 'all';
    const st = (user?.user_metadata?.assigned_stage || user?.user_metadata?.stage || '').toLowerCase();
    if (st.includes('middle') || st.includes('إعداد') || st.includes('أساس')) return 'middle';
    if (st.includes('primary') || st.includes('ابتدائ')) return 'primary';
    if (st.includes('secondary') || st.includes('ثانو')) return 'secondary';
    return 'secondary';
  })();

  const [activeSpecialization, setActiveSpecialization] = useState<SpecializationCode>(detectedSpecialization);
  const [activeStage, setActiveStage] = useState<StageTier>(detectedStage);

  // Sync active scopes when authentication state finishes loading
  useEffect(() => {
    if (!authLoading) {
      if (isSuperAdmin) {
        setActiveSpecialization(prev => (prev === 'phy' ? 'all' : prev));
        setActiveStage(prev => (prev === 'secondary' ? 'all' : prev));
      } else if (isSupervisor) {
        setActiveSpecialization(detectedSpecialization);
        setActiveStage(detectedStage);
      }
    }
  }, [authLoading, isSuperAdmin, isSupervisor, detectedSpecialization, detectedStage]);

  const [searchParams, setSearchParams] = useSearchParams();
  const resolveTab = (t: string | null): 'amendments' | 'explorer' | 'resources' | 'teachers' | 'schools' | 'supervisors' => {
    if (!t) return 'amendments';
    if (t === 'curriculum' || t === 'explorer') return 'explorer';
    if (['amendments', 'resources', 'teachers', 'schools', 'supervisors'].includes(t)) {
      return t as any;
    }
    return 'amendments';
  };

  const [activeTab, setActiveTab] = useState<
    'amendments' | 'explorer' | 'resources' | 'teachers' | 'schools' | 'supervisors'
  >(() => resolveTab(searchParams.get('tab')));

  // Sync state if URL search query changes externally
  useEffect(() => {
    const nextTab = resolveTab(searchParams.get('tab'));
    if (nextTab !== activeTab) {
      setActiveTab(nextTab);
    }
  }, [searchParams]);

  const handleTabChange = (newTab: 'amendments' | 'explorer' | 'resources' | 'teachers' | 'schools' | 'supervisors') => {
    setActiveTab(newTab);
    const newParams = new URLSearchParams(searchParams);
    newParams.set('tab', newTab);
    setSearchParams(newParams, { replace: true });
  };

  const [kpis, setKpis] = useState<MoeDashboardKPIs | null>(null);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isAmendmentModalOpen, setIsAmendmentModalOpen] = useState(false);
  const [amendmentPrefill, setAmendmentPrefill] = useState<any>(null);

  const [isResourceModalOpen, setIsResourceModalOpen] = useState(false);
  const [resourcePrefill, setResourcePrefill] = useState<any>(null);

  // Printable report state
  const [isPrintReportReady, setIsPrintReportReady] = useState(false);
  const [emblemError, setEmblemError] = useState(false);

  useEffect(() => {
    loadOverview();
  }, [activeSpecialization, activeStage]);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await moeSupervisionService.getOverview(activeSpecialization, activeStage);
      setKpis(data.kpis);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreateAmendment = (prefill?: any) => {
    setAmendmentPrefill(prefill || null);
    setIsAmendmentModalOpen(true);
  };

  const handleOpenAddResource = (prefill?: any) => {
    setResourcePrefill(prefill || null);
    setIsResourceModalOpen(true);
  };

  const handlePrintA4Report = () => {
    setIsPrintReportReady(true);
    setTimeout(() => {
      window.print();
    }, 300);
  };

  const supervisorName = user?.user_metadata?.full_name || profile?.full_name || 'موجه أول الوزارة';

  const specializationOptions: { id: SpecializationCode; label: string }[] = [
    { id: 'all', label: 'كافة التخصصات (المشرف العام)' },
    { id: 'phy', label: 'الفيزياء 🔬' },
    { id: 'chem', label: 'الكيمياء ⚗️' },
    { id: 'qrn', label: 'القرآن الكريم والإسلامية 📖' },
    { id: 'math', label: 'الرياضيات 📐' },
    { id: 'bio', label: 'الأحياء والجيولوجيا 🧬' },
    { id: 'ar', label: 'اللغة العربية ✒️' },
    { id: 'eng', label: 'اللغة الإنجليزية 🌍' },
    { id: 'sci', label: 'العلوم العامة 🧪' },
    { id: 'soc', label: 'الاجتماعيات 🗺️' }
  ];

  const stageOptions: { id: StageTier; label: string; icon: string }[] = [
    { id: 'all', label: 'جميع المراحل (1 - 12)', icon: '🌐' },
    { id: 'secondary', label: 'المرحلة الثانوية (10 - 12)', icon: '🎓' },
    { id: 'middle', label: 'المرحلة الإعدادية (7 - 9)', icon: '🏫' },
    { id: 'primary', label: 'المرحلة الابتدائية (1 - 6)', icon: '🎒' }
  ];

  if (authLoading) {
    return (
      <div className="max-w-xl mx-auto my-24 p-8 text-center space-y-3 font-sans" dir="rtl">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mx-auto" />
        <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">
          جارٍ التحقق من الهوية وصلاحيات الاعتماد الوزاري...
        </h3>
        <p className="text-xs text-slate-400">يرجى الانتظار لحظات</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-slate-900 border border-amber-500/30 rounded-3xl text-center space-y-4 font-sans" dir="rtl">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto text-2xl font-bold">
          🔒
        </div>
        <h2 className="text-xl font-black text-white">تسجيل دخول موجهي وزارة التربية والتعليم 🇾🇪</h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          يرجى تسجيل الدخول بحساب الموجه الوزاري المعتمد أو حساب المشرف العام للوصول إلى لوحة الرقابة والمصادقة على المناهج.
        </p>
        <a
          href="/auth?redirect=/moe-inspection"
          className="inline-block px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 rounded-2xl text-xs font-black transition-all shadow-md shadow-emerald-600/20"
        >
          الانتقال لصفحة تسجيل الدخول
        </a>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-slate-900 border border-red-500/30 rounded-3xl text-center space-y-4 font-sans" dir="rtl">
        <div className="w-16 h-16 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center mx-auto text-2xl font-bold">
          🛡️
        </div>
        <h2 className="text-xl font-black text-white">بوابة التوجيه والرقابة الوزارية العليا 🇾🇪</h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          هذه البوابة السيادية مخصصة حصرياً لموجهي وزارة التربية والتعليم والإدارة العليا. لا تتوفر لحسابك صلاحيات الوصول لهذه المنطقة.
        </p>
        <a
          href="/dashboard"
          className="inline-block px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl text-xs font-bold transition-all border border-slate-700"
        >
          العودة للوحة التحكم
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 text-right font-sans" dir="rtl">
      {/* ── Official Presidential/Ministerial Header ───────────────────────── */}
      <div className="relative overflow-hidden bg-slate-900 border-2 border-emerald-500/40 rounded-3xl p-6 text-white shadow-xl">
        {/* Ambient background glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-5">
          {/* Top Bar: Symmetrical Logos & Title */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-4 border-b border-slate-800">
            {/* Right Emblem: Republic of Yemen */}
            <div className="flex items-center gap-3">
              {!emblemError ? (
                <img
                  src="/yemen-emblem.svg"
                  alt="شعار الجمهورية اليمنية"
                  className="w-14 h-14 object-contain shrink-0 drop-shadow-md"
                  onError={() => setEmblemError(true)}
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-300 flex items-center justify-center text-2xl font-black shrink-0">
                  🇾🇪
                </div>
              )}
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold text-emerald-400 tracking-wider block">
                  الجمهورية اليمنية • وزارة التربية والتعليم
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                  <span>بوابة التوجيه والرقابة الوزارية العليا 🇾🇪</span>
                </h1>
                <p className="text-xs text-slate-300">
                  لوحة القيادة الإشرافية الموحدة لموجهي المواد الأكاديمية والمشرف العام
                </p>
              </div>
            </div>

            {/* Left Actions: Print Dossier & Quick Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              <a
                href="/marketing/message_to_deputy_minister/TECHNICAL_CLEARANCE_DOSSIER.html"
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 border border-amber-500/30"
                title="عرض ملف الإبراء الفني المعتمد الموجه لنائب الوزير"
              >
                <FileText className="w-4 h-4 text-amber-400" />
                <span>ملف الإبراء الفني (A4)</span>
              </a>

              <button
                onClick={handlePrintA4Report}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black rounded-2xl text-xs transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-600/20"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>طباعة تقرير تفتيش A4</span>
              </button>
            </div>
          </div>

          {/* Scope Filters: Specialization Switcher & Stage Switcher */}
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pt-1">
            {/* 1. Stage Switcher (فلتر المرحلة الدراسية) */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-blue-400" />
                <span>المرحلة الدراسية:</span>
              </span>
              {isSuperAdmin ? (
                <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-2xl border border-slate-800">
                  {stageOptions.map(opt => (
                    <button
                      key={opt.id}
                      onClick={() => setActiveStage(opt.id)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border flex items-center gap-1 ${
                        activeStage === opt.id
                          ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                          : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      <span>{opt.icon}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <span
                  className="px-3 py-1 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-500/30 text-xs font-bold flex items-center gap-1.5"
                  title="نطاق المرحلة معتمد ومقفل رسمياً بقرار وزاري"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <GraduationCap className="w-3.5 h-3.5 text-blue-300" />
                  <span>
                    {activeStage === 'secondary' ? 'المرحلة الثانوية (10-12)' : activeStage === 'middle' ? 'المرحلة الإعدادية (7-9)' : activeStage === 'primary' ? 'المرحلة الابتدائية (1-6)' : 'جميع المراحل'} (نطاق مقيد ومعتمد)
                  </span>
                </span>
              )}
            </div>

            {/* 2. Specialization Switcher (محول التخصص) */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                <span>تخصص الموجه:</span>
              </span>

              <div className="flex items-center gap-1 flex-wrap bg-slate-950/70 p-1 rounded-2xl border border-slate-800">
                {specializationOptions.map(opt => {
                  const isAssigned = opt.id === detectedSpecialization;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => setActiveSpecialization(opt.id)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                        activeSpecialization === opt.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm font-black'
                          : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                      title={isAssigned ? 'تخصصك المعتمد وزارياً' : opt.label}
                    >
                      {opt.label}
                      {isAssigned && opt.id !== 'all' && (
                        <span className="mr-1 text-[10px] text-amber-300">★</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── High-Level KPI Summary Grid ───────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: 4-Day SLA Resolution Window */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold">مهلة المعالجة الوزارية</span>
            <Clock className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            4 أيام عمل
          </div>
          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold block">
            تعهد التحديث في أقل من 96 ساعة عمل
          </span>
        </div>

        {/* KPI 2: Amendments Pending & Handled */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold">طلبات التعديل والتدقيق</span>
            <BookOpen className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {kpis?.totalAmendments || 18}
          </div>
          <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold block">
            {kpis?.verifiedAmendments || 9} مصادق عليها وزارياً 🇾🇪
          </span>
        </div>

        {/* KPI 3: Published MoE Certified Resources */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold">الموارد الإثرائية المعتمدة</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {kpis?.totalPublishedResources || 24}
          </div>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold block">
            فيديوهات وأسئلة بتعليل علمي موجه
          </span>
        </div>

        {/* KPI 4: Supervisors & Accredited Teachers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold">الموجهون والكوادر</span>
            <Users className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {kpis?.totalSupervisorsCount || 4} موجهين
          </div>
          <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold block">
            {kpis?.verifiedTeachersCount || 28} معلماً معتمداً رسمياً
          </span>
        </div>
      </div>

      {/* ── Tabs Navigation Bar ────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none border-b border-slate-200 dark:border-slate-800 text-xs font-bold">
        {[
          { id: 'amendments', label: 'طلبات التعديل والـ SLA (4 أيام)', icon: Clock },
          { id: 'explorer', label: 'مستكشف المناهج التفاعلي', icon: BookOpen },
          { id: 'resources', label: 'استوديو الموارد الوزارية المعتمدة', icon: Sparkles },
          { id: 'teachers', label: 'توثيق واعتماد المعلمين', icon: Users },
          { id: 'schools', label: 'حوكمة وتراخيص المدارس', icon: Building2 },
          ...(isSuperAdmin ? [{ id: 'supervisors', label: 'إدارة وتوليد حسابات الموجهين 🇾🇪', icon: ShieldCheck }] : [])
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={`px-4 py-2.5 rounded-2xl flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-black shadow-md'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── Tab Panels Content ─────────────────────────────────────────────── */}
      <div className="pt-1">
        {activeTab === 'amendments' && (
          <MoeAmendmentsTrackerTab
            specialization={activeSpecialization}
            stageTier={activeStage}
            onOpenCreateAmendment={handleOpenCreateAmendment}
          />
        )}

        {activeTab === 'explorer' && (
          <MoeCurriculumExplorerTab
            specialization={activeSpecialization}
            stageTier={activeStage}
            onOpenCreateAmendment={handleOpenCreateAmendment}
            onOpenAddResource={handleOpenAddResource}
          />
        )}

        {activeTab === 'resources' && (
          <MoeResourcesStudioTab
            specialization={activeSpecialization}
            stageTier={activeStage}
            onOpenAddResource={handleOpenAddResource}
          />
        )}

        {activeTab === 'teachers' && (
          <MoeTeacherVerificationTab
            specialization={activeSpecialization}
          />
        )}

        {activeTab === 'schools' && (
          <MoeSchoolsAccreditationTab
            onOpenPrintReport={handlePrintA4Report}
          />
        )}

        {activeTab === 'supervisors' && isSuperAdmin && (
          <MoeSupervisorsManagementTab />
        )}
      </div>

      {/* ── Modals & Print Engine ──────────────────────────────────────────── */}
      {isAmendmentModalOpen && (
        <CreateAmendmentModal
          isOpen={isAmendmentModalOpen}
          onClose={() => setIsAmendmentModalOpen(false)}
          prefill={amendmentPrefill}
          supervisorSpecialization={activeSpecialization}
          supervisorStage={activeStage}
          supervisorName={supervisorName}
          onCreated={() => loadOverview()}
        />
      )}

      {isResourceModalOpen && (
        <AddMoeResourceModal
          isOpen={isResourceModalOpen}
          onClose={() => setIsResourceModalOpen(false)}
          prefill={resourcePrefill}
          supervisorSpecialization={activeSpecialization}
          supervisorStage={activeStage}
          supervisorName={supervisorName}
          onPublished={() => loadOverview()}
        />
      )}

      {/* Official A4 Print Report Modal/Overlay */}
      {isPrintReportReady && (
        <PrintableMoeInspectionReport
          onClose={() => setIsPrintReportReady(false)}
          data={{
            schoolName: 'ثانوية جمال عبد الناصر للمتفوقين',
            governorate: 'أمانة العاصمة / صنعاء',
            date: new Date().toLocaleDateString('ar-YE'),
            supervisorName,
            specialization: activeSpecialization.toUpperCase(),
            evaluationScore: 'ممتاز',
            summaryText: 'مستوفٍ لكافة المعايير الوزارية، مع الاستمرار في تفعيل محاكاة PhET والالتزام الكامل ببنك أسئلة الأتمتة الوزارية OMR.'
          }}
        />
      )}
    </div>
  );
};
