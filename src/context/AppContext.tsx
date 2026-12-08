import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { DEFAULT_ACADEMIC_YEAR } from '../lib/academicYear';
import { toApiUrl } from '../lib/apiConfig';

// ─── Types ────────────────────────────────────────────────────────
export interface AcademicYearOption {
  id: number;
  label_ar?: string;
  is_active?: boolean;
  is_archived?: boolean;
  status?: string;
}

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
  // ─── Academic-year versioning ───────────────────────────────────
  /** Year whose course versions are currently being browsed. */
  activeAcademicYear: number;
  setActiveAcademicYear: (year: number) => void;
  /** Years published by the backend (latest first). Empty until loaded / pre-migration. */
  availableYears: AcademicYearOption[];
  /** The year the backend considers active (not necessarily the one being browsed). */
  backendActiveYear: number;
  /** True when browsing a year that is NOT the backend's active year. */
  isArchiveView: boolean;
  /** Re-fetch the year list (e.g. after an admin activates a year). */
  refreshAcademicYears: () => Promise<void>;
  userXp: number;
  userStreak: number;
  visitedActivities: Record<string, boolean>;
  markActivityVisited: (lessonCode: string, activityId: string) => void;
  getActivityVisited: (lessonCode: string, activityId: string) => boolean;
  getLessonMastery: (lessonCode: string) => number;
  getViewCount: (activityId: string) => number;
}

const VISITED_KEY = 'visited_activities';
const ACADEMIC_YEAR_KEY = 'activeAcademicYear';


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

  // ─── Academic-year versioning ─────────────────────────────────────────────
  // `activeAcademicYear` is the year whose course versions are browsed. It
  // defaults to the backend's active year and can be pinned (archive browsing).
  const [activeAcademicYear, setActiveAcademicYearState] = useState<number>(() => {
    const saved = localStorage.getItem(ACADEMIC_YEAR_KEY);
    const parsed = saved ? Number.parseInt(saved, 10) : NaN;
    return Number.isFinite(parsed) ? parsed : DEFAULT_ACADEMIC_YEAR;
  });
  const [availableYears, setAvailableYears] = useState<AcademicYearOption[]>([]);
  // The backend's own active year — used to decide whether we are in archive view.
  const [backendActiveYear, setBackendActiveYear] = useState<number>(DEFAULT_ACADEMIC_YEAR);

  const setActiveAcademicYear = useCallback((year: number) => {
    if (!Number.isFinite(year)) return;
    setActiveAcademicYearState(year);
    localStorage.setItem(ACADEMIC_YEAR_KEY, String(year));
  }, []);

  /**
   * Load the published years. Fail-open: before the versioning migration is
   * applied (or if the request fails) we keep the default year and an empty
   * list, so the UI renders exactly as it did before versioning existed.
   */
  const refreshAcademicYears = useCallback(async () => {
    try {
      if (typeof window === 'undefined') return;
      const res = await fetch(toApiUrl('/api/academic-years'));
      if (!res.ok) return;
      const json = await res.json();
      const years: AcademicYearOption[] = Array.isArray(json?.years) ? json.years : [];
      setAvailableYears(years);
      if (Number.isFinite(json?.active_year)) {
        setBackendActiveYear(Number(json.active_year));
      }
    } catch {
      // Network / pre-migration failure — keep the defaults.
    }
  }, []);

  useEffect(() => {
    refreshAcademicYears();
  }, [refreshAcademicYears]);

  // Archive view = we have a year list AND the selected year is not the active one.
  const isArchiveView = availableYears.length > 0 && activeAcademicYear !== backendActiveYear;

  // If the user has never pinned a year, follow the backend's active year.
  useEffect(() => {
    if (!localStorage.getItem(ACADEMIC_YEAR_KEY) && Number.isFinite(backendActiveYear)) {
      setActiveAcademicYearState(backendActiveYear);
    }
  }, [backendActiveYear]);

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

  const lessonVisitedPrefixCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const key of Object.keys(visitedActivities)) {
      if (!visitedActivities[key]) continue;
      let idx = key.indexOf('_');
      while (idx !== -1) {
        const prefix = key.slice(0, idx);
        counts.set(prefix, (counts.get(prefix) || 0) + 1);
        idx = key.indexOf('_', idx + 1);
      }
    }
    return counts;
  }, [visitedActivities]);

  const activityVisitedSuffixCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const key of Object.keys(visitedActivities)) {
      if (!visitedActivities[key]) continue;
      let idx = key.indexOf('_');
      while (idx !== -1) {
        const suffix = key.slice(idx + 1);
        counts.set(suffix, (counts.get(suffix) || 0) + 1);
        idx = key.indexOf('_', idx + 1);
      }
    }
    return counts;
  }, [visitedActivities]);

  const getLessonMastery = useCallback((lessonCode: string) => {
    const matchCount = lessonVisitedPrefixCounts.get(lessonCode) || 0;
    return Math.min(100, Math.round((matchCount / 8) * 100));
  }, [lessonVisitedPrefixCounts]);

  const getViewCount = useCallback((activityId: string) => {
    return (activityVisitedSuffixCounts.get(activityId) || 0) + 1;
  }, [activityVisitedSuffixCounts]);

  const value: AppState = {
    userRole, setUserRole,
    activeTerm, setActiveTerm,
    selectedGrade, setSelectedGrade,
    selectedStage, setSelectedStage,
    selectedSubject, setSelectedSubject,
    searchTerm, setSearchTerm,
    themeMode, setThemeMode, toggleTheme,
    activeAcademicYear, setActiveAcademicYear,
    availableYears, backendActiveYear, isArchiveView, refreshAcademicYears,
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
  activeAcademicYear: DEFAULT_ACADEMIC_YEAR,
  setActiveAcademicYear: () => {},
  availableYears: [],
  backendActiveYear: DEFAULT_ACADEMIC_YEAR,
  isArchiveView: false,
  refreshAcademicYears: async () => {},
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
