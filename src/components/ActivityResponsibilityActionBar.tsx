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
  BookmarkCheck,
  CheckCircle2,
  ShieldCheck,
  CheckCircle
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
import { useLessonActivityState } from '../utils/lessonActivityStateManager';
import { copyTextToClipboard } from '../lib/clipboard';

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
  const menuRef = useRef<HTMLDivElement>(null);

  // 1. Unified reactive activity state manager (Instant local sync + event broadcasting)
  const actKey = activityType ? String(activityType) : 'printed';
  const { 
    state: actState, 
    toggleCompleted, 
    toggleBookmarked, 
    toggleEndorsed, 
    toggleAssigned 
  } = useLessonActivityState(lessonData?.lesson_code, actKey);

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
      case 'CheckCircle2': return <CheckCircle2 size={size} />;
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
      case 'completed': {
        const isDone = toggleCompleted();
        if (isDone) {
          showToast('🎉 رائع! تم توثيق إنجاز النشاط واحتساب نقاط الإتقان ✓');
        } else {
          showToast('تم إلغاء تحديد إنجاز النشاط');
        }
        break;
      }

      case 'amendment': {
        const prefill = action.amendmentPrefill || buildSupervisorAmendmentPrefill(activityType, lessonData);
        if (onTriggerAmendment) {
          onTriggerAmendment(prefill);
          showToast('📝 جاري فتح نموذج التدقيق الوزاري...');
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

      case 'bookmark': {
        const isBm = toggleBookmarked();
        if (isBm) {
          showToast('⭐ تم حفظ النشاط في المفضلة للرجوع السريع');
        } else {
          showToast('تمت إزالة النشاط من المفضلة');
        }
        break;
      }

      case 'endorse': {
        const isEnd = toggleEndorsed();
        if (isEnd) {
          showToast('⭐ تم اعتماد وتوثيق هذا النشاط رسمياً كمورد وزاري موصى به 🇾🇪');
        } else {
          showToast('تم إلغاء الاعتماد الوزاري لهذا النشاط');
        }
        break;
      }

      case 'assign_homework': {
        toggleAssigned();
        try {
          if (typeof window !== 'undefined' && navigator.clipboard) {
            copyTextToClipboard(window.location.href);
          }
          showToast('📚 تم إسناد النشاط كواجب ونسخ رابط المهمة الصفية');
        } catch {
          showToast('تم إسناد المهمة الصفية بنجاح');
        }
        break;
      }

      case 'share':
        try {
          if (typeof window !== 'undefined' && navigator.clipboard) {
            copyTextToClipboard(window.location.href);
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

  const getBadgeStyle = (color?: string) => {
    switch (color) {
      case 'emerald':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
      case 'amber':
        return 'bg-amber-500/15 text-amber-300 border-amber-400/30';
      case 'rose':
        return 'bg-rose-500/15 text-rose-300 border-rose-400/30';
      case 'purple':
        return 'bg-purple-500/15 text-purple-300 border-purple-400/30';
      case 'indigo':
        return 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30';
      case 'sky':
      case 'cyan':
        return 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30';
      default:
        return 'bg-white/5 text-slate-300 border-white/10';
    }
  };

  // ─────────────────────────────────────────────────────────────
  // COMPACT MODE (Designed for Modal Topbars & Headers)
  // ─────────────────────────────────────────────────────────────
  if (compact) {
    return (
      <div className={`relative flex items-center gap-1.5 sm:gap-2 ${className}`} ref={menuRef} dir="rtl">
        {/* Floating Toast Feedback */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div 
              initial={{ opacity: 0, y: -6, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              className="absolute top-12 left-0 z-[100005] bg-slate-900/95 border border-cyan-500/50 text-white text-[11px] sm:text-xs px-3 py-1.5 rounded-xl shadow-2xl backdrop-blur-xl flex items-center gap-2 whitespace-nowrap"
            >
              <Sparkles size={13} className="text-cyan-400 shrink-0 animate-pulse" />
              <span className="font-bold">{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 1. Direct Quick Reactive State Actions */}
        {role === 'student' ? (
          <button
            type="button"
            onClick={() => handleActionClick({ 
              id: 'mark_completed', 
              label: 'إتمام النشاط', 
              description: '', 
              icon: 'CheckSquare', 
              category: 'learning', 
              onClickAction: 'completed' 
            })}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl font-black text-[11px] sm:text-xs shadow-md transition-all active:scale-95 cursor-pointer border ${
              actState.completed
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/50 shadow-emerald-500/20'
                : 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border-white/10 hover:border-emerald-500/40'
            }`}
            title={actState.completed ? 'النشاط مكتمل (اضغط للإلغاء)' : 'اضغط لتوثيق إكمال النشاط'}
          >
            {actState.completed ? (
              <CheckCircle2 size={13} className="text-white" />
            ) : (
              <CheckSquare size={13} className="text-slate-400" />
            )}
            <span className="hidden xs:inline">{actState.completed ? 'مكتمل ✓' : 'إتمام النشاط'}</span>
            <span className="xs:hidden">{actState.completed ? '✓' : 'إتمام'}</span>
          </button>
        ) : role === 'supervisor' ? (
          <button
            type="button"
            onClick={() => handleActionClick(primaryAction)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-black text-[11px] sm:text-xs shadow-md transition-all active:scale-95 cursor-pointer border border-sky-400/40"
            title={primaryAction?.description || 'طلب تدقيق منهجي رسمي'}
          >
            {primaryAction ? renderIcon(primaryAction.icon, 13) : <Shield size={13} />}
            <span className="hidden xs:inline">طلب تدقيق 📝</span>
            <span className="xs:hidden">تدقيق</span>
          </button>
        ) : (
          /* Teacher primary quick button */
          <button
            type="button"
            onClick={() => handleActionClick(primaryAction)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-slate-950 font-black text-[11px] sm:text-xs shadow-md transition-all active:scale-95 cursor-pointer border border-amber-300/40"
            title={primaryAction?.description}
          >
            {primaryAction ? renderIcon(primaryAction.icon, 13) : <User size={13} />}
            <span className="hidden xs:inline">إجراء المعلم 👨‍🏫</span>
            <span className="xs:hidden">إجراء</span>
          </button>
        )}

        {/* 2. Endorsed or Bookmark Mini Indicators */}
        {actState.endorsed && (
          <span 
            className="hidden sm:inline-flex items-center gap-1 text-[10px] font-black text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded-lg border border-emerald-500/40"
            title="معتمد رسمياً من الإشراف التربوي الوزاري"
          >
            <ShieldCheck size={11} className="text-emerald-400" />
            <span>معتمد 🇾🇪</span>
          </span>
        )}

        {/* 3. Quick Bookmark Button */}
        <button
          type="button"
          onClick={() => toggleBookmarked()}
          className={`p-1.5 rounded-xl border transition-all active:scale-90 cursor-pointer ${
            actState.bookmarked 
              ? 'bg-amber-500/20 text-amber-400 border-amber-400/40 shadow-xs' 
              : 'bg-slate-950/80 text-slate-400 border-white/10 hover:text-white hover:bg-slate-800'
          }`}
          title={actState.bookmarked ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
        >
          <Star size={13} className={actState.bookmarked ? 'fill-amber-400' : ''} />
        </button>

        {/* 4. Expandable Responsibility Menu Button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all border cursor-pointer active:scale-95 ${
            isOpen 
              ? 'bg-slate-800 text-cyan-300 border-cyan-500/50 shadow-md' 
              : 'bg-slate-950/80 text-slate-300 border-white/10 hover:bg-slate-800/80 hover:text-white'
          }`}
          title="قائمة الإجراءات والمسؤوليات المنهجية"
        >
          {role === 'supervisor' ? (
            <Shield size={13} className="text-sky-400 shrink-0" />
          ) : role === 'teacher' ? (
            <User size={13} className="text-amber-400 shrink-0" />
          ) : (
            <Sparkles size={13} className="text-emerald-400 shrink-0" />
          )}
          <span className="hidden md:inline text-[10px] text-slate-300 font-bold">{roleInfo.title.split(' ')[0]}</span>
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
              className="absolute top-full left-0 mt-2 w-72 sm:w-80 bg-slate-950/98 border border-cyan-500/30 rounded-2xl shadow-2xl p-2.5 z-[100005] backdrop-blur-2xl ring-1 ring-black/50"
              dir="rtl"
            >
              {/* Responsibility Header */}
              <div className="p-2 border-b border-white/10 mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-400/30">
                    {role === 'supervisor' ? <Shield size={15} /> : role === 'teacher' ? <User size={15} /> : <Sparkles size={15} />}
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-white leading-tight">{roleInfo.title}</h5>
                    <p className="text-[10px] text-slate-400 font-medium">{roleInfo.badge}</p>
                  </div>
                </div>
                {actState.endorsed && (
                  <span className="text-[9px] font-black text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded-md border border-emerald-500/40">
                    معتمد رسمياً ⭐
                  </span>
                )}
              </div>

              {/* Actions List */}
              <div className="space-y-1">
                {actions.map((act) => {
                  const isCurrentBookmark = act.onClickAction === 'bookmark' && actState.bookmarked;
                  const isCurrentEndorsed = act.onClickAction === 'endorse' && actState.endorsed;
                  const isCurrentCompleted = act.onClickAction === 'completed' && actState.completed;

                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => handleActionClick(act)}
                      className={`w-full text-right p-2 rounded-xl transition-all flex items-start gap-2.5 group cursor-pointer border ${
                        isCurrentBookmark || isCurrentEndorsed || isCurrentCompleted
                          ? 'bg-slate-900/90 border-cyan-500/40'
                          : 'hover:bg-slate-900 border-transparent hover:border-white/10'
                      }`}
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
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${getBadgeStyle(act.badgeColor)}`}>
                              {act.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 line-clamp-1 leading-normal mt-0.5">
                          {act.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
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
      {/* Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 15, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.95 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100005] bg-slate-900/98 border border-cyan-500/60 text-white text-xs sm:text-sm px-4 py-2.5 rounded-2xl shadow-2xl backdrop-blur-2xl flex items-center gap-2.5 ring-1 ring-black/40"
          >
            <Sparkles size={16} className="text-cyan-400 shrink-0 animate-pulse" />
            <span className="font-bold">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action Bar Container */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-950/85 border border-white/10 p-2 sm:p-2.5 rounded-2xl shadow-lg backdrop-blur-md">
        {/* Right Side: Role Badge & Responsibility indicator */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500/20 to-indigo-500/10 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0 shadow-sm">
            {role === 'supervisor' ? <Shield size={17} /> : role === 'teacher' ? <User size={17} /> : <Sparkles size={17} />}
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs sm:text-sm font-black text-white">{roleInfo.title}</span>
              <span className="text-[10px] font-bold text-sky-300 bg-sky-950/80 px-2 py-0.5 rounded-full border border-sky-500/30 shadow-xs">
                {roleInfo.badge}
              </span>
              {actState.endorsed && (
                <span className="text-[10px] font-black text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded-full border border-amber-500/40 flex items-center gap-1">
                  <Star size={10} className="fill-amber-400 text-amber-400" />
                  <span>معتمد وزارياً 🇾🇪</span>
                </span>
              )}
              {actState.completed && (
                <span className="text-[10px] font-bold text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-500/40 flex items-center gap-1">
                  <CheckCircle size={10} className="text-emerald-400" />
                  <span>مكتمل ✓</span>
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-400 hidden sm:block mt-0.5">
              {roleInfo.description}
            </p>
          </div>
        </div>

        {/* Left Side: Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Quick Primary Action */}
          {primaryAction && (
            <button
              type="button"
              onClick={() => handleActionClick(primaryAction)}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-black text-xs shadow-md transition-all active:scale-95 cursor-pointer border border-sky-400/30"
              title={primaryAction.description}
            >
              {renderIcon(primaryAction.icon, 14)}
              <span>{primaryAction.label}</span>
            </button>
          )}

          {/* Quick Bookmark Toggle Button */}
          <button
            type="button"
            onClick={() => toggleBookmarked()}
            className={`p-2 rounded-xl border transition-all active:scale-95 cursor-pointer flex items-center gap-1 text-xs font-bold ${
              actState.bookmarked 
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/40 shadow-xs' 
                : 'bg-slate-900/90 text-slate-400 border-white/10 hover:text-white hover:bg-slate-800'
            }`}
            title={actState.bookmarked ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
          >
            <Star size={14} className={actState.bookmarked ? 'fill-amber-400 text-amber-400' : ''} />
            <span className="hidden md:inline">{actState.bookmarked ? 'المفضلة ⭐' : 'حفظ'}</span>
          </button>

          {/* More Actions Dropdown Trigger */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer active:scale-95 ${
              isOpen 
                ? 'bg-slate-800 text-cyan-300 border-cyan-500/50 shadow-md' 
                : 'bg-slate-900/90 text-slate-300 border-white/10 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <span>المزيد</span>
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
            className="absolute top-full left-0 right-0 mt-2 sm:right-auto sm:w-96 bg-slate-950/98 border border-cyan-500/30 rounded-2xl shadow-2xl p-3 z-50 backdrop-blur-2xl ring-1 ring-black/50"
            dir="rtl"
          >
            <div className="p-2 border-b border-white/10 mb-2">
              <h5 className="text-xs font-black text-white flex items-center justify-between">
                <span>إجراءات النشاط والمسؤولية المنهجية</span>
                <span className="text-[10px] text-slate-400 font-medium">
                  {actions.length} إجراءات متاحة
                </span>
              </h5>
              <p className="text-[11px] text-slate-400 mt-1">
                {roleInfo.description}
              </p>
            </div>

            <div className="space-y-1.5">
              {actions.map((act) => {
                const isCurrentBookmark = act.onClickAction === 'bookmark' && actState.bookmarked;
                const isCurrentEndorsed = act.onClickAction === 'endorse' && actState.endorsed;
                const isCurrentCompleted = act.onClickAction === 'completed' && actState.completed;

                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => handleActionClick(act)}
                    className={`w-full text-right p-2.5 rounded-xl border transition-all flex items-start gap-3 group cursor-pointer ${
                      isCurrentBookmark || isCurrentEndorsed || isCurrentCompleted
                        ? 'bg-slate-900/90 border-cyan-500/40 shadow-xs'
                        : 'hover:bg-slate-900 border-transparent hover:border-white/10'
                    }`}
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
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${getBadgeStyle(act.badgeColor)}`}>
                            {act.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-1">
                        {act.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
