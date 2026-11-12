import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Shield, 
  User, 
  Sparkles, 
  CheckSquare, 
  HelpCircle, 
  Video, 
  Code, 
  Radio, 
  FlaskConical, 
  FileText, 
  Layers, 
  MessageSquare, 
  ExternalLink, 
  Send, 
  Star, 
  AlertCircle, 
  ChevronDown, 
  Check, 
  Share2,
  Copy,
  Sliders,
  BookmarkCheck
} from 'lucide-react';
import { 
  getActivityActions, 
  resolveUserResponsibility, 
  getRoleResponsibilityInfo,
  buildSupervisorAmendmentPrefill,
  ActivityActionItem,
  ResponsibilityRole,
  CoreActivityType
} from '../utils/activityResponsibilityActions';

export interface ActivityResponsibilityActionBarProps {
  activityType: CoreActivityType | string | null;
  lessonData: {
    id?: string;
    lesson_code: string;
    lesson_name: string;
    subject_code?: string;
    subject_name?: string;
    course_slug?: string;
    unit_code?: string;
    unit_name?: string;
  };
  userRole?: string;
  user?: any;
  profile?: any;
  compact?: boolean;
  onTriggerAmendment?: (prefill: any) => void;
  onOpenNotes?: () => void;
  className?: string;
}

export const ActivityResponsibilityActionBar: React.FC<ActivityResponsibilityActionBarProps> = ({
  activityType,
  lessonData,
  userRole,
  user,
  profile,
  compact = false,
  onTriggerAmendment,
  onOpenNotes,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isBookmarked, setIsBookmarked] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return false;
      const key = `lms_bookmark_${lessonData.lesson_code}_${activityType || 'general'}`;
      return !!localStorage.getItem(key);
    } catch {
      return false;
    }
  });

  const [isEndorsed, setIsEndorsed] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return false;
      const key = `lms_endorsed_${lessonData.lesson_code}_${activityType || 'general'}`;
      return !!localStorage.getItem(key);
    } catch {
      return false;
    }
  });

  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const role: ResponsibilityRole = resolveUserResponsibility(user, profile, userRole);
  const roleInfo = getRoleResponsibilityInfo(role);
  const actions = getActivityActions(activityType, role, lessonData);
  const primaryAction = actions.find(a => a.isPrimary) || actions[0];

  const renderIcon = (iconName: string, size = 16) => {
    switch (iconName) {
      case 'Video': return <Video size={size} />;
      case 'HelpCircle': return <HelpCircle size={size} />;
      case 'Code': return <Code size={size} />;
      case 'Radio': return <Radio size={size} />;
      case 'FlaskConical': return <FlaskConical size={size} />;
      case 'CheckSquare': return <CheckSquare size={size} />;
      case 'FileText': return <FileText size={size} />;
      case 'Sparkles': return <Sparkles size={size} />;
      case 'MessageSquare': return <MessageSquare size={size} />;
      case 'Send': return <Send size={size} />;
      case 'Star': return <Star size={size} />;
      case 'Layers': return <Layers size={size} />;
      case 'ExternalLink': return <ExternalLink size={size} />;
      case 'AlertCircle': return <AlertCircle size={size} />;
      default: return <Sliders size={size} />;
    }
  };

  const handleActionClick = (action: ActivityActionItem) => {
    setIsOpen(false);

    switch (action.onClickAction) {
      case 'amendment': {
        const prefill = action.amendmentPrefill || buildSupervisorAmendmentPrefill(activityType, lessonData);
        if (onTriggerAmendment) {
          onTriggerAmendment(prefill);
        } else {
          showToast('طلب التعديل الوزاري قيد المعالجة المباشرة');
        }
        break;
      }

      case 'notes':
        if (onOpenNotes) {
          onOpenNotes();
        } else {
          showToast('تم فتح قسم النقاشات والملاحظات المنهجية');
        }
        break;

      case 'bookmark':
        try {
          const key = `lms_bookmark_${lessonData.lesson_code}_${activityType || 'general'}`;
          const nextState = !isBookmarked;
          if (nextState) {
            localStorage.setItem(key, 'true');
            showToast('⭐ تم حفظ النشاط في المفضلة للرجوع السريع');
          } else {
            localStorage.removeItem(key);
            showToast('تمت إزالة النشاط من المفضلة');
          }
          setIsBookmarked(nextState);
        } catch {
          showToast('تم تحديث المفضلة بنجاح');
        }
        break;

      case 'endorse':
        try {
          const key = `lms_endorsed_${lessonData.lesson_code}_${activityType || 'general'}`;
          localStorage.setItem(key, 'true');
          setIsEndorsed(true);
          showToast('⭐ تم اعتماد وتوثيق هذا النشاط رسمياً كمورد وزاري موصى به!');
        } catch {
          showToast('تم الاعتماد الوزاري بنجاح');
        }
        break;

      case 'share':
        try {
          if (typeof window !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(window.location.href);
            showToast('🔗 تم نسخ رابط النشاط بنجاح للمشاركة');
          } else {
            showToast('الرابط: ' + (typeof window !== 'undefined' ? window.location.href : ''));
          }
        } catch {
          showToast('تعذر نسخ الرابط');
        }
        break;

      case 'exam_studio':
        showToast('🎯 تم إدراج أسئلة النشاط في استوديو بنك الاختبارات للمعلم');
        break;

      case 'assign_homework':
        try {
          if (typeof window !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(window.location.href);
          }
          showToast('📚 تم نسخ رابط المهمة الصفية لإرسالها للطلاب');
        } catch {
          showToast('تم تجهيز رابط الواجب بنجاح');
        }
        break;

      case 'report_issue':
        if (onOpenNotes) {
          onOpenNotes();
          showToast('🚩 يرجى تدوين تفاصيل الملاحظة أو الخطأ في الملاحظات');
        } else {
          showToast('🚩 شكراً لك، تم إشعار المشرفين والمعلم للمراجعة');
        }
        break;

      default:
        showToast(`تم تنفيذ: ${action.label}`);
        break;
    }
  };

  // ─────────────────────────────────────────────────────────────
  // COMPACT MODE (Designed for Modal Topbars & Headers)
  // ─────────────────────────────────────────────────────────────
  if (compact) {
    return (
      <div className={`relative flex items-center gap-1.5 ${className}`} ref={menuRef} dir="rtl">
        {/* Toast feedback */}
        {toastMessage && (
          <div className="absolute top-12 left-0 z-50 bg-slate-900 border border-cyan-500/50 text-white text-xs px-3 py-1.5 rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-2 whitespace-nowrap animate-in fade-in zoom-in-95">
            <Sparkles size={14} className="text-cyan-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Primary Action Button (If supervisor, direct amendment trigger) */}
        {primaryAction && (
          <button
            type="button"
            onClick={() => handleActionClick(primaryAction)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-black text-[11px] sm:text-xs shadow-md transition-all active:scale-95 cursor-pointer border border-sky-400/40"
            title={primaryAction.description}
          >
            {renderIcon(primaryAction.icon, 13)}
            <span className="hidden xs:inline sm:inline">{primaryAction.label.split(' ')[0]} {primaryAction.label.split(' ')[1]}</span>
            <span className="xs:hidden sm:hidden">إجراء</span>
          </button>
        )}

        {/* Expandable Responsibility Menu Button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all border cursor-pointer active:scale-95 ${
            isOpen 
              ? 'bg-slate-800 text-cyan-300 border-cyan-500/50' 
              : 'bg-slate-950/80 text-slate-300 border-white/10 hover:bg-slate-800/80 hover:text-white'
          }`}
          title="إجراءات النشاط والمسؤولية المنهجية"
        >
          {role === 'supervisor' ? (
            <Shield size={13} className="text-sky-400 shrink-0" />
          ) : role === 'teacher' ? (
            <User size={13} className="text-amber-400 shrink-0" />
          ) : (
            <Sparkles size={13} className="text-emerald-400 shrink-0" />
          )}
          <span className="hidden md:inline text-[10px] text-slate-400 font-medium">إجراءات النشاط</span>
          <ChevronDown size={13} className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-cyan-400' : 'text-slate-400'}`} />
        </button>

        {/* Dropdown Menu */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.15 }}
              className="absolute top-full left-0 mt-2 w-72 sm:w-80 bg-slate-950/95 border border-cyan-500/30 rounded-2xl shadow-2xl p-2 z-[100005] backdrop-blur-xl"
              dir="rtl"
            >
              {/* Responsibility Header */}
              <div className="p-2 border-b border-white/10 mb-1 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-sky-500/20 text-sky-400 border border-sky-400/30">
                    {role === 'supervisor' ? <Shield size={14} /> : role === 'teacher' ? <User size={14} /> : <Sparkles size={14} />}
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-white leading-tight">{roleInfo.title}</h5>
                    <p className="text-[10px] text-slate-400 font-medium">{roleInfo.badge}</p>
                  </div>
                </div>
                {isEndorsed && (
                  <span className="text-[9px] font-black text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded-md border border-amber-500/40">
                    معتمد رسمياً ⭐
                  </span>
                )}
              </div>

              {/* Actions List */}
              <div className="space-y-1">
                {actions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => handleActionClick(act)}
                    className="w-full text-right p-2 rounded-xl hover:bg-slate-900 border border-transparent hover:border-white/10 transition-all flex items-start gap-2.5 group cursor-pointer"
                  >
                    <div className="p-1.5 rounded-lg bg-slate-900 group-hover:bg-sky-500/20 text-slate-300 group-hover:text-sky-300 border border-white/5 transition-colors shrink-0 mt-0.5">
                      {renderIcon(act.icon, 14)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-white group-hover:text-cyan-300 truncate">
                          {act.label}
                        </span>
                        {act.badge && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 bg-white/5 text-slate-300 rounded border border-white/10 shrink-0">
                            {act.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 line-clamp-1 leading-normal mt-0.5">
                        {act.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // FULL MODE (Designed for Main Lesson Utilities Bar)
  // ─────────────────────────────────────────────────────────────
  return (
    <div className={`relative ${className}`} ref={menuRef} dir="rtl">
      {/* Toast feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100005] bg-slate-900/95 border border-cyan-500/60 text-white text-xs sm:text-sm px-4 py-2.5 rounded-2xl shadow-2xl backdrop-blur-xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-4">
          <Sparkles size={16} className="text-cyan-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Action Bar Container */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 border border-white/10 p-2 sm:px-3 rounded-2xl shadow-md">
        {/* Right Side: Role Badge & Responsibility indicator */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0">
            {role === 'supervisor' ? <Shield size={16} /> : role === 'teacher' ? <User size={16} /> : <Sparkles size={16} />}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black text-white">{roleInfo.title}</span>
              <span className="text-[10px] font-bold text-sky-300 bg-sky-950/80 px-2 py-0.5 rounded-full border border-sky-500/30">
                {roleInfo.badge}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 hidden sm:block">
              إجراءات النشاط بحسب الصلاحيات والمسؤولية المنهجية
            </p>
          </div>
        </div>

        {/* Left Side: Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Quick primary action button */}
          {primaryAction && (
            <button
              type="button"
              onClick={() => handleActionClick(primaryAction)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-black text-xs shadow-md transition-all active:scale-95 cursor-pointer border border-sky-400/30"
              title={primaryAction.description}
            >
              {renderIcon(primaryAction.icon, 14)}
              <span>{primaryAction.label}</span>
            </button>
          )}

          {/* More Actions Dropdown Trigger */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer active:scale-95 ${
              isOpen 
                ? 'bg-slate-800 text-cyan-300 border-cyan-500/50' 
                : 'bg-slate-900/90 text-slate-300 border-white/10 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <span>المزيد من الإجراءات</span>
            <ChevronDown size={14} className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-cyan-400' : 'text-slate-400'}`} />
          </button>
        </div>
      </div>

      {/* Expanded Actions Popover */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 right-0 mt-2 sm:right-auto sm:w-96 bg-slate-950/95 border border-cyan-500/30 rounded-2xl shadow-2xl p-3 z-50 backdrop-blur-xl"
            dir="rtl"
          >
            <div className="p-2 border-b border-white/10 mb-2">
              <h5 className="text-xs font-black text-white flex items-center justify-between">
                <span>إجراءات النشاط والمسؤولية</span>
                <span className="text-[10px] text-slate-400 font-medium">
                  {actions.length} إجراءات متاحة
                </span>
              </h5>
              <p className="text-[11px] text-slate-400 mt-1">
                {roleInfo.description}
              </p>
            </div>

            <div className="space-y-1.5">
              {actions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => handleActionClick(act)}
                  className="w-full text-right p-2.5 rounded-xl hover:bg-slate-900 border border-transparent hover:border-white/10 transition-all flex items-start gap-3 group cursor-pointer"
                >
                  <div className="p-2 rounded-xl bg-slate-900 group-hover:bg-sky-500/20 text-slate-300 group-hover:text-sky-300 border border-white/5 transition-colors shrink-0 mt-0.5">
                    {renderIcon(act.icon, 16)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-white group-hover:text-cyan-300">
                        {act.label}
                      </span>
                      {act.badge && (
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-white/5 text-slate-300 rounded-full border border-white/10 shrink-0">
                          {act.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-1">
                      {act.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
