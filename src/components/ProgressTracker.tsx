import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { BookOpen, CheckCircle, Clock, Trophy, Loader2, ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { formatRelativeTime } from '../lib/utils';
import { StudentTrackingSummaryCard } from '../features/student-tracking';

interface CourseProgress {
  course_id: string;
  course_slug?: string | null;
  course_title: string;
  total_lessons: number;
  completed_lessons: number;
  average_score: number | null;
  last_activity_at?: string | null;
}

export const ProgressTracker: React.FC = () => {
  const { user, activeTenant } = useAuth();
  const navigate = useNavigate();
  const [progressData, setProgressData] = useState<CourseProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchProgress();

      // Subscribe to progress changes
      const channel = supabase
        .channel(`progress-tracker_${user.id}_${Math.random().toString(36).substring(7)}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'user_progress', filter: `user_id=eq.${user.id}` },
          () => fetchProgress()
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user, activeTenant?.id]);

  const fetchProgress = async () => {
    setLoading(true);
    try {
      // 1. Get all enrollments for the student (do not exclude general/cross-tenant courses)
      const { data: enrollments, error: enrollError } = await supabase
        .from('enrollments')
        .select('course_id, courses(title, slug)')
        .eq('user_id', user?.id);

      if (enrollError) throw enrollError;

      const courseProgress: CourseProgress[] = [];

      for (const enrollment of enrollments || []) {
        const courseId = enrollment.course_id;
        const courseMeta = Array.isArray(enrollment.courses)
          ? enrollment.courses[0]
          : (enrollment.courses as any);
        const courseTitle = courseMeta?.title || 'Unknown Course';
        const courseSlug = courseMeta?.slug || null;

        // 2. Get total lessons for this course
        const { data: lessons, error: lessonsError } = await supabase
          .from('lessons')
          .select('id, modules!inner(course_id)')
          .eq('modules.course_id', courseId);

        if (lessonsError) throw lessonsError;

        const totalLessons = lessons?.length || 0;

        // 3. Get completed lessons for this student in this course
        const lessonIds = lessons?.map(l => l.id) || [];
        if (lessonIds.length > 0) {
          const { data: progress, error: progressError } = await supabase
            .from('user_progress')
            .select('status, score, updated_at, completion_date')
            .eq('user_id', user?.id)
            .in('lesson_id', lessonIds)
            .eq('status', 'completed');

          if (progressError) throw progressError;

          const completedLessons = progress?.length || 0;
          const scores = progress?.filter(p => p.score !== null).map(p => p.score as number) || [];
          const averageScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
          const latestTs = (progress || [])
            .map((p: any) => p.updated_at || p.completion_date)
            .filter(Boolean)
            .sort()
            .pop() || null;

          courseProgress.push({
            course_id: courseId,
            course_slug: courseSlug,
            course_title: courseTitle,
            total_lessons: totalLessons,
            completed_lessons: completedLessons,
            average_score: averageScore,
            last_activity_at: latestTs,
          });
        } else {
          courseProgress.push({
            course_id: courseId,
            course_slug: courseSlug,
            course_title: courseTitle,
            total_lessons: 0,
            completed_lessons: 0,
            average_score: null
          });
        }
      }

      setProgressData(courseProgress);
    } catch (error) {
      console.error('Error fetching progress:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">مستوى تقدمي</h2>
      </div>

      <StudentTrackingSummaryCard variant="detailed" />

      {progressData.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center shadow-sm">
          <div className="w-24 h-24 bg-sky-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Trophy className="w-12 h-12 text-sky-400" />
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-2">لا توجد مسارات تعليمية نشطة</h3>
          <p className="text-slate-500 mb-8 max-w-md mx-auto">لم تبدأ بأي دورات بعد. انطلق الآن واختر دورتك الأولى لتبدأ في تتبع تقدمك وجمع النقاط!</p>
          <button 
            onClick={() => navigate('/courses')}
            className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-8 rounded-xl transition-all shadow-lg shadow-sky-200"
          >
            تصفح الدورات المتاحة
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {progressData.map((course, index) => {
            const percentage = course.total_lessons > 0 
              ? Math.round((course.completed_lessons / course.total_lessons) * 100) 
              : 0;

            return (
              <motion.div
                key={course.course_id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{course.course_title}</h3>
                    <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-slate-500 font-medium">
                      <span className="flex items-center gap-1.5 bg-slate-50 px-3 py-1 rounded-lg">
                        <BookOpen className="w-4 h-4 text-slate-400" />
                        {course.total_lessons} دروس
                      </span>
                      <span className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-3 py-1 rounded-lg">
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                        {course.completed_lessons} مكتملة
                      </span>
                      {course.average_score !== null && (
                        <span className="flex items-center gap-1.5 bg-amber-50 text-amber-700 px-3 py-1 rounded-lg">
                          <Trophy className="w-4 h-4 text-amber-500" />
                          متوسط الدرجات: {Math.round(course.average_score)}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right bg-slate-50 p-4 rounded-xl border border-slate-100 min-w-[120px] flex flex-col items-center justify-center">
                    <div className="text-3xl font-black text-sky-600">{percentage}%</div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">التقدم العام</div>
                  </div>
                </div>

                <div className="relative h-3 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="absolute top-0 right-0 h-full bg-sky-500 rounded-full shadow-[0_0_12px_rgba(14,165,233,0.4)]"
                  />
                </div>

                <div className="mt-6 flex items-center justify-between pt-4 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
                    <Clock className="w-4 h-4" />
                    <span>
                      {course.last_activity_at
                        ? `آخر نشاط: ${formatRelativeTime(course.last_activity_at)}`
                        : 'جاهز لبدء المذاكرة'}
                    </span>
                  </div>
                  <button 
                    onClick={() => navigate(`/courses-v2/${course.course_slug || course.course_id}`)}
                    className="flex items-center gap-2 text-sky-600 font-bold text-sm hover:text-sky-700 hover:bg-sky-50 px-4 py-2 rounded-lg transition-all"
                  >
                    مواصلة التعلم
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
