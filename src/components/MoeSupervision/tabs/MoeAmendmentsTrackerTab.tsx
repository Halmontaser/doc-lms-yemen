import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Search, 
  Filter, 
  Plus, 
  Video, 
  HelpCircle, 
  Code, 
  BookOpen, 
  School,
  ExternalLink,
  ChevronDown,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Loader2
} from 'lucide-react';
import { 
  CurriculumAmendmentRequest, 
  AmendmentType, 
  AmendmentStatus, 
  SpecializationCode,
  EducationalStage 
} from '../../../types/moeSupervision';
import { StageTier } from '../../../utils/curriculumTaxonomy';
import { 
  moeSupervisionService, 
  getSlaRemainingInfo 
} from '../../../services/moeSupervisionService';
import { Button } from '../../ui';

export interface MoeAmendmentsTrackerTabProps {
  specialization: SpecializationCode;
  stageTier?: StageTier;
  onOpenCreateModal?: () => void;
  onOpenCreateAmendment?: (prefill?: any) => void;
}

export const MoeAmendmentsTrackerTab: React.FC<MoeAmendmentsTrackerTabProps> = ({
  specialization,
  stageTier = 'secondary',
  onOpenCreateModal,
  onOpenCreateAmendment
}) => {
  const triggerCreate = () => {
    if (onOpenCreateAmendment) onOpenCreateAmendment();
    else if (onOpenCreateModal) onOpenCreateModal();
  };
  const [amendments, setAmendments] = useState<CurriculumAmendmentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [slaOverdueOnly, setSlaOverdueOnly] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    loadAmendments();
  }, [specialization, stageTier, statusFilter, typeFilter, slaOverdueOnly]);

  const loadAmendments = async () => {
    setLoading(true);
    try {
      const data = await moeSupervisionService.getAmendmentRequests({
        specialization,
        stage: stageTier,
        status: statusFilter,
        type: typeFilter,
        slaOverdue: slaOverdueOnly,
        search: searchQuery
      });
      setAmendments(data);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: AmendmentStatus, notes?: string) => {
    setActionLoadingId(id);
    try {
      await moeSupervisionService.updateAmendmentStatus(id, newStatus, notes);
      await loadAmendments();
    } finally {
      setActionLoadingId(null);
    }
  };

  const getTypeIcon = (type: AmendmentType) => {
    switch (type) {
      case 'yt_video_correction': return Video;
      case 'question_correction': return HelpCircle;
      case 'html_content_amendment': return Code;
      case 'classroom_comment': return School;
      default: return BookOpen;
    }
  };

  const getTypeLabel = (type: AmendmentType) => {
    switch (type) {
      case 'yt_video_correction': return 'تصحيح فيديو يوتيوب';
      case 'question_correction': return 'تصحيح سؤال وبنك أسئلة';
      case 'html_content_amendment': return 'تدقيق محتوى الـ HTML';
      case 'classroom_comment': return 'ملاحظة حصة افتراضية';
      default: return 'تحديث محتوى الدرس';
    }
  };

  const getStatusBadge = (status: AmendmentStatus) => {
    switch (status) {
      case 'verified':
        return <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> معتمد ومصادق وزارياً</span>;
      case 'applied':
        return <span className="bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold">تم التطبيق البرمجي</span>;
      case 'in_review':
        return <span className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold">قيد التدقيق الفني</span>;
      case 'rejected':
        return <span className="bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold">مرفوض</span>;
      default:
        return <span className="bg-slate-500/10 text-slate-700 dark:text-slate-400 border border-slate-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold">قيد الانتظار</span>;
    }
  };

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <span>مركز تتبع طلبات التعديل والتدقيق المنهجي (مهلة الـ 4 أيام عمل)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            رصد ملاحظات الموجهين على المناهج والأسئلة والـ HTML وتتبع التزام فريق المنظومة بمهلة الـ 96 ساعة
          </p>
        </div>

        <Button
          onClick={triggerCreate}
          className="bg-purple-600 hover:bg-purple-500 text-white rounded-2xl text-xs font-bold shadow-md shadow-purple-600/20 flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>تسجيل طلب تعديل جديد</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-xs">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && loadAmendments()}
            placeholder="بحث في المقررات، الدروس، الملاحظات، أو أسماء الموجهين..."
            className="w-full text-xs pr-9 pl-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-purple-500"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="text-xs py-1.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold"
          >
            <option value="all">كافة الحالات</option>
            <option value="pending">قيد الانتظار</option>
            <option value="in_review">قيد التدقيق الفني</option>
            <option value="applied">تم التطبيق البرمجي</option>
            <option value="verified">معتمد وزارياً</option>
            <option value="rejected">مرفوض</option>
          </select>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="text-xs py-1.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold"
          >
            <option value="all">كافة أنواع العناصر</option>
            <option value="question_correction">تصحيح الأسئلة</option>
            <option value="yt_video_correction">تصحيح اليوتيوب</option>
            <option value="html_content_amendment">صفحات الـ HTML</option>
            <option value="lesson_update">تحديث محتوى الدروس</option>
            <option value="classroom_comment">الحصص الافتراضية</option>
          </select>

          {/* Overdue Checkbox Pill */}
          <button
            type="button"
            onClick={() => setSlaOverdueOnly(!slaOverdueOnly)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
              slaOverdueOnly
                ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-rose-400'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>المتأخرة عن 4 أيام عمل</span>
          </button>
        </div>
      </div>

      {/* Amendments Cards Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
          <span className="text-xs font-bold">جارٍ فحص سجل طلبات التعديل والتدقيق...</span>
        </div>
      ) : amendments.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-400 space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
          <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">لا توجد طلبات تعديل مطابقة للفلاتر</h3>
          <p className="text-xs">يمكنك تسجيل طلب جديد بالنقر على زر «تسجيل طلب تعديل جديد» بالأعلى.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {amendments.map((item) => {
            const Icon = getTypeIcon(item.type);
            const sla = getSlaRemainingInfo(item.sla_deadline);
            const isBreached = item.status !== 'verified' && sla.status === 'breached';

            return (
              <div
                key={item.id}
                className={`p-4 sm:p-5 bg-white dark:bg-slate-900 border rounded-3xl transition-all shadow-xs space-y-3.5 ${
                  isBreached
                    ? 'border-rose-500/50 bg-rose-500/5 dark:bg-rose-950/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-purple-500/40'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 border border-purple-500/20">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white">{item.course_name}</span>
                        <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold bg-purple-500/10 px-2 py-0.2 rounded-full border border-purple-500/20">
                          الصف {item.grade}
                        </span>
                        <span className="text-[10px] text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.2 rounded-md">
                          {getTypeLabel(item.type)}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-0.5">
                        الدرس: <span className="text-slate-900 dark:text-white font-black">{item.lesson_title}</span>
                      </h4>
                    </div>
                  </div>

                  {/* Status & SLA Indicators */}
                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
                    {getStatusBadge(item.status)}
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${
                        item.status === 'verified'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                          : sla.status === 'breached'
                            ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30 font-black'
                            : sla.status === 'warning'
                              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30'
                              : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {item.status === 'verified' ? 'مكتمل ومصادق عليه' : sla.label}
                    </span>
                  </div>
                </div>

                {/* Content Comparison: Issue & Suggested Amendment */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {/* Issue Box */}
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 text-xs space-y-1">
                    <span className="text-[10px] font-black text-rose-600 dark:text-rose-400 block">
                      الملاحظة التوجيهية والخلل المرصود:
                    </span>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                      {item.issue_description}
                    </p>
                  </div>

                  {/* Suggested Amendment Box */}
                  <div className="p-3 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-500/20 text-xs space-y-1">
                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 block">
                      التعديل المقترح المعتمد وزارياً:
                    </span>
                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-mono">
                      {item.suggested_amendment}
                    </p>
                  </div>
                </div>

                {/* Metadata & Actions Footer */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-3">
                    <span>الموجه: <strong className="text-slate-800 dark:text-slate-200">{item.supervisor_name}</strong></span>
                    {item.official_reference && (
                      <span>المرجع: <strong className="text-slate-800 dark:text-slate-200">{item.official_reference}</strong></span>
                    )}
                    <span>تاريخ التسجيل: {new Date(item.created_at).toLocaleDateString('ar-YE')}</span>
                  </div>

                  {/* Decision Actions for Supervisor */}
                  <div className="flex items-center gap-2">
                    {item.status !== 'verified' && (
                      <button
                        onClick={() => handleUpdateStatus(item.id, 'verified', 'تم فحص التعديل والمصادقة التامة عليه من موجه الوزارة.')}
                        disabled={actionLoadingId === item.id}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>مصادقة واعتماد وزارياً</span>
                      </button>
                    )}

                    {item.status === 'pending' && (
                      <button
                        onClick={() => handleUpdateStatus(item.id, 'in_review')}
                        disabled={actionLoadingId === item.id}
                        className="px-2.5 py-1.5 bg-amber-600/10 hover:bg-amber-600/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 rounded-xl text-xs font-bold transition-all"
                      >
                        بدء التدقيق الفني
                      </button>
                    )}

                    {item.status === 'in_review' && (
                      <button
                        onClick={() => handleUpdateStatus(item.id, 'applied')}
                        disabled={actionLoadingId === item.id}
                        className="px-2.5 py-1.5 bg-sky-600/10 hover:bg-sky-600/20 text-sky-700 dark:text-sky-300 border border-sky-500/30 rounded-xl text-xs font-bold transition-all"
                      >
                        تأكيد التطبيق البرمجي
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
