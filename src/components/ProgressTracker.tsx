import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useOptionalAuth } from '../context/AuthContext';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  HardDrive,
  Layers,
  Loader2,
  Search,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { formatRelativeTime } from '../lib/utils';
import {
  StudentTrackingSummaryCard,
  useStudentTrackingAgent,
  type CourseTrackingProgress,
  type UnitTrackingProgress,
} from '../features/student-tracking';

type FilterMode = 'all' | 'in_progress' | 'completed';

function normalizeUnitCodeSafe(raw?: string | null, fallbackIndex = 0): string {
  const cleaned = String(raw || '').trim().toLowerCase().split('_').pop() || '';
  return cleaned || `u${fallbackIndex + 1}`;
}

function getProgressBarColor(percent: number): string {
  if (percent >= 80) return 'bg-emerald-500';
  if (percent >= 40) return 'bg-sky-500';
  if (percent > 0) return 'bg-amber-500';
  return 'bg-slate-300 dark:bg-slate-700';
}

function getProgressBadgeClasses(percent: number): string {
  if (percent >= 80) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';
  }
  if (percent >= 40) {
    return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30';
  }
  if (percent > 0) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
  }
  return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
}

export interface ProgressTrackerProps {
  initialCourses?: CourseTrackingProgress[];
}

export const ProgressTracker: React.FC<ProgressTrackerProps> = ({ initialCourses }) => {
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const activeTenant = auth?.activeTenant ?? null;
  const navigate = useNavigate();
  const {
    isEnabled: isTrackingEnabled,
    courseProgress: trackedCourses,
    refreshSummary,
  } = useStudentTrackingAgent();

  const [fallbackCourses, setFallbackCourses] = useState<CourseTrackingProgress[]>([]);
  const [loading, setLoading] = useState(!initialCourses);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    (initialCourses || []).slice(0, 2).forEach((c) => {
      init[c.courseSlug || c.courseId || c.courseTitle] = true;
    });
    return init;
  });
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchFallbackProgressFromSupabase = useCallback(async (): Promise<CourseTrackingProgress[]> => {
    if (!user?.id) return [];

    const { data: enrollments, error: enrollError } = await supabase
      .from('enrollments')
      .select('course_id, courses(id, title, slug, metadata)')
      .eq('user_id', user.id);

    if (enrollError) throw enrollError;
    if (!enrollments || enrollments.length === 0) return [];

    const courseIds = enrollments.map((e: any) => e.course_id).filter(Boolean);
    const [modulesRes, progressRes] = await Promise.all([
      supabase
        .from('modules')
        .select('id, course_id, title, slug, order_index, metadata, lessons(id)')
        .in('course_id', courseIds)
        .order('order_index', { ascending: true }),
      supabase
        .from('user_progress')
        .select('lesson_id, status, score, updated_at, completion_date')
        .eq('user_id', user.id),
    ]);

    const progressByLesson = new Map<string, any>();
    for (const row of progressRes.data || []) {
      if (row?.lesson_id) progressByLesson.set(String(row.lesson_id), row);
    }

    const modulesByCourse = new Map<string, any[]>();
    for (const mod of modulesRes.data || []) {
      const cid = String(mod.course_id || '');
      const list = modulesByCourse.get(cid) || [];
      list.push(mod);
      modulesByCourse.set(cid, list);
    }

    const result: CourseTrackingProgress[] = [];
    for (const enrollment of enrollments) {
      const courseMeta = Array.isArray(enrollment.courses)
        ? enrollment.courses[0]
        : (enrollment.courses as any);
      const cid = String(enrollment.course_id);
      const courseSlug = String(courseMeta?.slug || cid);
      const courseTitle = String(courseMeta?.title || courseSlug);
      const mods = (modulesByCourse.get(cid) || []).sort(
        (a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)
      );

      const units: UnitTrackingProgress[] = [];
      let totalLessons = 0;
      let completedLessons = 0;
      let completedUnits = 0;
      let courseLatestTs: string | null = null;
      const courseScores: number[] = [];

      mods.forEach((m: any, idx: number) => {
        const lessonIds = Array.isArray(m.lessons) ? m.lessons.map((l: any) => String(l.id)).filter(Boolean) : [];
        let uCompleted = 0;
        let uInProgress = 0;
        let uLatest: string | null = null;
        const uScores: number[] = [];

        for (const lid of lessonIds) {
          const prog = progressByLesson.get(lid);
          if (!prog) continue;
          const ts = String(prog.completion_date || prog.updated_at || '');
          if (ts && (!uLatest || ts > uLatest)) uLatest = ts;
          if (prog.status === 'completed') uCompleted += 1;
          else uInProgress += 1;
          if (typeof prog.score === 'number' && Number.isFinite(prog.score)) {
            const pct = Math.max(0, Math.min(100, Math.round(prog.score)));
            uScores.push(pct);
            courseScores.push(pct);
          }
        }

        const uTotal = lessonIds.length;
        const uPercent = uTotal > 0 ? Math.min(100, Math.round((uCompleted / uTotal) * 100)) : 0;
        if (uTotal > 0 && uCompleted >= uTotal) completedUnits += 1;
        totalLessons += uTotal;
        completedLessons += uCompleted;
        if (uLatest && (!courseLatestTs || uLatest > courseLatestTs)) courseLatestTs = uLatest;

        const unitCode = normalizeUnitCodeSafe(m.slug || m.metadata?.unit_code, idx);
        units.push({
          unitId: String(m.id),
          unitCode,
          unitTitle: String(m.title || m.metadata?.unit_name || `الوحدة ${idx + 1}`),
          orderIndex: typeof m.order_index === 'number' ? m.order_index : idx,
          totalLessons: uTotal,
          completedLessons: uCompleted,
          verifiedCompletedLessons: uCompleted,
          inProgressLessons: uInProgress,
          progressPercent: uPercent,
          studyMinutes: 0,
          onlineMinutes: 0,
          offlineMinutes: 0,
          sessionsCount: 0,
          averageScore: uScores.length > 0 ? Math.round(uScores.reduce((a, b) => a + b, 0) / uScores.length) : null,
          offlineAssetsCount: 0,
          lastActiveAt: uLatest,
        });
      });

      const progressPercent = totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;
      result.push({
        courseId: cid,
        courseSlug,
        courseTitle,
        subjectCode: courseMeta?.metadata?.subject_code || null,
        totalUnits: units.length,
        completedUnits,
        totalLessons,
        completedLessons,
        verifiedCompletedLessons: completedLessons,
        inProgressLessons: 0,
        progressPercent,
        studyMinutes: 0,
        onlineMinutes: 0,
        offlineMinutes: 0,
        sessionsCount: 0,
        averageScore: courseScores.length > 0 ? Math.round(courseScores.reduce((a, b) => a + b, 0) / courseScores.length) : null,
        offlineAssetsCount: 0,
        lastActiveAt: courseLatestTs,
        units,
      });
    }

    return result;
  }, [user?.id]);

  const loadProgress = useCallback(async () => {
    if (initialCourses) {
      setLoading(false);
      return;
    }
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [apiSummary, directFallback] = await Promise.all([
        isTrackingEnabled ? refreshSummary().catch(() => null) : Promise.resolve(null),
        fetchFallbackProgressFromSupabase().catch(() => []),
      ]);
      if (!apiSummary?.courseProgress?.length && directFallback.length > 0) {
        setFallbackCourses(directFallback);
      } else if (directFallback.length > 0) {
        setFallbackCourses(directFallback);
      }
    } catch (error) {
      console.error('Error fetching progress:', error);
    } finally {
      setLoading(false);
    }
  }, [initialCourses, user?.id, isTrackingEnabled, refreshSummary, fetchFallbackProgressFromSupabase]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress, activeTenant?.id]);

  useEffect(() => {
    if (initialCourses || !user?.id) return;

    const scheduleRefresh = () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        void loadProgress();
      }, 1200);
    };

    const channel = supabase
      .channel(`progress-tracker_${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_progress', filter: `user_id=eq.${user.id}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'student_study_sessions', filter: `user_id=eq.${user.id}` },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      void supabase.removeChannel(channel);
    };
  }, [initialCourses, user?.id, loadProgress]);

  const courses: CourseTrackingProgress[] = useMemo(() => {
    if (initialCourses) return initialCourses;
    if (trackedCourses.length > 0) return trackedCourses;
    return fallbackCourses;
  }, [initialCourses, trackedCourses, fallbackCourses]);

  // Expand top 2 courses by default on first load
  useEffect(() => {
    if (courses.length === 0) return;
    setExpandedCourses((prev) => {
      if (Object.keys(prev).length > 0) return prev;
      const next: Record<string, boolean> = {};
      courses.slice(0, 2).forEach((c) => {
        next[c.courseSlug || c.courseId || c.courseTitle] = true;
      });
      return next;
    });
  }, [courses]);

  const toggleCourseExpanded = (courseKey: string) => {
    setExpandedCourses((prev) => ({
      ...prev,
      [courseKey]: !prev[courseKey],
    }));
  };

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      if (filter === 'completed' && c.progressPercent < 100) return false;
      if (filter === 'in_progress' && (c.progressPercent >= 100 || (c.completedLessons === 0 && c.studyMinutes === 0 && c.inProgressLessons === 0))) {
        return false;
      }
      if (q) {
        const matchesCourse =
          c.courseTitle.toLowerCase().includes(q) ||
          c.courseSlug.toLowerCase().includes(q);
        const matchesUnit = c.units.some((u) => u.unitTitle.toLowerCase().includes(q));
        return matchesCourse || matchesUnit;
      }
      return true;
    });
  }, [courses, filter, searchQuery]);

  const overallStats = useMemo(() => {
    const totalCourses = courses.length;
    const totalUnits = courses.reduce((acc, c) => acc + c.totalUnits, 0);
    const completedUnits = courses.reduce((acc, c) => acc + c.completedUnits, 0);
    const totalLessons = courses.reduce((acc, c) => acc + c.totalLessons, 0);
    const completedLessons = courses.reduce((acc, c) => acc + c.completedLessons, 0);
    const totalMinutes = courses.reduce((acc, c) => acc + c.studyMinutes, 0);
    const overallPercent = totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;
    const scored = courses.map((c) => c.averageScore).filter((s): s is number => typeof s === 'number');
    const avgScore = scored.length > 0 ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
    return {
      totalCourses,
      totalUnits,
      completedUnits,
      totalLessons,
      completedLessons,
      totalMinutes,
      overallPercent,
      avgScore,
    };
  }, [courses]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">مستوى تقدمي وإنجازات المقررات</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            تتبع تفصيلي لنسب الإنجاز حسب المقرر والوحدة الدراسية (متصل وبدون إنترنت)
          </p>
        </div>
      </div>

      <StudentTrackingSummaryCard variant="detailed" showCourseProgress={false} />

      {courses.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">نسبة الإنجاز الكلية</div>
            <div className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1">
              {overallStats.overallPercent}%
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              عبر {overallStats.totalCourses} مقررات نشطة
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">الوحدات المكتملة</div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {overallStats.completedUnits} <span className="text-sm font-bold text-slate-400">/ {overallStats.totalUnits}</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">وحدة دراسية</div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">الدروس المنجزة</div>
            <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
              {overallStats.completedLessons} <span className="text-sm font-bold text-slate-400">/ {overallStats.totalLessons}</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">درساً مكتملاً</div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">متوسط الدرجات والوقت</div>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
              {overallStats.avgScore !== null ? `${overallStats.avgScore}%` : `${overallStats.totalMinutes} د`}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {overallStats.avgScore !== null ? `إجمالي المذاكرة: ${overallStats.totalMinutes} دقيقة` : 'إجمالي وقت المذاكرة'}
            </div>
          </div>
        </div>
      )}

      {courses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 p-10 sm:p-12 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
          <div className="w-20 h-20 bg-sky-50 dark:bg-sky-500/10 rounded-full flex items-center justify-center mx-auto mb-5">
            <Trophy className="w-10 h-10 text-sky-500 dark:text-sky-400" />
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mb-2">لا توجد مسارات تعليمية نشطة</h3>
          <p className="text-slate-500 dark:text-slate-400 mb-7 max-w-md mx-auto text-sm">
            لم تبدأ بأي مقررات بعد. اختر مقررك الدراسي لتظهر هنا نسب الإنجاز التفصيلية لكل مقرر ووحدة دراسية.
          </p>
          <button
            type="button"
            onClick={() => navigate('/courses-v2')}
            className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-7 rounded-xl transition-all shadow-lg shadow-sky-500/20 cursor-pointer"
          >
            <span>تصفح المناهج الدراسية</span>
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 rounded-xl w-fit">
              {([
                { id: 'all', label: `الكل (${courses.length})` },
                { id: 'in_progress', label: 'قيد الدراسة' },
                { id: 'completed', label: 'مكتملة' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    filter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {courses.length > 2 && (
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن مقرر أو وحدة..."
                  className="w-full pr-9 pl-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
            )}
          </div>

          {/* Course Cards Grouped with Units */}
          {filteredCourses.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                لا توجد مقررات مطابقة للبحث أو التصفية الحالية
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-bold hover:bg-sky-100 dark:hover:bg-sky-500/25 transition-colors cursor-pointer"
              >
                إظهار جميع المقررات
              </button>
            </div>
          ) : (
          <div className="grid grid-cols-1 gap-5">
            {filteredCourses.map((course, index) => {
              const courseKey = course.courseSlug || course.courseId || String(index);
              const isExpanded = Boolean(expandedCourses[courseKey]);
              const percentage = course.progressPercent;

              return (
                <motion.div
                  key={courseKey}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.06, 0.3) }}
                  className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all"
                >
                  {/* Course Header */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                          {course.courseTitle}
                        </h3>
                        {course.courseSlug && course.courseSlug !== course.courseTitle && (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {course.courseSlug}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-1 rounded-lg">
                          <Layers className="w-3.5 h-3.5 text-indigo-500" />
                          <span>{course.completedUnits} / {course.totalUnits} وحدات</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-lg">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{course.completedLessons} / {course.totalLessons} دروس</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 px-2.5 py-1 rounded-lg">
                          <Wifi className="w-3.5 h-3.5" />
                          <span>متصل: {course.onlineMinutes} د</span>
                        </span>
                        {course.offlineMinutes > 0 && (
                          <span className="inline-flex items-center gap-1.5 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2.5 py-1 rounded-lg">
                            <WifiOff className="w-3.5 h-3.5" />
                            <span>أوفلاين: {course.offlineMinutes} د</span>
                          </span>
                        )}
                        {course.averageScore !== null && (
                          <span className="inline-flex items-center gap-1.5 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2.5 py-1 rounded-lg">
                            <Trophy className="w-3.5 h-3.5 text-amber-500" />
                            <span>متوسط الدرجات: {course.averageScore}%</span>
                          </span>
                        )}
                        {course.offlineAssetsCount > 0 && (
                          <span className="inline-flex items-center gap-1.5 bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 px-2.5 py-1 rounded-lg">
                            <HardDrive className="w-3.5 h-3.5 text-cyan-500" />
                            <span>محفوظ أوفلاين: {course.offlineAssetsCount}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={`px-4 py-3 rounded-xl border min-w-[118px] flex flex-col items-center justify-center shrink-0 ${getProgressBadgeClasses(percentage)}`}>
                      <div className="text-2xl sm:text-3xl font-black">{percentage}%</div>
                      <div className="text-[11px] font-bold opacity-80 mt-0.5">التقدم العام</div>
                    </div>
                  </div>

                  {/* Course Progress Bar */}
                  <div className="relative h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${percentage}%` }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                      className={`h-full rounded-full ${getProgressBarColor(percentage)}`}
                    />
                  </div>

                  {/* Units Toggle + Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      {course.units.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleCourseExpanded(courseKey)}
                          className="inline-flex items-center gap-1.5 text-xs font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          <span>{isExpanded ? 'إخفاء تفاصيل الوحدات' : `عرض الوحدات (${course.units.length})`}</span>
                        </button>
                      )}
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {course.lastActiveAt
                            ? `آخر نشاط: ${formatRelativeTime(course.lastActiveAt)}`
                            : 'جاهز لبدء المذاكرة'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(`/courses-v2/${course.courseSlug || course.courseId}`)}
                      className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400 font-bold text-xs sm:text-sm hover:bg-sky-50 dark:hover:bg-sky-500/10 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer"
                    >
                      <span>مواصلة المقرر</span>
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Expanded Units List */}
                  {isExpanded && course.units.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-dashed border-slate-200 dark:border-slate-800 space-y-2.5">
                      {course.units.map((unit, uIdx) => (
                        <div
                          key={`${courseKey}_${unit.unitId || unit.unitCode}_${uIdx}`}
                          className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                                {uIdx + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                    {unit.unitTitle}
                                  </span>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                    {unit.unitCode}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  <span className="inline-flex items-center gap-1">
                                    <BookOpen className="w-3 h-3" />
                                    {unit.completedLessons} / {unit.totalLessons} دروس مكتملة
                                  </span>
                                  {unit.studyMinutes > 0 && (
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {unit.studyMinutes} دقيقة ({unit.onlineMinutes} متصل · {unit.offlineMinutes} أوفلاين)
                                    </span>
                                  )}
                                  {unit.averageScore !== null && (
                                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold">
                                      <Trophy className="w-3 h-3" />
                                      {unit.averageScore}%
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`px-2.5 py-1 rounded-lg border text-xs font-black ${getProgressBadgeClasses(unit.progressPercent)}`}>
                                {unit.progressPercent}%
                              </span>
                              <button
                                type="button"
                                onClick={() => navigate(`/courses-v2/${course.courseSlug || course.courseId}/${unit.unitCode}`)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                              >
                                فتح الوحدة
                              </button>
                            </div>
                          </div>

                          <div className="h-2 bg-slate-200/80 dark:bg-slate-900 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${getProgressBarColor(unit.progressPercent)}`}
                              style={{ width: `${unit.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
          )}
        </div>
      )}
    </div>
  );
};
