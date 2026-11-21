import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { 
  ShieldCheck, Printer, ArrowRight, GraduationCap, 
  Baby, Trash2, Server, FileText, ExternalLink, 
  Search, Mail, Lock, Shield, CheckCircle2, AlertCircle
} from 'lucide-react';
import { 
  POLICY_SECTIONS, 
  SUB_PROCESSORS_LIST,
  COPYRIGHT_POLICY_VERSION, 
  LAST_UPDATED_DATE,
  LEGAL_CONTACT_EMAIL,
  DPO_CONTACT_EMAIL,
  DELETION_PORTAL_URL
} from '../docs/privacyPolicyContent';

export const PrivacyPolicyPage: React.FC<{ defaultTab?: string }> = ({ defaultTab }) => {
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');

  const [activeTab, setActiveTab] = useState<string>(() => {
    if (defaultTab) return defaultTab;
    const path = location.pathname.toLowerCase();
    if (path.includes('terms')) return 'terms_of_service';
    if (path.includes('copyright')) return 'moe_curriculum';
    if (path.includes('minor') || path.includes('coppa') || path.includes('child')) return 'minors_coppa';
    if (path.includes('delet') || path.includes('erasure')) return 'account_deletion';
    if (path.includes('processor')) return 'sub_processors';
    return 'privacy_charter';
  });

  useEffect(() => {
    const path = location.pathname.toLowerCase();
    if (path.includes('terms')) {
      setActiveTab('terms_of_service');
    } else if (path.includes('copyright')) {
      setActiveTab('moe_curriculum');
    } else if (path.includes('minor') || path.includes('coppa') || path.includes('child')) {
      setActiveTab('minors_coppa');
    } else if (path.includes('delet') || path.includes('erasure')) {
      setActiveTab('account_deletion');
    } else if (path.includes('processor')) {
      setActiveTab('sub_processors');
    } else if (path.includes('privacy')) {
      setActiveTab('privacy_charter');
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
      case 'privacy_charter':
        return <ShieldCheck className="w-4 h-4 text-emerald-400" />;
      case 'terms_of_service':
        return <FileText className="w-4 h-4 text-indigo-400" />;
      case 'moe_curriculum':
        return <GraduationCap className="w-4 h-4 text-amber-400" />;
      case 'minors_coppa':
        return <Baby className="w-4 h-4 text-pink-400" />;
      case 'account_deletion':
        return <Trash2 className="w-4 h-4 text-rose-400" />;
      case 'sub_processors':
        return <Server className="w-4 h-4 text-cyan-400" />;
      default:
        return <Shield className="w-4 h-4 text-slate-400" />;
    }
  };

  // Filtered content based on search query
  const filteredClauses = useMemo(() => {
    if (!searchQuery.trim()) return currentSection.content;
    const q = searchQuery.toLowerCase();
    return currentSection.content.filter(clause => clause.toLowerCase().includes(q));
  }, [currentSection, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 font-sans selection:bg-emerald-500/30 print:bg-white print:text-slate-950 print:p-2" dir="rtl">
      {/* Ambient background glow */}
      <div className="fixed top-[-10%] right-[-10%] w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none print:hidden" />
      <div className="fixed bottom-[-10%] left-[-10%] w-96 h-96 bg-blue-500/10 rounded-full blur-[120px] pointer-events-none print:hidden" />

      <div className="max-w-4xl mx-auto space-y-6 relative z-10 print:space-y-4">
        {/* Top Navigation */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 print:hidden">
          <Link
            to="/auth"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 px-3.5 py-2 rounded-xl border border-white/10"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للمنصة</span>
          </Link>

          <div className="flex items-center gap-2">
            <a
              href="/privacy-policy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300 hover:text-white bg-cyan-500/10 hover:bg-cyan-500/20 px-3 py-1.5 rounded-xl border border-cyan-500/30 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>نسخة HTML (Web)</span>
            </a>

            <Link
              to="/account-deletion"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 rounded-xl border border-rose-500/30 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>طلب حذف الحساب</span>
            </Link>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة الميثاق</span>
            </button>
          </div>
        </div>

        {/* Hero Header */}
        <div className="bg-slate-900/80 border border-white/15 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden print:bg-white print:border-slate-300 print:shadow-none print:p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 shadow-lg print:border-emerald-600">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-white print:text-slate-950">
                    ميثاق الخصوصية وشروط الاستخدام وحماية البيانات
                  </h1>
                  <span className="text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full print:bg-emerald-50 print:text-emerald-800 print:border-emerald-300">
                    إصدار {COPYRIGHT_POLICY_VERSION}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 print:text-slate-700 mt-1">
                  الوثيقة المعتمدة للجمهورية اليمنية • وزارة التربية والتعليم ومنصة المدرسة الرقمية الذكية (LMS Yemen)
                </p>
                <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    متوافق مع سياسات Google Play 2026
                  </span>
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    معايير حماية القاصرين COPPA/FERPA
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 print:hidden">
              <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-center">
                <div className="text-[10px] text-slate-400">التحديث الأخير</div>
                <div className="text-xs font-bold text-white font-mono">{LAST_UPDATED_DATE}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none print:hidden">
          {POLICY_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setActiveTab(sec.id);
                setSearchQuery('');
              }}
              className={`py-2.5 px-3.5 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer border ${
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

        {/* Search Bar */}
        <div className="relative print:hidden">
          <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`ابحث داخل بنود ${currentSection.title}...`}
            className="w-full bg-slate-900/60 border border-white/10 rounded-xl pr-10 pl-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-3 top-2.5 text-xs text-slate-400 hover:text-white"
            >
              مسح
            </button>
          )}
        </div>

        {/* Active Section Content */}
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-900/90 border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl print:bg-white print:border-slate-300 print:shadow-none print:p-4 print:space-y-4"
        >
          {/* Card Header & Summary */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-white/10 flex items-start justify-between gap-3 print:bg-slate-50 print:border-slate-300">
            <div>
              <span className="text-xs font-bold text-emerald-400 print:text-emerald-700 block mb-1">
                {currentSection.badge}
              </span>
              <h2 className="text-base sm:text-lg font-black text-white print:text-slate-950">
                {currentSection.title}
              </h2>
              <div className="text-[11px] font-mono text-slate-400 print:text-slate-600 mb-1">
                {currentSection.titleEn}
              </div>
              <p className="text-xs sm:text-sm text-slate-300 print:text-slate-800 mt-1 leading-relaxed">
                {currentSection.summary}
              </p>
            </div>
          </div>

          {/* Special Banner for Account Deletion */}
          {activeTab === 'account_deletion' && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">البوابة العامة المستقلة لحذف الحساب</h4>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    يمكن لأي مستخدم أو ولي أمر تقديم طلب حذف فوري للبيانات دون الحاجة لتسجيل الدخول.
                  </p>
                </div>
              </div>
              <Link
                to="/account-deletion"
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors shadow-lg shadow-rose-600/20"
              >
                <span>فتح صفحة حذف البيانات</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* Section Clauses */}
          <div className="space-y-3 print:space-y-2">
            {filteredClauses.length > 0 ? (
              filteredClauses.map((clause, idx) => (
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
              ))
            ) : (
              <div className="text-center py-8 text-xs text-slate-400">
                لا توجد بنود تطابق كلمة البحث "{searchQuery}".
              </div>
            )}
          </div>

          {/* Bullet Highlights if available */}
          {currentSection.bulletPoints && currentSection.bulletPoints.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {currentSection.bulletPoints.map((bp, i) => (
                <div key={i} className="p-3.5 rounded-2xl bg-slate-950/40 border border-white/5">
                  <div className="text-xs font-bold text-emerald-400 mb-1">{bp.label}</div>
                  <div className="text-xs text-slate-300 leading-relaxed">{bp.text}</div>
                </div>
              ))}
            </div>
          )}

          {/* Special Table for Sub-processors */}
          {activeTab === 'sub_processors' && (
            <div className="mt-6 space-y-3">
              <h3 className="text-xs font-bold text-slate-300 flex items-center gap-2">
                <Server className="w-4 h-4 text-cyan-400" />
                <span>سجل مقدمي الخدمات السحابية ومواقع مراكز البيانات (Sub-processors Directory)</span>
              </h3>
              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="p-3 font-bold">الجهة والخدمة</th>
                      <th className="p-3 font-bold">الدور والوظيفة</th>
                      <th className="p-3 font-bold">طبيعة البيانات</th>
                      <th className="p-3 font-bold">معايير الأمان والتشفير</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-200">
                    {SUB_PROCESSORS_LIST.map((sp, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.02]">
                        <td className="p-3 font-bold text-white whitespace-nowrap">
                          {sp.name}
                          <div className="text-[10px] text-slate-400 font-normal">{sp.jurisdiction}</div>
                        </td>
                        <td className="p-3 text-slate-300">{sp.role}</td>
                        <td className="p-3 text-slate-400 text-[11px]">{sp.dataTransferred}</td>
                        <td className="p-3 text-emerald-300 text-[11px] font-mono">{sp.securityStandard}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Legal Contacts & Official Footer Strip */}
          <div className="pt-6 border-t border-white/10 print:border-slate-300 space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 print:text-slate-600">
              <div className="flex items-center gap-4 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-emerald-400" />
                  الشؤون القانونية: <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="text-white hover:underline">{LEGAL_CONTACT_EMAIL}</a>
                </span>
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-indigo-400" />
                  مسؤول حماية البيانات (DPO): <a href={`mailto:${DPO_CONTACT_EMAIL}`} className="text-white hover:underline">{DPO_CONTACT_EMAIL}</a>
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                Ref: MOE-YE-2026-LEG-v2
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500 print:text-slate-700 pt-2 border-t border-white/5">
              <span>تاريخ السريان: {LAST_UPDATED_DATE}</span>
              <span className="text-emerald-400 print:text-emerald-700 font-bold">
                منظومة المدرسة الرقمية الذكية (LMS Yemen) • معتمد نظامياً
              </span>
              <span>الجمهورية اليمنية 🇾🇪</span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
