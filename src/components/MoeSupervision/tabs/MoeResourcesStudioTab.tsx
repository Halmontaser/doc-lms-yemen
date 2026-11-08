import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Plus, 
  Trash2, 
  Video, 
  HelpCircle, 
  Bookmark, 
  FileText, 
  CheckCircle2, 
  ShieldCheck, 
  ExternalLink,
  Loader2
} from 'lucide-react';
import { MoePublishedResource, SpecializationCode, EducationalStage } from '../../../types/moeSupervision';
import { StageTier } from '../../../utils/curriculumTaxonomy';
import { moeSupervisionService } from '../../../services/moeSupervisionService';
import { Button } from '../../ui';

export interface MoeResourcesStudioTabProps {
  specialization: SpecializationCode;
  stageTier?: StageTier;
  onOpenAddModal?: () => void;
  onOpenAddResource?: (prefill?: any) => void;
}

export const MoeResourcesStudioTab: React.FC<MoeResourcesStudioTabProps> = ({
  specialization,
  stageTier = 'secondary',
  onOpenAddModal,
  onOpenAddResource
}) => {
  const triggerAdd = () => {
    if (onOpenAddResource) onOpenAddResource();
    else if (onOpenAddModal) onOpenAddModal();
  };
  const [resources, setResources] = useState<MoePublishedResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    loadResources();
  }, [specialization, stageTier]);

  const loadResources = async () => {
    setLoading(true);
    try {
      const data = await moeSupervisionService.getPublishedResources(specialization, stageTier);
      setResources(data);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('هل أنت متأكد من رغبتك في حذف هذا المورد الإثرائي المعتمد؟')) return;
    setDeletingId(id);
    try {
      await moeSupervisionService.deleteResource(id);
      await loadResources();
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = typeFilter === 'all' 
    ? resources 
    : resources.filter(r => r.resource_type === typeFilter);

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>استوديو نشر وإدارة الموارد الوزارية المعتمدة 🇾🇪</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            إثراء المناهج بفيديوهات وأسئلة مؤتمتة بتعليل علمي معتمد في تخصص <strong className="text-amber-600 dark:text-amber-400 font-bold">({specialization.toUpperCase()})</strong>
          </p>
        </div>

        <Button
          onClick={triggerAdd}
          className="bg-amber-600 hover:bg-amber-500 text-white rounded-2xl text-xs font-bold shadow-md shadow-amber-600/20 flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>نشر مورد وزاري جديد</span>
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 text-xs font-bold">
        {[
          { id: 'all', label: 'كافة الموارد المنشورة' },
          { id: 'question', label: 'الأسئلة المؤتمتة مع تعليل' },
          { id: 'video', label: 'فيديوهات الشرح المعتمدة' },
          { id: 'flashcard', label: 'بطاقات القوانين والمفاهيم' },
          { id: 'document', label: 'الملخصات والمذكرات' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setTypeFilter(tab.id)}
            className={`px-3 py-1.5 rounded-xl border transition-all ${
              typeFilter === tab.id
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Resources Cards Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
          <span className="text-xs font-bold">جارٍ استدعاء الموارد الوزارية المعتمدة...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-400 space-y-2">
          <ShieldCheck className="w-8 h-8 mx-auto text-amber-500/50" />
          <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">لا توجد موارد إثرائية منشورة حالياً في هذا القسم</h3>
          <p className="text-xs">اضغط على «نشر مورد وزاري جديد» لإضافة فيديو أو سؤال مؤتمت معتمد.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(res => (
            <div
              key={res.id}
              className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3.5 shadow-xs hover:border-amber-500/40 transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                      {res.resource_type === 'video' ? <Video className="w-3.5 h-3.5" /> :
                       res.resource_type === 'question' ? <HelpCircle className="w-3.5 h-3.5" /> :
                       res.resource_type === 'flashcard' ? <Bookmark className="w-3.5 h-3.5" /> :
                       <FileText className="w-3.5 h-3.5" />}
                    </span>
                    <div>
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold bg-amber-500/10 px-2 py-0.2 rounded-full border border-amber-500/20">
                        {res.resource_type === 'video' ? 'فيديو يوتيوب معتمد' :
                         res.resource_type === 'question' ? 'سؤال وزاري مع تعليل' :
                         res.resource_type === 'flashcard' ? 'بطاقة مفهوم وقانون' : 'ملخص ومذكرة'}
                      </span>
                      <h4 className="text-xs font-black text-slate-900 dark:text-white mt-1">
                        {res.title}
                      </h4>
                    </div>
                  </div>

                  <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full text-[9px] font-black shrink-0 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    معتمد وزارياً
                  </span>
                </div>

                {/* Course & Lesson details */}
                <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                  <div><strong>المقرر:</strong> {res.course_name}</div>
                  <div><strong>الدرس المستهدف:</strong> {res.lesson_title}</div>
                </div>

                {/* Question Specific Content */}
                {res.resource_type === 'question' && res.payload.question_text && (
                  <div className="p-3 bg-amber-500/5 border border-amber-500/15 rounded-2xl text-xs space-y-2">
                    <p className="font-bold text-slate-900 dark:text-white leading-relaxed">
                      {res.payload.question_text}
                    </p>
                    {res.payload.options && (
                      <div className="grid grid-cols-2 gap-1 text-[11px]">
                        {res.payload.options.map((opt, idx) => (
                          <div
                            key={idx}
                            className={`p-1.5 rounded-lg border text-right ${
                              idx === res.payload.correct_option
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-bold'
                                : 'bg-white/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <span>{idx === 0 ? 'أ' : idx === 1 ? 'ب' : idx === 2 ? 'ج' : 'د'}: {opt}</span>
                            {idx === res.payload.correct_option && <span className="mr-1 text-[9px]">✓ (صحيحة)</span>}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Scientific explanation callout */}
                    {res.payload.scientific_explanation && (
                      <div className="mt-2 pt-2 border-t border-amber-500/20 text-[11px] text-amber-900 dark:text-amber-300">
                        <span className="font-black block text-[10px] text-amber-700 dark:text-amber-400">التعليل العلمي المعتمد:</span>
                        <p className="mt-0.5 leading-relaxed">{res.payload.scientific_explanation}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Video Specific Content */}
                {res.resource_type === 'video' && res.payload.video_url && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300 font-mono text-[11px] truncate max-w-[240px]">
                      {res.payload.video_url}
                    </span>
                    <a
                      href={res.payload.video_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 bg-red-600 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 hover:bg-red-500 transition-all shrink-0"
                    >
                      <span>مشاهدة</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}

                {/* Flashcard Specific Content */}
                {res.resource_type === 'flashcard' && res.payload.flashcard_front && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                    <div className="font-mono font-bold text-purple-700 dark:text-purple-300">
                      {res.payload.flashcard_front}
                    </div>
                    <div className="text-slate-600 dark:text-slate-400 text-[11px]">
                      {res.payload.flashcard_back}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                <div>
                  الموجه: <strong className="text-slate-800 dark:text-slate-200">{res.author_name}</strong>
                </div>

                <button
                  onClick={() => handleDelete(res.id)}
                  disabled={deletingId === res.id}
                  className="text-slate-400 hover:text-red-500 p-1 rounded-lg transition-colors"
                  title="حذف هذا المورد"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
