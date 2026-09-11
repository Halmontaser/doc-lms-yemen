import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

// ─── Types ────────────────────────────────────────────────────────
interface AppState {
  userRole: 'student' | 'teacher';
  setUserRole: (role: 'student' | 'teacher') => void;
  activeTerm: '1' | '2' | 'all';
  setActiveTerm: (term: '1' | '2' | 'all') => void;
  selectedGrade: string;
  setSelectedGrade: (grade: string) => void;
  selectedStage: string;
  setSelectedStage: (stage: string) => void;
  selectedSubject: string;
  setSelectedSubject: (subject: string) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  themeMode: 'dark' | 'light';
  setThemeMode: (mode: 'dark' | 'light') => void;
  toggleTheme: () => void;
  userXp: number;
  userStreak: number;
  visitedActivities: Record<string, boolean>;
  markActivityVisited: (lessonCode: string, activityId: string) => void;
  getActivityVisited: (lessonCode: string, activityId: string) => boolean;
  getLessonMastery: (lessonCode: string) => number;
  getViewCount: (activityId: string) => number;
}

const VISITED_KEY = 'visited_activities';

// ─── Context ──────────────────────────────────────────────────────
const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();

  // Role
  const [userRole, setUserRoleState] = useState<'student' | 'teacher'>(() => {
    const saved = localStorage.getItem('userRole');
    return (saved === 'teacher' || saved === 'student') ? saved : 'student';
  });

  const setUserRole = useCallback((role: 'student' | 'teacher') => {
    setUserRoleState(role);
    localStorage.setItem('userRole', role);
  }, []);

  // Term Toggle state ('1' | '2' | 'all')
  const [activeTerm, setActiveTermState] = useState<'1' | '2' | 'all'>(() => {
    const saved = localStorage.getItem('activeTerm');
    return (saved === '1' || saved === '2') ? (saved as '1' | '2') : '1';
  });

  const setActiveTerm = useCallback((term: '1' | '2' | 'all') => {
    setActiveTermState(term);
    localStorage.setItem('activeTerm', term);
  }, []);

  // Helper to extract clean grade identifier
  const normalizeGrade = (g?: string | null): string => {
    if (!g) return '10';
    const digits = g.replace(/\D/g, '');
    return digits || g;
  };

  // Grade filter state (Defaults to student profile grade if available, or saved localStorage, or '10')
  const [selectedGrade, setSelectedGradeState] = useState<string>(() => {
    const saved = localStorage.getItem('selectedGrade');
    return (saved && saved !== 'all') ? saved : '10';
  });

  // Sync with profile.grade when profile loads
  useEffect(() => {
    if (profile?.grade) {
      const cleanGrade = normalizeGrade(profile.grade);
      setSelectedGradeState(cleanGrade);
      localStorage.setItem('selectedGrade', cleanGrade);
    }
  }, [profile?.grade]);

  const setSelectedGrade = useCallback((g: string) => {
    setSelectedGradeState(g);
    localStorage.setItem('selectedGrade', g);

    // If student is logged in, sync selection to their Supabase profile in the background
    if (user?.id && (!profile?.role || profile?.role === 'student') && g !== 'all') {
      supabase
        .from('profiles')
        .update({ grade: g, updated_at: new Date().toISOString() })
        .eq('id', user.id)
        .then(({ error }) => {
          if (error) console.warn('Could not sync grade to profile:', error.message);
        });
    }
  }, [user?.id, profile?.role]);

  // Stage filter state
  const [selectedStage, setSelectedStageState] = useState<string>(() => {
    return localStorage.getItem('selectedStage') || 'all';
  });
  const setSelectedStage = useCallback((s: string) => {
    setSelectedStageState(s);
    localStorage.setItem('selectedStage', s);
  }, []);

  // Subject filter state
  const [selectedSubject, setSelectedSubjectState] = useState<string>(() => {
    return localStorage.getItem('selectedSubject') || 'all';
  });
  const setSelectedSubject = useCallback((sub: string) => {
    setSelectedSubjectState(sub);
    localStorage.setItem('selectedSubject', sub);
  }, []);

  // Search keyword state
  const [searchTerm, setSearchTermState] = useState<string>(() => {
    return localStorage.getItem('searchTerm') || '';
  });
  const setSearchTerm = useCallback((st: string) => {
    setSearchTermState(st);
    localStorage.setItem('searchTerm', st);
  }, []);

  // Theme mode ('dark' | 'light')
  const [themeMode, setThemeModeState] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('themeMode');
    return (saved === 'light' || saved === 'dark') ? (saved as 'dark' | 'light') : 'dark';
  });

  const setThemeMode = useCallback((mode: 'dark' | 'light') => {
    setThemeModeState(mode);
    localStorage.setItem('themeMode', mode);
    if (mode === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  }, [themeMode, setThemeMode]);

  // Sync theme mode on mount
  useEffect(() => {
    setThemeMode(themeMode);
  }, []);

  // XP & Streak
  const [userXp, setUserXp] = useState(0);
  const [userStreak, setUserStreak] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetchStats = async () => {
      const { data } = await supabase.from('user_stats').select('*').eq('user_id', user.id).maybeSingle();
      if (data) {
        setUserXp(data.total_xp || 0);
        setUserStreak(data.current_streak || 0);
      }
    };
    fetchStats();

    const channel = supabase.channel(`app_stats_${user.id}_${Math.random().toString(36).substring(7)}`);
    channel.on('postgres_changes', {
      event: '*', schema: 'public', table: 'user_stats', filter: `user_id=eq.${user.id}`
    }, (p: any) => {
      if (p.new) {
        setUserXp(p.new.total_xp || 0);
        setUserStreak(p.new.current_streak || 0);
      }
    }).subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  // Visited Activities
  const [visitedActivities, setVisitedActivities] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(VISITED_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });

  const markActivityVisited = useCallback((lessonCode: string, activityId: string) => {
    const key = `${lessonCode}_${activityId}`;
    setVisitedActivities(prev => {
      const next = { ...prev, [key]: true };
      localStorage.setItem(VISITED_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const getActivityVisited = useCallback((lessonCode: string, activityId: string) => {
    return !!visitedActivities[`${lessonCode}_${activityId}`];
  }, [visitedActivities]);

  const getLessonMastery = useCallback((lessonCode: string) => {
    const allKeys = Object.keys(visitedActivities).filter(k => k.startsWith(`${lessonCode}_`));
    return Math.min(100, Math.round((allKeys.length / 8) * 100));
  }, [visitedActivities]);

  const getViewCount = useCallback((activityId: string) => {
    return Object.keys(visitedActivities).filter(k => k.endsWith(`_${activityId}`)).length + 1;
  }, [visitedActivities]);

  const value: AppState = {
    userRole, setUserRole,
    activeTerm, setActiveTerm,
    selectedGrade, setSelectedGrade,
    selectedStage, setSelectedStage,
    selectedSubject, setSelectedSubject,
    searchTerm, setSearchTerm,
    themeMode, setThemeMode, toggleTheme,
    userXp, userStreak,
    visitedActivities, markActivityVisited, getActivityVisited, getLessonMastery, getViewCount
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

const defaultAppState: AppState = {
  userRole: 'student',
  setUserRole: () => {},
  activeTerm: 'all',
  setActiveTerm: () => {},
  selectedGrade: 'all',
  setSelectedGrade: () => {},
  selectedStage: 'all',
  setSelectedStage: () => {},
  selectedSubject: 'all',
  setSelectedSubject: () => {},
  searchTerm: '',
  setSearchTerm: () => {},
  themeMode: 'dark',
  setThemeMode: () => {},
  toggleTheme: () => {},
  userXp: 0,
  userStreak: 0,
  visitedActivities: {},
  markActivityVisited: () => {},
  getActivityVisited: () => false,
  getLessonMastery: () => 0,
  getViewCount: () => 1,
};

export function useAppContext() {
  const ctx = useContext(AppContext);
  return ctx || defaultAppState;
}
