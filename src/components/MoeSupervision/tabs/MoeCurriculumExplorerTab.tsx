import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  FlaskConical, 
  HelpCircle, 
  Video, 
  Code, 
  PlusCircle, 
  ExternalLink, 
  ChevronLeft, 
  Sparkles, 
  CheckCircle2, 
  Layers,
  Loader2,
  FileText
} from 'lucide-react';
import { SpecializationCode, AmendmentType, EducationalStage } from '../../../types/moeSupervision';
import { StageTier, STAGE_TIERS, getGradesForStage } from '../../../utils/curriculumTaxonomy';
import { moeSupervisionService } from '../../../services/moeSupervisionService';
import { Button } from '../../ui';

export interface MoeCurriculumExplorerTabProps {
  specialization: SpecializationCode;
  stageTier?: StageTier;
  onOpenCreateAmendment: (prefill: {
    courseId: string;
    courseName: string;
    grade: string;
    lessonId: string;
    lessonTitle: string;
    type: AmendmentType;
  }) => void;
  onOpenAddResource: (prefill: {
    courseId: string;
    courseName: string;
    lessonId: string;
    lessonTitle: string;
  }) => void;
}

export const MoeCurriculumExplorerTab: React.FC<MoeCurriculumExplorerTabProps> = ({
  specialization,
  stageTier = 'secondary',
  onOpenCreateAmendment,
  onOpenAddResource
}) => {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedCourse, setSelectedCourse] = useState<any | null>(null);

  // Compute available grades dynamically for this stage
  const availableGrades = ['all', ...getGradesForStage(stageTier)];

  useEffect(() => {
    // Reset grade filter to 'all' if current selectedGrade is not in the new stage
    if (selectedGrade !== 'all' && !availableGrades.includes(selectedGrade)) {
      setSelectedGrade('all');
    }
    loadCourses();
  }, [specialization, selectedGrade, stageTier]);

  const loadCourses = async () => {
    setLoading(true);
    try {
      const list = await moeSupervisionService.getScopedCurriculumCourses(
        specialization, 
        selectedGrade,
        stageTier
      );
      setCourses(list);
      if (list.length > 0 && !selectedCourse) {
        setSelectedCourse(list[0]);
      } else if (list.length > 0 && selectedCourse) {
        const found = list.find(c => c.id === selectedCourse.id);
        setSelectedCourse(found || list[0]);
      } else {
        setSelectedCourse(null);
      }
    } finally {
      setLoading(false);
    }
  };

  // Dynamic sample units and lessons adapted to the active course and stage
  const courseBase = selectedCourse?.title ? selectedCourse.title.split(' - ')[0] : 'المقرر';
  const gradeText = selectedCourse?.grade ? `الصف ${selectedCourse.grade}` : '';

  const sampleUnits = [
    {
      unit_id: 'u1',
      unit_title: `الوحدة الأولى: مفاهيم وأسس ${courseBase} (${gradeText})`,
      lessons: [
        { id: `${selectedCourse?.id || 'c'}_l1`, title: `الدرس الأول: التهيئة والمدخل التعليمي لمقرر ${courseBase}`, duration: '45 دقيقة', hasHtml: true, hasVideo: true, questionsCount: 15 },
        { id: `${selectedCourse?.id || 'c'}_l2`, title: `الدرس الثاني: الأنشطة التفاعلية ونماذج الأسئلة الوزارية`, duration: '50 دقيقة', hasHtml: true, hasVideo: true, questionsCount: 22 },
        { id: `${selectedCourse?.id || 'c'}_l3`, title: `الدرس الثالث: التطبيقات العملية والاستقصاء التفاعلي`, duration: '40 دقيقة', hasHtml: true, hasVideo: false, questionsCount: 18 }
      ]
    },
    {
      unit_id: 'u2',
      unit_title: `الوحدة الثانية: التدريبات التقييمية وبنك الأسئلة المعتمد`,
      lessons: [
        { id: `${selectedCourse?.id || 'c'}_l4`, title: `الدرس الرابع: المسائل التدريبية ونماذج التقييم الوزاري`, duration: '55 دقيقة', hasHtml: true, hasVideo: true, questionsCount: 30 },
        { id: `${selectedCourse?.id || 'c'}_l5`, title: `الدرس الخامس: المراجعة الشاملة والاختبار التجميعي للوحدة`, duration: '60 دقيقة', hasHtml: true, hasVideo: true, questionsCount: 25 }
      ]
    }
  ];

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <span>مستكشف المناهج التفاعلي والرقابة الحية على الدروس 🔬</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            تصفح مقررات تخصص <strong className="text-purple-600 dark:text-purple-400 font-bold">({specialization.toUpperCase()})</strong> مع إمكانية إبداء ملاحظات فورية أو نشر موارد معتمدة
          </p>
        </div>

        {/* Grade Filter Bar */}
        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-bold overflow-x-auto">
          {availableGrades.map(gr => (
            <button
              key={gr}
              onClick={() => setSelectedGrade(gr)}
              className={`px-2.5 py-1 rounded-xl transition-all whitespace-nowrap ${
                selectedGrade === gr
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {gr === 'all' ? 'كافة الصفوف' : `الصف ${gr}`}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
          <span className="text-xs font-bold">جارٍ استدعاء مقررات التخصص المعتمدة...</span>
        </div>
      ) : courses.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-400 space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
          <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">لا توجد مقررات مطابقة للتخصص في هذا الصف</h3>
          <p className="text-xs">جرب اختيار صف آخر من الشريط العلوي.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left Column: Courses List */}
          <div className="space-y-3">
            <span className="text-xs font-black text-slate-700 dark:text-slate-300 block px-1">
              المقررات المشمولة في نطاق التخصص ({courses.length}):
            </span>
            <div className="space-y-2">
              {courses.map(course => {
                const isSelected = selectedCourse?.id === course.id;
                return (
                  <div
                    key={course.id}
                    onClick={() => setSelectedCourse(course)}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-purple-600/10 dark:bg-purple-600/20 border-purple-500 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-purple-300'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold bg-purple-500/10 px-2 py-0.2 rounded-full border border-purple-500/20">
                          الصف {course.grade}
                        </span>
                        <h4 className="text-xs font-black text-slate-900 dark:text-white mt-1">
                          {course.title}
                        </h4>
                      </div>
                      <ChevronLeft className={`w-4 h-4 text-slate-400 transition-transform ${isSelected ? '-rotate-90 text-purple-600' : ''}`} />
                    </div>

                    <div className="flex items-center gap-3 mt-2 text-[10px] text-slate-500">
                      <span>{course.units_count} وحدات</span>
                      <span>•</span>
                      <span>{course.lessons_count} درساً</span>
                      <span>•</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">{course.questions_count} سؤال مؤتمت</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Active Course Units & Lessons with Direct Audit Controls */}
          <div className="lg:col-span-2 space-y-4">
            {selectedCourse && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4">
                {/* Course Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-purple-600 font-bold">المقرر النشط للرقابة والتدقيق</span>
                      <span className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                        معتمد وزارياً
                      </span>
                    </div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white mt-1">
                      {selectedCourse.title}
                    </h3>
                  </div>

                  <a
                    href={`/courses-v2?grade=${selectedCourse.grade}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-purple-600 hover:text-white text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
                  >
                    <span>معاينة حية للمقرر</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* Units & Lessons Breakdown */}
                <div className="space-y-4">
                  {sampleUnits.map(unit => (
                    <div key={unit.unit_id} className="space-y-2">
                      <h4 className="text-xs font-black text-purple-700 dark:text-purple-300 flex items-center gap-1.5 bg-purple-500/5 p-2 rounded-xl border border-purple-500/10">
                        <Layers className="w-3.5 h-3.5" />
                        <span>{unit.unit_title}</span>
                      </h4>

                      <div className="space-y-2 pr-2">
                        {unit.lessons.map(lesson => (
                          <div
                            key={lesson.id}
                            className="p-3 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5"
                          >
                            <div>
                              <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                                {lesson.title}
                              </h5>
                              <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                                <span>{lesson.duration}</span>
                                <span>•</span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-bold">{lesson.questionsCount} سؤال</span>
                                <span>•</span>
                                <span>{lesson.hasVideo ? 'يحتوي فيديو يوتيوب' : 'بانتظار فيديو معتمد'}</span>
                              </div>
                            </div>

                            {/* Rapid Audit & Resource Buttons */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {/* Add Amendment Note */}
                              <button
                                onClick={() => onOpenCreateAmendment({
                                  courseId: selectedCourse.id,
                                  courseName: selectedCourse.title,
                                  grade: selectedCourse.grade,
                                  lessonId: lesson.id,
                                  lessonTitle: lesson.title,
                                  type: 'lesson_update'
                                })}
                                title="تدقيق وملاحظة على الدرس"
                                className="px-2 py-1 bg-white dark:bg-slate-800 hover:bg-purple-600 hover:text-white text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1"
                              >
                                <Code className="w-3 h-3" />
                                <span>ملاحظة تعديل</span>
                              </button>

                              {/* Question Correction */}
                              <button
                                onClick={() => onOpenCreateAmendment({
                                  courseId: selectedCourse.id,
                                  courseName: selectedCourse.title,
                                  grade: selectedCourse.grade,
                                  lessonId: lesson.id,
                                  lessonTitle: lesson.title,
                                  type: 'question_correction'
                                })}
                                title="تدقيق سؤال مؤتمت"
                                className="px-2 py-1 bg-white dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1"
                              >
                                <HelpCircle className="w-3 h-3" />
                                <span>تدقيق سؤال</span>
                              </button>

                              {/* Publish MoE Resource */}
                              <button
                                onClick={() => onOpenAddResource({
                                  courseId: selectedCourse.id,
                                  courseName: selectedCourse.title,
                                  lessonId: lesson.id,
                                  lessonTitle: lesson.title
                                })}
                                title="نشر مورد إثرائي معتمد"
                                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 shadow-2xs"
                              >
                                <PlusCircle className="w-3 h-3" />
                                <span>نشر مورد وزاري</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
