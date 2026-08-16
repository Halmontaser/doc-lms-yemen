import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, Routes, Route } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Search, X, Loader2, RotateCcw, Download, Filter, ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CourseCard, type CourseData } from '../components/CourseCard';
import { CourseViewerV2 } from '../components/CourseViewerV2';
import { FilterBar } from '../components/FilterBar';
import { getSubjectMeta, subjectCategories } from '../lib/subjectIcons';
import { loadCsvCache, getCsvCacheSync } from '../data/courses-cache';
import { useAppContext } from '../context/AppContext';

let cachedCourses: CourseData[] | null = null;
let cachedTenantId: string | null = null;

// Persist filter state across navigations
let cachedSearch = '';
let cachedSelectedTerm = '1';
let cachedSelectedStage = 'all';
let cachedSelectedGrade = '1';
let cachedSelectedSubject = 'all';

export const CourseListV2: React.FC = () => {
  const { activeTenant } = useAuth();
  const navigate = useNavigate();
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
    setSelectedSubject
  } = useAppContext();

  const [search, setSearch] = useState(cachedSearch);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [gradeDropdownOpen, setGradeDropdownOpen] = useState(false);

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
          const part = c.metadata?.part || null;
          return {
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

  const availableGradesMap = useMemo(() => {
    const counts = new Map<number, number>();
    courses.forEach(course => {
      if (!course.grade) return;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!course.title.toLowerCase().includes(q) && !(course.subject || '').toLowerCase().includes(q)) return;
      }
      if (selectedTerm !== 'all' && course.part && course.part !== parseInt(selectedTerm, 10)) return;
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
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!course.title.toLowerCase().includes(q) && !(course.subject || '').toLowerCase().includes(q)) return;
      }
      if (selectedTerm !== 'all' && course.part && course.part !== parseInt(selectedTerm, 10)) return;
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
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!course.title.toLowerCase().includes(q) && !(course.subject || '').toLowerCase().includes(q) && !(course.subject_code || '').toLowerCase().includes(q)) return false;
      }
      if (selectedTerm !== 'all' && !course.is_master && course.part && course.part !== parseInt(selectedTerm, 10)) return false;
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
  }, [courses, search, selectedTerm, selectedStage, selectedGrade, selectedSubject]);

  const resetFilters = () => {
    setSearch(''); setSelectedStage('all');
    setSelectedGrade('all'); setSelectedSubject('all');
    setSelectedTerm('all');
  };

  const hasActiveFilters = selectedStage !== 'all' || selectedGrade !== 'all' || selectedSubject !== 'all' || selectedTerm !== 'all' || search.trim() !== '';

  const exportCSV = () => {
    const bom = '\uFEFF';
    const rows = filtered.map(c => `"${c.title}","${c.subject || ''}","${c.grade || ''}","${c.part || ''}","${c.units_count || 0}","${c.lessons_count || 0}"`).join('\n');
    const blob = new Blob([bom + 'اسم المنهج,المادة,الصف,الفصل,وحدات,دروس\n' + rows], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `courses_export.csv`; a.click();
  };

  return (
    <Routes>
      <Route path="/" element={
        <div className="w-full min-h-[80vh] relative rounded-3xl overflow-hidden shadow-2xl" dir="rtl" style={{ background: 'radial-gradient(ellipse at 80% 0%, rgba(0,143,69,0.12), transparent 50%), radial-gradient(ellipse at 20% 100%, rgba(212,175,55,0.08), transparent 50%), #030712' }}>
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
                </div>

                <div className="flex items-center gap-3 self-stretch md:self-auto shrink-0">
                  <div className="flex-1 md:flex-none p-3.5 bg-slate-950/60 rounded-2xl border border-white/10 text-center min-w-[100px]">
                    <span className="block text-lg sm:text-2xl font-black text-emerald-400">{courses.length || 60}+</span>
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

                {/* Grade selector — in the middle, always shows a grade */}
                <div className="relative">
                  <button
                    onClick={() => setGradeDropdownOpen(!gradeDropdownOpen)}
                    className="min-h-[44px] px-4 py-2 rounded-2xl text-sm font-black transition-all flex items-center gap-2 border backdrop-blur-md bg-sky-500/15 border-sky-400/40 text-sky-300 shadow-[0_0_12px_rgba(14,165,233,0.15)] hover:bg-sky-500/20"
                  >
                    <span className="text-base">📋</span>
                    <span>{selectedGrade === 'all' ? 'كافة الصفوف' : `الصف ${selectedGrade}`}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-400/20 text-sky-300 font-black">
                      {selectedGrade === 'all' ? courses.length : (availableGradesMap.get(parseInt(selectedGrade, 10)) || 0)}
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
                          <div className="mb-2 px-1">
                            <span className="text-[11px] font-bold text-slate-400">اختر الصف</span>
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
                                    setSelectedGrade(isActive ? 'all' : gNum.toString());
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

                {/* Term toggles — unified emerald segmented control with 'all' support */}
                <div className="flex items-center rounded-2xl bg-slate-900/60 border border-white/10 p-1 backdrop-blur-md">
                  <button
                    onClick={() => setSelectedTerm('all')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedTerm === 'all'
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    الكل 🌐
                  </button>
                  <button
                    onClick={() => setSelectedTerm('1')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedTerm === '1'
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    الفصل الأول 🟢
                  </button>
                  <button
                    onClick={() => setSelectedTerm('2')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedTerm === '2'
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    الفصل الثاني 🟡
                  </button>
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-1.5 mr-auto">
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
                    {filtered.length} <span className="text-slate-500">من</span> {courses.length} <span className="text-slate-500">منهج</span>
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
                    <CourseCard course={course} userRole="teacher" onSelect={() => navigate(`/courses-v2/${course.subject_code || course.filename}`)} />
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
                totalCount={courses.length}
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

