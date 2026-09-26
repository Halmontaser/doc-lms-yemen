import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  ExternalLink, 
  FileText, 
  Sparkles, 
  Video, 
  Layers, 
  CheckCircle2, 
  GraduationCap, 
  Search,
  Filter,
  Eye,
  Zap,
  Info
} from 'lucide-react';
import { CourseData } from '../CourseCard';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import { getSubjectMeta } from '../../lib/subjectIcons';
import { useNavigate } from 'react-router-dom';
import { 
  StageTier, 
  STAGE_TIERS, 
  filterCoursesByStageAndSpecialization, 
  detectStageFromGrades 
} from '../../utils/curriculumTaxonomy';
import { TeacherProfile } from '../../services/teacherService';

interface TeacherAssignedCoursesTableProps {
  profile: TeacherProfile;
  isEditable?: boolean;
  onStageTierChange?: (stage: StageTier) => void;
  onSelectCourseForPlan?: (course: CourseData) => void;
  onSelectCourseForQuiz?: (course: CourseData) => void;
  onSelectCourseForSession?: (course: CourseData) => void;
}

export const TeacherAssignedCoursesTable: React.FC<TeacherAssignedCoursesTableProps> = ({
  profile,
  isEditable = false,
  onStageTierChange,
  onSelectCourseForPlan,
  onSelectCourseForQuiz,
  onSelectCourseForSession
}) => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Active Stage Tier: from profile or detected from grades_taught
  const initialStage: StageTier = profile.stage_tier || detectStageFromGrades(profile.grades_taught) || 'secondary';
  const [selectedStage, setSelectedStage] = useState<StageTier>(initialStage);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const cached = getCsvCacheSync();
        if (cached && cached.length > 0) {
          setCourses(cached);
          setLoading(false);
          return;
        }
        const data = await loadCsvCache();
        setCourses(data || []);
      } catch (e) {
        console.warn('Error loading course cache in table:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleStageSelect = (stage: StageTier) => {
    setSelectedStage(stage);
    if (onStageTierChange) {
      onStageTierChange(stage);
    }
  };

  // Filter courses strictly by specialization and selected educational stage
  const assignedCourses = useMemo(() => {
    const stageFiltered = filterCoursesByStageAndSpecialization(
      courses,
      profile.specialization,
      selectedStage
    );

    if (!search.trim()) return stageFiltered;
    const q = search.toLowerCase();
    return stageFiltered.filter(c => 
      c.title?.toLowerCase().includes(q) ||
      c.subject?.toLowerCase().includes(q) ||
      c.subject_code?.toLowerCase().includes(q)
    );
  }, [courses, profile.specialization, selectedStage, search]);

  const currentStageInfo = STAGE_TIERS[selectedStage] || STAGE_TIERS.secondary;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Stage Scope Header & Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">{currentStageInfo.icon}</span>
              <h3 className="text-base font-black text-white">
                المقررات الدراسية المعتمدة والمسندة للمعلم
              </h3>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${currentStageInfo.badgeBg}`}>
                {currentStageInfo.title}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              جدول المقررات الرسمية المرتبطة بتخصص الأستاذ ({profile.specialization}) التي يمتلك صلاحية التدريس، إعداد الاختبارات، وتحضير الدروس لها.
            </p>
          </div>

          {/* Search box */}
          <div className="relative w-full md:w-64">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في المقررات المسندة..."
              className="w-full pr-9 pl-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-medium outline-none focus:border-blue-500 transition-all text-right"
            />
          </div>
        </div>

        {/* Stage Selector Pills (Editable / Switchable) */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800/80 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400 text-xs font-bold shrink-0 ml-1">
              المرحلة التعليمية:
            </span>
            {(['secondary', 'middle', 'primary', 'all'] as StageTier[]).map(stageKey => {
              const info = STAGE_TIERS[stageKey];
              const isCurrent = selectedStage === stageKey;
              return (
                <button
                  key={stageKey}
                  type="button"
                  onClick={() => handleStageSelect(stageKey)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <span>{info.icon}</span>
                  <span>{info.shortTitle}</span>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-bold text-slate-400 flex items-center gap-1">
            <span>عدد المقررات المسندة:</span>
            <span className="text-white font-black px-2 py-0.5 bg-slate-800 rounded-lg border border-slate-700">
              {assignedCourses.length} مقرر
            </span>
          </div>
        </div>
      </div>

      {/* Courses Table View (Desktop & Tablet) */}
      {loading ? (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 text-xs flex flex-col items-center gap-2">
          <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span>جاري تحميل المقررات المسندة للمعلم...</span>
        </div>
      ) : assignedCourses.length === 0 ? (
        <div className="text-center py-12 bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 text-xs space-y-2">
          <GraduationCap className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="font-bold text-slate-300">
            لا توجد مقررات مسندة في {currentStageInfo.title} لمادة ({profile.specialization}).
          </p>
          <p className="text-[11px] text-slate-500">
            يمكنك التبديل إلى مرحلة تعليمية أخرى من الأزرار أعلاه لمشاهدة مقررات تخصصك.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto bg-slate-900 border border-slate-800 rounded-2xl shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-800/80 text-slate-300 font-bold border-b border-slate-700/60">
                <tr>
                  <th className="py-3 px-4">المقرر الدراسي الرسمي</th>
                  <th className="py-3 px-3">الصف والمرحلة</th>
                  <th className="py-3 px-3">الوحدات والدروس</th>
                  <th className="py-3 px-3">الميزات التفاعلية المعتمدة</th>
                  <th className="py-3 px-4 text-center">الروابط والإجراءات المباشرة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {assignedCourses.map(course => {
                  const meta = getSubjectMeta(course.subject || course.subject_code || '', course.title || '');
                  const Icon = meta.icon;

                  return (
                    <tr key={course.id || course.subject_code} className="hover:bg-slate-800/40 transition-colors group">
                      {/* Course info */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${meta.gradient} ${meta.textColor}`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-bold text-white group-hover:text-blue-300 transition-colors">
                              {course.title}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {course.part ? `الفصل الدراسي ${course.part} • ` : 'منهج كامل • '}
                              كود: <span className="font-mono text-slate-300">{course.subject_code}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Grade & Stage */}
                      <td className="py-3.5 px-3">
                        <span className="font-bold text-blue-300 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-lg text-[11px] inline-block">
                          الصف {course.grade || '10'}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {Number(course.grade) >= 10 ? 'المرحلة الثانوية' : Number(course.grade) >= 7 ? 'المرحلة الإعدادية' : 'المرحلة الابتدائية'}
                        </div>
                      </td>

                      {/* Content stats */}
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-200">
                          {course.units_count || 6} وحدات تعليمية
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {course.lessons_count || 32} درساً وزارياً
                        </div>
                      </td>

                      {/* Interactive Features */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {course.features?.has_questions && (
                            <span className="text-[9px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 rounded-md flex items-center gap-0.5" title="بنك أتمتة وزارية">
                              📝 أتمتة
                            </span>
                          )}
                          {course.features?.has_classroom && (
                            <span className="text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded-md flex items-center gap-0.5" title="فصول تفاعلية">
                              🧪 محاكاة
                            </span>
                          )}
                          {course.features?.has_printed && (
                            <span className="text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded-md flex items-center gap-0.5" title="كتاب مطبوع رسمي">
                              📖 كتاب معتمد
                            </span>
                          )}
                          <span className="text-[9px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30 px-1.5 py-0.5 rounded-md flex items-center gap-0.5" title="متوافق مع أوفلاين">
                            ⚡ PWA
                          </span>
                        </div>
                      </td>

                      {/* Action Links */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => navigate(`/courses-v2/${course.subject_code || course.id}`)}
                            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                            title="تصفح المقرر والدروس"
                          >
                            <Eye className="w-3.5 h-3.5 text-blue-400" />
                            <span>تصفح</span>
                          </button>

                          <button
                            onClick={() => {
                              if (onSelectCourseForPlan) onSelectCourseForPlan(course);
                              else navigate(`/teacher-dashboard?tab=lesson-planner&courseSlug=${course.subject_code}`);
                            }}
                            className="px-2.5 py-1.5 bg-blue-600/15 hover:bg-blue-600 text-blue-300 hover:text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border border-blue-500/30"
                            title="تحضير درس لهذا المقرر"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>تحضير</span>
                          </button>

                          <button
                            onClick={() => {
                              if (onSelectCourseForQuiz) onSelectCourseForQuiz(course);
                              else navigate(`/teacher-dashboard?tab=quiz-studio&courseSlug=${course.subject_code}`);
                            }}
                            className="px-2.5 py-1.5 bg-purple-600/15 hover:bg-purple-600 text-purple-300 hover:text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border border-purple-500/30"
                            title="إنشاء اختبار لهذا المقرر"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>اختبار</span>
                          </button>

                          <button
                            onClick={() => {
                              if (onSelectCourseForSession) onSelectCourseForSession(course);
                              else navigate(`/teacher-dashboard?tab=classes&courseSlug=${course.subject_code}`);
                            }}
                            className="px-2.5 py-1.5 bg-emerald-600/15 hover:bg-emerald-600 text-emerald-300 hover:text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border border-emerald-500/30"
                            title="فتح حصة مباشرة"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>حصة</span>
                          </button>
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
                  key={course.id || course.subject_code}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${meta.gradient} ${meta.textColor}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-xs">{course.title}</h4>
                        <span className="text-[10px] text-blue-400 font-bold">
                          الصف {course.grade} {course.part ? `• الفصل ${course.part}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-800">
                    <button
                      onClick={() => navigate(`/courses-v2/${course.subject_code || course.id}`)}
                      className="py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-bold text-center"
                    >
                      تصفح
                    </button>
                    <button
                      onClick={() => {
                        if (onSelectCourseForPlan) onSelectCourseForPlan(course);
                        else navigate(`/teacher-dashboard?tab=lesson-planner&courseSlug=${course.subject_code}`);
                      }}
                      className="py-1.5 bg-blue-600/20 text-blue-300 rounded-lg text-[11px] font-bold text-center border border-blue-500/30"
                    >
                      تحضير
                    </button>
                    <button
                      onClick={() => {
                        if (onSelectCourseForQuiz) onSelectCourseForQuiz(course);
                        else navigate(`/teacher-dashboard?tab=quiz-studio&courseSlug=${course.subject_code}`);
                      }}
                      className="py-1.5 bg-purple-600/20 text-purple-300 rounded-lg text-[11px] font-bold text-center border border-purple-500/30"
                    >
                      اختبار
                    </button>
                    <button
                      onClick={() => {
                        if (onSelectCourseForSession) onSelectCourseForSession(course);
                        else navigate(`/teacher-dashboard?tab=classes&courseSlug=${course.subject_code}`);
                      }}
                      className="py-1.5 bg-emerald-600/20 text-emerald-300 rounded-lg text-[11px] font-bold text-center border border-emerald-500/30"
                    >
                      حصة
                    </button>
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
