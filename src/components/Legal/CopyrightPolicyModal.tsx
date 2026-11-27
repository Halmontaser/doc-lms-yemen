import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X, ShieldCheck, Printer, Check, GraduationCap,
  Baby, Trash2, Server, FileText, Sparkles, Lock
} from 'lucide-react';
import {
  POLICY_SECTIONS,
  COPYRIGHT_POLICY_VERSION,
  LAST_UPDATED_DATE,
  OPERATOR_DISCLAIMER_AR,
} from '../../docs/privacyPolicyContent';

interface CopyrightPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept?: () => void;
  showAcceptButton?: boolean;
  initialTab?: string;
}

export const CopyrightPolicyModal: React.FC<CopyrightPolicyModalProps> = ({
  isOpen,
  onClose,
  onAccept,
  showAcceptButton = false,
  initialTab = 'privacy_charter',
}) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentSection = POLICY_SECTIONS.find(s => s.id === activeTab) || POLICY_SECTIONS[0];

  const handlePrint = () => {
    try {
      window.print();
    } catch {}
  };

  const handleAgreeAndClose = () => {
    if (onAccept) onAccept();
    onClose();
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
      case 'ai_transparency':
        return <Sparkles className="w-4 h-4 text-purple-400" />;
      case 'account_deletion':
        return <Trash2 className="w-4 h-4 text-rose-400" />;
      case 'sub_processors':
        return <Server className="w-4 h-4 text-cyan-400" />;
      default:
        return <Lock className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        dir="rtl"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
        />

        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="سياسة الخصوصية وشروط الاستخدام وميثاق الملكية"
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-3xl bg-slate-900 border border-white/15 rounded-3xl shadow-2xl overflow-hidden text-right z-10 flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-white/10 flex items-center justify-between bg-slate-950/60 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-white">
                    ميثاق الخصوصية وشروط الاستخدام (EULA)
                  </h3>
                  <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    إصدار {COPYRIGHT_POLICY_VERSION}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  منصة تعليمية مستقلة غير حكومية • تعرض المناهج اليمنية العامة للأغراض الدراسية
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer hidden sm:flex items-center gap-1.5 text-xs font-bold"
                title="طباعة الميثاق"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-white/10 bg-slate-950/40 overflow-x-auto shrink-0 scrollbar-none px-2">
            {POLICY_SECTIONS.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveTab(section.id)}
                className={`py-3 px-3.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  activeTab === section.id
                    ? 'border-emerald-400 text-emerald-300 bg-emerald-500/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {getTabIcon(section.id)}
                <span>{section.title}</span>
              </button>
            ))}
          </div>

          {/* Body Content */}
          <div className="p-5 sm:p-7 overflow-y-auto space-y-4 flex-1 text-slate-200 text-xs sm:text-sm leading-relaxed">
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/10">
              <span className="text-[11px] font-bold text-emerald-400 block mb-1">
                {currentSection.badge}
              </span>
              <h4 className="text-sm sm:text-base font-black text-white">
                {currentSection.title}
              </h4>
              <p className="text-xs text-slate-300 mt-1 leading-normal">
                {currentSection.summary}
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {currentSection.content.map((clause, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors"
                >
                  <span className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <p className="text-slate-300 text-xs sm:text-[13px] leading-relaxed flex-1">
                    {clause}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-400 text-xs bg-slate-950/40 p-4 rounded-2xl border border-white/5">
              <div className="text-[11px] text-slate-300">
                {OPERATOR_DISCLAIMER_AR}
              </div>
              <span className="text-[10px] text-slate-500 shrink-0">آخر تحديث: {LAST_UPDATED_DATE}</span>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 sm:p-5 border-t border-white/10 bg-slate-950/80 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <p className="text-[11px] text-slate-400 text-center sm:text-right">
              استخدامك للمنصة يعد موافقة على سياسة الخصوصية وشروط السلوك وعدم الإساءة (EULA).
            </p>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {showAcceptButton && (
                <button
                  type="button"
                  onClick={handleAgreeAndClose}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>أوافق على الشروط والمتابعة</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition-colors cursor-pointer text-center"
              >
                إغلاق
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
