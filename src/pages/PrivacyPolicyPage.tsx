import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { 
  ShieldCheck, Printer, ArrowRight, GraduationCap, 
  Cpu, Video, Shield, Lock, ExternalLink 
} from 'lucide-react';
import { 
  POLICY_SECTIONS, 
  COPYRIGHT_POLICY_VERSION, 
  LAST_UPDATED_DATE 
} from '../docs/privacyPolicyContent';

export const PrivacyPolicyPage: React.FC<{ defaultTab?: string }> = ({ defaultTab }) => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (defaultTab) return defaultTab;
    if (location.pathname.includes('privacy')) return 'student_privacy';
    if (location.pathname.includes('terms')) return 'account_deletion_security';
    return 'moe_curriculum';
  });

  useEffect(() => {
    if (location.pathname.includes('privacy')) {
      setActiveTab('student_privacy');
    } else if (location.pathname.includes('terms')) {
      setActiveTab('account_deletion_security');
    } else if (location.pathname.includes('copyright')) {
      setActiveTab('moe_curriculum');
    }

    if (location.search.includes('print=1')) {
      const timer = setTimeout(() => {
        window.print();
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.search]);

  const currentSection = POLICY_SECTIONS.find(s => s.id === activeTab) || POLICY_SECTIONS[0];

  const handlePrint = () => {
    window.print();
  };

  const getTabIcon = (id: string) => {
    switch (id) {
      case 'moe_curriculum':
        return <GraduationCap className="w-4 h-4 text-emerald-400" />;
      case 'lms_platform':
        return <Cpu className="w-4 h-4 text-indigo-400" />;
      case 'external_media':
        return <Video className="w-4 h-4 text-rose-400" />;
      case 'student_privacy':
        return <Shield className="w-4 h-4 text-amber-400" />;
      case 'account_deletion_security':
        return <Lock className="w-4 h-4 text-cyan-400" />;
      default:
        return <ShieldCheck className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 font-sans selection:bg-emerald-500/30 print:bg-white print:text-slate-950 print:p-2" dir="rtl">
      {/* Background ambient glow */}
      <div className="fixed top-[-10%] right-[-10%] w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none print:hidden" />
      <div className="fixed bottom-[-10%] left-[-10%] w-96 h-96 bg-blue-500/10 rounded-full blur-[120px] pointer-events-none print:hidden" />

      <div className="max-w-4xl mx-auto space-y-6 relative z-10 print:space-y-4">
        {/* Top Navigation */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 print:hidden">
          <Link
            to="/auth"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-xl border border-white/10"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة لتسجيل الدخول</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة الوثيقة</span>
            </button>
          </div>
        </div>

        {/* Hero Header */}
        <div className="bg-slate-900/80 border border-white/15 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden print:bg-white print:border-slate-300 print:shadow-none print:p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 shadow-lg print:border-amber-600">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-white print:text-slate-950">
                    ميثاق الملكية الفكرية وسياسة الخصوصية وحماية البيانات
                  </h1>
                  <span className="text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full print:bg-emerald-50 print:text-emerald-800 print:border-emerald-300">
                    إصدار {COPYRIGHT_POLICY_VERSION}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 print:text-slate-700 mt-1">
                  الوثيقة المعتمدة للجمهورية اليمنية • وزارة التربية والتعليم ومنظومة مدرستي الذكية (LMS Yemen)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <img src="/moe-yemen-logo.png" alt="وزارة التربية والتعليم" className="h-10 w-10 object-contain" />
              <img src="/logo.png" alt="LMS Yemen" className="h-9 w-9 object-contain" />
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none print:hidden">
          {POLICY_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveTab(sec.id)}
              className={`py-2.5 px-4 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer border ${
                activeTab === sec.id
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-lg shadow-emerald-500/10'
                  : 'bg-slate-900/60 text-slate-400 border-white/10 hover:text-white hover:bg-slate-900'
              }`}
            >
              {getTabIcon(sec.id)}
              <span>{sec.title}</span>
            </button>
          ))}
        </div>

        {/* Active Section Content */}
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-900/90 border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl print:bg-white print:border-slate-300 print:shadow-none print:p-4 print:space-y-4"
        >
          {/* Card Summary */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-white/10 flex items-start gap-3 print:bg-slate-50 print:border-slate-300">
            <div>
              <span className="text-xs font-bold text-emerald-400 print:text-emerald-700 block mb-1">
                {currentSection.badge}
              </span>
              <h2 className="text-base sm:text-lg font-black text-white print:text-slate-950">
                {currentSection.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 print:text-slate-800 mt-1 leading-relaxed">
                {currentSection.summary}
              </p>
            </div>
          </div>

          {/* Section Clauses */}
          <div className="space-y-3 print:space-y-2">
            {currentSection.content.map((clause, idx) => (
              <div 
                key={idx}
                className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors print:bg-white print:border-slate-200 print:p-2.5"
              >
                <span className="w-7 h-7 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-black flex items-center justify-center shrink-0 mt-0.5 shadow-xs print:bg-emerald-50 print:text-emerald-800 print:border-emerald-400">
                  {idx + 1}
                </span>
                <p className="text-slate-200 print:text-slate-900 text-xs sm:text-sm leading-relaxed flex-1">
                  {clause}
                </p>
              </div>
            ))}
          </div>

          {/* Footer Accreditation Strip */}
          <div className="pt-6 border-t border-white/10 print:border-slate-300 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 print:text-slate-600">
            <span>تاريخ السريان: {LAST_UPDATED_DATE}</span>
            <span className="text-emerald-400 print:text-emerald-700 font-bold">منظومة مدرستي اليمنية الذكية • معتمد رسمياً</span>
            <span>رمز الاعتماد: MOE-YE-2026-CR</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
