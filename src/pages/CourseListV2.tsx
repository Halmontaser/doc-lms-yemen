import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, Routes, Route } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Search, X, Loader2, RotateCcw, Download, Filter } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CourseCard, type CourseData } from '../components/CourseCard';
import { CourseViewerV2 } from '../components/CourseViewerV2';
import { FilterBar } from '../components/FilterBar';
import { getSubjectMeta, subjectCategories } from '../lib/subjectIcons';

let cachedCourses: CourseData[] | null = null;
let cachedTenantId: string | null = null;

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
  
  // Filtering state
  const [search, setSearch] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('all');
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState('all');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  useEffect(() => {
    if (!activeTenant) return;
    
    // If we have cache, we don't set loading to true, but we still fetch in background to update
    if (cachedCourses && cachedTenantId === activeTenant.id) {
      setCourses(cachedCourses);
      setLoading(false);
    } else {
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
            cover_image_url: c.img_url || null,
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
        if (!course.title.toLowerCase().includes(q) && !(course.subject || '').toLowerCase().includes(q)) return false;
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
            {/* Search + Filter Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" size={18} />
                <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="ابحث في المناهج..."
                  className="w-full h-11 bg-slate-900/60 border border-white/10 rounded-2xl pr-9 pl-3 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 backdrop-blur-md transition-all" />
                {search && <button onClick={() => setSearch('')} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"><X size={16} /></button>}
              </div>

              {/* Actions row */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsFilterModalOpen(true)}
                  className="min-h-[44px] px-4 py-2.5 rounded-2xl glass-surface hover:bg-slate-800/70 text-slate-200 text-xs font-bold flex items-center gap-2 active:scale-95 transition-all"
                >
                  <Filter className="w-4 h-4 text-emerald-400" />
                  <span>تصفية</span>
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
                  className="min-h-[44px] px-3 py-2.5 rounded-2xl glass-surface hover:bg-slate-800/70 text-slate-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all"
                  title="تصدير CSV"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">CSV</span>
                </button>
              </div>
            </div>

            {/* Active filter summary */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-xs">
                <span className="text-slate-400 font-bold">{filtered.length} منهج</span>
                {selectedTerm !== 'all' && (
                  <span className="px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                    الترم {selectedTerm}
                  </span>
                )}
                {selectedGrade !== 'all' && (
                  <span className="px-2 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 font-bold">
                    الصف {selectedGrade}
                  </span>
                )}
                {selectedSubject !== 'all' && (
                  <span className="px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                    {subjectCategories.find(c => c.id === selectedSubject)?.name}
                  </span>
                )}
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

