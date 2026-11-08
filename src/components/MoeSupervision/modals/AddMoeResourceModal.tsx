import React, { useState } from 'react';
import { 
  PlusCircle, 
  Video, 
  HelpCircle, 
  FileText, 
  Bookmark, 
  CheckCircle2, 
  ShieldCheck,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { Modal, Button } from '../../ui';
import { 
  MoePublishedResource, 
  SpecializationCode,
  EducationalStage
} from '../../../types/moeSupervision';
import { StageTier } from '../../../utils/curriculumTaxonomy';
import { moeSupervisionService } from '../../../services/moeSupervisionService';

export interface AddMoeResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  supervisorSpecialization: SpecializationCode;
  supervisorStage?: StageTier;
  supervisorName: string;
  prefill?: {
    courseId?: string;
    courseName?: string;
    lessonId?: string;
    lessonTitle?: string;
  };
  onPublished?: (resource: MoePublishedResource) => void;
}

export const AddMoeResourceModal: React.FC<AddMoeResourceModalProps> = ({
  isOpen,
  onClose,
  supervisorSpecialization,
  supervisorStage = 'secondary',
  supervisorName,
  prefill,
  onPublished
}) => {
  const [resourceType, setResourceType] = useState<'question' | 'video' | 'document' | 'flashcard'>('question');
  const [courseName, setCourseName] = useState(prefill?.courseName || 'الفيزياء - الصف الثالث الثانوي');
  const [lessonTitle, setLessonTitle] = useState(prefill?.lessonTitle || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Question specific
  const [questionText, setQuestionText] = useState('');
  const [opt0, setOpt0] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [correctOption, setCorrectOption] = useState<number>(0);
  const [scientificExplanation, setScientificExplanation] = useState('');

  // Video specific
  const [videoUrl, setVideoUrl] = useState('');
  const [videoDuration, setVideoDuration] = useState('');

  // Document / Flashcard specific
  const [docUrl, setDocUrl] = useState('');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (prefill) {
      if (prefill.courseName) setCourseName(prefill.courseName);
      if (prefill.lessonTitle) setLessonTitle(prefill.lessonTitle);
    }
  }, [prefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) {
      setError('يرجى تحديد اسم المقرر الدراسي.');
      return;
    }
    if (!lessonTitle.trim()) {
      setError('يرجى كتابة عنوان الدرس المستهدف.');
      return;
    }
    if (!title.trim()) {
      setError('يرجى كتابة عنوان المورد الوزاري.');
      return;
    }

    if (resourceType === 'question') {
      if (!questionText.trim()) {
        setError('يرجى كتابة نص السؤال المؤتمت.');
        return;
      }
      const filledOptions = [opt0.trim(), opt1.trim(), opt2.trim(), opt3.trim()].filter(Boolean);
      if (filledOptions.length < 2) {
        setError('يرجى إدخال خيارين على الأقل للسؤال المؤتمت.');
        return;
      }
      if (!scientificExplanation.trim()) {
        setError('يرجى كتابة التعليل العلمي النموذجي المعتمد من موجه المادة.');
        return;
      }
    } else if (resourceType === 'video') {
      if (!videoUrl.trim()) {
        setError('يرجى إدخال رابط فيديو الشرح المعتمد.');
        return;
      }
    } else if (resourceType === 'flashcard') {
      if (!cardFront.trim() || !cardBack.trim()) {
        setError('يرجى كتابة وجه وظهر بطاقة القانون/المفهوم.');
        return;
      }
    } else if (resourceType === 'document') {
      if (!docUrl.trim()) {
        setError('يرجى إدخال رابط المستند أو المذكرة الإثرائية.');
        return;
      }
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload: any = {};
      if (resourceType === 'question') {
        payload.question_text = questionText.trim();
        payload.options = [opt0.trim(), opt1.trim(), opt2.trim(), opt3.trim()].filter(Boolean);
        payload.correct_option = correctOption;
        payload.scientific_explanation = scientificExplanation.trim();
      } else if (resourceType === 'video') {
        payload.video_url = videoUrl.trim();
        payload.video_duration = videoDuration.trim() || '10:00';
      } else if (resourceType === 'document') {
        payload.document_url = docUrl.trim();
      } else if (resourceType === 'flashcard') {
        payload.flashcard_front = cardFront.trim();
        payload.flashcard_back = cardBack.trim();
      }

      const published = await moeSupervisionService.publishResource({
        specialization_code: supervisorSpecialization,
        course_id: prefill?.courseId || `course_${supervisorSpecialization}`,
        course_name: courseName.trim(),
        lesson_id: prefill?.lessonId || `lesson_${Date.now()}`,
        lesson_title: lessonTitle.trim(),
        resource_type: resourceType,
        title: title.trim(),
        description: description.trim(),
        payload,
        author_name: supervisorName,
        author_role: `موجه أول مادة ${supervisorSpecialization.toUpperCase()} - وزارة التربية والتعليم`,
        is_ministerial_certified: true
      }, supervisorSpecialization, supervisorStage);

      setSuccess(true);
      if (onPublished) onPublished(published);

      setTimeout(() => {
        setSuccess(false);
        onClose();
        setTitle('');
        setDescription('');
        setQuestionText('');
        setScientificExplanation('');
        setVideoUrl('');
      }, 1500);
    } catch (err) {
      console.warn('Publish resource error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="نشر مورد إثرائي وزاري معتمد للمنهاج 🇾🇪"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-right font-sans" dir="rtl">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs rounded-xl flex items-center gap-2 font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Accreditation Banner */}
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300">
            <ShieldCheck className="w-5 h-5 shrink-0 text-amber-600" />
            <span>سيتم تذييل هذا المورد بشارة <strong>«مورد إثرائي معتمد من توجيه وزارة التربية والتعليم»</strong> فور نشره.</span>
          </div>
          <span className="font-bold text-[10px] bg-amber-600 text-white px-2 py-0.5 rounded-full">
            تخصص: {supervisorSpecialization.toUpperCase()}
          </span>
        </div>

        {/* Resource Type Selector */}
        <div>
          <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5">
            نوع المورد الإثرائي المراد نشره:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'question', label: 'سؤال مؤتمت مع تعليل', icon: HelpCircle },
              { id: 'video', label: 'شرح فيديو يوتيوب', icon: Video },
              { id: 'flashcard', label: 'بطاقة قانون ومفهوم', icon: Bookmark },
              { id: 'document', label: 'ملخص ومذكرة إثرائية', icon: FileText }
            ].map(opt => {
              const Icon = opt.icon;
              const isSelected = resourceType === opt.id;
              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setResourceType(opt.id as any)}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    isSelected
                      ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scope Context */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">المقرر الدراسي:</label>
            <input
              type="text"
              value={courseName}
              onChange={e => setCourseName(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">عنوان الدرس المستهدف:</label>
            <input
              type="text"
              value={lessonTitle}
              onChange={e => setLessonTitle(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              placeholder="مثال: قانون أوم والمقاومة الكهربائية"
              required
            />
          </div>
        </div>

        {/* Common Title & Description */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">عنوان المورد الوزاري:</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            placeholder="مثال: سؤال وزاري متكرر 2026 مع خطوات التعليل النموذجي"
            required
          />
        </div>

        {/* QUESTION FIELDS */}
        {resourceType === 'question' && (
          <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">نص السؤال المؤتمت:</label>
              <textarea
                value={questionText}
                onChange={e => setQuestionText(e.target.value)}
                rows={2}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                placeholder="اكتب صيغة السؤال المؤتمت بدقة وفق المعايير الوزارية..."
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { val: opt0, set: setOpt0, idx: 0, label: 'أ' },
                { val: opt1, set: setOpt1, idx: 1, label: 'ب' },
                { val: opt2, set: setOpt2, idx: 2, label: 'ج' },
                { val: opt3, set: setOpt3, idx: 3, label: 'د' }
              ].map(opt => (
                <div key={opt.idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correct_opt"
                    checked={correctOption === opt.idx}
                    onChange={() => setCorrectOption(opt.idx)}
                    className="accent-emerald-600"
                    title="تحديد كإجابة صحيحة"
                  />
                  <input
                    type="text"
                    value={opt.val}
                    onChange={e => opt.set(e.target.value)}
                    className="flex-1 text-xs p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    placeholder={`الخيار (${opt.label})`}
                    required
                  />
                </div>
              ))}
            </div>

            {/* Scientific Explanation Box */}
            <div>
              <label className="block text-xs font-black text-amber-700 dark:text-amber-400 mb-1">
                صندوق التعليل العلمي المعتمد من موجه المادة:
              </label>
              <textarea
                value={scientificExplanation}
                onChange={e => setScientificExplanation(e.target.value)}
                rows={2}
                className="w-full text-xs p-2.5 rounded-xl border border-amber-500/40 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                placeholder="اكتب التفسير الفيزيائي / الرياضي / الشرعي الدقيق مع ذكر القانون أو الدليل الشرعي..."
                required
              />
            </div>
          </div>
        )}

        {/* VIDEO FIELDS */}
        {resourceType === 'video' && (
          <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">رابط فيديو اليوتيوب المعتمد:</label>
              <input
                type="url"
                value={videoUrl}
                onChange={e => setVideoUrl(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                placeholder="https://www.youtube.com/watch?v=..."
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">مدة الفيديو المتوقعة (دقائق):</label>
              <input
                type="text"
                value={videoDuration}
                onChange={e => setVideoDuration(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                placeholder="مثال: 12:45"
              />
            </div>
          </div>
        )}

        {/* FLASHCARD FIELDS */}
        {resourceType === 'flashcard' && (
          <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">وجه البطاقة (اسم القانون أو المفهوم):</label>
              <input
                type="text"
                value={cardFront}
                onChange={e => setCardFront(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                placeholder="مثال: X_L = 2*pi*f*L (المفاعلة الحثية)"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">ظهر البطاقة (الشرح والتطبيق النموذجي):</label>
              <textarea
                value={cardBack}
                onChange={e => setCardBack(e.target.value)}
                rows={2}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                placeholder="العلاقة طردية بين التردد والمفاعلة، تقاس بالأوم..."
                required
              />
            </div>
          </div>
        )}

        {/* DOCUMENT FIELDS */}
        {resourceType === 'document' && (
          <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">رابط المذكرة أو المستند الإثرائي (PDF):</label>
              <input
                type="url"
                value={docUrl}
                onChange={e => setDocUrl(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                placeholder="https://lms-yemen.com/static-courses/docs/..."
                required
              />
            </div>
          </div>
        )}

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
            className="bg-amber-600 hover:bg-amber-500 text-white font-bold"
            disabled={submitting}
          >
            {submitting ? 'جارٍ النشر...' : success ? '✓ تم النشر والاعتماد' : 'نشر المورد بالختم الوزاري الرسمي'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
