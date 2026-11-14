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
  Loader2,
  Trash2,
  Edit3,
  X,
  Save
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
  const [editingAmendment, setEditingAmendment] = useState<CurriculumAmendmentRequest | null>(null);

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

  const handleDeleteAmendment = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا التعديل نهائياً من سجل التدقيق الوزاري؟')) {
      return;
    }
    setActionLoadingId(id);
    try {
      await moeSupervisionService.deleteAmendmentRequest(id);
      await loadAmendments();
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingAmendment) return;
    setActionLoadingId(editingAmendment.id);
    try {
      await moeSupervisionService.updateAmendmentDetails(editingAmendment.id, {
        issue_description: editingAmendment.issue_description,
        suggested_amendment: editingAmendment.suggested_amendment,
        official_reference: editingAmendment.official_reference,
        priority: editingAmendment.priority,
        status: editingAmendment.status,
        supervisor_notes: editingAmendment.supervisor_notes
      });
      await loadAmendments();
      setEditingAmendment(null);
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
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Edit Details Button */}
                    <button
                      onClick={() => setEditingAmendment(item)}
                      disabled={actionLoadingId === item.id}
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                      title="تعديل الملاحظة والمقترح والقرار"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>

                    {item.status !== 'verified' && (
                      <button
                        onClick={() => handleUpdateStatus(item.id, 'verified', 'تم فحص التعديل والمصادقة التامة عليه من موجه الوزارة.')}
                        disabled={actionLoadingId === item.id}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>مصادقة واعتماد وزارياً</span>
                      </button>
                    )}

                    {item.status === 'pending' && (
                      <button
                        onClick={() => handleUpdateStatus(item.id, 'in_review')}
                        disabled={actionLoadingId === item.id}
                        className="px-2.5 py-1.5 bg-amber-600/10 hover:bg-amber-600/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer"
                      >
                        بدء التدقيق
                      </button>
                    )}

                    {item.status === 'in_review' && (
                      <button
                        onClick={() => handleUpdateStatus(item.id, 'applied')}
                        disabled={actionLoadingId === item.id}
                        className="px-2.5 py-1.5 bg-sky-600/10 hover:bg-sky-600/20 text-sky-700 dark:text-sky-300 border border-sky-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer"
                      >
                        تطبيق برمجي
                      </button>
                    )}

                    {/* Delete Amendment Button */}
                    <button
                      onClick={() => handleDeleteAmendment(item.id)}
                      disabled={actionLoadingId === item.id}
                      className="p-1.5 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 rounded-xl transition-all cursor-pointer"
                      title="حذف هذا التعديل نهائياً"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit & Ministerial Decision Modal */}
      {editingAmendment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs font-sans" dir="rtl">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  تعديل طلب التدقيق وقرار التوجيه الوزاري
                </h3>
              </div>
              <button
                onClick={() => setEditingAmendment(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 font-bold mb-1">المقرر والدرس:</label>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-850 rounded-xl font-bold text-slate-700 dark:text-slate-300">
                  {editingAmendment.course_name} — {editingAmendment.lesson_title}
                </div>
              </div>

              <div>
                <label className="block text-slate-500 font-bold mb-1">الملاحظة التوجيهية والخلل المرصود:</label>
                <textarea
                  value={editingAmendment.issue_description}
                  onChange={e => setEditingAmendment({ ...editingAmendment, issue_description: e.target.value })}
                  rows={3}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-bold mb-1">التعديل المقترح المعتمد وزارياً:</label>
                <textarea
                  value={editingAmendment.suggested_amendment}
                  onChange={e => setEditingAmendment({ ...editingAmendment, suggested_amendment: e.target.value })}
                  rows={3}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-bold mb-1">المرجع الوزاري (الكتاب/الصفحة):</label>
                  <input
                    type="text"
                    value={editingAmendment.official_reference || ''}
                    onChange={e => setEditingAmendment({ ...editingAmendment, official_reference: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 font-bold mb-1">قرار التوجيه (الحالة):</label>
                  <select
                    value={editingAmendment.status}
                    onChange={e => setEditingAmendment({ ...editingAmendment, status: e.target.value as AmendmentStatus })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                  >
                    <option value="pending">قيد الانتظار (Pending)</option>
                    <option value="in_review">قيد التدقيق الفني (In Review)</option>
                    <option value="applied">تم التطبيق البرمجي (Applied)</option>
                    <option value="verified">معتمد ومصادق وزارياً (Verified 🇾🇪)</option>
                    <option value="rejected">مرفوض لعدم المطابقة (Rejected)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-500 font-bold mb-1">ملاحظات وقرار الموجه الوزاري:</label>
                <textarea
                  value={editingAmendment.supervisor_notes || ''}
                  onChange={e => setEditingAmendment({ ...editingAmendment, supervisor_notes: e.target.value })}
                  rows={2}
                  placeholder="ملاحظات الموجه حول المطابقة مع طبعة الوزارة..."
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingAmendment(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={actionLoadingId === editingAmendment.id}
                className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-purple-600/20 cursor-pointer"
              >
                {actionLoadingId === editingAmendment.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>حفظ التعديلات رسمياً</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
