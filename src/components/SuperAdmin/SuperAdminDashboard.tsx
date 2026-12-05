import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Building2, 
  Users, 
  BookOpen, 
  CreditCard, 
  Radio, 
  Activity, 
  ShieldCheck, 
  Sparkles, 
  Crown, 
  RefreshCw, 
  Loader2,
  ExternalLink,
  ChevronLeft,
  Rocket,
  Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';
import { superAdminService, NationalStats, NationalSchoolItem } from '../../services/superAdminService';

// Sub Tabs
import { NationalOverviewTab } from './NationalOverviewTab';

const SchoolsGovernanceTab = React.lazy(() => 
  import('./SchoolsGovernanceTab').then(m => ({ default: m.SchoolsGovernanceTab }))
);
const NationalUsersTab = React.lazy(() => 
  import('./NationalUsersTab').then(m => ({ default: m.NationalUsersTab }))
);
const CurriculumOversightTab = React.lazy(() => 
  import('./CurriculumOversightTab').then(m => ({ default: m.CurriculumOversightTab }))
);
const NationalBroadcastsTab = React.lazy(() => 
  import('./NationalBroadcastsTab').then(m => ({ default: m.NationalBroadcastsTab }))
);
const SystemHealthTab = React.lazy(() => 
  import('./SystemHealthTab').then(m => ({ default: m.SystemHealthTab }))
);
const PlayReleaseControlTab = React.lazy(() =>
  import('./PlayReleaseControlTab').then(m => ({ default: m.PlayReleaseControlTab }))
);
const SuperadminPlansStudio = React.lazy(() => 
  import('../Subscription/SuperadminPlansStudio').then(m => ({ default: m.SuperadminPlansStudio }))
);
const FeatureControllerTab = React.lazy(() => 
  import('./FeatureControllerTab').then(m => ({ default: m.FeatureControllerTab }))
);

export const SuperAdminDashboard: React.FC = () => {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'overview' | 'schools' | 'users' | 'curriculum' | 'economics' | 'features' | 'broadcasts' | 'health' | 'play_release'>('overview');
  const [stats, setStats] = useState<NationalStats | null>(null);
  const [schools, setSchools] = useState<NationalSchoolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      const [statsData, schoolsData] = await Promise.all([
        superAdminService.getNationalStats(),
        superAdminService.getSchools()
      ]);
      setStats(statsData);
      setSchools(schoolsData);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadAllData();
  };

  if (loading || !stats) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center text-slate-400 gap-3" dir="rtl">
        <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
        <span className="text-sm font-black text-white">جارٍ تهيئة مركز القيادة والتحكم الوطني الشامل...</span>
      </div>
    );
  }

  const tabsConfig = [
    { id: 'overview', label: 'الرؤية والقيادة الوطنية', icon: LayoutDashboard },
    { id: 'schools', label: `حوكمة واعتماد المدارس (${schools.length})`, icon: Building2 },
    { id: 'users', label: 'الدليل الوطني والمستخدمون', icon: Users },
    { id: 'curriculum', label: 'المناهج والمعامل الذكية', icon: BookOpen },
    { id: 'economics', label: 'استوديو الخطط والنقاط', icon: CreditCard },
    { id: 'features', label: 'التحكم بالميزات والصلاحيات', icon: Sliders },
    { id: 'broadcasts', label: 'الإذاعة والتعاميم الوطنية', icon: Radio },
    { id: 'health', label: 'صحة النظام وسحابة R2', icon: Activity },
    { id: 'play_release', label: 'إصدار Google Play والمختبرون', icon: Rocket }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 text-right font-sans" dir="rtl">
      {/* ── National Presidential Top Header ───────────────────────────────── */}
      <div className="relative overflow-hidden bg-slate-900 border border-amber-500/30 rounded-3xl p-6">
        {/* Glow ambient background effect */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-600 p-0.5 flex items-center justify-center shrink-0">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center text-3xl">
                🦅
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  مركز القيادة والتحكم الوطني الشامل
                </h1>
                <span className="bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-black px-3 py-1 rounded-full border border-amber-500/40 flex items-center gap-1.5 shadow-sm">
                  <Crown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>سلطة المشرف العام (Super Admin)</span>
                </span>
                <span className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>الجمهورية اليمنية 🇾🇪</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                الإشراف الاستراتيجي الموحد على المدارس الأهلية والحكومية، الكوادر التعليمية، المناهج الوزارية المحوسبة، وسياسات الاشتراكات والدعم الفني.
              </p>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-200 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-700 cursor-pointer"
              title="تحديث البيانات الوطنية الحية"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${refreshing ? 'animate-spin' : ''}`} />
              <span>تحديث المؤشرات</span>
            </button>

            <a
              href="/moe-inspection"
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-black transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-600/25 border border-emerald-400/40"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-200" />
              <span>بوابة الرقابة الوزارية والتوجيه 🇾🇪</span>
            </a>

            <a
              href="/courses-v2"
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-lg shadow-indigo-600/25"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>المقررات الحية</span>
            </a>
          </div>
        </div>
      </div>

      {/* ── Tabs Navigation Bar ────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800">
        {tabsConfig.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "px-4 py-3 rounded-2xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-2 relative cursor-pointer",
                isActive
                  ? "bg-slate-200 dark:bg-slate-800 text-amber-700 dark:text-amber-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900"
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {isActive && (
                <motion.div
                  layoutId="activeSuperAdminTab"
                  className="absolute bottom-0 inset-x-3 h-0.5 bg-amber-400 rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* ── Tab Panels Content ─────────────────────────────────────────────── */}
      <div className="pt-2">
        <React.Suspense fallback={
          <div className="flex flex-col items-center justify-center p-12 text-slate-400">
            <Loader2 className="w-8 h-8 text-amber-400 animate-spin mb-2" />
            <p className="text-xs font-bold">جاري تحميل قطاع الحوكمة...</p>
          </div>
        }>
          {activeTab === 'overview' && (
            <NationalOverviewTab 
              stats={stats} 
              onNavigateToTab={(tab) => setActiveTab(tab as any)} 
            />
          )}

          {activeTab === 'schools' && (
            <SchoolsGovernanceTab 
              schools={schools} 
              onRefresh={handleRefresh} 
            />
          )}

          {activeTab === 'users' && (
            <NationalUsersTab />
          )}

          {activeTab === 'curriculum' && (
            <CurriculumOversightTab />
          )}

          {activeTab === 'economics' && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm">
              <SuperadminPlansStudio />
            </div>
          )}

          {activeTab === 'features' && (
            <FeatureControllerTab />
          )}

          {activeTab === 'broadcasts' && (
            <NationalBroadcastsTab />
          )}

          {activeTab === 'health' && (
            <SystemHealthTab />
          )}

          {activeTab === 'play_release' && (
            <PlayReleaseControlTab />
          )}
        </React.Suspense>
      </div>
    </div>
  );
};
