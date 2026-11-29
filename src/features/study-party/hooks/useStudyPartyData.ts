import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import { useAppContext } from '../../../context/AppContext';
import { useSubscription } from '../../../hooks/useSubscription';
import { resolveApiUrl } from '../../../lib/apiOrigin';
import type {
  HonorEntry,
  LiveClassSession,
  StudyTaskItem
} from '../types';

const getTodayKey = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getDailyPomodoroCount = (): number => {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(`lms_pomodoro_daily_${getTodayKey()}`);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
};

export const incrementDailyPomodoroCount = (): number => {
  const next = getDailyPomodoroCount() + 1;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`lms_pomodoro_daily_${getTodayKey()}`, String(next));
      window.dispatchEvent(new CustomEvent('lms_pomodoro_completed', { detail: { count: next } }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
};

export function useStudyPartyData() {
  const { user, profile, isGuest } = useAuth();
  const { selectedGrade, activeTerm, userXp, userStreak } = useAppContext();
  const { gemsBalance } = useSubscription();

  const [liveSessions, setLiveSessions] = useState<LiveClassSession[]>([]);
  const [honorBoard, setHonorBoard] = useState<HonorEntry[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingHonor, setLoadingHonor] = useState(false);
  const [todaySessions, setTodaySessions] = useState<number>(() => getDailyPomodoroCount());

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  const tasksStorageKey = useMemo(() => `lms_study_party_tasks_${getTodayKey()}`, []);
  const [tasks, setTasks] = useState<StudyTaskItem[]>(() => {
    if (typeof localStorage === 'undefined') return [];
    try {
      const saved = localStorage.getItem(tasksStorageKey);
      return saved ? (JSON.parse(saved) as StudyTaskItem[]) : [];
    } catch {
      return [];
    }
  });

  // Persist tasks to localStorage
  useEffect(() => {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(tasksStorageKey, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }, [tasks, tasksStorageKey]);

  // Listen to Pomodoro completions across components
  useEffect(() => {
    const onPomodoroComplete = (e: Event) => {
      const custom = e as CustomEvent<{ count?: number }>;
      if (typeof custom.detail?.count === 'number') {
        setTodaySessions(custom.detail.count);
      } else {
        setTodaySessions(getDailyPomodoroCount());
      }
    };
    window.addEventListener('lms_pomodoro_completed', onPomodoroComplete);
    return () => window.removeEventListener('lms_pomodoro_completed', onPomodoroComplete);
  }, []);

  // Fetch real live / scheduled public class sessions from Supabase
  const fetchLiveSessions = useCallback(async () => {
    if (isMountedRef.current) setLoadingSessions(true);
    try {
      const cutoffIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('class_sessions')
        .select('id, title, description, scheduled_at, duration_minutes, status, share_token, session_type, network_profile, active_peers_count, class_courses(subject, grade, profiles:teacher_id(full_name))')
        .eq('is_private', false)
        .or(`status.eq.live,and(status.eq.scheduled,scheduled_at.gte.${cutoffIso})`)
        .order('scheduled_at', { ascending: true })
        .limit(6);

      if (!isMountedRef.current) return;
      if (!error && Array.isArray(data)) {
        const mapped: LiveClassSession[] = data.map((row: any) => {
          const cc = Array.isArray(row.class_courses) ? row.class_courses[0] : row.class_courses;
          const teacherProf = cc?.profiles ? (Array.isArray(cc.profiles) ? cc.profiles[0] : cc.profiles) : null;
          return {
            id: row.id,
            title: row.title,
            description: row.description,
            subject: cc?.subject || null,
            grade: cc?.grade || null,
            teacher_name: teacherProf?.full_name || null,
            scheduled_at: row.scheduled_at,
            duration_minutes: row.duration_minutes || 60,
            status: row.status,
            share_token: row.share_token,
            session_type: row.session_type,
            network_profile: row.network_profile,
            active_peers_count: row.active_peers_count || 0
          };
        });
        setLiveSessions(mapped);
      } else {
        setLiveSessions([]);
      }
    } catch {
      if (isMountedRef.current) setLiveSessions([]);
    } finally {
      if (isMountedRef.current) setLoadingSessions(false);
    }
  }, []);

  // Fetch real Honor Board from /api/leaderboard when authenticated
  const fetchHonorBoard = useCallback(async () => {
    if (isGuest || !user) {
      if (isMountedRef.current) {
        setHonorBoard([]);
        setLoadingHonor(false);
      }
      return;
    }
    if (isMountedRef.current) setLoadingHonor(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        if (isMountedRef.current) setHonorBoard([]);
        return;
      }
      const res = await fetch(resolveApiUrl('/api/leaderboard'), {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });
      if (!res.ok) {
        if (isMountedRef.current) setHonorBoard([]);
        return;
      }
      const json = await res.json();
      if (!isMountedRef.current) return;
      if (json.success && Array.isArray(json.leaderboard)) {
        const mapped: HonorEntry[] = json.leaderboard.slice(0, 5).map((item: any) => {
          const prof = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
          return {
            user_id: item.user_id,
            full_name: prof?.full_name || 'طالب متميز',
            avatar_url: prof?.avatar_url || null,
            total_xp: item.total_xp || 0,
            level: item.level || 1
          };
        });
        setHonorBoard(mapped);
      }
    } catch {
      if (isMountedRef.current) setHonorBoard([]);
    } finally {
      if (isMountedRef.current) setLoadingHonor(false);
    }
  }, [isGuest, user]);

  useEffect(() => {
    fetchLiveSessions();
    fetchHonorBoard();
  }, [fetchLiveSessions, fetchHonorBoard]);

  const addTask = useCallback((text: string, subject?: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTasks(prev => [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        done: false,
        subject,
        createdAt: new Date().toISOString()
      },
      ...prev
    ]);
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setTasks(prev => prev.map(t => (t.id === taskId ? { ...t, done: !t.done } : t)));
  }, []);

  const removeTask = useCallback((taskId: string) => {
    setTasks(prev => prev.filter(t => t.id !== taskId));
  }, []);

  const clearCompletedTasks = useCallback(() => {
    setTasks(prev => prev.filter(t => !t.done));
  }, []);

  return {
    userXp,
    userStreak,
    gemsBalance,
    todaySessions,
    activeGrade: profile?.grade || selectedGrade || '10',
    liveSessions,
    loadingSessions,
    refreshSessions: fetchLiveSessions,
    honorBoard,
    loadingHonor,
    tasks,
    addTask,
    toggleTask,
    removeTask,
    clearCompletedTasks
  };
}
