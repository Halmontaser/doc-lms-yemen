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
  CheckCircle2
} from 'lucide-react';
import { CourseCard, CourseData, cleanCourseTitle } from '../CourseCard';
import { GifLoader } from '../GifLoader';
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
import { TeacherItemActionSheet } from './TeacherItemActionSheet';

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
  const [sheetCourse, setSheetCourse] = useState<CourseData | null>(null);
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
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xl">{stageInfo.icon}</span>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                مقرراتي والمناهج الدراسية
              </h2>
              {/* Badges */}
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${stageInfo.badgeBg}`}>
                {stageInfo.title}
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/20">
                {selectedSpecialization}
              </span>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                scopeMode === 'assigned'
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/20'
                  : 'bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-500/20'
              }`}>
                {scopeMode === 'assigned' ? 'مقررات تخصصي' : 'كافة المناهج'}
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {displayedCourses.length} مقرر
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
              المناهج والمقررات الرسمية لوزارة التربية والتعليم المتاحة للتحضير وإعداد الاختبارات وإطلاق الحصص.
            </p>
          </div>

          {/* Filter Modal Trigger Button */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setIsFilterModalOpen(true)}
              className="px-4 py-2.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white dark:bg-blue-600/15 dark:hover:bg-blue-600 dark:text-blue-300 dark:hover:text-white border border-blue-200 dark:border-blue-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-sm min-h-[40px]"
              title="تصفية المرحلة والتخصص الدراسي"
            >
              <Filter className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>تصفية وتحديد المرحلة ⚙️</span>
            </button>
          </div>
        </div>

        {/* Search & View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          {/* Single Unified Search */}
          <div className="relative w-full md:w-80">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو رمز المقرر أو المادة..."
              className="w-full pr-10 pl-4 py-2 min-h-[40px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-right"
            />
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700/80">
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>عرض الجدول</span>
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
          onOpenDetails={(course) => setSheetCourse(course)}
        />
      ) : (
        /* Cards Grid View */
        loading ? (
          <GifLoader size="md" label="جاري تحميل المقررات..." className="py-16" />
        ) : displayedCourses.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-600 dark:text-slate-400 text-xs space-y-3">
            <GraduationCap className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
            <p className="font-bold text-slate-900 dark:text-slate-200 text-sm">
              لا توجد مقررات تطابق خيارات التصفية الحالية.
            </p>
            <button
              onClick={() => setIsFilterModalOpen(true)}
              className="mt-3 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 inline-flex items-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <Filter className="w-4 h-4" />
              <span>تعديل التصفية والمرحلة</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-5">
            {displayedCourses.map(course => (
              <CourseCard
                key={course.id || course.subject_code}
                course={course}
                userRole="teacher"
                onSelect={() => navigate(`/courses-v2/${course.filename || course.subject_code || course.id}`)}
                onOpenDetails={(selected) => setSheetCourse(selected)}
                teacherActions={{
                  onPlan: onSelectCourseForPlan,
                  onQuiz: onSelectCourseForQuiz,
                  onSession: onSelectCourseForSession,
                }}
              />
            ))}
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

      {/* Course Details & Quick Actions Sheet */}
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
            onClick: () => navigate(`/courses-v2/${sheetCourse.filename || sheetCourse.subject_code || sheetCourse.id}`),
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
    </div>
  );
};
