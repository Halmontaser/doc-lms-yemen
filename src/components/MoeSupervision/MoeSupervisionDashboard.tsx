import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Clock, 
  BookOpen, 
  Sparkles, 
  Building2, 
  Cpu, 
  Users, 
  Printer, 
  ExternalLink, 
  RotateCw, 
  CheckCircle2, 
  AlertTriangle,
  FileText,
  HelpCircle,
  Video,
  Layers,
  ChevronLeft
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SpecializationCode, AmendmentType, MoeDashboardKPIs } from '../../types/moeSupervision';
import { moeSupervisionService } from '../../services/moeSupervisionService';
import { CURRICULUM_TAXONOMY, normalizeArabicText } from '../../utils/curriculumTaxonomy';

// Sub Tabs
import { MoeAmendmentsTrackerTab } from './tabs/MoeAmendmentsTrackerTab';
import { MoeCurriculumExplorerTab } from './tabs/MoeCurriculumExplorerTab';
import { MoeResourcesStudioTab } from './tabs/MoeResourcesStudioTab';
import { MoePilotSchoolsTab } from './tabs/MoePilotSchoolsTab';
import { MoeNineComponentsTab } from './tabs/MoeNineComponentsTab';
import { MoeTeacherVerificationTab } from './tabs/MoeTeacherVerificationTab';
import { MoeSchoolsAccreditationTab } from './tabs/MoeSchoolsAccreditationTab';

// Modals & Printable
import { CreateAmendmentModal } from './modals/CreateAmendmentModal';
import { AddMoeResourceModal } from './modals/AddMoeResourceModal';
import { PrintableMoeInspectionReport } from './printable/PrintableMoeInspectionReport';

export interface MoeSupervisionDashboardProps {
  initialSpecialization?: SpecializationCode;
}

export const MoeSupervisionDashboard: React.FC<MoeSupervisionDashboardProps> = ({
  initialSpecialization
}) => {
  const { user, profile } = useAuth();

  // Determine supervisor specialization or default to phy/all
  const isSuperAdmin = user?.email === 'lms_yemen@outlook.com' || profile?.role === 'super_admin';
  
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
    return 'phy';
  })();

  const [activeSpecialization, setActiveSpecialization] = useState<SpecializationCode>(detectedSpecialization);
  const [activeTab, setActiveTab] = useState<
    'amendments' | 'explorer' | 'resources' | 'pilot_schools' | 'nine_components' | 'teachers' | 'schools'
  >('amendments');

  const [kpis, setKpis] = useState<MoeDashboardKPIs | null>(null);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isAmendmentModalOpen, setIsAmendmentModalOpen] = useState(false);
  const [amendmentPrefill, setAmendmentPrefill] = useState<any>(null);

  const [isResourceModalOpen, setIsResourceModalOpen] = useState(false);
  const [resourcePrefill, setResourcePrefill] = useState<any>(null);

  // Printable report state
  const [isPrintReportReady, setIsPrintReportReady] = useState(false);

  useEffect(() => {
    loadOverview();
  }, [activeSpecialization]);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await moeSupervisionService.getOverview(activeSpecialization);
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
            {/* Republic Emblem & Label */}
            <div className="flex items-center gap-3">
              <img
                src="/yemen-emblem.svg"
                alt="شعار الجمهورية اليمنية"
                className="h-12 w-auto object-contain filter drop-shadow-md"
              />
              <div>
                <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block">
                  الجمهورية اليمنية • وزارة التربية والتعليم
                </span>
                <h1 className="text-lg sm:text-xl font-black text-white mt-0.5">
                  بوابة الرقابة الوزارية والتوجيه التربوي لمتابعة المدارس والمحتوى 🇾🇪
                </h1>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  الإدارة العامة لنظم وتكنولوجيا المعلومات والتعليم الإلكتروني • قطاع المناهج والتوجيه
                </span>
              </div>
            </div>

            {/* Ministry Seal & Clearance Dossier Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Direct Link to Technical Clearance Dossier A4 */}
              <a
                href="/marketing/message_to_deputy_minister/TECHNICAL_CLEARANCE_DOSSIER.html"
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md"
                title="عرض المذكرة الوزارية الرسمية المرفوعة للوزير ونائب الوزير"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span>ملف الترخيص الوزاري (A4)</span>
                <ExternalLink className="w-3 h-3 text-emerald-400/80" />
              </a>

              {/* Print Official Inspection Report */}
              <button
                onClick={handlePrintA4Report}
                className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-purple-600/30"
                title="طباعة استمارة التوجيه الوزاري الميداني A4"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة استمارة التوجيه A4</span>
              </button>
            </div>
          </div>

          {/* Specialization Switcher Bar (For SuperAdmin / Oversight Leads) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>نطاق التخصص الوزاري:</span>
              </span>

              {isSuperAdmin ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {specializationOptions.map(opt => (
                    <button
                      key={opt.id}
                      onClick={() => setActiveSpecialization(opt.id)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                        activeSpecialization === opt.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm'
                          : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold">
                  تخصص {activeSpecialization.toUpperCase()} (مقيد ومعتمد)
                </span>
              )}
            </div>

            <div className="text-[11px] font-mono text-slate-400">
              رقم الإيداع الوزاري: <strong className="text-emerald-400">MOE-ITD-LMS-YE-2026/089</strong>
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
            تعهد التحديث في أقل من 96 ساعة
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
            {kpis?.verifiedAmendments || 9} مصادق عليها وزارياً
          </span>
        </div>

        {/* KPI 3: Published MoE Certified Resources */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold">الموارد الإثرائية المنشورة</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {kpis?.totalPublishedResources || 24}
          </div>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold block">
            فيديوهات وأسئلة بتعليل علمي
          </span>
        </div>

        {/* KPI 4: 100 Pilot Schools & 4 Months Free Trial */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold">عينة الترخيص التجريبي</span>
            <Building2 className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            100 مدرسة
          </div>
          <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold block">
            الإتاحة المجانية: متبقي {kpis?.freeTrialDaysRemaining || 98} يوماً
          </span>
        </div>
      </div>

      {/* ── Tabs Navigation Bar ────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none border-b border-slate-200 dark:border-slate-800 text-xs font-bold">
        {[
          { id: 'amendments', label: 'طلبات التعديل والـ SLA (4 أيام)', icon: Clock },
          { id: 'explorer', label: 'مستكشف المناهج التفاعلي', icon: BookOpen },
          { id: 'resources', label: 'استوديو الموارد الوزارية المعتمدة', icon: Sparkles },
          { id: 'pilot_schools', label: 'مدارس العينة التجريبية (100)', icon: Building2 },
          { id: 'nine_components', label: 'سلامة المكونات التسعة', icon: Cpu },
          { id: 'teachers', label: 'توثيق واعتماد المعلمين', icon: Users },
          { id: 'schools', label: 'حوكمة وتراخيص المدارس', icon: Building2 }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 rounded-2xl whitespace-nowrap transition-all flex items-center gap-2 border ${
                isActive
                  ? 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-600/20'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-purple-300'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── Active Tab Content ─────────────────────────────────────────────── */}
      <div className="pt-2">
        {activeTab === 'amendments' && (
          <MoeAmendmentsTrackerTab
            specialization={activeSpecialization}
            onOpenCreateModal={() => handleOpenCreateAmendment()}
          />
        )}

        {activeTab === 'explorer' && (
          <MoeCurriculumExplorerTab
            specialization={activeSpecialization}
            onOpenCreateAmendment={handleOpenCreateAmendment}
            onOpenAddResource={handleOpenAddResource}
          />
        )}

        {activeTab === 'resources' && (
          <MoeResourcesStudioTab
            specialization={activeSpecialization}
            onOpenAddModal={() => handleOpenAddResource()}
          />
        )}

        {activeTab === 'pilot_schools' && (
          <MoePilotSchoolsTab />
        )}

        {activeTab === 'nine_components' && (
          <MoeNineComponentsTab />
        )}

        {activeTab === 'teachers' && (
          <MoeTeacherVerificationTab
            specialization={activeSpecialization}
          />
        )}

        {activeTab === 'schools' && (
          <MoeSchoolsAccreditationTab />
        )}
      </div>

      {/* ── Modals & Printable Container ──────────────────────────────────── */}
      <CreateAmendmentModal
        isOpen={isAmendmentModalOpen}
        onClose={() => setIsAmendmentModalOpen(false)}
        supervisorSpecialization={activeSpecialization}
        supervisorName={supervisorName}
        prefill={amendmentPrefill}
        onCreated={() => loadOverview()}
      />

      <AddMoeResourceModal
        isOpen={isResourceModalOpen}
        onClose={() => setIsResourceModalOpen(false)}
        supervisorSpecialization={activeSpecialization}
        supervisorName={supervisorName}
        prefill={resourcePrefill}
        onPublished={() => loadOverview()}
      />

      {isPrintReportReady && (
        <PrintableMoeInspectionReport
          data={{
            supervisorName,
            specialization: activeSpecialization.toUpperCase(),
            governorate: 'أمانة العاصمة / صنعاء',
            schoolName: 'عينة المدارس التجريبية الـ 100 (Sandbox Pilot)',
            evaluationScore: 'معتمد'
          }}
          onClose={() => setIsPrintReportReady(false)}
        />
      )}
    </div>
  );
};
