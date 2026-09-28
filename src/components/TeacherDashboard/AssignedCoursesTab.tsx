import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  Search, 
  Sparkles, 
  Eye, 
  FileText, 
  Video, 
  GraduationCap, 
  Settings, 
  LayoutGrid, 
  Table as TableIcon,
  Filter,
  CheckCircle2,
  Layers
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
import { TeacherAssignedCoursesTable } from './TeacherAssignedCoursesTable';
import { CourseFilterModal } from './CourseFilterModal';

interface AssignedCoursesTabProps {
  profile: TeacherProfile;
  onSelectCourseForPlan?: (course: CourseData) => void;
  onSelectCourseForQuiz?: (course: CourseData) => void;
  onSelectCourseForSession?: (course: CourseData) => void;
  onNavigateToProfileSettings?: () => void;
}

export const AssignedCoursesTab: React.FC<AssignedCoursesTabProps> = ({
  profile,
  onSelectCourseForPlan,
  onSelectCourseForQuiz,
  onSelectCourseForSession,
  onNavigateToProfileSettings
}) => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Filter Modal State
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const initialStage: StageTier = profile.stage_tier || detectStageFromGrades(profile.grades_taught) || 'secondary';
  const [selectedStage, setSelectedStage] = useState<StageTier>(initialStage);
  const [selectedSpecialization, setSelectedSpecialization] = useState<string>(profile.specialization || 'الفيزياء');
  const [scopeMode, setScopeMode] = useState<'assigned' | 'all'>('assigned');

  const stageInfo = STAGE_TIERS[selectedStage] || STAGE_TIERS.secondary;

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
        console.warn('Error loading course cache in AssignedCoursesTab:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Filtered courses for Cards View
  const displayedCourses = useMemo(() => {
    let result = courses;

    if (scopeMode === 'assigned') {
      result = filterCoursesByStageAndSpecialization(
        result,
        selectedSpecialization,
        selectedStage
      );
    } else {
      if (selectedStage !== 'all') {
        const stageGrades = getGradesForStage(selectedStage);
        result = result.filter(c => c.grade != null && stageGrades.includes(String(c.grade)));
      }
    }

    if (!search.trim()) return result;
    const q = search.toLowerCase();
    return result.filter(c => 
      c.title?.toLowerCase().includes(q) ||
      c.subject?.toLowerCase().includes(q) ||
      c.subject_code?.toLowerCase().includes(q)
    );
  }, [courses, selectedSpecialization, selectedStage, scopeMode, search]);

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Banner & Unified Filter Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xl">{stageInfo.icon}</span>
              <h2 className="text-lg font-black text-white">
                مقرراتي والمناهج الدراسية 🎯
              </h2>
              {/* Badges */}
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${stageInfo.badgeBg}`}>
                {stageInfo.title}
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                {selectedSpecialization}
              </span>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                scopeMode === 'assigned'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : 'bg-purple-500/10 text-purple-400 border-purple-500/20'
              }`}>
                {scopeMode === 'assigned' ? 'مقررات تخصصي' : 'كافة المناهج'}
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {displayedCourses.length} مقرر
              </span>
            </div>
            <p className="text-xs text-slate-400">
              المناهج والمقررات الرسمية لوزارة التربية والتعليم المتاحة للتحضير وإعداد الاختبارات وإطلاق الحصص.
            </p>
          </div>

          {/* Filter Modal Trigger Button */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setIsFilterModalOpen(true)}
              className="px-4 py-2.5 bg-blue-600/15 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-sm"
              title="تصفية المرحلة والتخصص الدراسي"
            >
              <Filter className="w-4 h-4 text-blue-400" />
              <span>تصفية وتحديد المرحلة ⚙️</span>
            </button>
          </div>
        </div>

        {/* Search & View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
          {/* Single Unified Search */}
          <div className="relative w-full md:w-80">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو رمز المقرر أو المادة..."
              className="w-full pr-10 pl-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-right"
            />
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700/80">
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>عرض الجدول</span>
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>عرض البطاقات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'table' ? (
        <TeacherAssignedCoursesTable
          profile={profile}
          courses={courses}
          selectedStage={selectedStage}
          selectedSpecialization={selectedSpecialization}
          scopeMode={scopeMode}
          searchQuery={search}
          onSelectCourseForPlan={onSelectCourseForPlan}
          onSelectCourseForQuiz={onSelectCourseForQuiz}
          onSelectCourseForSession={onSelectCourseForSession}
          onOpenFilterModal={() => setIsFilterModalOpen(true)}
        />
      ) : (
        /* Cards Grid View */
        loading ? (
          <div className="text-center py-20 text-slate-400 text-xs flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <span>جاري تحميل المقررات...</span>
          </div>
        ) : displayedCourses.length === 0 ? (
          <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-3xl text-slate-400 text-xs space-y-3">
            <GraduationCap className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="font-bold text-slate-300 text-sm">
              لا توجد مقررات تطابق خيارات التصفية الحالية.
            </p>
            <button
              onClick={() => setIsFilterModalOpen(true)}
              className="mt-3 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>تعديل التصفية والمرحلة</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedCourses.map(course => {
              const meta = getSubjectMeta(course.subject_code || course.subject);
              const courseSlug = course.filename || course.subject_code || course.id;
              return (
                <div
                  key={course.id || course.subject_code}
                  className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${stageInfo.badgeBg}`}>
                        الصف {course.grade || 'العام'}
                      </span>
                      {course.part && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                          {course.part === 1 ? 'الجزء الأول' : 'الجزء الثاني'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center shrink-0 border border-slate-700 group-hover:border-blue-500/40 transition-colors">
                        <BookOpen className="w-5 h-5 text-blue-400" />
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-sm group-hover:text-blue-400 transition-colors line-clamp-1">
                          {course.title || course.subject}
                        </h4>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          رمز المنهج: <code className="text-slate-300 font-mono">{course.subject_code}</code>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center gap-2">
                    <button
                      onClick={() => navigate(`/courses-v2/${courseSlug}`)}
                      className="flex-1 py-1.5 bg-blue-600/10 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/20 hover:border-blue-600 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>تصفح</span>
                    </button>
                    {onSelectCourseForPlan && (
                      <button
                        onClick={() => onSelectCourseForPlan(course)}
                        className="p-1.5 bg-slate-800 hover:bg-emerald-600 text-slate-300 hover:text-white border border-slate-700 hover:border-emerald-600 rounded-xl transition-all cursor-pointer"
                        title="تحضير درس لهذا المقرر"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onSelectCourseForQuiz && (
                      <button
                        onClick={() => onSelectCourseForQuiz(course)}
                        className="p-1.5 bg-slate-800 hover:bg-amber-600 text-slate-300 hover:text-white border border-slate-700 hover:border-amber-600 rounded-xl transition-all cursor-pointer"
                        title="إنشاء اختبار مؤتمت لهذا المقرر"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onSelectCourseForSession && (
                      <button
                        onClick={() => onSelectCourseForSession(course)}
                        className="p-1.5 bg-slate-800 hover:bg-purple-600 text-slate-300 hover:text-white border border-slate-700 hover:border-purple-600 rounded-xl transition-all cursor-pointer"
                        title="بدء حصة تفاعلية لهذا المقرر"
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Global Course Filter Modal */}
      <CourseFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        selectedStage={selectedStage}
        onSelectStage={setSelectedStage}
        selectedSpecialization={selectedSpecialization}
        onSelectSpecialization={setSelectedSpecialization}
        scopeMode={scopeMode}
        onSelectScopeMode={setScopeMode}
      />
    </div>
  );
};
