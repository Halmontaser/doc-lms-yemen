import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, Routes, Route } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Loader2, Search, ChevronLeft, Layers, BookOpen, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { getSubjectIcon } from '../lib/subjectIcons';
import { CourseViewer } from './CourseViewer';

export const CourseListV2: React.FC = () => {
  const { activeTenant } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [semester, setSemester] = useState<string>('all');

  useEffect(() => {
    if (!activeTenant) return;
    setLoading(true);
    supabase.from('courses')
      .select('*')
      .eq('tenant_id', activeTenant.id)
      .neq('status', 'inactive')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setCourses(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [activeTenant]);

  const filtered = useMemo(() => courses.filter(c => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || c.title?.toLowerCase().includes(q) || c.subject?.toLowerCase().includes(q);
    return matchSearch;
  }), [courses, search]);

  return (
    <Routes>
      <Route path="/" element={
        <div className="w-full min-h-screen relative" dir="rtl">
          {/* Ambient background glows */}
          <div className="ambient-glow-1" />
          <div className="ambient-glow-2" />

          <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8 relative z-10 space-y-4 sm:space-y-6">
            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" size={20} />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ابحث عن مادة دراسية..."
                className="w-full pl-4 pr-10 py-3.5 bg-slate-900/80 backdrop-blur-md border border-white/10 rounded-2xl text-white text-sm font-bold placeholder-slate-500 focus:border-emerald-500/50 outline-none shadow-lg"
              />
            </div>

            {/* Semester Pills */}
            <div className="flex items-center gap-2 flex-wrap">
              {['all', 'p1', 'p2'].map(p => (
                <button
                  key={p}
                  onClick={() => setSemester(p)}
                  className={cn(
                    "px-4 py-1.5 rounded-xl text-xs font-bold transition-all border",
                    semester === p
                      ? "bg-emerald-500 text-white border-emerald-400 shadow-lg shadow-emerald-500/20"
                      : "glass-surface text-slate-300 border-white/10 hover:bg-white/10"
                  )}
                >
                  {p === 'all' ? 'الكل' : p === 'p1' ? 'الفصل الأول' : 'الفصل الثاني'}
                </button>
              ))}
            </div>

            {/* Course Grid */}
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filtered.map(course => {
                  const icon = getSubjectIcon(course.slug || '');
                  return (
                    <motion.button
                      key={course.id}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => navigate(`/courses-v2/${course.slug || course.id}`)}
                      className="group cursor-pointer text-right"
                    >
                      <div className="glass-surface rounded-2xl sm:rounded-3xl overflow-hidden h-full flex flex-col relative hover:border-emerald-500/30 transition-all duration-300 shadow-lg hover:shadow-xl">
                        {/* Cover */}
                        <div className="h-32 sm:h-40 bg-slate-900 relative overflow-hidden flex items-center justify-center border-b border-white/5">
                          <div
                            className="absolute inset-0 bg-gradient-to-br opacity-80 group-hover:opacity-95 transition-opacity duration-500 flex items-center justify-center"
                            style={{ backgroundColor: icon.color + '30' }}
                          >
                            <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-xl group-hover:scale-110 transition-all duration-300">
                              <span className="text-2xl">{icon.emoji}</span>
                            </div>
                          </div>
                        </div>

                        {/* Body */}
                        <div className="p-4 flex-1 flex flex-col bg-gradient-to-b from-slate-900/40 to-slate-950/60">
                          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-800/80 border border-white/10 text-slate-300">
                              {course.grade || ''}
                            </span>
                            {course.subject && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                                {course.subject}
                              </span>
                            )}
                          </div>

                          <h3 className="font-black text-white text-base leading-snug group-hover:text-emerald-300 transition-colors">
                            {course.title}
                          </h3>
                          <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                            {course.description || ''}
                          </p>

                          <div className="flex items-center justify-between mt-auto pt-3 border-t border-white/5">
                            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                              <BookOpen size={12} />
                              دخول للمادة
                            </span>
                            <ChevronLeft size={14} className="text-slate-500 group-hover:text-emerald-400 transition-colors" />
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}

            {!loading && filtered.length === 0 && (
              <div className="text-center py-20 text-slate-400">
                <BookOpen className="w-16 h-16 mx-auto mb-4 opacity-30" />
                <p className="text-lg font-bold">لا توجد مواد مطابقة</p>
              </div>
            )}
          </main>
        </div>
      } />
      <Route path="/:courseSlug/*" element={
        <CourseViewer onBack={() => navigate('/courses-v2')} />
      } />
    </Routes>
  );
};
