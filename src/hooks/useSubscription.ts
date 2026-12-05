import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useOptionalAuth } from '../context/AuthContext';
import { 
  subscriptionService, 
  isSubscriptionEnforced, 
  getGracePeriodStatus, 
  type UserEntitlements, 
  type SubscriptionPlan 
} from '../services/subscriptionService';

function useSubscriptionInternal(enabled: boolean = true) {
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const activeTenant = auth?.activeTenant ?? null;
  const isGuest = auth?.isGuest ?? false;
  const [entitlements, setEntitlements] = useState<UserEntitlements | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [enforcedState, setEnforcedState] = useState<boolean>(isSubscriptionEnforced());

  const fetchEntitlements = useCallback(async () => {
    if (!enabled) return;
    if (!user) {
      setEntitlements(null);
      setLoading(false);
      return;
    }
    try {
      const data = await subscriptionService.getEntitlements(user.id, activeTenant?.id);
      setEntitlements(data);
    } catch (err) {
      console.error('Error in useSubscription entitlements:', err);
    } finally {
      setLoading(false);
    }
  }, [enabled, user, activeTenant]);

  useEffect(() => {
    if (!enabled) return undefined;
    fetchEntitlements();
    subscriptionService.getPlans().then(setPlans);

    const handlePointsUpdated = (e: any) => {
      const newBal = e.detail?.newBalance;
      if (typeof newBal === 'number') {
        setEntitlements(prev => prev ? { ...prev, gemsBalance: newBal } : null);
      }
    };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('lms_points_updated', handlePointsUpdated);
      return () => window.removeEventListener('lms_points_updated', handlePointsUpdated);
    }
    return undefined;
  }, [enabled, fetchEntitlements]);

  const isSubscribed = !!entitlements?.isSubscribed;
  const isPioneer = !!entitlements?.isPioneer;
  const isSchoolSubscriber = !!entitlements?.isSchoolSubscriber;
  const gemsBalance = entitlements?.gemsBalance || 0;
  const unlockedLessons = new Set(entitlements?.unlockedLessons || []);

  const isEnforcementActive = enforcedState;
  const graceStatus = getGracePeriodStatus();
  const isGracePeriodActive = !isEnforcementActive;

  /**
   * Toggle enforcement manually (for admin testing / preview)
   */
  const toggleEnforcement = (enforce?: boolean) => {
    const nextVal = enforce !== undefined ? enforce : !enforcedState;
    localStorage.setItem('lms_subscription_enforced', String(nextVal));
    setEnforcedState(nextVal);
  };

  /**
   * Check if a lesson is accessible:
   * 1. If enforcement is inactive (e.g. during the 4-month launch grace period), ALL lessons are accessible!
   * 2. Subscribed users, Pioneers, and School students have full access to ALL lessons.
   * 3. Free users have access to lessons 1 & 2 (index 0 and 1) in every unit.
   * 4. Subsequent lessons (index >= 2) require being unlocked via points.
   */
  const canAccessLesson = useCallback((lessonId: string, lessonIndex: number): boolean => {
    if (isGuest) {
      return lessonIndex === 0;
    }
    if (!isEnforcementActive) return true; // 4-month grace period
    if (isSubscribed) return true;
    if (lessonIndex < 2) return true; // Lessons 1 and 2 are free
    return unlockedLessons.has(lessonId);
  }, [isGuest, isEnforcementActive, isSubscribed, unlockedLessons]);

  /**
   * Precise unit + lesson coordinates gating:
   * - For guest: STRICTLY unitIndex === 0 && lessonIndex === 0 (Unit 1, Lesson 1 only).
   * - For registered students: Unit is open, and canAccessLesson checks the lesson.
   */
  const canAccessLessonByCoords = useCallback((
    unitIndex: number,
    lessonIndex: number,
    lessonId?: string
  ): boolean => {
    if (isGuest) {
      return unitIndex === 0 && lessonIndex === 0;
    }
    return canAccessLesson(lessonId || '', lessonIndex);
  }, [isGuest, canAccessLesson]);

  /**
   * Unit access check:
   * - For guest: ONLY Unit 1 (unitIndex === 0) is accessible. Units 2+ are locked.
   * - For registered students: All units in the syllabus are accessible.
   */
  const canAccessUnit = useCallback((unitIndex: number): boolean => {
    if (isGuest) {
      return unitIndex === 0;
    }
    return true;
  }, [isGuest]);

  /**
   * Check access to Book Answers solutions
   */
  const canAccessBookSolutions = useCallback((lessonId?: string): boolean => {
    if (!isEnforcementActive) return true; // 4-month grace period
    if (isSubscribed) return true;
    if (lessonId && entitlements?.unlockedFeatures?.bookAnswers?.includes(lessonId)) return true;
    return false;
  }, [isEnforcementActive, isSubscribed, entitlements]);

  /**
   * Check access to Virtual Classrooms
   */
  const canAccessClassroom = useCallback((lessonId?: string): boolean => {
    if (!isEnforcementActive) return true; // 4-month grace period
    if (isSubscribed) return true;
    if (lessonId && entitlements?.unlockedFeatures?.classrooms?.includes(lessonId)) return true;
    return false;
  }, [isEnforcementActive, isSubscribed, entitlements]);

  /**
   * Check access to Almotahib ministerial exams
   */
  const canAccessAlmotahib = useCallback((examId?: string): boolean => {
    if (!isEnforcementActive) return true; // 4-month grace period
    if (isSubscribed) return true;
    if (examId && entitlements?.unlockedFeatures?.almotahib?.includes(examId)) return true;
    return false;
  }, [isEnforcementActive, isSubscribed, entitlements]);

  /**
   * Check DeepTutor units limit
   */
  const canAccessDeepTutor = useCallback((selectedUnitsCount: number, selectedCoursesCount: number): boolean => {
    if (!isEnforcementActive) return true; // 4-month grace period
    if (isSubscribed) return true;
    // Free tier: up to 2 units in 1 course
    return selectedUnitsCount <= 2 && selectedCoursesCount <= 1;
  }, [isEnforcementActive, isSubscribed]);

  /**
   * Redeem a feature or lesson with points
   */
  const redeemFeature = async (
    featureType: 'lesson' | 'classroom' | 'almotahib' | 'book_answers' | 'deeptutor_unit',
    targetId: string,
    cost: number
  ) => {
    const res = await subscriptionService.redeemFeatureWithPoints(featureType, targetId, cost);
    if (res.success) {
      await fetchEntitlements();
    }
    return res;
  };

  /**
   * Gift points to a friend
   */
  const giftPoints = async (recipientId: string, amount: number, note?: string) => {
    const res = await subscriptionService.giftPoints(recipientId, amount, note);
    if (res.success) {
      await fetchEntitlements();
    }
    return res;
  };

  /**
   * Export a points voucher code
   */
  const exportVoucher = async (amount: number) => {
    const res = await subscriptionService.exportPointVoucher(amount);
    if (res.success) {
      await fetchEntitlements();
    }
    return res;
  };

  /**
   * Redeem a points voucher code
   */
  const redeemPointVoucher = async (code: string) => {
    const res = await subscriptionService.redeemPointVoucher(code);
    if (res.success) {
      await fetchEntitlements();
    }
    return res;
  };

  /**
   * Redeem a subscription voucher code
   */
  const redeemSubVoucher = async (code: string) => {
    const res = await subscriptionService.redeemSubscriptionVoucher(code, activeTenant?.id);
    if (res.success) {
      await fetchEntitlements();
    }
    return res;
  };

  /**
   * Award points for completing an educational activity
   */
  const awardPoints = async (points: number, activityType: string, title?: string, activityId?: string) => {
    const res = await subscriptionService.awardPoints(points, activityType, title, activityId);
    if (res.success && res.newBalance !== undefined) {
      setEntitlements(prev => prev ? { ...prev, gemsBalance: res.newBalance! } : null);
    }
    return res;
  };

  return useMemo(() => ({
    entitlements,
    plans,
    loading,
    isSubscribed,
    isPioneer,
    isSchoolSubscriber,
    gemsBalance,
    unlockedLessons,
    trafficPriority: entitlements?.trafficPriority || 'standard',
    isEnforcementActive,
    isGracePeriodActive,
    gracePeriodRemainingDays: graceStatus.remainingDays,
    toggleEnforcement,
    canAccessLesson,
    canAccessLessonByCoords,
    canAccessUnit,
    isGuest,
    canAccessBookSolutions,
    canAccessClassroom,
    canAccessAlmotahib,
    canAccessDeepTutor,
    redeemFeature,
    giftPoints,
    exportVoucher,
    redeemPointVoucher,
    redeemSubVoucher,
    awardPoints,
    refresh: fetchEntitlements
  }), [
    entitlements,
    plans,
    loading,
    isSubscribed,
    isPioneer,
    isSchoolSubscriber,
    gemsBalance,
    unlockedLessons,
    isEnforcementActive,
    isGracePeriodActive,
    graceStatus.remainingDays,
    canAccessLesson,
    canAccessLessonByCoords,
    canAccessUnit,
    isGuest,
    canAccessBookSolutions,
    canAccessClassroom,
    canAccessAlmotahib,
    canAccessDeepTutor,
    fetchEntitlements,
  ]);
}

export type UseSubscriptionReturn = ReturnType<typeof useSubscriptionInternal>;

const SubscriptionContext = createContext<UseSubscriptionReturn | null>(null);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = useSubscriptionInternal(true);
  return React.createElement(SubscriptionContext.Provider, { value }, children);
};

export function useSubscription(): UseSubscriptionReturn {
  const shared = useContext(SubscriptionContext);
  const standalone = useSubscriptionInternal(shared === null);
  return shared ?? standalone;
}
