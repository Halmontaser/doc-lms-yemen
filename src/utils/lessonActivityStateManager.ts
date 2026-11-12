import { useState, useEffect, useCallback } from 'react';

export interface LessonActivityState {
  visited: boolean;
  completed: boolean;
  bookmarked: boolean;
  endorsed: boolean;
  assigned: boolean;
  rating?: number;
  lastUpdated?: number;
}

const DEFAULT_STATE: LessonActivityState = {
  visited: false,
  completed: false,
  bookmarked: false,
  endorsed: false,
  assigned: false,
};

const STATE_EVENT = 'lms:activity-state-change';

function getStorageKey(lessonCode: string, activityId: string): string {
  return `lms_act_state_${lessonCode}_${activityId}`;
}

/**
 * Safely reads the persistent state for a specific activity in a lesson.
 */
export function getLessonActivityState(lessonCode: string, activityId: string): LessonActivityState {
  if (typeof window === 'undefined' || !lessonCode || !activityId) {
    return { ...DEFAULT_STATE };
  }

  try {
    const key = getStorageKey(lessonCode, activityId);
    const stored = localStorage.getItem(key);
    let state = stored ? JSON.parse(stored) : { ...DEFAULT_STATE };

    // Backwards-compatibility checks with older individual keys
    const legacyBookmark = localStorage.getItem(`lms_bookmark_${lessonCode}_${activityId}`);
    if (legacyBookmark) state.bookmarked = true;

    const legacyEndorsed = localStorage.getItem(`lms_endorsed_${lessonCode}_${activityId}`);
    if (legacyEndorsed) state.endorsed = true;

    // Check AppContext visited activities key
    const visitedSaved = localStorage.getItem('lms_visited_activities');
    if (visitedSaved) {
      try {
        const visitedMap = JSON.parse(visitedSaved);
        if (visitedMap[`${lessonCode}_${activityId}`]) {
          state.visited = true;
        }
      } catch (_) {}
    }

    return { ...DEFAULT_STATE, ...state };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

/**
 * Sets one or more flags on a lesson activity and broadcasts the change across the window.
 */
export function setLessonActivityState(
  lessonCode: string,
  activityId: string,
  updates: Partial<LessonActivityState>
): LessonActivityState {
  if (typeof window === 'undefined' || !lessonCode || !activityId) {
    return { ...DEFAULT_STATE, ...updates };
  }

  try {
    const current = getLessonActivityState(lessonCode, activityId);
    const updated: LessonActivityState = {
      ...current,
      ...updates,
      lastUpdated: Date.now()
    };

    const key = getStorageKey(lessonCode, activityId);
    localStorage.setItem(key, JSON.stringify(updated));

    // Also mirror to legacy keys for maximum backwards compatibility
    if (updates.bookmarked !== undefined) {
      const bKey = `lms_bookmark_${lessonCode}_${activityId}`;
      if (updates.bookmarked) localStorage.setItem(bKey, 'true');
      else localStorage.removeItem(bKey);
    }

    if (updates.endorsed !== undefined) {
      const eKey = `lms_endorsed_${lessonCode}_${activityId}`;
      if (updates.endorsed) localStorage.setItem(eKey, 'true');
      else localStorage.removeItem(eKey);
    }

    if (updates.completed || updates.visited) {
      try {
        const visitedSaved = localStorage.getItem('lms_visited_activities');
        const visitedMap = visitedSaved ? JSON.parse(visitedSaved) : {};
        visitedMap[`${lessonCode}_${activityId}`] = true;
        localStorage.setItem('lms_visited_activities', JSON.stringify(visitedMap));
      } catch (_) {}
    }

    // Broadcast reactive event
    window.dispatchEvent(
      new CustomEvent(STATE_EVENT, {
        detail: { lessonCode, activityId, state: updated }
      })
    );

    return updated;
  } catch {
    return { ...DEFAULT_STATE, ...updates };
  }
}

/**
 * Toggle bookmark flag
 */
export function toggleActivityBookmark(lessonCode: string, activityId: string): boolean {
  const current = getLessonActivityState(lessonCode, activityId);
  const next = !current.bookmarked;
  setLessonActivityState(lessonCode, activityId, { bookmarked: next });
  return next;
}

/**
 * Toggle completed flag
 */
export function toggleActivityCompleted(lessonCode: string, activityId: string): boolean {
  const current = getLessonActivityState(lessonCode, activityId);
  const next = !current.completed;
  setLessonActivityState(lessonCode, activityId, { 
    completed: next,
    visited: true
  });
  return next;
}

/**
 * Toggle endorsed (MOE official accreditation) flag
 */
export function toggleActivityEndorsed(lessonCode: string, activityId: string): boolean {
  const current = getLessonActivityState(lessonCode, activityId);
  const next = !current.endorsed;
  setLessonActivityState(lessonCode, activityId, { endorsed: next });
  return next;
}

/**
 * Toggle assigned homework flag
 */
export function toggleActivityAssigned(lessonCode: string, activityId: string): boolean {
  const current = getLessonActivityState(lessonCode, activityId);
  const next = !current.assigned;
  setLessonActivityState(lessonCode, activityId, { assigned: next });
  return next;
}

/**
 * Custom React Hook: Reactive state for a single activity.
 * Synchronizes instantly across components when any action is taken.
 */
export function useLessonActivityState(lessonCode?: string, activityId?: string | null) {
  const validLesson = lessonCode || '';
  const validActivity = activityId || '';

  const [state, setState] = useState<LessonActivityState>(() => {
    return validLesson && validActivity
      ? getLessonActivityState(validLesson, validActivity)
      : { ...DEFAULT_STATE };
  });

  useEffect(() => {
    if (!validLesson || !validActivity) return;

    // Load initial
    setState(getLessonActivityState(validLesson, validActivity));

    const handleCustomEvent = (e: Event) => {
      const custom = e as CustomEvent<{ lessonCode: string; activityId: string; state: LessonActivityState }>;
      if (
        custom.detail &&
        custom.detail.lessonCode === validLesson &&
        custom.detail.activityId === validActivity
      ) {
        setState(custom.detail.state);
      }
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === getStorageKey(validLesson, validActivity) || e.key === 'lms_visited_activities') {
        setState(getLessonActivityState(validLesson, validActivity));
      }
    };

    window.addEventListener(STATE_EVENT, handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener(STATE_EVENT, handleCustomEvent);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [validLesson, validActivity]);

  const toggleCompleted = useCallback(() => {
    if (!validLesson || !validActivity) return false;
    return toggleActivityCompleted(validLesson, validActivity);
  }, [validLesson, validActivity]);

  const toggleBookmarked = useCallback(() => {
    if (!validLesson || !validActivity) return false;
    return toggleActivityBookmark(validLesson, validActivity);
  }, [validLesson, validActivity]);

  const toggleEndorsed = useCallback(() => {
    if (!validLesson || !validActivity) return false;
    return toggleActivityEndorsed(validLesson, validActivity);
  }, [validLesson, validActivity]);

  const toggleAssigned = useCallback(() => {
    if (!validLesson || !validActivity) return false;
    return toggleActivityAssigned(validLesson, validActivity);
  }, [validLesson, validActivity]);

  return {
    state,
    toggleCompleted,
    toggleBookmarked,
    toggleEndorsed,
    toggleAssigned,
    setState: (partial: Partial<LessonActivityState>) => {
      if (validLesson && validActivity) {
        setLessonActivityState(validLesson, validActivity, partial);
      }
    }
  };
}

/**
 * Custom React Hook: Reactive state for all activities in a lesson.
 * Useful for the activity card grid and overall completion progress.
 */
export function useLessonAllActivitiesState(lessonCode?: string) {
  const validLesson = lessonCode || '';
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!validLesson) return;

    const handleCustomEvent = (e: Event) => {
      const custom = e as CustomEvent<{ lessonCode: string }>;
      if (custom.detail && custom.detail.lessonCode === validLesson) {
        setVersion(v => v + 1);
      }
    };

    const handleStorageEvent = () => {
      setVersion(v => v + 1);
    };

    window.addEventListener(STATE_EVENT, handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener(STATE_EVENT, handleCustomEvent);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [validLesson]);

  const getActivityState = useCallback((activityId: string): LessonActivityState => {
    if (!validLesson || !activityId) return { ...DEFAULT_STATE };
    return getLessonActivityState(validLesson, activityId);
  }, [validLesson, version]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    getActivityState,
    version,
    toggleActivityCompleted: (actId: string) => toggleActivityCompleted(validLesson, actId),
    toggleActivityBookmark: (actId: string) => toggleActivityBookmark(validLesson, actId),
    toggleActivityEndorsed: (actId: string) => toggleActivityEndorsed(validLesson, actId),
    toggleActivityAssigned: (actId: string) => toggleActivityAssigned(validLesson, actId),
  };
}
