import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, Routes, Route } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Search, X, Loader2, RotateCcw, Download } from 'lucide-react';
import { motion } from 'motion/react';
import { CourseCard, type CourseData } from '../components/CourseCard';
import { CourseViewer } from '../components/CourseViewer';

export const CourseListV2: React.FC = () => {
  const { activeTenant } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!activeTenant) return;
    setLoading(true);
    supabase.from('courses')
      .select('*')
      .eq('tenant_id', activeTenant.id)
      .neq('status', 'inactive')
      .order('created_at', { ascending: false })
      .then(async ({ data }) => {
        if (!data) { setLoading(false); return; }
        // Map Supabase fields → CourseData format
        const mapped: CourseData[] = await Promise.all(data.map(async (c: any) => {
          // Count subcourses and lessons
          const { count: unitsCount } = await supabase.from('sub_courses').select('*', { count: 'exact', head: true }).eq('course_id', c.id);
          let lessonsCount = 0;
          if (unitsCount && unitsCount > 0) {
            const { data: scs } = await supabase.from('sub_courses').select('id').eq('course_id', c.id);
            if (scs) {
              for (const sc of scs) {
                const { count: lc } = await supabase.from('modules').select('id').eq('sub_course_id', sc.id);
                lessonsCount += lc || 0;
              }
            }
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
            units_count: unitsCount || 0,
            lessons_count: lessonsCount || 0,
            features: c.metadata?.features || {},
            is_master: c.metadata?.is_master || false,
            parent_subject_code: c.metadata?.parent_subject_code || null,
          };
        }));
        setCourses(mapped);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [activeTenant]);

  const filtered = useMemo(() => {
    if (!search.trim()) return courses;
    const q = search.toLowerCase();
    return courses.filter(c => c.title?.toLowerCase().includes(q) || (c.subject || '').toLowerCase().includes(q));
  }, [courses, search]);

  const exportCSV = () => {
    const bom = '\uFEFF';
    const rows = filtered.map(c => `"${c.title}","${c.subject || ''}","${c.grade || ''}","${c.part || ''}","${c.units_count || 0}","${c.lessons_count || 0}"`).join('\n');
    const blob = new Blob([bom + 'اسم المنهج,المادة,الصف,الفصل,وحدات,دروس\n' + rows], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `courses_export.csv`; a.click();
  };

  return (
    <Routes>
      <Route path="/" element={
        <div className="w-full min-h-screen relative" dir="rtl" style={{ background: 'radial-gradient(ellipse at 80% 0%, rgba(0,143,69,0.12), transparent 50%), radial-gradient(ellipse at 20% 100%, rgba(212,175,55,0.08), transparent 50%), #030712' }}>
          <div className="ambient-glow-1" /><div className="ambient-glow-2" />

          <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8 relative z-10 space-y-4 sm:space-y-6">
            {/* Search + Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" size={18} />
                <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="ابحث في المناهج..."
                  className="w-full h-11 bg-slate-900/60 border border-white/10 rounded-2xl pr-9 pl-3 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 backdrop-blur-md transition-all" />
                {search && <button onClick={() => setSearch('')} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"><X size={16} /></button>}
              </div>
              <button onClick={exportCSV} className="min-h-[44px] px-4 py-2.5 rounded-2xl glass-surface hover:bg-slate-800/70 text-slate-300 text-xs font-bold flex items-center gap-1.5">
                <Download size={14} /><span className="hidden sm:inline">CSV</span>
              </button>
              {search && (
                <button onClick={() => setSearch('')} className="min-h-[44px] px-3 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold flex items-center gap-1">
                  <RotateCcw size={14} /><span className="hidden sm:inline">مسح</span>
                </button>
              )}
            </div>

            {search && <div className="text-xs text-slate-400 font-bold">{filtered.length} منهج</div>}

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
                    <CourseCard course={course} userRole="teacher" onSelect={(url) => navigate(`/courses-v2/${url.split('/').pop()}`)} />
                  </motion.div>
                ))}
                {filtered.length === 0 && (
                  <div className="col-span-full py-16 text-center glass-surface rounded-3xl p-8">
                    <Search className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                    <p className="text-slate-400 font-bold">لم يتم العثور على مناهج</p>
                  </div>
                )}
              </motion.div>
            )}
          </main>
        </div>
      } />
      <Route path="/:courseSlug/*" element={<CourseViewer onBack={() => navigate('/courses-v2')} />} />
    </Routes>
  );
};
