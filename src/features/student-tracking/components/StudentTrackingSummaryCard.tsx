import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Clock,
  HardDrive,
  RefreshCw,
  Wifi,
  WifiOff,
  ArrowLeft,
} from 'lucide-react';
import { FeatureGuard } from '../../core/FeatureGuard';
import { useStudentTrackingAgent } from '../hooks/useStudentTrackingAgent';
import type { StudentTrackingSummary } from '../types';
import { formatRelativeTime } from '../../../lib/utils';

export interface StudentTrackingSummaryCardProps {
  variant?: 'compact' | 'detailed';
  summaryOverride?: StudentTrackingSummary | null;
  pendingSyncCountOverride?: number;
  showCourseProgress?: boolean;
}

export const StudentTrackingSummaryCard: React.FC<StudentTrackingSummaryCardProps> = ({
  variant = 'compact',
  summaryOverride,
  pendingSyncCountOverride,
  showCourseProgress = true,
}) => {
  const navigate = useNavigate();
  const {
    isEnabled,
    isOnline,
    pendingSyncCount: hookPending,
    isSyncing,
    summary: hookSummary,
    recentStatements,
    syncNow,
    refreshSummary,
  } = useStudentTrackingAgent();

  useEffect(() => {
    if (isEnabled && summaryOverride === undefined) {
      void refreshSummary();
    }
  }, [isEnabled, summaryOverride, refreshSummary]);

  const summary = summaryOverride ?? hookSummary ?? {
    todayMinutes: 0,
    weeklyMinutes: 0,
    onlineSessionsCount: 0,
    offlineSessionsCount: 0,
    onlineMinutes: 0,
    offlineMinutes: 0,
    courseviewerAssetsCount: 0,
    lastActiveAt: null,
  };
  const pendingCount = pendingSyncCountOverride ?? hookPending;

  return (
    <FeatureGuard feature="student-tracking" mode="inline" showDisabledNotice={false}>
      {variant === 'compact' ? (
        <div
          className="rounded-2xl bg-slate-900/70 border border-white/10 p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md"
          dir="rtl"
        >
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs">
            <div className="flex items-center gap-2 font-black text-white">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span>وقت المذاكرة اليوم: {summary.todayMinutes} دقيقة</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-xl">
              <Wifi className="w-3 h-3" />
              <span>متصل: {summary.onlineSessionsCount} ({summary.onlineMinutes} د)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-xl">
              <WifiOff className="w-3 h-3" />
              <span>أوفلاين: {summary.offlineSessionsCount} ({summary.offlineMinutes} د)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-xl">
              <HardDrive className="w-3 h-3" />
              <span>CourseViewer2: {summary.courseviewerAssetsCount}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={!isOnline || isSyncing}
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-[11px] font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>مزامنة ({pendingCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/progress')}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>سجل التتبع</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5"
          dir="rtl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  تتبع الجلسات والأنشطة (xAPI متصل / أوفلاين)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {summary.lastActiveAt
                    ? `آخر نشاط مسجل: ${formatRelativeTime(summary.lastActiveAt)}`
                    : 'تتبع تلقائي لدروسك وأصول CourseViewer2'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  isOnline
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30'
                    : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30'
                }`}
              >
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{isOnline ? 'متصل الآن' : 'وضع عدم الاتصال'}</span>
              </span>
              {pendingCount > 0 && (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  disabled={!isOnline || isSyncing}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>مزامنة الأوفلاين ({pendingCount})</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>وقت المذاكرة اليوم</span>
                <Clock className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">{summary.todayMinutes} د</div>
              <div className="text-[11px] text-slate-500">الأسبوع: {summary.weeklyMinutes} دقيقة</div>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <span>متصل بالإنترنت</span>
                <Wifi className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">{summary.onlineSessionsCount}</div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300">{summary.onlineMinutes} دقيقة مسجلة</div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-300">
                <span>بدون إنترنت</span>
                <WifiOff className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">{summary.offlineSessionsCount}</div>
              <div className="text-[11px] text-amber-700 dark:text-amber-300">{summary.offlineMinutes} دقيقة محفوظة</div>
            </div>

            <div className="p-4 rounded-xl bg-cyan-50/70 dark:bg-cyan-500/10 border border-cyan-200/70 dark:border-cyan-500/20 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold text-cyan-700 dark:text-cyan-300">
                <span>أصول CourseViewer2</span>
                <HardDrive className="w-4 h-4 text-cyan-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">{summary.courseviewerAssetsCount}</div>
              <div className="text-[11px] text-cyan-700 dark:text-cyan-300">دروس مخزنة محلياً</div>
            </div>
          </div>

          {showCourseProgress && summary.courseProgress && summary.courseProgress.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h4 className="text-xs font-black text-slate-600 dark:text-slate-300">
                التقدم حسب المادة والوحدة
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {summary.courseProgress.slice(0, 4).map((course, idx) => (
                  <div
                    key={course.courseSlug || course.courseId || idx}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {course.courseTitle}
                      </span>
                      <span className="text-xs font-black text-sky-600 dark:text-sky-400 shrink-0">
                        {course.progressPercent}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-500 rounded-full"
                        style={{ width: `${course.progressPercent}%` }}
                      />
                    </div>
                    {course.units.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {course.units.slice(0, 4).map((u, uIdx) => (
                          <span
                            key={u.unitId || u.unitCode || uIdx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                          >
                            <span className="truncate max-w-[160px]">{u.unitTitle}</span>
                            <span className="text-sky-600 dark:text-sky-400 font-mono">{u.progressPercent}%</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {summary.recentSessions && summary.recentSessions.length > 0 && (
            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-black text-slate-600 dark:text-slate-300">أحدث جلسات المذاكرة</h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {summary.recentSessions.slice(0, 5).map((s, idx) => (
                  <div
                    key={s.clientSessionId || s.id || idx}
                    className="p-3 flex items-center justify-between gap-3 text-xs bg-white dark:bg-slate-900/60"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          s.connectivityMode === 'offline'
                            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300'
                        }`}
                      >
                        {s.connectivityMode === 'offline' ? 'أوفلاين' : 'متصل'}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                        {s.courseTitle || s.courseSlug || 'مقرر'} • {s.unitTitle || s.lessonCode || s.activityType || 'جلسة'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-slate-500">
                      <span className="font-mono">{Math.max(1, Math.round((s.activeSeconds || 0) / 60))} د</span>
                      <span>{formatRelativeTime(s.startedAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {recentStatements.length > 0 && (
            <div className="space-y-2 pt-1">
              <h4 className="text-xs font-black text-slate-600 dark:text-slate-300">أحدث أنشطة xAPI المسجلة</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recentStatements.map((st, idx) => (
                  <div
                    key={st.id || st.client_statement_id || idx}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                        (st.connectivity_mode || 'online') === 'offline'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                      }`}>
                        {(st.connectivity_mode || 'online') === 'offline' ? 'أوفلاين' : 'متصل'}
                      </span>
                      <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                        {st.metadata?.lesson_title || st.metadata?.unit_title || st.metadata?.course_title || st.activity_id}
                      </span>
                    </div>
                    <span className="text-slate-400 shrink-0 font-mono">
                      {st.score !== null && st.score !== undefined ? `${st.score}%` : st.verb}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </FeatureGuard>
  );
};
