import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate, Routes, Route, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Search, X, Loader2, RotateCcw, Download, Filter, ChevronDown, Check, Sparkles, Gift, ArrowRight, Gem, CalendarDays, Archive, GraduationCap, ShieldCheck, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CourseCard, type CourseData } from '../components/CourseCard';
import { FilterBar } from '../components/FilterBar';
import { GradeSelector } from '../components/GradeSelector';

const CourseViewerV2 = React.lazy(() => 
  import('../components/CourseViewerV2').then(m => ({ default: m.CourseViewerV2 }))
);
import { getSubjectMeta, subjectCategories } from '../lib/subjectIcons';
import { loadCsvCache, getCsvCacheSync } from '../data/courses-cache';
import { useAppContext } from '../context/AppContext';
import { cacheRelatedGradeAssets } from '../services/gradeCacheManager';
import { GuestBanner } from '../components/GuestBanner';
import { AnimatedMotivationCards } from '../components/AnimatedMotivationCards';
import { useSubscription } from '../hooks/useSubscription';
import { isMobileApp } from '../lib/mobileBridge';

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
  const { activeTenant, memberships, user, profile, enrollments, isGuest } = useAuth();
  const { gemsBalance, isGracePeriodActive } = useSubscription();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  
  const userRole = useMemo(() => {
    if (profile?.role === 'super_admin' || memberships.some(m => m.role === 'super_admin') || (user?.user_metadata?.role as string | undefined) === 'super_admin') return 'super_admin';
    if (profile?.role === 'supervisor' || memberships.some(m => m.role === 'supervisor') || (user?.user_metadata?.role as string | undefined) === 'supervisor' || (!!user?.email && user.email.startsWith('sup_') && user.email.endsWith('@moe.lms-yemen.com'))) return 'supervisor';
    if (profile?.role === 'parent' || (user?.user_metadata?.role as string | undefined) === 'parent' || memberships.some(m => m.role === 'parent')) return 'parent';
    if (!activeTenant) return profile?.role || 'student';
    const m = memberships.find(m => m.tenant_id === activeTenant.id);
    return m?.role || profile?.role || 'student';
  }, [memberships, activeTenant, profile, user]);

  const initialParamsProcessed = useRef(false);

  // Initialize with cached courses if available to prevent any initial flicker
  const [courses, setCourses] = useState<CourseData[]>(() => {
    if (cachedTenantId === activeTenant?.id && cachedCourses && cachedCourses.length > 0) return cachedCourses;
    const sync = getCsvCacheSync();
    if (sync.length > 0) return sync;
    return [];
  });
  const [loading, setLoading] = useState(() => {
    if (cachedTenantId === activeTenant?.id && cachedCourses && cachedCourses.length > 0) return false;
    const sync = getCsvCacheSync();
    if (sync.length > 0) return false;
    return true;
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

  const isMobileNative = isMobileApp();
  const [search, setSearch] = useState(() => searchParams.get('q') || cachedSearch);
  const [showEnrolledOnly, setShowEnrolledOnly] = useState(() => searchParams.get('enrolled') === 'true');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const getTeachersUrl = (subject?: string | null): string => 
    subject && subject !== 'all' ? `/teachers?subject=${encodeURIComponent(subject)}` : '/teachers';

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
      if (paramGrade === 'all' && userRole !== 'teacher' && userRole !== 'supervisor' && userRole !== 'super_admin') {
        // Ignore 'all' if not a teacher, supervisor or super_admin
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

  // Enforce rule: students cannot select "all" grades (teachers, supervisors, and admins can inspect all)
  useEffect(() => {
    if (selectedGrade === 'all' && userRole !== 'teacher' && userRole !== 'supervisor' && userRole !== 'super_admin') {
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

    const currentParams = Object.fromEntries(searchParams.entries());
    const isDifferent = Object.keys(params).length !== Object.keys(currentParams).length ||
      Object.keys(params).some(k => params[k] !== currentParams[k]);

    if (isDifferent) {
      setSearchParams(params, { replace: true });
    }
  }, [selectedGrade, selectedTerm, selectedStage, selectedSubject, search, showEnrolledOnly, yearParamValue, searchParams]);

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
    } else if (csvCourses.length === 0 && courses.length === 0) {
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

  // Dynamically cache images, structures, and assets related to the selected grade and term
  useEffect(() => {
    if (courses.length > 0 && selectedGrade) {
      cacheRelatedGradeAssets(courses, selectedGrade, selectedTerm, activeAcademicYear);
    }
  }, [courses, selectedGrade, selectedTerm, activeAcademicYear]);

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
      counts.set(course.grade, (counts.get(course.grade) || 0) + 1);
    });
    return counts;
  }, [courses, search, selectedTerm]);

  const availableSubjectsMap = useMemo(() => {
    const counts = new Map<string, number>();
    courses.forEach(course => {
      if (isChildCourse(course)) return;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!course.title.toLowerCase().includes(q) && !(course.subject || '').toLowerCase().includes(q)) return;
      }
      if (!isCourseInTerm(course, selectedTerm)) return;
      if (selectedGrade === 'all') {
        if (selectedStage === 'primary' && course.grade && (course.grade < 1 || course.grade > 6)) return;
        if (selectedStage === 'middle' && course.grade && (course.grade < 7 || course.grade > 9)) return;
        if (selectedStage === 'high' && course.grade && (course.grade < 10 || course.grade > 12)) return;
      } else {
        if (course.grade !== parseInt(selectedGrade, 10)) return;
      }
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
      if (selectedGrade === 'all') {
        if (selectedStage === 'primary' && course.grade && (course.grade < 1 || course.grade > 6)) return false;
        if (selectedStage === 'middle' && course.grade && (course.grade < 7 || course.grade > 9)) return false;
        if (selectedStage === 'high' && course.grade && (course.grade < 10 || course.grade > 12)) return false;
      } else {
        if (course.grade !== parseInt(selectedGrade, 10)) return false;
      }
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
          {!isMobileNative && <GuestBanner />}
          {!isMobileNative && <><div className="ambient-glow-1" /><div className="ambient-glow-2" /></>}

          <main className={`max-w-7xl mx-auto px-3 sm:px-6 ${isMobileNative ? 'py-3 space-y-3' : 'py-4 sm:py-8 space-y-4 sm:space-y-6'} relative z-10`}>
            {/* ═══ Smart Digital School Hero Showcase (Hidden hero bloat in mobile app) ═══ */}
            {!isMobileNative && (
              <div className="relative rounded-3xl overflow-hidden bg-slate-900/95 border border-white/10 p-4 sm:p-6 backdrop-blur-2xl space-y-4">
                <div className="absolute -top-24 -right-24 w-72 h-72 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

                {/* Top Row: Brand & Live Platform Stats */}
                <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <h2 className="text-lg sm:text-2xl font-black text-white leading-tight flex items-center gap-2">
                      <span>المدرسة الرقمية الذكية</span>
                      <span className="text-emerald-400 text-sm sm:text-lg font-bold">Smart Digital School</span>
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 self-stretch sm:self-auto shrink-0">
                    <div className="px-3 py-1 bg-slate-950/70 rounded-xl border border-white/10 text-center flex items-center gap-1.5 shadow-inner">
                      <span className="text-xs sm:text-sm font-black text-emerald-400">{rootCoursesCount || 60}+</span>
                      <span className="text-[10px] text-slate-400 font-bold">منهج دراسي</span>
                    </div>
                    <div className="px-3 py-1 bg-slate-950/70 rounded-xl border border-white/10 text-center flex items-center gap-1.5 shadow-inner">
                      <span className="text-xs sm:text-sm font-black text-cyan-400">100%</span>
                      <span className="text-[10px] text-slate-400 font-bold">تفاعلي ذكي</span>
                    </div>
                  </div>
                </div>

                {/* Animated Horizontal Motivation & User Info Cards (Replacing static text) */}
                <div className="relative z-10">
                  <AnimatedMotivationCards
                    isGuest={isGuest}
                    userRole={userRole}
                    fullName={profile?.full_name}
                    selectedGrade={selectedGrade}
                    gemsBalance={gemsBalance}
                    isGracePeriodActive={isGracePeriodActive}
                    onNavigateSubscriptions={() => navigate('/subscriptions')}
                    onNavigateAuth={() => navigate('/auth')}
                  />
                </div>
              </div>
            )}

            {/* ═══ Supervisor Supervision & Pedagogical Cockpit Banner ═══ */}
            {userRole === 'supervisor' && (
              <div className="bg-gradient-to-r from-sky-950/90 via-indigo-950/80 to-slate-900 border border-sky-500/30 p-4 sm:p-5 rounded-3xl shadow-xl backdrop-blur-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4" dir="rtl">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400 shrink-0 shadow-inner">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-black text-white">
                        بوابة الموجه التربوي — تصفح وتدقيق المناهج المعتمدة 🇾🇪
                      </h3>
                      <span className="text-[10px] font-black text-sky-300 bg-sky-900/60 px-2.5 py-0.5 rounded-full border border-sky-500/30">
                        صلاحيات تفتيش كاملة
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      أنت تتصفح المناهج بصلاحيات موجه وزارة التربية. يمكنك فحص الأنشطة التفاعلية، رفع طلبات التعديل المنهجي، أو التوجه المباشر إلى مستكشف المناهج.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate('/moe-inspection?tab=explorer')}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs transition-all shadow-md active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles size={14} className="text-amber-300" />
                    <span>قمرة مستكشف المناهج الوزارية</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/moe-inspection?tab=amendments')}
                    className="px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-800 text-slate-200 hover:text-white border border-white/10 font-bold text-xs transition-all shadow-sm active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText size={14} className="text-sky-400" />
                    <span>سجل طلبات التعديل</span>
                  </button>
                </div>
              </div>
            )}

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

                {/* Grade selector — standardized across the platform */}
                <div className="relative w-full sm:w-auto">
                  <GradeSelector
                    value={selectedGrade === 'all' ? null : parseInt(selectedGrade, 10)}
                    onChange={(val: number) => {
                      setSelectedGrade(String(val));
                      if (val >= 1 && val <= 6) setSelectedStage('primary');
                      else if (val >= 7 && val <= 9) setSelectedStage('middle');
                      else if (val >= 10 && val <= 12) setSelectedStage('high');
                    }}
                    country="YE"
                    theme="dark"
                    size="sm"
                    counts={Object.fromEntries(availableGradesMap)}
                    countUnit="مقرر"
                    showAllOption={userRole === 'teacher' || userRole === 'supervisor' || userRole === 'super_admin'}
                    isAllSelected={selectedGrade === 'all'}
                    onSelectAll={() => setSelectedGrade('all')}
                    allCount={rootCoursesCount}
                    placeholder="اختر الصف"
                    className="w-full sm:w-auto"
                    triggerClassName="w-full min-h-[44px] px-3.5 py-2 rounded-2xl text-sm font-black bg-sky-500/15 border-sky-400/40 text-sky-300 shadow-[0_0_12px_rgba(14,165,233,0.15)] hover:bg-sky-500/20"
                  />
                </div>

                {/* Term toggles — binary selection between Term 1 and Term 2 */}
                <div className="flex items-center rounded-2xl bg-slate-900/60 border border-white/10 p-1 backdrop-blur-md">
                  <button
                    onClick={() => setSelectedTerm('1')}
                    className={`flex-1 sm:flex-initial min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all text-center ${
                      selectedTerm === '1'
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)] border border-emerald-400/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    الفصل الأول 🟢
                  </button>
                  <button
                    onClick={() => setSelectedTerm('2')}
                    className={`flex-1 sm:flex-initial min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all text-center ${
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
                <div className="flex items-center gap-1.5 flex-wrap justify-start sm:mr-auto">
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
                      <span className="inline">مناهجي</span>
                    </button>
                  )}
                  <button
                    onClick={() => setIsFilterModalOpen(true)}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all backdrop-blur-md shadow-[0_0_12px_rgba(16,185,129,0.15)]"
                  >
                    <Filter className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="inline">تصفية</span>
                    {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
                  </button>

                  {hasActiveFilters && (
                    <button
                      onClick={resetFilters}
                      className="min-h-[44px] px-3 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 text-xs font-bold flex items-center gap-1 active:scale-95 transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="inline">إعادة</span>
                    </button>
                  )}

                  <button
                    onClick={() => navigate(getTeachersUrl(selectedSubject))}
                    className="min-h-[44px] px-3 py-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 hover:bg-indigo-500/25 text-indigo-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all backdrop-blur-md shadow-[0_0_12px_rgba(99,102,241,0.15)]"
                    title="دليل المعلمين المعتمدين"
                    aria-label="دليل المعلمين المعتمدين"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="hidden sm:inline">دليل المعلمين</span>
                  </button>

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

            {/* Active filter chips */}
            {(selectedSubject !== 'all' || showEnrolledOnly) && (
              <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-xs">
                {selectedSubject !== 'all' && (
                  <span className="px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold flex items-center gap-1">
                    <span>{subjectCategories.find(c => c.id === selectedSubject)?.name}</span>
                    <button onClick={() => setSelectedSubject('all')} className="hover:text-white" aria-label="إزالة فلتر المادة"><X size={12} /></button>
                  </span>
                )}
                {showEnrolledOnly && (
                  <span className="px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold flex items-center gap-1">
                    <span>مناهجي المسجلة فقط</span>
                    <button onClick={() => setShowEnrolledOnly(false)} className="hover:text-white" aria-label="إزالة فلتر مناهجي"><X size={12} /></button>
                  </span>
                )}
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
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button onClick={resetFilters} className="px-4 py-2 bg-emerald-500/20 text-emerald-400 rounded-xl text-sm font-bold border border-emerald-500/30 hover:bg-emerald-500/30 transition-colors">
                        مسح التصفية
                      </button>
                      <button 
                        onClick={() => navigate(getTeachersUrl(selectedSubject))} 
                        className="px-4 py-2 bg-indigo-500/20 text-indigo-300 rounded-xl text-sm font-bold border border-indigo-500/30 hover:bg-indigo-500/30 transition-colors flex items-center gap-2"
                        aria-label="تصفح معلمي هذه المادة"
                      >
                        <GraduationCap className="w-4 h-4" />
                        <span>تصفح معلمي هذه المادة</span>
                      </button>
                    </div>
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
      <Route 
        path="/:courseSlug/*" 
        element={
          <React.Suspense fallback={
            <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
              <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mb-3" />
              <p className="text-emerald-300 font-bold text-sm animate-pulse">جاري تجهيز بيئة التعلم...</p>
            </div>
          }>
            <CourseViewerV2 />
          </React.Suspense>
        } 
      />
    </Routes>
  );
};

