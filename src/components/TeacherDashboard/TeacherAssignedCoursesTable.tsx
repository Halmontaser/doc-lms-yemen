import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  ExternalLink, 
  FileText, 
  Sparkles, 
  Video, 
  Eye, 
  GraduationCap,
  Filter
} from 'lucide-react';
import { CourseData } from '../CourseCard';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import { getSubjectMeta } from '../../lib/subjectIcons';
import { useNavigate } from 'react-router-dom';
import { 
  StageTier, 
  STAGE_TIERS, 
  filterCoursesByStageAndSpecialization, 
  getGradesForStage,
  detectStageFromGrades 
} from '../../utils/curriculumTaxonomy';
import { TeacherProfile } from '../../services/teacherService';

export interface TeacherAssignedCoursesTableProps {
  profile: TeacherProfile;
  courses?: CourseData[];
  selectedStage?: StageTier;
  selectedSpecialization?: string;
  scopeMode?: 'assigned' | 'all';
  searchQuery?: string;
  isEditable?: boolean;
  onStageTierChange?: (stage: StageTier) => void;
  onSelectCourseForPlan?: (course: CourseData) => void;
  onSelectCourseForQuiz?: (course: CourseData) => void;
  onSelectCourseForSession?: (course: CourseData) => void;
  onOpenFilterModal?: () => void;
}

export const TeacherAssignedCoursesTable: React.FC<TeacherAssignedCoursesTableProps> = ({
  profile,
  courses: externalCourses,
  selectedStage: externalSelectedStage,
  selectedSpecialization,
  scopeMode = 'assigned',
  searchQuery = '',
  onSelectCourseForPlan,
  onSelectCourseForQuiz,
  onSelectCourseForSession,
  onOpenFilterModal
}) => {
  const navigate = useNavigate();
  const [internalCourses, setInternalCourses] = useState<CourseData[]>([]);
  const [loading, setLoading] = useState(false);

  const activeStage: StageTier = externalSelectedStage || profile.stage_tier || detectStageFromGrades(profile.grades_taught) || 'secondary';
  const activeSpecialization = selectedSpecialization || profile.specialization || 'الفيزياء';

  useEffect(() => {
    if (externalCourses && externalCourses.length > 0) {
      return;
    }
    async function loadData() {
      setLoading(true);
      try {
        const cached = getCsvCacheSync();
        if (cached && cached.length > 0) {
          setInternalCourses(cached);
          setLoading(false);
          return;
        }
        const data = await loadCsvCache();
        setInternalCourses(data || []);
      } catch (e) {
        console.warn('Error loading course cache in table:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [externalCourses]);

  const coursesList = externalCourses && externalCourses.length > 0 ? externalCourses : internalCourses;
  const hasTeacherTools = Boolean(onSelectCourseForPlan || onSelectCourseForQuiz || onSelectCourseForSession);

  // Filter courses based on stage, specialization, scopeMode, and search query
  const assignedCourses = useMemo(() => {
    let result = coursesList;

    // 1. Scope filter: 'assigned' (filter by specialization) vs 'all' (all courses in stage)
    if (scopeMode === 'assigned') {
      result = filterCoursesByStageAndSpecialization(
        result,
        activeSpecialization,
        activeStage
      );
    } else {
      // All curriculum in stage
      if (activeStage !== 'all') {
        const stageGrades = getGradesForStage(activeStage);
        result = result.filter(c => c.grade != null && stageGrades.includes(String(c.grade)));
      }
    }

    // 2. Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(c => 
        c.title?.toLowerCase().includes(q) ||
        c.subject?.toLowerCase().includes(q) ||
        c.subject_code?.toLowerCase().includes(q)
      );
    }

    return result;
  }, [coursesList, activeSpecialization, activeStage, scopeMode, searchQuery]);

  const currentStageInfo = STAGE_TIERS[activeStage] || STAGE_TIERS.secondary;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Table Content */}
      {loading ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-700 dark:text-slate-300 text-xs flex flex-col items-center gap-2">
          <div className="w-7 h-7 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
          <span className="font-bold">جاري تحميل المقررات الدراسية...</span>
        </div>
      ) : assignedCourses.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-800 dark:text-slate-200 text-xs space-y-3">
          <GraduationCap className="w-8 h-8 text-slate-500 dark:text-slate-400 mx-auto" />
          <p className="font-black text-slate-900 dark:text-white text-sm">
            {scopeMode === 'assigned'
              ? `لا توجد مقررات مسندة في ${currentStageInfo.title} لمادة (${activeSpecialization}).`
              : `لا توجد مقررات في ${currentStageInfo.title}.`}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
            يمكنك النقر على زر &quot;تعديل المرحلة والتخصص&quot; لتحديث تخصصك أو استعراض مقررات المراحل التعليمية الأخرى.
          </p>
          {onOpenFilterModal && (
            <button
              type="button"
              onClick={onOpenFilterModal}
              className="mt-2 px-4 py-2.5 min-h-[40px] bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-sky-600/20 inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Filter className="w-4 h-4" />
              <span>فتح نافذة التصفية والإسناد</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200 font-black border-b border-slate-200 dark:border-slate-700/80">
                <tr>
                  <th className="py-3 px-4">المقرر الدراسي الرسمي</th>
                  <th className="py-3 px-3">الصف والمرحلة</th>
                  <th className="py-3 px-3">الوحدات والدروس</th>
                  <th className="py-3 px-3">الميزات التفاعلية المعتمدة</th>
                  <th className="py-3 px-4 text-center">{hasTeacherTools ? 'الروابط والإجراءات المباشرة' : 'تصفح المقرر'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {assignedCourses.map(course => {
                  const meta = getSubjectMeta(course.subject || course.subject_code || '', course.title || '');
                  const Icon = meta.icon;

                  return (
                    <tr key={course.id || course.subject_code} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors group">
                      {/* Course info */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${meta.gradient} ${meta.textColor}`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-black text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-300 transition-colors text-xs sm:text-sm">
                              {course.title}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 font-medium flex items-center gap-1.5">
                              <span>{course.part ? `الفصل الدراسي ${course.part} • ` : 'منهج كامل • '}</span>
                              <span className="text-sky-700 dark:text-sky-300 font-bold">{course.subject || 'منهاج رسمي معتمد'}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Grade & Stage */}
                      <td className="py-3.5 px-3">
                        <span className="font-black text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-800 px-2.5 py-1 rounded-lg text-xs inline-block">
                          الصف {course.grade || '10'}
                        </span>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                          {Number(course.grade) >= 10 ? 'المرحلة الثانوية' : Number(course.grade) >= 7 ? 'المرحلة الإعدادية' : 'المرحلة الابتدائية'}
                        </div>
                      </td>

                      {/* Content stats */}
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {course.units_count || 6} وحدات تعليمية
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                          {course.lessons_count || 32} درساً وزارياً
                        </div>
                      </td>

                      {/* Interactive Features */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {course.features?.has_questions && (
                            <span className="text-[10px] font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 border border-purple-300 dark:border-purple-700 px-2 py-0.5 rounded-md flex items-center gap-0.5" title="بنك أتمتة وزارية">
                              📝 أتمتة
                            </span>
                          )}
                          {course.features?.has_classroom && (
                            <span className="text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 px-2 py-0.5 rounded-md flex items-center gap-0.5" title="فصول تفاعلية">
                              🧪 محاكاة
                            </span>
                          )}
                          {course.features?.has_printed && (
                            <span className="text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 px-2 py-0.5 rounded-md flex items-center gap-0.5" title="كتاب مطبوع رسمي">
                              📖 كتاب معتمد
                            </span>
                          )}
                          <span className="text-[10px] font-bold bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border border-sky-300 dark:border-sky-700 px-2 py-0.5 rounded-md flex items-center gap-0.5" title="متوافق مع أوفلاين">
                            ⚡ PWA
                          </span>
                        </div>
                      </td>

                      {/* Action Links */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/courses-v2/${course.subject_code || course.id}`)}
                            className={`min-h-[38px] font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
                              hasTeacherTools
                                ? 'px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
                                : 'px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white shadow-sm shadow-sky-600/20'
                            }`}
                            title="تصفح المقرر والدروس"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>تصفح المقرر</span>
                          </button>

                          {hasTeacherTools && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  if (onSelectCourseForPlan) onSelectCourseForPlan(course);
                                  else navigate(`/teacher-dashboard?tab=lesson-planner&courseSlug=${course.subject_code}`);
                                }}
                                className="px-3 py-2 min-h-[38px] bg-violet-50 dark:bg-violet-950/60 hover:bg-violet-100 dark:hover:bg-violet-900/60 text-violet-800 dark:text-violet-200 font-black rounded-xl text-xs transition-all flex items-center gap-1 cursor-pointer border border-violet-300 dark:border-violet-700 active:scale-95"
                                title="تحضير درس لهذا المقرر"
                              >
                                <FileText className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                                <span>تحضير</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (onSelectCourseForQuiz) onSelectCourseForQuiz(course);
                                  else navigate(`/teacher-dashboard?tab=quiz-studio&courseSlug=${course.subject_code}`);
                                }}
                                className="px-3 py-2 min-h-[38px] bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-800 dark:text-sky-200 font-black rounded-xl text-xs transition-all flex items-center gap-1 cursor-pointer border border-sky-300 dark:border-sky-700 active:scale-95"
                                title="إنشاء اختبار لهذا المقرر"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                <span>اختبار</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (onSelectCourseForSession) onSelectCourseForSession(course);
                                  else navigate(`/teacher-dashboard?tab=classes&courseSlug=${course.subject_code}`);
                                }}
                                className="px-3 py-2 min-h-[38px] bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-black rounded-xl text-xs transition-all flex items-center gap-1 cursor-pointer border border-emerald-300 dark:border-emerald-700 active:scale-95"
                                title="فتح حصة مباشرة"
                              >
                                <Video className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>حصة</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {assignedCourses.map(course => {
              const meta = getSubjectMeta(course.subject || course.subject_code || '', course.title || '');
              const Icon = meta.icon;

              return (
                <div
                  key={course.id || `${course.subject_code}-${course.part || 1}`}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${meta.gradient} ${meta.textColor}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-black text-slate-900 dark:text-white text-xs sm:text-sm">{course.title}</h4>
                        <span className="text-xs text-sky-700 dark:text-sky-300 font-black">
                          الصف {course.grade} {course.part ? `• الفصل ${course.part}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    {hasTeacherTools ? (
                      <div className="grid grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/courses-v2/${course.subject_code || course.id}`)}
                          className="py-2.5 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold text-center border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer"
                        >
                          تصفح
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectCourseForPlan) onSelectCourseForPlan(course);
                            else navigate(`/teacher-dashboard?tab=lesson-planner&courseSlug=${course.subject_code}`);
                          }}
                          className="py-2.5 min-h-[40px] bg-violet-50 dark:bg-violet-950/60 hover:bg-violet-100 text-violet-800 dark:text-violet-200 rounded-xl text-xs font-black text-center border border-violet-300 dark:border-violet-700 transition-colors cursor-pointer"
                        >
                          تحضير
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectCourseForQuiz) onSelectCourseForQuiz(course);
                            else navigate(`/teacher-dashboard?tab=quiz-studio&courseSlug=${course.subject_code}`);
                          }}
                          className="py-2.5 min-h-[40px] bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 text-sky-800 dark:text-sky-200 rounded-xl text-xs font-black text-center border border-sky-300 dark:border-sky-700 transition-colors cursor-pointer"
                        >
                          اختبار
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectCourseForSession) onSelectCourseForSession(course);
                            else navigate(`/teacher-dashboard?tab=classes&courseSlug=${course.subject_code}`);
                          }}
                          className="py-2.5 min-h-[40px] bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs font-black text-center border border-emerald-300 dark:border-emerald-700 transition-colors cursor-pointer"
                        >
                          حصة
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate(`/courses-v2/${course.subject_code || course.id}`)}
                        className="w-full py-2.5 min-h-[40px] bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-sky-600/20 active:scale-95"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>تصفح المقرر والدروس</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
