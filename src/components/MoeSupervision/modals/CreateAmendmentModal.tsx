import React, { useState } from 'react';
import { 
  AlertCircle, 
  Send, 
  FileText, 
  Clock, 
  Sparkles,
  Video,
  HelpCircle,
  Code,
  BookOpen,
  School
} from 'lucide-react';
import { Modal, Button } from '../../ui';
import { 
  CurriculumAmendmentRequest, 
  AmendmentType, 
  SpecializationCode 
} from '../../../types/moeSupervision';
import { StageTier, getGradesForStage } from '../../../utils/curriculumTaxonomy';
import { moeSupervisionService } from '../../../services/moeSupervisionService';

export interface CreateAmendmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  supervisorSpecialization: SpecializationCode;
  supervisorStage?: StageTier;
  supervisorName: string;
  prefill?: {
    courseId?: string;
    courseName?: string;
    grade?: string;
    lessonId?: string;
    lessonTitle?: string;
    type?: AmendmentType;
    targetElementId?: string;
  };
  onCreated?: (amendment: CurriculumAmendmentRequest) => void;
}

export const CreateAmendmentModal: React.FC<CreateAmendmentModalProps> = ({
  isOpen,
  onClose,
  supervisorSpecialization,
  supervisorStage = 'secondary',
  supervisorName,
  prefill,
  onCreated
}) => {
  const availableGrades = getGradesForStage(supervisorStage);
  const [type, setType] = useState<AmendmentType>(prefill?.type || 'lesson_update');
  const [grade, setGrade] = useState<string>(() => {
    if (prefill?.grade && availableGrades.includes(prefill.grade)) return prefill.grade;
    return availableGrades[availableGrades.length - 1] || '12';
  });
  const [courseName, setCourseName] = useState<string>(prefill?.courseName || 'الفيزياء - الثالث الثانوي');
  const [lessonTitle, setLessonTitle] = useState<string>(prefill?.lessonTitle || '');
  const [targetElementId, setTargetElementId] = useState<string>(prefill?.targetElementId || '');
  const [issueDescription, setIssueDescription] = useState<string>('');
  const [suggestedAmendment, setSuggestedAmendment] = useState<string>('');
  const [officialReference, setOfficialReference] = useState<string>('');
  const [priority, setPriority] = useState<'critical' | 'high' | 'normal'>('high');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync if prefill changes
  React.useEffect(() => {
    if (prefill) {
      if (prefill.type) setType(prefill.type);
      if (prefill.grade && availableGrades.includes(prefill.grade)) setGrade(prefill.grade);
      if (prefill.courseName) setCourseName(prefill.courseName);
      if (prefill.lessonTitle) setLessonTitle(prefill.lessonTitle);
      if (prefill.targetElementId) setTargetElementId(prefill.targetElementId);
    }
  }, [prefill, supervisorStage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonTitle.trim()) {
      setError('يرجى كتابة عنوان الدرس المستهدف.');
      return;
    }
    if (!issueDescription.trim()) {
      setError('يرجى وصف الملاحظة أو الخلل المنهجي المرصود.');
      return;
    }
    if (!suggestedAmendment.trim()) {
      setError('يرجى إدخال التعديل الوزاري المقترح بدقة.');
      return;
    }
    setError(null);

    setSubmitting(true);
    try {
      const created = await moeSupervisionService.createAmendmentRequest({
        specialization_code: supervisorSpecialization,
        type,
        grade,
        course_id: prefill?.courseId || `course_${supervisorSpecialization}_${grade}`,
        course_name: courseName.trim(),
        lesson_id: prefill?.lessonId || `lesson_${Date.now()}`,
        lesson_title: lessonTitle.trim(),
        target_element_id: targetElementId.trim(),
        issue_description: issueDescription.trim(),
        suggested_amendment: suggestedAmendment.trim(),
        official_reference: officialReference.trim() || 'كتاب الوزارة المعتمد',
        priority,
        supervisor_name: supervisorName,
        supervisor_specialization: supervisorSpecialization.toUpperCase()
      }, supervisorSpecialization, supervisorStage);

      setSuccess(true);
      if (onCreated) onCreated(created);

      setTimeout(() => {
        setSuccess(false);
        onClose();
        // Reset form
        setIssueDescription('');
        setSuggestedAmendment('');
        setOfficialReference('');
      }, 1500);
    } catch (err) {
      console.warn('Create amendment failed', err);
    } finally {
      setSubmitting(false);
    }
  };

  const typeOptions: { id: AmendmentType; label: string; icon: any }[] = [
    { id: 'lesson_update', label: 'تحديث محتوى الدرس', icon: BookOpen },
    { id: 'yt_video_correction', label: 'تصحيح فيديو يوتيوب', icon: Video },
    { id: 'question_correction', label: 'تصحيح سؤال وبنك أسئلة', icon: HelpCircle },
    { id: 'html_content_amendment', label: 'تدقيق صفحات الـ HTML والمعادلات', icon: Code },
    { id: 'classroom_comment', label: 'ملاحظة على الحصة الافتراضية', icon: School }
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="تسجيل طلب تدقيق وتعديل منهجي رسمي 🇾🇪"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-right font-sans" dir="rtl">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs rounded-xl flex items-center gap-2 font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* SLA Notification Banner */}
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
            <Clock className="w-4 h-4 shrink-0 text-emerald-600" />
            <span><strong>مهلة المعالجة الوزارية: 4 أيام عمل رسمية (96 ساعة)</strong> ملزمة لمطوري المنظومة.</span>
          </div>
          <span className="font-bold text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full">
            تخصص: {supervisorSpecialization.toUpperCase()}
          </span>
        </div>

        {/* Amendment Type Selector */}
        <div>
          <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5">
            نوع عنصر المنهاج المستهدف بالتعديل:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {typeOptions.map(opt => {
              const Icon = opt.icon;
              const isSelected = type === opt.id;
              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setType(opt.id)}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-2 ${
                    isSelected
                      ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-purple-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Course & Grade Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">الصف الدراسي:</label>
            <select
              value={grade}
              onChange={e => setGrade(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
            >
              {availableGrades.map(g => (
                <option key={g} value={g}>
                  {g === '12' ? 'الصف الثالث الثانوي (12)' : g === '11' ? 'الصف الثاني الثانوي (11)' : g === '10' ? 'الصف الأول الثانوي (10)' : g === '9' ? 'الصف التاسع الأساسي (9)' : g === '8' ? 'الصف الثامن الأساسي (8)' : g === '7' ? 'الصف السابع الأساسي (7)' : `الصف ${g} الابتدائي`}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">اسم المقرر الدراسي:</label>
            <input
              type="text"
              value={courseName}
              onChange={e => setCourseName(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              placeholder="مثال: الفيزياء - الصف الثالث الثانوي العلمي"
              required
            />
          </div>
        </div>

        {/* Lesson Title & Element Identifier */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">عنوان الدرس المنهجي:</label>
            <input
              type="text"
              value={lessonTitle}
              onChange={e => setLessonTitle(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              placeholder="مثال: المفاعلة الحثية ودائرة تيار متردد"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">معرف العنصر / السؤال / رابط الفيديو (اختياري):</label>
            <input
              type="text"
              value={targetElementId}
              onChange={e => setTargetElementId(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              placeholder="مثال: q_omr_1094 أو رابط اليوتيوب أو الفقرة"
            />
          </div>
        </div>

        {/* Issue Description */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            وصف الخلل أو الملاحظة التوجيهية بدقة:
          </label>
          <textarea
            value={issueDescription}
            onChange={e => setIssueDescription(e.target.value)}
            rows={2}
            className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            placeholder="اشرح الخلل العلمي أو التنسيقي الملاحظ في الدرس أو السؤال أو الشرح..."
            required
          />
        </div>

        {/* Suggested Amendment */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            نص التعديل المقترح المعتمد وزارياً:
          </label>
          <textarea
            value={suggestedAmendment}
            onChange={e => setSuggestedAmendment(e.target.value)}
            rows={3}
            className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            placeholder="اكتب النص البديل الدقيق، الإجابة النموذجية مع التعليل العلمي المعتمد، أو الرابط البديل..."
            required
          />
        </div>

        {/* Reference & Priority Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">المرجع الوزاري (رقم الصفحة والطبعة):</label>
            <input
              type="text"
              value={officialReference}
              onChange={e => setOfficialReference(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              placeholder="مثال: كتاب الفيزياء - الجزء الثاني - ص 114 (طبعة 2026)"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">درجة الأولوية:</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPriority('critical')}
                className={`flex-1 p-2 rounded-xl text-xs font-bold border ${priority === 'critical' ? 'bg-red-600 text-white border-red-600' : 'bg-slate-50 dark:bg-slate-800 border-slate-300 text-slate-700 dark:text-slate-300'}`}
              >
                طارئة (خطأ علمي)
              </button>
              <button
                type="button"
                onClick={() => setPriority('high')}
                className={`flex-1 p-2 rounded-xl text-xs font-bold border ${priority === 'high' ? 'bg-amber-600 text-white border-amber-600' : 'bg-slate-50 dark:bg-slate-800 border-slate-300 text-slate-700 dark:text-slate-300'}`}
              >
                عالية
              </button>
              <button
                type="button"
                onClick={() => setPriority('normal')}
                className={`flex-1 p-2 rounded-xl text-xs font-bold border ${priority === 'normal' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 dark:bg-slate-800 border-slate-300 text-slate-700 dark:text-slate-300'}`}
              >
                عادية
              </button>
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <Button
            type="button"
            variant="subtle"
            onClick={onClose}
            disabled={submitting}
          >
            إلغاء
          </Button>
          <Button
            type="submit"
            className="bg-purple-600 hover:bg-purple-500 text-white"
            disabled={submitting}
          >
            {submitting ? 'جارٍ التسجيل...' : success ? '✓ تم التسجيل بنجاح' : 'إرسال طلب التعديل الوزاري (بدء مهلة 4 أيام)'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
