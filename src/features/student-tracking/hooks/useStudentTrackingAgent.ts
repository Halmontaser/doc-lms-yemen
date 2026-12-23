import { useCallback, useEffect, useState } from 'react';
import { useFeatureAccess } from '../../core/useFeatureAccess';
import { useOptionalAuth } from '../../../context/AuthContext';
import {
  studentTrackingAgent,
  type ActivityXApiInput,
  type SessionStartContext,
  type TrackingAgentSnapshot,
} from '../agent/StudentTrackingAgent';

export function useStudentTrackingAgent() {
  const { isEnabled, isLocked, isHidden } = useFeatureAccess('student-tracking');
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const [snapshot, setSnapshot] = useState<TrackingAgentSnapshot>(() =>
    studentTrackingAgent.getStatusSnapshot()
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__LMS_USER_ID__ = user?.id || null;
    }
  }, [user?.id]);

  useEffect(() => {
    const unsub = studentTrackingAgent.subscribe(setSnapshot);
    return unsub;
  }, []);

  const startSession = useCallback(
    (ctx: SessionStartContext) => studentTrackingAgent.startSession(ctx),
    []
  );

  const recordActivity = useCallback(
    (input: ActivityXApiInput) => studentTrackingAgent.recordXApiActivity(input),
    []
  );

  const endSession = useCallback(
    (opts?: { completed?: boolean; progressPercent?: number }) =>
      studentTrackingAgent.endSession(opts),
    []
  );

  const syncNow = useCallback(() => studentTrackingAgent.syncOfflineQueue(), []);
  const refreshSummary = useCallback(() => studentTrackingAgent.fetchSummary(), []);

  return {
    isEnabled: isEnabled && snapshot.isEnabled,
    isLocked,
    isHidden,
    isOnline: snapshot.isOnline,
    activeSession: snapshot.activeSession,
    pendingSyncCount: snapshot.pendingSyncCount,
    isSyncing: snapshot.isSyncing,
    lastSyncedAt: snapshot.lastSyncedAt,
    summary: snapshot.summary,
    courseProgress: snapshot.summary?.courseProgress || [],
    recentStatements: snapshot.recentStatements,
    startSession,
    recordActivity,
    endSession,
    syncNow,
    refreshSummary,
  };
}
