import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Loader2, ChevronLeft, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { resolveUnitIcon, resolveLessonIcon } from '../lib/subjectIcons';
import { LessonActivityViewer } from '../components/LessonActivityViewer';

export const CourseViewerV2: React.FC = () => {
  const { courseSlug, subSlug, unitSlug, lessonSlug } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState<any>(null);
  const [subcourses, setSubcourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedLesson, setSelectedLesson] = useState<any>(null);

  useEffect(() => {
    if (!courseSlug) return;
    setLoading(true);
    supabase.from('courses').select('*').eq('slug', courseSlug).single()
      .then(({ data: c }) => {
        setCourse(c);
        if (c) {
          supabase.from('sub_courses').select('*, modules(*, lessons(*))').eq('course_id', c.id).order('order_index')
            .then(({ data: scs }) => {
              const enriched = (scs || []).map(sc => ({
                ...sc,
                modules: (sc.modules || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((m: any) => ({
                  ...m,
                  lessons: (m.lessons || []).sort((a: any, b: any) => (a.order_index ?? 0) - (a.order_index ?? 0))
                }))
              }));
              setSubcourses(enriched);

              // Select lesson from URL params
              if (subSlug && unitSlug && lessonSlug) {
                const sc = enriched.find((s: any) => s.slug === subSlug);
                const mod = sc?.modules?.find((m: any) => m.slug === unitSlug);
                const les = mod?.lessons?.find((l: any) => l.slug === lessonSlug);
                if (les) setSelectedLesson(les);
              }
            });
        }
        setLoading(false);
      });
  }, [courseSlug]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#030712' }}>
      <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
    </div>
  );

  if (!course) return (
    <div className="min-h-screen flex items-center justify-center text-slate-400" style={{ background: '#030712' }} dir="rtl">
      لم يتم العثور على المقرر
    </div>
  );

  // Find first lesson if none selected
  const allLessons = subcourses.flatMap((sc: any) => sc.modules.flatMap((m: any) => m.lessons.map((l: any) => ({ ...l, module: m, subCourse: sc }))));
  const currentLesson = selectedLesson || allLessons[0];
  const activityData = currentLesson?.metadata?.activity_data;

  return (
    <div className="flex h-screen overflow-hidden" dir="rtl" style={{ background: '#030712' }}>
      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            className="w-72 lg:w-80 h-full bg-slate-900/95 backdrop-blur-2xl border-l border-white/10 flex flex-col shrink-0">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button onClick={() => navigate('/courses-v2')} className="p-1.5 rounded-lg hover:bg-white/10">
                  <ChevronLeft size={18} className="text-slate-300" />
                </button>
                <h2 className="font-bold text-white text-sm truncate">{course.title}</h2>
              </div>
              <button onClick={() => setSidebarOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 lg:hidden">
                <X size={18} className="text-slate-400" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {subcourses.map((sc: any, si: number) => (
                <div key={sc.id} className="space-y-2">
                  {subcourses.length > 1 && (
                    <h3 className="text-xs font-bold text-emerald-400 px-2">{sc.title}</h3>
                  )}
                  {sc.modules.map((mod: any, mi: number) => {
                    const UnitIcon = resolveUnitIcon(mod, undefined, course.subject);
                    return (
                      <div key={mod.id} className="space-y-1">
                        <div className="flex items-center gap-2 px-2 py-1 text-xs font-bold text-slate-300">
                          <UnitIcon size={14} />
                          <span>{mod.title}</span>
                        </div>
                        <div className="pr-4 border-r border-white/5 space-y-0.5">
                          {mod.lessons.map((les: any, li: number) => {
                            const LessonIcon = resolveLessonIcon(les, undefined, li);
                            const isActive = currentLesson?.id === les.id;
                            return (
                              <button key={les.id}
                                onClick={() => {
                                  setSelectedLesson(les);
                                  navigate(`/courses-v2/${courseSlug}/${sc.slug}/${mod.slug}/${les.slug}`);
                                }}
                                className={`w-full text-right p-2 rounded-lg text-xs transition-all flex items-center gap-2 ${isActive ? 'bg-emerald-500/20 text-white border border-emerald-500/30' : 'text-slate-400 hover:bg-white/5'}`}>
                                <LessonIcon size={14} />
                                <span className="truncate">{les.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main */}
      <div className="flex-1 overflow-y-auto">
        {!sidebarOpen && (
          <button onClick={() => setSidebarOpen(true)}
            className="absolute top-4 right-4 z-40 w-10 h-10 rounded-full bg-slate-800/80 backdrop-blur-md border border-white/10 flex items-center justify-center">
            <Menu size={18} className="text-slate-300" />
          </button>
        )}
        {activityData ? (
          <LessonActivityViewer data={activityData} settings={{ enable_videos: true, enable_games: true, enable_html_view: true, enable_classrooms: true, enable_comments: true }} />
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-500">
            <div className="text-center">
              <p className="text-lg mb-2">اختر درساً من القائمة الجانبية</p>
              <p className="text-sm text-slate-600">أو انتظر تحميل بيانات النشاط</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
