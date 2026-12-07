import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Clock, CheckCircle2, Brain, BookOpen, AlertCircle, RefreshCw, Sparkles, Trophy, Wifi, WifiOff, HardDrive } from 'lucide-react';
import { formatRelativeTime } from '../lib/utils';
import { toApiUrl } from '../lib/apiConfig';
import { motion } from 'motion/react';

export interface XapiStatementItem {
  id: string;
  user_id: string;
  verb: string;
  activity_id: string;
  activity_type: string | null;
  score: number | null;
  max_score: number | null;
  success: boolean | null;
  completion: boolean | null;
  duration: string | null;
  connectivity_mode?: 'online' | 'offline' | 'hybrid';
  asset_source?: string;
  occurred_at?: string;
  created_at: string;
  metadata: any;
}

interface ParentActivityStreamProps {
  studentId: string;
  studentName?: string;
  initialActivities?: XapiStatementItem[];
}

export const ParentActivityStream: React.FC<ParentActivityStreamProps> = ({
  studentId,
  studentName,
  initialActivities,
}) => {
  const [activities, setActivities] = useState<XapiStatementItem[]>(initialActivities || []);
  const [loading, setLoading] = useState(!initialActivities);
  const [filter, setFilter] = useState<'all' | 'online' | 'offline' | 'quizzes' | 'lessons'>('all');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (initialActivities) {
      setActivities(initialActivities);
      setLoading(false);
      return;
    }
    fetchActivities();

    // Self-contained live xAPI stream subscription for this student
    try {
      const channel = supabase
        .channel(`parent_stream_${studentId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'xapi_statements',
            filter: `user_id=eq.${studentId}`,
          },
      () => {
        void fetchActivities(true);
      }
    )
    .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  } catch {
    return undefined;
  }
}, [studentId, initialActivities]);

  const fetchActivities = async (silent = false) => {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    try {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          const res = await fetch(toApiUrl(`/api/parent/child-tracking/${encodeURIComponent(studentId)}`), {
            headers: { Authorization: `Bearer ${session.access_token}` },
          });
          if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
            const json = await res.json();
            if (json?.success && Array.isArray(json.statements)) {
              setActivities(json.statements);
              return;
            }
          }
        }
      } catch {
        // Fallback to direct Supabase query
      }

      const { data, error } = await supabase
        .from('xapi_statements')
        .select('*')
        .eq('user_id', studentId)
        .order('created_at', { ascending: false })
        .limit(40);

      if (error) throw error;
      setActivities(data || []);
    } catch (err) {
      console.error('Error fetching activities:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchActivities();
  };

  const filteredActivities = activities.filter(a => {
    const mode = a.connectivity_mode || a.metadata?.connectivity_mode || 'online';
    if (filter === 'online') return mode === 'online';
    if (filter === 'offline') return mode === 'offline';
    if (filter === 'quizzes') return a.verb === 'score' || a.verb === 'scored' || a.verb === 'passed' || a.verb === 'failed' || a.activity_type === 'quiz' || a.activity_type === 'assessment' || a.activity_type === 'test';
    if (filter === 'lessons') return a.activity_type === 'lesson' || a.activity_type === 'classrooms' || a.activity_type === 'printed' || a.verb === 'end' || a.verb === 'completed' || a.verb === 'start' || a.verb === 'initialized';
    return true;
  });

  const getVerbBadge = (activity: XapiStatementItem) => {
    if (activity.verb === 'score' || activity.verb === 'scored' || activity.verb === 'passed' || activity.verb === 'failed') {
      const isHigh = (activity.score || 0) >= 80 || activity.verb === 'passed';
      return {
        icon: Brain,
        color: isHigh ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20' : 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/20',
        label: 'اختبار تقويمي'
      };
    }
    if (activity.verb === 'end' || activity.verb === 'completed') {
      return {
        icon: CheckCircle2,
        color: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10 border-teal-200 dark:border-teal-500/20',
        label: 'إكمال نشاط'
      };
    }
    if (activity.verb === 'start' || activity.verb === 'initialized' || activity.verb === 'resumed') {
      return {
        icon: BookOpen,
        color: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20',
        label: 'بدء مذاكرة'
      };
    }
    return {
      icon: Sparkles,
      color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20',
      label: 'نشاط تفاعلي'
    };
  };

  const getActivityTitle = (activity: XapiStatementItem) => {
    const rawName = activity.metadata?.activity_name || activity.metadata?.lesson_title || activity.activity_id;
    if (!rawName) return 'محتوى تعليمي تفاعلي';
    return String(rawName).replace(/[_-]/g, ' ');
  };

  const getActivityDescription = (activity: XapiStatementItem) => {
    const name = getActivityTitle(activity);
    const subject = activity.metadata?.subject_name ? `في مادة ${activity.metadata.subject_name}` : '';

    switch (activity.verb) {
      case 'score':
      case 'scored':
      case 'passed':
      case 'failed':
        return `أنجز اختبار "${name}" ${subject} وحقق نتيجة ${activity.score ?? 0} من ${activity.max_score || 100} نقطة.`;
      case 'suspended':
        return `أوقف مؤقتاً جلسة مذاكرة في "${name}" ${subject}.`;
      case 'end':
      case 'completed':
        return `أتم بنجاح دراسة واستيعاب "${name}" ${subject}.`;
      case 'start':
      case 'initialized':
      case 'resumed':
        return `بدأ جلسة مذاكرة في "${name}" ${subject}.`;
      default:
        return `تفاعل بنشاط مع "${name}" ${subject}.`;
    }
  };

  if (loading) {
    return (
      <div className="space-y-3 py-4" dir="rtl">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-16 bg-slate-100 dark:bg-slate-800 animate-pulse rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-right font-sans" dir="rtl">
      {/* Header with Title and Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-2 text-base sm:text-lg">
            <Clock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>سجل النشاط والمذاكرة المباشر</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-black text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>مباشر Live</span>
            </span>
            {studentName && (
              <span className="text-xs font-semibold text-slate-400">({studentName})</span>
            )}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            تتبع لحظي للدروس التي يذاكرها ابنك، والاختبارات التي ينجزها والوقت المستغرق.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex-wrap">
            {([
              { id: 'all', label: 'الكل' },
              { id: 'online', label: 'متصل' },
              { id: 'offline', label: 'أوفلاين' },
              { id: 'quizzes', label: 'الاختبارات' },
              { id: 'lessons', label: 'الدروس' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  filter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            title="تحديث الأنشطة"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
        </div>
      </div>

      {filteredActivities.length === 0 ? (
        <div className="text-center py-12 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2">
          <AlertCircle className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h5 className="text-sm font-bold text-slate-700 dark:text-slate-300">لا توجد أنشطة مسجلة حديثاً</h5>
          <p className="text-xs text-slate-400 max-w-xs mx-auto">
            ستظهر هنا الدروس والاختبارات التفاعلية بمجرد أن يبدأ الابن المذاكرة على المنصة.
          </p>
        </div>
      ) : (
        <div className="relative border-r-2 border-slate-100 dark:border-slate-800 mr-3.5 sm:mr-4 space-y-4 pt-2">
          {filteredActivities.map((activity, index) => {
            const badge = getVerbBadge(activity);
            const Icon = badge.icon;
            return (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.04 }}
                key={activity.id}
                className="relative pr-6 sm:pr-8"
              >
                {/* Node dot on timeline */}
                <div className={`absolute -right-[13px] top-3.5 p-1 rounded-full border bg-white dark:bg-slate-900 shadow-sm ${badge.color}`}>
                  <Icon className="w-4 h-4" />
                </div>

                {/* Activity Card */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow transition-all space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${badge.color}`}>
                        {badge.label}
                      </span>
                      {(activity.connectivity_mode || activity.metadata?.connectivity_mode) === 'offline' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20">
                          <WifiOff className="w-3 h-3" />
                          <span>بدون إنترنت</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20">
                          <Wifi className="w-3 h-3" />
                          <span>متصل</span>
                        </span>
                      )}
                      {(activity.asset_source || activity.metadata?.asset_source) === 'courseviewer2_localdb' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/20">
                          <HardDrive className="w-3 h-3" />
                          <span>CourseViewer2</span>
                        </span>
                      )}
                    </div>

                    <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(activity.occurred_at || activity.created_at)}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 leading-relaxed">
                    {getActivityDescription(activity)}
                  </p>

                  {activity.score !== null && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-black">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>الدرجة المحققة: {activity.score} / {activity.max_score || 100}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
