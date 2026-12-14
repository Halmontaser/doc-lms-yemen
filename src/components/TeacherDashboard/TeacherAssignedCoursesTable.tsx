import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  FileText, 
  Sparkles, 
  Video, 
  Eye, 
  GraduationCap,
  Filter,
  MoreVertical
} from 'lucide-react';
import { CourseData, cleanCourseTitle } from '../CourseCard';
import { TeacherItemActionSheet } from './TeacherItemActionSheet';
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
  onOpenDetails?: (course: CourseData) => void;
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
  onOpenFilterModal,
  onOpenDetails
}) => {
  const navigate = useNavigate();
  const [internalCourses, setInternalCourses] = useState<CourseData[]>([]);
  const [loading, setLoading] = useState(false);
  const [sheetCourse, setSheetCourse] = useState<CourseData | null>(null);

  const openCourseDetails = (course: CourseData) => {
    if (onOpenDetails) {
      onOpenDetails(course);
    } else {
      setSheetCourse(course);
    }
  };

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
                              أتمتة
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
                            PWA
                          </span>
                        </div>
                      </td>

                      {/* Action Links */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <div className="flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => navigate(`/courses-v2/${course.subject_code || course.id}`)}
                              className="w-9 h-9 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white rounded-xl flex items-center justify-center transition-colors cursor-pointer border border-sky-200 dark:border-sky-800"
                              title="تصفح المقرر"
                              aria-label="تصفح المقرر"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {hasTeacherTools && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onSelectCourseForPlan) onSelectCourseForPlan(course);
                                    else navigate(`/teacher-dashboard?tab=lesson-planner&courseSlug=${course.subject_code}`);
                                  }}
                                  className="w-9 h-9 bg-violet-50 dark:bg-violet-950/60 hover:bg-violet-600 text-violet-700 dark:text-violet-300 hover:text-white rounded-xl flex items-center justify-center transition-colors cursor-pointer border border-violet-200 dark:border-violet-800"
                                  title="تحضير درس"
                                  aria-label="تحضير درس"
                                >
                                  <FileText className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onSelectCourseForQuiz) onSelectCourseForQuiz(course);
                                    else navigate(`/teacher-dashboard?tab=quiz-studio&courseSlug=${course.subject_code}`);
                                  }}
                                  className="w-9 h-9 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-600 text-amber-700 dark:text-amber-300 hover:text-white rounded-xl flex items-center justify-center transition-colors cursor-pointer border border-amber-200 dark:border-amber-800"
                                  title="إنشاء اختبار"
                                  aria-label="إنشاء اختبار"
                                >
                                  <Sparkles className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onSelectCourseForSession) onSelectCourseForSession(course);
                                    else navigate(`/teacher-dashboard?tab=classes&courseSlug=${course.subject_code}`);
                                  }}
                                  className="w-9 h-9 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 hover:text-white rounded-xl flex items-center justify-center transition-colors cursor-pointer border border-emerald-200 dark:border-emerald-800"
                                  title="بدء حصة"
                                  aria-label="بدء حصة"
                                >
                                  <Video className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openCourseDetails(course)}
                            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                            title="خيارات المقرر"
                            aria-label="خيارات المقرر"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View (Crisp 2-line chip + Action Sheet) */}
          <div className="grid grid-cols-1 gap-2.5 md:hidden">
            {assignedCourses.map(course => {
              const meta = getSubjectMeta(course.subject || course.subject_code || '', course.title || '');
              const Icon = meta.icon;
              const displayTitle = cleanCourseTitle(course.title, meta.name, course.subject_code);

              return (
                <div
                  key={course.id || `${course.subject_code}-${course.part || 1}`}
                  onClick={() => openCourseDetails(course)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openCourseDetails(course);
                    }
                  }}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 rounded-2xl px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99] transition-all"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${meta.gradient} ${meta.textColor}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-black text-slate-900 dark:text-white text-xs sm:text-sm truncate leading-snug">
                        {displayTitle}
                      </h4>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        <span className="text-sky-700 dark:text-sky-300">الصف {course.grade || '10'}</span>
                        <span>•</span>
                        <span>{course.subject || meta.name}</span>
                        <span>•</span>
                        <span>{course.part ? `الفصل ${course.part}` : 'منهج كامل'}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openCourseDetails(course);
                    }}
                    aria-label="خيارات المقرر"
                    title="خيارات المقرر"
                    className="min-h-[44px] min-w-[44px] -ml-1 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Standalone TeacherItemActionSheet fallback when parent does not provide onOpenDetails */}
      {!onOpenDetails && (
        <TeacherItemActionSheet
          isOpen={Boolean(sheetCourse)}
          onClose={() => setSheetCourse(null)}
          title={sheetCourse ? cleanCourseTitle(sheetCourse.title, getSubjectMeta(sheetCourse.subject || '', sheetCourse.title).name, sheetCourse.subject_code) : ''}
          subtitle={sheetCourse?.subject || 'المناهج اليمنية المعتمدة'}
          badges={sheetCourse ? [
            { label: `الصف ${sheetCourse.grade || '10'}`, tone: 'sky' },
            { label: sheetCourse.part ? `الفصل ${sheetCourse.part}` : 'منهج كامل', tone: 'emerald' },
          ] : []}
          metadata={sheetCourse ? [
            { label: 'الوحدات', value: `${sheetCourse.units_count || 6} وحدات` },
            { label: 'الدروس', value: `${sheetCourse.lessons_count || 32} درساً` },
          ] : []}
          actions={sheetCourse ? [
            {
              id: 'browse',
              label: 'تصفح المقرر',
              icon: <BookOpen className="w-4 h-4" />,
              variant: 'primary',
              onClick: () => navigate(`/courses-v2/${sheetCourse.subject_code || sheetCourse.id}`),
            },
            {
              id: 'plan',
              label: 'تحضير درس',
              icon: <FileText className="w-4 h-4 text-violet-600 dark:text-violet-400" />,
              variant: 'secondary',
              onClick: () => {
                if (onSelectCourseForPlan) onSelectCourseForPlan(sheetCourse);
                else navigate(`/teacher-dashboard?tab=lesson-planner&courseSlug=${sheetCourse.subject_code}`);
              },
            },
            {
              id: 'quiz',
              label: 'إنشاء اختبار',
              icon: <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
              variant: 'secondary',
              onClick: () => {
                if (onSelectCourseForQuiz) onSelectCourseForQuiz(sheetCourse);
                else navigate(`/teacher-dashboard?tab=quiz-studio&courseSlug=${sheetCourse.subject_code}`);
              },
            },
            {
              id: 'session',
              label: 'بدء حصة',
              icon: <Video className="w-4 h-4" />,
              variant: 'emerald',
              onClick: () => {
                if (onSelectCourseForSession) onSelectCourseForSession(sheetCourse);
                else navigate(`/teacher-dashboard?tab=classes&courseSlug=${sheetCourse.subject_code}`);
              },
            },
          ] : []}
        />
      )}
    </div>
  );
};
