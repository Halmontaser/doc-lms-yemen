import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  Search, 
  Sparkles, 
  Eye, 
  FileText, 
  Video, 
  GraduationCap,
  RotateCcw,
  CheckCircle2,
  Filter
} from 'lucide-react';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import { CourseData } from '../CourseCard';
import { getSubjectMeta } from '../../lib/subjectIcons';
import { useNavigate } from 'react-router-dom';
import { 
  isCourseMatchingSpecialization, 
  getSpecializationCategories,
  StageTier,
  STAGE_TIERS,
  getGradesForStage,
  detectStageFromGrades
} from '../../utils/curriculumTaxonomy';

interface CoursesCurriculumTabProps {
  specialization: string;
  gradesTaught: string[];
  onSelectCourseForPlan?: (course: CourseData) => void;
  onSelectCourseForQuiz?: (course: CourseData) => void;
  onSelectCourseForSession?: (course: CourseData) => void;
}

export const CoursesCurriculumTab: React.FC<CoursesCurriculumTabProps> = ({
  specialization,
  gradesTaught,
  onSelectCourseForPlan,
  onSelectCourseForQuiz,
  onSelectCourseForSession
}) => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  
  // Stage tier: 'secondary' (10-12), 'middle' (7-9), 'primary' (1-6), or 'all'
  const initialStage: StageTier = detectStageFromGrades(gradesTaught);
  const [selectedStage, setSelectedStage] = useState<StageTier>(initialStage);

  // Filter mode: 'specialization' (default - show only courses for teacher's subject) vs 'all' (all curriculum)
  const [filterMode, setFilterMode] = useState<'specialization' | 'all'>('specialization');
  const [activeCategory, setActiveCategory] = useState<string>('all');

  useEffect(() => {
    async function fetchCurriculum() {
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
        console.warn('Error loading curriculum cache:', e);
      } finally {
        setLoading(false);
      }
    }
    fetchCurriculum();
  }, []);

  // Sub-categories if teacher has compound specialization (e.g. الفيزياء والرياضيات)
  const subCategories = useMemo(() => {
    return getSpecializationCategories(specialization);
  }, [specialization]);

  // Count total courses that match teacher specialization
  const specializationTotalCount = useMemo(() => {
    return courses.filter(c => {
      if (c.parent_subject_code && c.parent_subject_code !== c.subject_code && !c.is_master) {
        return false;
      }
      return isCourseMatchingSpecialization(c, specialization);
    }).length;
  }, [courses, specialization]);

  // Dynamic grade options based on stage tier
  const availableGrades = useMemo(() => {
    if (selectedStage === 'secondary') return ['all', '12', '11', '10'];
    if (selectedStage === 'middle') return ['all', '9', '8', '7'];
    if (selectedStage === 'primary') return ['all', '6', '5', '4', '3', '2', '1'];
    return ['all', '12', '11', '10', '9', '8', '7'];
  }, [selectedStage]);

  // Filtered courses based on specialization mode, stage tier, category, grade, and search
  const filteredCourses = useMemo(() => {
    return courses.filter(c => {
      // 1. Only master / primary courses
      if (c.parent_subject_code && c.parent_subject_code !== c.subject_code && !c.is_master) {
        return false;
      }

      // 2. Specialization filter (if active)
      if (filterMode === 'specialization') {
        const matches = isCourseMatchingSpecialization(c, specialization, activeCategory);
        if (!matches) return false;
      }

      // 3. Stage Tier filter (if not 'all')
      if (selectedStage !== 'all') {
        const stageGrades = getGradesForStage(selectedStage);
        if (c.grade != null && !stageGrades.includes(String(c.grade))) {
          return false;
        }
      }

      // 4. Filter by grade
      if (selectedGrade !== 'all' && String(c.grade) !== selectedGrade) {
        return false;
      }

      // 5. Filter by search query
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = c.title?.toLowerCase().includes(q);
        const matchSubject = c.subject?.toLowerCase().includes(q);
        const matchCode = c.subject_code?.toLowerCase().includes(q);
        if (!matchName && !matchSubject && !matchCode) return false;
      }

      return true;
    });
  }, [courses, filterMode, specialization, selectedStage, activeCategory, selectedGrade, search]);

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header and Filter Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-black text-white">
                المناهج والمقررات الدراسية الرسمية 🇾🇪
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              استكشف الكتب المدرسية، معامل المحاكاة، ونماذج الأتمتة الوزارية، واربطها بتحاضير دروسك واختباراتك.
            </p>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن مادة أو درس..."
              className="w-full pr-10 pl-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-right"
            />
          </div>
        </div>

        {/* Specialization Filter & Mode Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Specialization Only Pill (Default) */}
            <button
              onClick={() => {
                setFilterMode('specialization');
                setActiveCategory('all');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-sm ${
                filterMode === 'specialization'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-blue-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>مقررات تخصصك فقط ({specialization || 'تخصص المعلم'})</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                filterMode === 'specialization' ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-300'
              }`}>
                {specializationTotalCount}
              </span>
            </button>

            {/* All Courses Toggle */}
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>جميع المناهج والمقررات</span>
            </button>
          </div>

          {/* Sub-categories for compound specializations (e.g. Physics vs Math) */}
          {filterMode === 'specialization' && subCategories.length > 1 && (
            <div className="flex items-center gap-1.5 text-xs flex-wrap bg-slate-800/60 p-1 rounded-xl border border-slate-700/60">
              <span className="text-slate-400 text-[11px] font-bold px-1.5">التصنيف:</span>
              <button
                onClick={() => setActiveCategory('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  activeCategory === 'all' 
                    ? 'bg-blue-600 text-white shadow-sm' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
              >
                الكل
              </button>
              {subCategories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    activeCategory === cat.id 
                      ? 'bg-blue-600 text-white shadow-sm' 
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Stage Tier Selector (Secondary 10-12, Middle 7-9, Primary 1-6) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs pt-2 border-t border-slate-800/80">
          <span className="text-slate-400 text-xs font-bold shrink-0">المرحلة:</span>
          {(['secondary', 'middle', 'primary', 'all'] as StageTier[]).map(stageKey => {
            const info = STAGE_TIERS[stageKey];
            const isCurrent = selectedStage === stageKey;
            return (
              <button
                key={stageKey}
                type="button"
                onClick={() => {
                  setSelectedStage(stageKey);
                  setSelectedGrade('all');
                }}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  isCurrent
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                    : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
              >
                <span>{info.icon}</span>
                <span>{info.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Grade Filters (derived from active stage) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="text-slate-400 text-xs font-bold shrink-0">الصف:</span>
          {availableGrades.map(grade => {
            const isTeacherGrade = gradesTaught && gradesTaught.includes(grade);
            return (
              <button
                key={grade}
                onClick={() => setSelectedGrade(grade)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  selectedGrade === grade
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/30'
                    : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
              >
                <span>{grade === 'all' ? 'جميع صفوف المرحلة' : `الصف ${grade}`}</span>
                {isTeacherGrade && grade !== 'all' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 ring-2 ring-emerald-400/20" title="من صفوفك المعتمدة" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Courses Grid */}
      {loading ? (
        <div className="text-center py-20 text-slate-400 text-xs flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span>جاري تحميل المناهج والمقررات الوزارية...</span>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 text-xs space-y-3">
          <GraduationCap className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="font-bold text-slate-300 text-sm">
            {filterMode === 'specialization'
              ? `لم يتم العثور على مقررات مطابقة لتخصصك (${specialization}) بالخيارات المحددة.`
              : 'لم يتم العثور على مقررات مطابقة لخيارات البحث.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            {filterMode === 'specialization' && (
              <button
                onClick={() => {
                  setFilterMode('all');
                  setSelectedGrade('all');
                  setSearch('');
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                عرض جميع المناهج والمقررات
              </button>
            )}
            {(selectedGrade !== 'all' || search.trim() || activeCategory !== 'all') && (
              <button
                onClick={() => {
                  setSelectedGrade('all');
                  setActiveCategory('all');
                  setSearch('');
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة ضبط الفلاتر
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCourses.map(course => {
            const meta = getSubjectMeta(course.subject || course.subject_code || '', course.title || '');
            const Icon = meta.icon;

            return (
              <div
                key={course.id || course.subject_code}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-sm transition-all hover:shadow-lg flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${meta.gradient} ${meta.textColor}`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-black uppercase tracking-wider text-blue-400">
                            الصف {course.grade || '10'} {course.part ? `• الجزء ${course.part}` : ''}
                          </span>
                          {course.is_master && (
                            <span className="text-[9px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-1.5 py-0.2 rounded-full font-bold">
                              منهج شامل
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-white text-sm group-hover:text-blue-300 transition-colors mt-0.5">
                          {course.title}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-2 mt-1 mb-4">
                    المنهج الدراسي المعتمد من وزارة التربية والتعليم للجمهورية اليمنية، معزز بالتجارب والأنشطة.
                  </p>
                </div>

                <div className="space-y-2 border-t border-slate-800/80 pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => navigate(`/courses-v2/${course.subject_code || course.id}`)}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-blue-400" />
                      تصفح المنهج
                    </button>

                    <button
                      onClick={() => onSelectCourseForPlan && onSelectCourseForPlan(course)}
                      className="px-3 py-2 bg-blue-600/10 hover:bg-blue-600 text-blue-300 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border border-blue-500/20"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      تحضير درس
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onSelectCourseForQuiz && onSelectCourseForQuiz(course)}
                      className="px-3 py-1.5 bg-purple-600/10 hover:bg-purple-600 text-purple-300 hover:text-white rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border border-purple-500/20"
                    >
                      <Sparkles className="w-3 h-3" />
                      إنشاء اختبار
                    </button>

                    <button
                      onClick={() => onSelectCourseForSession && onSelectCourseForSession(course)}
                      className="px-3 py-1.5 bg-emerald-600/10 hover:bg-emerald-600 text-emerald-300 hover:text-white rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border border-emerald-500/20"
                    >
                      <Video className="w-3 h-3" />
                      جلسة مباشرة
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
