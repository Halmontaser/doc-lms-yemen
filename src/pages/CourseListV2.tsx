import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, Routes, Route } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Search, X, Loader2, BookOpen, Download, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { getSubjectIcon } from '../lib/subjectIcons';
import { CourseViewer } from '../components/CourseViewer';

export const CourseListV2: React.FC = () => {
  const { activeTenant } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<any[]>([]);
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
      .then(({ data }) => { if (data) setCourses(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [activeTenant]);

  const filtered = useMemo(() => {
    if (!search.trim()) return courses;
    const q = search.toLowerCase();
    return courses.filter(c =>
      c.title?.toLowerCase().includes(q) ||
      c.subject?.toLowerCase().includes(q) ||
      c.description?.toLowerCase().includes(q)
    );
  }, [courses, search]);

  // CSV export
  const exportCSV = () => {
    const bom = '\uFEFF';
    const rows = filtered.map(c => `"${c.title}","${c.subject || ''}","${c.grade || ''}"`).join('\n');
    const blob = new Blob([bom + 'الاسم,المادة,الصف\n' + rows], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `courses_${new Date().toISOString().slice(0,10)}.csv`; a.click();
  };

  return (
    <Routes>
      <Route path="/" element={
        <div className="w-full min-h-screen relative" dir="rtl" style={{ background: 'radial-gradient(ellipse at 80% 0%, rgba(0,143,69,0.12), transparent 50%), radial-gradient(ellipse at 20% 100%, rgba(212,175,55,0.08), transparent 50%), #030712' }}>
          <div className="ambient-glow-1" />
          <div className="ambient-glow-2" />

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

            {/* Count */}
            {search && <div className="text-xs text-slate-400 font-bold">{filtered.length} منهج</div>}

            {/* Course Grid */}
            {loading ? (
              <div className="flex flex-col items-center justify-center py-24">
                <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mb-3" />
                <p className="text-emerald-300 animate-pulse text-sm font-bold">جاري تحميل المناهج...</p>
              </div>
            ) : (
              <motion.div initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {filtered.map(course => {
                  const icon = getSubjectIcon(course.slug || '');
                  return (
                    <motion.button key={course.id} variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
                      whileTap={{ scale: 0.97 }} onClick={() => navigate(`/courses-v2/${course.slug || course.id}`)}
                      className="group cursor-pointer text-right">
                      <div className="glass-surface rounded-2xl sm:rounded-3xl overflow-hidden h-full flex flex-col hover:border-emerald-500/30 transition-all duration-300 shadow-lg hover:shadow-xl">
                        {/* Cover */}
                        <div className="h-32 sm:h-40 bg-slate-900 relative overflow-hidden flex items-center justify-center border-b border-white/5">
                          <div className="absolute inset-0 bg-gradient-to-br opacity-80 group-hover:opacity-95 transition-opacity duration-500 flex items-center justify-center"
                            style={{ backgroundColor: icon.color + '30' }}>
                            <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                              <span className="text-2xl">{icon.emoji}</span>
                            </div>
                          </div>
                        </div>
                        {/* Body */}
                        <div className="p-4 flex-1 flex flex-col bg-gradient-to-b from-slate-900/40 to-slate-950/60">
                          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-800/80 border border-white/10 text-slate-300">{course.grade || ''}</span>
                            {course.subject && <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">{course.subject}</span>}
                          </div>
                          <h3 className="font-black text-white text-sm sm:text-base leading-snug group-hover:text-emerald-300 transition-colors">{course.title}</h3>
                          <div className="flex items-center justify-between mt-auto pt-3 border-t border-white/5">
                            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1"><BookOpen size={12} />دخول للمادة</span>
                            <svg className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
                {filtered.length === 0 && !loading && (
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
