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
  FileText,
  Search,
  Eye,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  AlertCircle
} from 'lucide-react';
import { SpecializationCode, AmendmentType } from '../../../types/moeSupervision';
import { StageTier, getGradesForStage } from '../../../utils/curriculumTaxonomy';
import { moeSupervisionService } from '../../../services/moeSupervisionService';
import { fetchCourseStructure, CourseStructureData } from '../../../services/courseApi';
import { getSubjectMeta } from '../../../lib/subjectIcons';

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
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCourse, setSelectedCourse] = useState<any | null>(null);

  // Real Course Structure (Units & Lessons) state
  const [courseStructure, setCourseStructure] = useState<CourseStructureData | null>(null);
  const [structureLoading, setStructureLoading] = useState(false);
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});

  // Compute available grades dynamically for this stage
  const availableGrades = ['all', ...getGradesForStage(stageTier)];

  useEffect(() => {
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
      if (list.length > 0) {
        // If current selection is still in list, keep it, otherwise pick first
        setSelectedCourse((prev: any) => {
          if (prev) {
            const match = list.find((c: any) => c.subject_code === prev.subject_code || c.id === prev.id);
            return match || list[0];
          }
          return list[0];
        });
      } else {
        setSelectedCourse(null);
        setCourseStructure(null);
      }
    } finally {
      setLoading(false);
    }
  };

  // Fetch real units and lessons structure whenever selectedCourse changes
  useEffect(() => {
    if (!selectedCourse) {
      setCourseStructure(null);
      return;
    }

    let isMounted = true;
    const fetchStructure = async () => {
      setStructureLoading(true);
      const slug = selectedCourse.subject_code || selectedCourse.id || selectedCourse.filename?.replace('.json', '');
      try {
        const structure = await fetchCourseStructure(slug);
        if (isMounted) {
          setCourseStructure(structure);
          // Default expand all units for quick supervisor review
          if (structure && structure.units) {
            const initialExpanded: Record<string, boolean> = {};
            structure.units.forEach((u, idx) => {
              initialExpanded[u.id || `u_${idx}`] = true;
            });
            setExpandedUnits(initialExpanded);
          }
        }
      } catch (err) {
        console.warn('Failed to fetch course structure for supervisor:', err);
        if (isMounted) {
          setCourseStructure(null);
        }
      } finally {
        if (isMounted) {
          setStructureLoading(false);
        }
      }
    };

    fetchStructure();
    return () => {
      isMounted = false;
    };
  }, [selectedCourse?.subject_code, selectedCourse?.id]);

  const toggleUnit = (unitId: string) => {
    setExpandedUnits(prev => ({
      ...prev,
      [unitId]: !prev[unitId]
    }));
  };

  // Filter courses by search query
  const filteredCourses = courses.filter(c => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      c.title?.toLowerCase().includes(q) ||
      c.subject?.toLowerCase().includes(q) ||
      c.subject_code?.toLowerCase().includes(q)
    );
  });

  // Fallback units if course structure is empty (e.g. offline fallback)
  const courseBase = selectedCourse?.title ? selectedCourse.title.split(' - ')[0] : 'المقرر';
  const gradeText = selectedCourse?.grade ? `الصف ${selectedCourse.grade}` : '';

  const fallbackUnits = [
    {
      id: `${selectedCourse?.subject_code || 'c'}_u1`,
      title: `الوحدة الأولى: أسس ومفاهيم ${courseBase} (${gradeText})`,
      order_index: 1,
      lessons: [
        { id: `${selectedCourse?.subject_code || 'c'}_l1`, title: `الدرس الأول: التهيئة والمدخل التعليمي لمقرر ${courseBase}`, duration: '45 دقيقة', has_html: true, has_video: true },
        { id: `${selectedCourse?.subject_code || 'c'}_l2`, title: `الدرس الثاني: الأنشطة التفاعلية ونماذج الأسئلة الوزارية`, duration: '50 دقيقة', has_html: true, has_video: true },
        { id: `${selectedCourse?.subject_code || 'c'}_l3`, title: `الدرس الثالث: التطبيقات العملية والاستقصاء التفاعلي`, duration: '40 دقيقة', has_html: true, has_video: false }
      ]
    },
    {
      id: `${selectedCourse?.subject_code || 'c'}_u2`,
      title: `الوحدة الثانية: التدريبات التقييمية ونماذج الاختبارات الوزارية`,
      order_index: 2,
      lessons: [
        { id: `${selectedCourse?.subject_code || 'c'}_l4`, title: `الدرس الرابع: المسائل التدريبية ونماذج التقييم المعتمد`, duration: '55 دقيقة', has_html: true, has_video: true },
        { id: `${selectedCourse?.subject_code || 'c'}_l5`, title: `الدرس الخامس: المراجعة الشاملة والاختبار التجميعي للوحدة`, duration: '60 دقيقة', has_html: true, has_video: true }
      ]
    }
  ];

  const activeUnits = (courseStructure?.units && courseStructure.units.length > 0)
    ? courseStructure.units
    : fallbackUnits;

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Cockpit & Filter Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>مستكشف المناهج الوزاري وقمرة التفتيش الميداني 🇾🇪</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            تصفح مقررات تخصص <strong className="text-emerald-600 dark:text-emerald-400 font-bold">({specialization.toUpperCase()})</strong> وتقديم طلبات التدقيق من سياق الدروس مباشرة
          </p>
        </div>

        {/* Grade Filters & Live Search */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Search Box */}
          <div className="relative flex-1 md:w-48">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="بحث في المقررات..."
              className="w-full pl-3 pr-8 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Grade Pills */}
          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-bold overflow-x-auto">
            {availableGrades.map(gr => (
              <button
                key={gr}
                onClick={() => setSelectedGrade(gr)}
                className={`px-2.5 py-1 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  selectedGrade === gr
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {gr === 'all' ? 'كافة الصفوف' : `الصف ${gr}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-500" />
          <span className="text-xs font-bold">جارٍ استدعاء المقررات الرسمية المعتمدة...</span>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-400 space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
          <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">لا توجد مقررات مطابقة لمعايير البحث في هذا الصف</h3>
          <p className="text-xs">جرب اختيار صف دراسي آخر أو مسح كلمة البحث.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Assigned Courses List (4 Cols) */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                مقررات الموجه المعتمدة ({filteredCourses.length}):
              </span>
              <span className="text-[10px] text-slate-400">انقر لاختيار المقرر</span>
            </div>

            <div className="space-y-2 max-h-[720px] overflow-y-auto pr-1">
              {filteredCourses.map(course => {
                const isSelected = (selectedCourse?.subject_code && selectedCourse.subject_code === course.subject_code) || selectedCourse?.id === course.id;
                const meta = getSubjectMeta(course.subject || course.title);
                const IconComponent = meta.icon;

                return (
                  <div
                    key={course.id || course.subject_code}
                    onClick={() => setSelectedCourse(course)}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 shadow-sm ring-1 ring-emerald-500/30'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.2 rounded-full border border-emerald-500/20">
                              الصف {course.grade}
                            </span>
                            {course.part && (
                              <span className="text-[10px] text-slate-500 font-medium">
                                الجزء {course.part}
                              </span>
                            )}
                          </div>
                          <h4 className="text-xs font-black text-slate-900 dark:text-white mt-1 leading-snug">
                            {course.title}
                          </h4>
                        </div>
                      </div>
                      <ChevronLeft className={`w-4 h-4 text-slate-400 transition-transform shrink-0 mt-1 ${isSelected ? '-rotate-90 text-emerald-600 dark:text-emerald-400' : ''}`} />
                    </div>

                    <div className="flex items-center gap-2.5 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-[10px] text-slate-500 font-medium">
                      <span>{course.units_count || (course.units?.length || '—')} وحدات</span>
                      <span>•</span>
                      <span>{course.lessons_count || '—'} درساً</span>
                      <span>•</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">معتمد وزارياً 🇾🇪</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: In-Context Curriculum Cockpit (8 Cols) */}
          <div className="lg:col-span-8 space-y-4">
            {selectedCourse && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4">
                {/* Course Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                        <GraduationCap className="w-3.5 h-3.5" />
                        <span>قمرة التفتيش والتدقيق المنهجي المباشر</span>
                      </span>
                      <span className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                        كود: {selectedCourse.subject_code || selectedCourse.id}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1">
                      {selectedCourse.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={`/courses-v2/${selectedCourse.subject_code || selectedCourse.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>معاينة المقرر كطالب</span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </a>
                  </div>
                </div>

                {/* Units & Lessons Breakdown */}
                {structureLoading ? (
                  <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
                    <span className="text-xs font-bold">جارٍ استخراج وحدات ودروس المقرر الرسمية...</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400 px-1">
                      <span>هيكل الوحدات والدروس المتاحة للتدقيق:</span>
                      <span>({activeUnits.length}) وحدات تعليمية</span>
                    </div>

                    <div className="space-y-3">
                      {activeUnits.map((unit: any, uIdx: number) => {
                        const unitId = unit.id || `unit_${uIdx}`;
                        const isExpanded = expandedUnits[unitId] ?? true;
                        const lessons = unit.lessons || [];

                        return (
                          <div 
                            key={unitId} 
                            className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50/50 dark:bg-slate-950/40"
                          >
                            {/* Unit Accordion Bar */}
                            <button
                              type="button"
                              onClick={() => toggleUnit(unitId)}
                              className="w-full p-3 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-850 flex items-center justify-between gap-3 text-right transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800/80"
                            >
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold text-xs">
                                  {unit.order_index || uIdx + 1}
                                </div>
                                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                                  {unit.title}
                                </h4>
                              </div>

                              <div className="flex items-center gap-2 text-slate-400">
                                <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full text-slate-600 dark:text-slate-300">
                                  {lessons.length} دروس
                                </span>
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </div>
                            </button>

                            {/* Lessons List in this Unit */}
                            {isExpanded && (
                              <div className="p-2 sm:p-3 space-y-2">
                                {lessons.length === 0 ? (
                                  <div className="p-4 text-center text-xs text-slate-400">
                                    لا توجد دروس مدخلة حالياً في هذه الوحدة.
                                  </div>
                                ) : (
                                  lessons.map((lesson: any, lIdx: number) => {
                                    const lessonSlug = lesson.id || `${selectedCourse.subject_code}_l${lIdx + 1}`;
                                    const lessonTitle = lesson.title || `الدرس ${lIdx + 1}`;

                                    return (
                                      <div
                                        key={lessonSlug}
                                        className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:border-emerald-300 dark:hover:border-slate-700 transition-all shadow-2xs"
                                      >
                                        <div>
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded-md">
                                              #{lesson.order_index || lIdx + 1}
                                            </span>
                                            <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                                              {lessonTitle}
                                            </h5>
                                          </div>

                                          <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-500">
                                            <span>{lesson.duration || '45 دقيقة'}</span>
                                            <span>•</span>
                                            <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                              {lesson.has_html ? 'محتوى تفاعلي HTML' : 'محتوى معتمد'}
                                            </span>
                                            {lesson.has_video && (
                                              <>
                                                <span>•</span>
                                                <span className="text-sky-600 dark:text-sky-400">فيديو تعليمي</span>
                                              </>
                                            )}
                                          </div>
                                        </div>

                                        {/* In-Context Rapid Supervision Buttons */}
                                        <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                                          {/* In-Context Request Amendment */}
                                          <button
                                            type="button"
                                            onClick={() => onOpenCreateAmendment({
                                              courseId: selectedCourse.id || selectedCourse.subject_code,
                                              courseName: selectedCourse.title,
                                              grade: String(selectedCourse.grade || '10'),
                                              lessonId: lessonSlug,
                                              lessonTitle: lessonTitle,
                                              type: 'lesson_update'
                                            })}
                                            title="إبداء ملاحظة تدقيق وتعديل منهجي على هذا الدرس مباشرة"
                                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-black transition-all flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs"
                                          >
                                            <Code className="w-3 h-3" />
                                            <span>طلب تدقيق منهجي</span>
                                          </button>

                                          {/* In-Context Add Certified MoE Resource */}
                                          <button
                                            type="button"
                                            onClick={() => onOpenAddResource({
                                              courseId: selectedCourse.id || selectedCourse.subject_code,
                                              courseName: selectedCourse.title,
                                              lessonId: lessonSlug,
                                              lessonTitle: lessonTitle
                                            })}
                                            title="اعتماد مورد إثرائي أو سؤال رسمي لهذا الدرس"
                                            className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-700 dark:text-amber-300 hover:text-slate-950 border border-amber-500/30 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                                          >
                                            <PlusCircle className="w-3 h-3" />
                                            <span>اعتماد مورد</span>
                                          </button>

                                          {/* Live Lesson Preview */}
                                          <a
                                            href={`/courses-v2/${selectedCourse.subject_code || selectedCourse.id}?lessonId=${lessonSlug}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            title="معاينة الدرس التفاعلي كما يظهر للطالب"
                                            className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-all"
                                          >
                                            <Eye className="w-3.5 h-3.5" />
                                          </a>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
