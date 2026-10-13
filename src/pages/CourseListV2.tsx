import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate, Routes, Route, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Search, X, Loader2, RotateCcw, Download, Filter, ChevronDown, Check, Sparkles, Gift, ArrowRight, Gem, CalendarDays, Archive } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CourseCard, type CourseData } from '../components/CourseCard';
import { CourseViewerV2 } from '../components/CourseViewerV2';
import { FilterBar } from '../components/FilterBar';
import { getSubjectMeta, subjectCategories } from '../lib/subjectIcons';
import { loadCsvCache, getCsvCacheSync } from '../data/courses-cache';
import { useAppContext } from '../context/AppContext';
import { cacheRelatedGradeAssets } from '../services/gradeCacheManager';
import { GuestBanner } from '../components/GuestBanner';

let cachedCourses: CourseData[] | null = null;
let cachedTenantId: string | null = null;

// Persist filter state across navigations
let cachedSearch = '';
let cachedSelectedTerm = '1';
let cachedSelectedStage = 'all';
let cachedSelectedGrade = '10';
let cachedSelectedSubject = 'all';

/**
 * Filter rule for terms:
 * If a course has term/part = 3 or 0 (or undefined/null full curriculum),
 * it must be listed in BOTH Term 1 and Term 2, without considering subject_code endings like p1.
 */
export function isCourseInTerm(course: CourseData, term: string): boolean {
  if (term === 'all') return true;
  if (course.is_master) return true;

  const targetTerm = parseInt(term, 10);
  const part = course.part;

  // If term is 0, 3, or untruncated/full curriculum, show in both Term 1 and Term 2
  if (part === 0 || part === 3 || part === null || part === undefined) {
    return true;
  }

  return part === targetTerm;
}

/**
 * Filter rule for child courses:
 * Child courses should ONLY be rendered under their parent course (e.g. in CourseViewerV2),
 * and NOT as standalone top-level cards in the main course list.
 */
export function isChildCourse(course: CourseData): boolean {
  if (course.is_master) return false;
  if (!course.parent_subject_code) return false;
  const parent = course.parent_subject_code.trim().toLowerCase();
  const selfCode = (course.subject_code || '').trim().toLowerCase();
  const selfFilename = (course.filename || '').replace(/_final\.json$/i, '').trim().toLowerCase();
  return parent !== '' && parent !== selfCode && parent !== selfFilename;
}

/**
 * Filter rule for academic years:
 * Once courses carry `academic_year`, only the selected year's version is shown.
 * Before the versioning migration is applied NO course has the field, so the
 * filter is a no-op and the list behaves exactly as before.
 * Missing years on individual rows are always kept (fail-open, never blank the list).
 */
export function isCourseInAcademicYear(course: CourseData, academicYear: number): boolean {
  const courseYear = (course as any).academic_year;
  if (courseYear === undefined || courseYear === null) return true;
  return Number(courseYear) === Number(academicYear);
}

export const CourseListV2: React.FC = () => {
  const { activeTenant, memberships, user, profile, enrollments } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  
  const userRole = useMemo(() => {
    const isDefaultAdmin = ['lms_yemen@outlook.com', 'halmontaser1@gmail.com'].includes(user?.email || '');
    if (isDefaultAdmin || profile?.role === 'super_admin' || memberships.some(m => m.role === 'super_admin')) return 'super_admin';
    if (profile?.role === 'parent' || (user?.user_metadata?.role as string | undefined) === 'parent' || memberships.some(m => m.role === 'parent')) return 'parent';
    if (!activeTenant) return profile?.role || 'student';
    const m = memberships.find(m => m.tenant_id === activeTenant.id);
    return m?.role || profile?.role || 'student';
  }, [memberships, activeTenant, profile, user]);

  const initialParamsProcessed = useRef(false);

  // Initialize with cached courses if available to prevent any initial flicker
  const [courses, setCourses] = useState<CourseData[]>(() => {
    return (cachedTenantId === activeTenant?.id && cachedCourses) ? cachedCourses : [];
  });
  const [loading, setLoading] = useState(() => {
    return !(cachedTenantId === activeTenant?.id && cachedCourses);
  });
  
  // Filtering state from global AppContext
  const {
    activeTerm: selectedTerm,
    setActiveTerm: setSelectedTerm,
    selectedGrade,
    setSelectedGrade,
    selectedStage,
    setSelectedStage,
    selectedSubject,
    setSelectedSubject,
    activeAcademicYear,
    setActiveAcademicYear,
    availableYears,
    backendActiveYear,
    isArchiveView
  } = useAppContext();

  const yearsForSelector = useMemo(
    () => (availableYears.length > 1 ? availableYears : []),
    [availableYears]
  );

  // Keep the year out of the URL entirely until more than one year exists,
  // so links generated before the versioning migration are byte-identical.
  const yearParamValue = yearsForSelector.length > 0 ? String(activeAcademicYear) : '';

  const [search, setSearch] = useState(() => searchParams.get('q') || cachedSearch);
  const [showEnrolledOnly, setShowEnrolledOnly] = useState(() => searchParams.get('enrolled') === 'true');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [gradeDropdownOpen, setGradeDropdownOpen] = useState(false);

  // 1. Read initial filter state from URL search params on mount
  useEffect(() => {
    if (initialParamsProcessed.current) return;
    initialParamsProcessed.current = true;

    const paramGrade = searchParams.get('grade');
    const paramTerm = searchParams.get('term');
    const paramStage = searchParams.get('stage');
    const paramSubject = searchParams.get('subject');
    const paramQ = searchParams.get('q');
    const paramEnrolled = searchParams.get('enrolled');
    const paramYear = searchParams.get('year');

    if (paramYear) {
      const parsedYear = Number.parseInt(paramYear, 10);
      if (Number.isFinite(parsedYear)) setActiveAcademicYear(parsedYear);
    }

    if (paramGrade && paramGrade !== selectedGrade) {
      if (paramGrade === 'all' && userRole !== 'teacher') {
        // Ignore 'all' if not a teacher
      } else {
        setSelectedGrade(paramGrade);
      }
    }
    if (paramTerm && (paramTerm === '1' || paramTerm === '2' || paramTerm === 'all') && paramTerm !== selectedTerm) setSelectedTerm(paramTerm);
    if (paramStage && paramStage !== selectedStage) setSelectedStage(paramStage);
    if (paramSubject && paramSubject !== selectedSubject) setSelectedSubject(paramSubject);
    if (paramQ) setSearch(paramQ);
    if (paramEnrolled === 'true') setShowEnrolledOnly(true);
  }, []);

  // Enforce rule: non-teachers cannot select "all" grades
  useEffect(() => {
    if (selectedGrade === 'all' && userRole !== 'teacher' && (userRole as string) !== 'admin') {
      setSelectedGrade('10'); // Default fallback for students if somehow set to 'all'
    }
  }, [selectedGrade, userRole, setSelectedGrade]);

  // 2. Synchronize active filter state to URL search params (enables Back/Forward & shareable links)
  useEffect(() => {
    const params: Record<string, string> = {};
    if (selectedGrade && selectedGrade !== 'all') params.grade = selectedGrade;
    if (selectedTerm && selectedTerm !== 'all') params.term = selectedTerm;
    if (selectedStage && selectedStage !== 'all') params.stage = selectedStage;
    if (selectedSubject && selectedSubject !== 'all') params.subject = selectedSubject;
    if (search.trim()) params.q = search.trim();
    if (showEnrolledOnly) params.enrolled = 'true';
    if (yearParamValue) params.year = yearParamValue;

    setSearchParams(params, { replace: true });
  }, [selectedGrade, selectedTerm, selectedStage, selectedSubject, search, showEnrolledOnly, yearParamValue]);

  useEffect(() => {
    if (!activeTenant) return;

    // 1. Load CSV cache immediately for instant first render
    const csvCourses = getCsvCacheSync();
    if (csvCourses.length > 0) {
      setCourses(csvCourses);
      setLoading(false);
    } else {
      loadCsvCache().then(csv => {
        if (csv.length > 0 && courses.length === 0) {
          setCourses(csv);
          setLoading(false);
        }
      });
    }

    // 2. If we have Supabase cache, use it
    if (cachedCourses && cachedTenantId === activeTenant.id) {
      setCourses(cachedCourses);
      setLoading(false);
    } else if (csvCourses.length === 0) {
      setLoading(true);
    }

    const fetchCourses = async () => {
      try {
        const { data, error } = await supabase.from('courses')
          .select('*, sub_courses(id, modules(id))')
          .eq('tenant_id', activeTenant.id)
          .eq('status', 'published')
          .order('created_at', { ascending: false });

        if (error || !data) {
          setLoading(false);
          return;
        }
        // Map Supabase fields → CourseData format in memory (O(1) database trip)
        const mapped: CourseData[] = data.map((c: any) => {
          const subCourses = c.sub_courses || [];
          const unitsCount = subCourses.length;
          let lessonsCount = 0;
          for (const sc of subCourses) {
            lessonsCount += (sc.modules || []).length;
          }
          const gradeNum = c.grade ? parseInt((c.grade as string).replace(/\D/g, '')) || null : null;
          let part: number | null = null;
          const rawPart = c.metadata?.part ?? c.metadata?.term ?? c.part;
          if (rawPart !== undefined && rawPart !== null && rawPart !== '') {
            const parsed = parseInt(String(rawPart), 10);
            if (!isNaN(parsed)) part = parsed;
          }
          return {
            id: c.id,
            filename: c.slug || c.id,
            title: c.title,
            cover_image_url: c.metadata?.cover_image || c.img_url || null,
            subject_code: c.metadata?.subject_code || c.subject?.toLowerCase(),
            subject: c.subject,
            grade: gradeNum,
            part,
            units_count: unitsCount,
            lessons_count: lessonsCount,
            features: c.metadata?.features || {},
            is_master: c.metadata?.is_master || false,
            parent_subject_code: c.metadata?.parent_subject_code || null,
          };
        });
        
        cachedCourses = mapped;
        cachedTenantId = activeTenant.id;
        
        setCourses(mapped);
        setLoading(false);
      } catch (err) {
        setLoading(false);
      }
    };
    
    fetchCourses();
  }, [activeTenant]);

  // Persist filter state across navigations
  useEffect(() => { cachedSearch = search; }, [search]);
  useEffect(() => { cachedSelectedTerm = selectedTerm; }, [selectedTerm]);
  useEffect(() => { cachedSelectedStage = selectedStage; }, [selectedStage]);
  useEffect(() => { cachedSelectedGrade = selectedGrade; }, [selectedGrade]);
  useEffect(() => { cachedSelectedSubject = selectedSubject; }, [selectedSubject]);

  // Dynamically cache only images and assets related to the selected grade and term
  useEffect(() => {
    if (courses.length > 0 && selectedGrade) {
      cacheRelatedGradeAssets(courses, selectedGrade, selectedTerm);
    }
  }, [courses, selectedGrade, selectedTerm]);

  const rootCoursesCount = useMemo(() => {
    return courses.filter(c => !isChildCourse(c)).length;
  }, [courses]);

  const availableGradesMap = useMemo(() => {
    const counts = new Map<number, number>();
    courses.forEach(course => {
      if (isChildCourse(course)) return;
      if (!course.grade) return;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!course.title.toLowerCase().includes(q) && !(course.subject || '').toLowerCase().includes(q)) return;
      }
      if (!isCourseInTerm(course, selectedTerm)) return;
      if (selectedStage === 'primary' && (course.grade < 1 || course.grade > 6)) return;
      if (selectedStage === 'middle' && (course.grade < 7 || course.grade > 9)) return;
      if (selectedStage === 'high' && (course.grade < 10 || course.grade > 12)) return;
      counts.set(course.grade, (counts.get(course.grade) || 0) + 1);
    });
    return counts;
  }, [courses, search, selectedTerm, selectedStage]);

  const availableSubjectsMap = useMemo(() => {
    const counts = new Map<string, number>();
    courses.forEach(course => {
      if (isChildCourse(course)) return;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!course.title.toLowerCase().includes(q) && !(course.subject || '').toLowerCase().includes(q)) return;
      }
      if (!isCourseInTerm(course, selectedTerm)) return;
      if (selectedStage === 'primary' && course.grade && (course.grade < 1 || course.grade > 6)) return;
      if (selectedStage === 'middle' && course.grade && (course.grade < 7 || course.grade > 9)) return;
      if (selectedStage === 'high' && course.grade && (course.grade < 10 || course.grade > 12)) return;
      if (selectedGrade !== 'all' && course.grade !== parseInt(selectedGrade, 10)) return;
      const meta = getSubjectMeta(course.subject, course.title);
      counts.set(meta.id, (counts.get(meta.id) || 0) + 1);
    });
    return counts;
  }, [courses, search, selectedTerm, selectedStage, selectedGrade]);

  const filtered = useMemo(() => {
    return courses.filter(course => {
      if (isChildCourse(course)) return false;
      if (!isCourseInAcademicYear(course, activeAcademicYear)) return false;
      if (showEnrolledOnly && (!course.id || !enrollments[course.id]) && !enrollments[course.filename]) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!course.title.toLowerCase().includes(q) && !(course.subject || '').toLowerCase().includes(q) && !(course.subject_code || '').toLowerCase().includes(q)) return false;
      }
      if (!isCourseInTerm(course, selectedTerm)) return false;
      if (selectedStage === 'primary' && course.grade && (course.grade < 1 || course.grade > 6)) return false;
      if (selectedStage === 'middle' && course.grade && (course.grade < 7 || course.grade > 9)) return false;
      if (selectedStage === 'high' && course.grade && (course.grade < 10 || course.grade > 12)) return false;
      if (selectedGrade !== 'all' && course.grade !== parseInt(selectedGrade, 10)) return false;
      if (selectedSubject !== 'all') {
        const meta = getSubjectMeta(course.subject, course.title);
        if (meta.id !== selectedSubject) return false;
      }
      return true;
    });
  }, [courses, search, selectedTerm, selectedStage, selectedGrade, selectedSubject, showEnrolledOnly, enrollments, activeAcademicYear]);

  const resetFilters = () => {
    setSearch(''); setSelectedStage('all');
    setSelectedGrade('10'); setSelectedSubject('all');
    setSelectedTerm('1'); setShowEnrolledOnly(false);
  };

  const hasActiveFilters = selectedStage !== 'all' || selectedGrade !== '10' || selectedSubject !== 'all' || selectedTerm !== '1' || search.trim() !== '' || showEnrolledOnly;

  const exportCSV = () => {
    const bom = '\uFEFF';
    const rows = filtered.map(c => `"${c.title}","${c.subject || ''}","${c.grade || ''}","${c.part || ''}","${c.units_count || 0}","${c.lessons_count || 0}"`).join('\n');
    const blob = new Blob([bom + 'اسم المنهج,المادة,الصف,الفصل,وحدات,دروس\n' + rows], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `courses_export.csv`; a.click();
  };

  return (
    <Routes>
      <Route path="/" element={
        <div className="w-full min-h-[80vh] relative rounded-3xl overflow-hidden shadow-2xl transition-colors duration-300" dir="rtl" style={{ background: 'var(--surface-primary)' }}>
          <GuestBanner />
          <div className="ambient-glow-1" /><div className="ambient-glow-2" />

          <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8 relative z-10 space-y-4 sm:space-y-6">
            {/* ═══ Smart Digital School Hero Showcase ═══ */}
            <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-slate-900/90 via-slate-900/70 to-slate-950/90 border border-white/10 p-5 sm:p-7 shadow-2xl backdrop-blur-2xl">
              <div className="absolute -top-24 -right-24 w-72 h-72 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold font-mono">
                    <Sparkles size={13} className="text-emerald-300 animate-spin" />
                    <span>المنصة الوطنية للتعليم التفاعلي الذكي</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-white leading-tight">
                    المدرسة الرقمية الذكية <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">Smart Digital School</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                    استكشف المناهج الدراسية اليمنية المطورة المدمجة بالكتب التفاعلية، الفصول الافتراضية، ودروس المساعد الذكي DeepTutor.
                  </p>
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold shadow-sm">
                      <Gift className="w-3.5 h-3.5 text-amber-400" />
                      <span>فترة الإطلاق الترويجي: أول 4 أشهر مجاناً بالكامل لكافة الطلاب</span>
                    </div>
                    <button
                      onClick={() => navigate('/subscriptions')}
                      className="text-xs font-black text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors hover:underline cursor-pointer"
                    >
                      <span>منحة الرواد الأوائل ومحفظة النقاط</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-stretch md:self-auto shrink-0">
                  <div className="flex-1 md:flex-none p-3.5 bg-slate-950/60 rounded-2xl border border-white/10 text-center min-w-[100px]">
                    <span className="block text-lg sm:text-2xl font-black text-emerald-400">{rootCoursesCount || 60}+</span>
                    <span className="text-[10px] text-slate-400 font-bold">منهج دراسي</span>
                  </div>
                  <div className="flex-1 md:flex-none p-3.5 bg-slate-950/60 rounded-2xl border border-white/10 text-center min-w-[100px]">
                    <span className="block text-lg sm:text-2xl font-black text-cyan-400">100%</span>
                    <span className="text-[10px] text-slate-400 font-bold">تفاعلي بالذكاء الاصطناعي</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ═══ App Bar: Search · Grade · Terms · Actions ═══ */}
            <div className="flex flex-col gap-3">
              {/* Single unified row: Search → Grade (middle) → Terms → Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5">
                {/* Search */}
                <div className="relative flex-1 sm:max-w-[220px] lg:max-w-[280px]">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                    placeholder="ابحث..."
                    className="w-full h-11 bg-slate-900/60 border border-white/10 rounded-2xl pr-9 pl-3 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 backdrop-blur-md transition-all" />
                  {search && <button onClick={() => setSearch('')} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"><X size={16} /></button>}
                </div>

                {/* Grade selector — in the middle, strictly shows the active single grade */}
                <div className="relative">
                  <button
                    onClick={() => setGradeDropdownOpen(!gradeDropdownOpen)}
                    className="min-h-[44px] px-4 py-2 rounded-2xl text-sm font-black transition-all flex items-center gap-2 border backdrop-blur-md bg-sky-500/15 border-sky-400/40 text-sky-300 shadow-[0_0_12px_rgba(14,165,233,0.15)] hover:bg-sky-500/20"
                  >
                    <span className="text-base">📋</span>
                    <span>{selectedGrade === 'all' ? 'جميع الصفوف' : `الصف ${selectedGrade}`}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-400/20 text-sky-300 font-black">
                      {selectedGrade === 'all' ? rootCoursesCount : (availableGradesMap.get(parseInt(selectedGrade, 10)) || 0)}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-sky-400 transition-transform ${gradeDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Grade popover */}
                  <AnimatePresence>
                    {gradeDropdownOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setGradeDropdownOpen(false)} />
                        <motion.div
                          initial={{ opacity: 0, y: -8, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.96 }}
                          transition={{ duration: 0.15 }}
                          className="absolute top-full mt-2 right-0 z-50 w-72 bg-slate-900 border border-white/10 rounded-2xl shadow-2xl shadow-black/50 backdrop-blur-xl p-3 overflow-hidden"
                        >
                          <div className="mb-2 px-1 flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-400">اختر الصف</span>
                            {userRole === 'teacher' && (
                              <button
                                onClick={() => {
                                  setSelectedGrade('all');
                                  setGradeDropdownOpen(false);
                                }}
                                className={`text-[10px] px-2 py-0.5 rounded-lg font-bold border transition-colors ${
                                  selectedGrade === 'all'
                                    ? 'bg-sky-500/30 border-sky-400/50 text-sky-300'
                                    : 'bg-slate-800 border-white/10 text-slate-400 hover:text-white'
                                }`}
                              >
                                الكل ({rootCoursesCount})
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(gNum => {
                              const count = availableGradesMap.get(gNum) || 0;
                              const isActive = selectedGrade === gNum.toString();
                              return (
                                <button
                                  key={gNum}
                                  disabled={count === 0}
                                  onClick={() => {
                                    setSelectedGrade(gNum.toString());
                                    setGradeDropdownOpen(false);
                                  }}
                                  className={`min-h-[38px] rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5 border ${
                                    isActive
                                      ? 'bg-sky-500/25 border-sky-400/50 text-sky-300 shadow-[0_0_10px_rgba(14,165,233,0.2)]'
                                      : count === 0
                                      ? 'bg-slate-950/30 border-white/5 text-slate-600 cursor-not-allowed opacity-30'
                                      : 'bg-slate-950/50 border-white/5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 hover:border-white/10'
                                  }`}
                                >
                                  <span className="text-sm font-black">{gNum}</span>
                                  {count > 0 && (
                                    <span className={`text-[9px] font-bold ${isActive ? 'text-sky-400' : 'text-slate-500'}`}>
                                      {count}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>

                {/* Term toggles — binary selection between Term 1 and Term 2 */}
                <div className="flex items-center rounded-2xl bg-slate-900/60 border border-white/10 p-1 backdrop-blur-md">
                  <button
                    onClick={() => setSelectedTerm('1')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedTerm === '1'
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)] border border-emerald-400/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    الفصل الأول 🟢
                  </button>
                  <button
                    onClick={() => setSelectedTerm('2')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedTerm === '2'
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)] border border-emerald-400/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    الفصل الثاني 🟡
                  </button>
                </div>

                {/* Academic-year selector — rendered only once more than one year exists */}
                {yearsForSelector.length > 0 && (
                  <div className="flex items-center gap-1.5 rounded-2xl bg-slate-900/60 border border-white/10 px-2 py-1 backdrop-blur-md">
                    <CalendarDays className="w-4 h-4 text-violet-400 shrink-0" />
                    <select
                      value={activeAcademicYear}
                      onChange={(e) => setActiveAcademicYear(Number.parseInt(e.target.value, 10))}
                      className="bg-transparent text-xs font-bold text-slate-200 outline-none border-none py-1.5 pl-1 pr-0.5 cursor-pointer"
                      aria-label="العام الدراسي"
                    >
                      {yearsForSelector.map(y => (
                        <option key={y.id} value={y.id} className="bg-slate-900 text-slate-100">
                          {y.label_ar || `العام الدراسي ${y.id}`}
                          {y.id === backendActiveYear ? ' (السنة النشطة)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex items-center gap-1.5 mr-auto">
                  {user && (
                    <button
                      onClick={() => setShowEnrolledOnly(!showEnrolledOnly)}
                      className={`min-h-[44px] px-3 py-2.5 rounded-2xl border text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all backdrop-blur-md ${
                        showEnrolledOnly
                          ? 'bg-amber-500/20 border-amber-500/30 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                          : 'bg-slate-800/60 border-white/10 hover:bg-slate-700/70 text-slate-200'
                      }`}
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${showEnrolledOnly ? 'text-amber-400' : 'text-slate-400'}`} />
                      <span className="hidden sm:inline">مناهجي</span>
                    </button>
                  )}
                  <button
                    onClick={() => setIsFilterModalOpen(true)}
                    className="min-h-[44px] px-3 py-2.5 rounded-2xl bg-slate-800/60 border border-white/10 hover:bg-slate-700/70 text-slate-200 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all backdrop-blur-md"
                  >
                    <Filter className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">تصفية</span>
                    {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
                  </button>

                  {hasActiveFilters && (
                    <button
                      onClick={resetFilters}
                      className="min-h-[44px] px-3 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 text-xs font-bold flex items-center gap-1 active:scale-95 transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">إعادة</span>
                    </button>
                  )}

                  <button
                    onClick={exportCSV}
                    className="min-h-[44px] px-3 py-2.5 rounded-2xl bg-slate-800/60 border border-white/10 hover:bg-slate-700/70 text-slate-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all backdrop-blur-md"
                    title="تصدير CSV"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">CSV</span>
                  </button>
                </div>
              </div>

              {/* Results count row */}
              {(selectedSubject !== 'all' || search.trim() !== '') && (
                <div className="flex items-center gap-2 text-[10px] sm:text-xs">
                  <span className="text-slate-400 font-bold">
                    {filtered.length} <span className="text-slate-500">من</span> {rootCoursesCount} <span className="text-slate-500">منهج</span>
                  </span>
                </div>
              )}
            </div>

            {/* Active subject filter chip (term & grade now inline in app bar) */}
            {selectedSubject !== 'all' && (
              <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-xs">
                <span className="px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold flex items-center gap-1">
                  <span>{subjectCategories.find(c => c.id === selectedSubject)?.name}</span>
                  <button onClick={() => setSelectedSubject('all')} className="hover:text-white"><X size={12} /></button>
                </span>
              </div>
            )}

            {/* Archive-year notice — only when browsing a non-active year */}
            {isArchiveView && (
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 rounded-2xl border border-violet-400/30 bg-violet-500/10 px-3 sm:px-4 py-2.5 sm:py-3">
                <Archive className="w-4 h-4 text-violet-300 shrink-0" />
                <p className="text-[11px] sm:text-xs font-bold text-violet-200 flex-1 min-w-[200px]">
                  أنت تستعرض نسخة أرشيفية من العام الدراسي {activeAcademicYear} — السنة النشطة هي {backendActiveYear}
                </p>
                <button
                  onClick={() => setActiveAcademicYear(backendActiveYear)}
                  className="min-h-[36px] px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold bg-violet-500/25 border border-violet-400/40 text-violet-100 hover:bg-violet-500/35 active:scale-95 transition-all shrink-0"
                >
                  العودة للسنة النشطة
                </button>
              </div>
            )}

            {/* Course Grid */}
            {loading ? (
              <div className="flex flex-col items-center justify-center py-24">
                <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mb-3" />
                <p className="text-emerald-300 animate-pulse text-sm font-bold">جاري تحميل المناهج...</p>
              </div>
            ) : (
              <motion.div initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                {filtered.map(course => (
                  <motion.div key={course.filename} variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
                    <CourseCard course={course} userRole={userRole as any} onSelect={() => navigate(`/courses-v2/${course.subject_code || course.filename}`)} />
                  </motion.div>
                ))}
                {filtered.length === 0 && (
                  <div className="col-span-full py-16 text-center glass-surface rounded-3xl p-8">
                    <Search className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                    <p className="text-slate-400 font-bold mb-4">لم يتم العثور على مناهج</p>
                    <button onClick={resetFilters} className="px-4 py-2 bg-emerald-500/20 text-emerald-400 rounded-xl text-sm font-bold border border-emerald-500/30 hover:bg-emerald-500/30 transition-colors">
                      مسح التصفية
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </main>
          
          <AnimatePresence>
            {isFilterModalOpen && (
              <FilterBar
                searchTerm={search}
                selectedTerm={selectedTerm}
                selectedStage={selectedStage}
                selectedGrade={selectedGrade}
                selectedSubject={selectedSubject}
                setSelectedTerm={setSelectedTerm}
                setSelectedStage={setSelectedStage}
                setSelectedGrade={setSelectedGrade}
                setSelectedSubject={setSelectedSubject}
                availableGradesMap={availableGradesMap}
                availableSubjectsMap={availableSubjectsMap}
                filteredCount={filtered.length}
                totalCount={rootCoursesCount}
                userRole={userRole}
                yearSelector={yearsForSelector.length > 1 ? (
                  <div>
                    <h4 className="text-xs font-bold text-slate-300 flex items-center gap-2 mb-2">
                      <CalendarDays className="w-4 h-4 text-violet-400" />
                      العام الدراسي
                    </h4>
                    <select
                      value={activeAcademicYear}
                      onChange={(e) => setActiveAcademicYear(Number.parseInt(e.target.value, 10))}
                      className="w-full px-4 py-3 bg-slate-950/50 border border-slate-800/80 rounded-2xl text-slate-200 text-sm font-bold focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500 outline-none transition-all appearance-none"
                    >
                      {yearsForSelector.map(y => (
                        <option key={y.id} value={y.id}>
                          {y.label_ar || `العام الدراسي ${y.id}`}
                          {y.id === backendActiveYear ? ' (السنة النشطة)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : undefined}
                onClose={() => setIsFilterModalOpen(false)}
                onReset={resetFilters}
              />
            )}
          </AnimatePresence>
        </div>
      } />
      <Route path="/:courseSlug/*" element={<CourseViewerV2 />} />
    </Routes>
  );
};

