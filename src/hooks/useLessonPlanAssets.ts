import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import { 
  LessonPlan, 
  CustomActivityAssets, 
  teacherService 
} from '../services/teacherService';
import { 
  generatePlanFromLessonActivity, 
  sanitizeCustomAssets 
} from '../services/lessonPlanGenerator';
import type { LessonActivityData } from '../components/LessonActivityViewer';

export function useLessonPlanAssets(lessonData: LessonActivityData) {
  const { user, profile, loading: authLoading } = useAuth();
  const { userRole } = useAppContext();

  const isActualTeacher = useMemo(() => {
    const metaRole = user?.user_metadata?.role as string | undefined;
    return !!(
      profile?.role === 'teacher' ||
      profile?.role === 'super_admin' ||
      profile?.role === 'school_admin' ||
      metaRole === 'teacher' ||
      metaRole === 'super_admin' ||
      metaRole === 'school_admin'
    );
  }, [profile?.role, user?.user_metadata?.role]);

  const isTeacher = useMemo(() => {
    // Only allow teacher perspective if user is actually authorized
    return isActualTeacher && userRole === 'teacher';
  }, [isActualTeacher, userRole]);

  const [plan, setPlan] = useState<LessonPlan | null>(null);
  const [loading, setLoading] = useState(true);

  const courseSlug = lessonData.course_slug || (lessonData.subject_code ? lessonData.subject_code.toLowerCase() : '');
  const lessonCode = lessonData.lesson_code || lessonData.lesson_id || '';

  const loadPlan = useCallback(async () => {
    if (!lessonCode) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const teacherId = user?.id;
      
      // 1. Fetch persisted plan (teacher's own or master/public)
      const fetchedPlan = await teacherService.getLessonPlanForLesson(courseSlug, lessonCode, teacherId);

      if (fetchedPlan) {
        setPlan(fetchedPlan);
      } else {
        // 2. Generate on-the-fly ready master plan if not yet created in DB
        const readyPlan = generatePlanFromLessonActivity(
          lessonData, 
          teacherId || 'master_curriculum', 
          true
        );
        setPlan(readyPlan);
      }
    } catch (err) {
      console.warn('Failed to load lesson plan assets, falling back to ready master template:', err);
      const fallback = generatePlanFromLessonActivity(lessonData, user?.id || 'master_curriculum', true);
      setPlan(fallback);
    } finally {
      setLoading(false);
    }
  }, [courseSlug, lessonCode, user?.id, lessonData]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  // Save or customize plan
  const saveCustomPlan = useCallback(async (updates: Partial<LessonPlan>) => {
    if (!plan) return;

    const teacherId = user?.id || 'teacher';
    const teacherName = profile?.full_name || 'الأستاذ';
    
    // Sanitize any updated custom activities
    const sanitizedCustom = updates.custom_activities 
      ? sanitizeCustomAssets(updates.custom_activities, teacherName) 
      : plan.custom_activities;

    const payload: Partial<LessonPlan> = {
      ...plan,
      ...updates,
      teacher_id: teacherId,
      course_slug: courseSlug,
      lesson_code: lessonCode,
      unit_code: lessonData.unit_code,
      lesson_id: lessonData.lesson_id || lessonData.id,
      is_master: false, // Customized by teacher
      custom_activities: sanitizedCustom,
      updated_at: new Date().toISOString()
    };

    const saved = await teacherService.saveLessonPlan(payload);
    setPlan(saved);
    return saved;
  }, [plan, user?.id, profile?.full_name, courseSlug, lessonCode, lessonData]);

  // Pure functional array merges for renderers
  const effectiveFlashcards = useMemo(() => {
    const defaults = lessonData.flashcards || [];
    const custom = plan?.custom_activities?.flashcards || [];
    return [...defaults, ...custom];
  }, [lessonData.flashcards, plan?.custom_activities?.flashcards]);

  const effectiveQuestions = useMemo(() => {
    const defaults = lessonData.questions || [];
    const custom = plan?.custom_activities?.questions || [];
    return [...defaults, ...custom];
  }, [lessonData.questions, plan?.custom_activities?.questions]);

  const effectiveYoutube = useMemo(() => {
    const defaults = lessonData.youtube_resources || [];
    const custom = plan?.custom_activities?.youtube_resources || [];
    return [...defaults, ...custom];
  }, [lessonData.youtube_resources, plan?.custom_activities?.youtube_resources]);

  const customCounts = useMemo(() => {
    return {
      flashcards: plan?.custom_activities?.flashcards?.length || 0,
      questions: plan?.custom_activities?.questions?.length || 0,
      youtube: plan?.custom_activities?.youtube_resources?.length || 0
    };
  }, [plan?.custom_activities]);

  const activityVisibility = useMemo(() => {
    return plan?.custom_activities?.activity_visibility || {};
  }, [plan?.custom_activities?.activity_visibility]);

  const teacherAnnouncement = useMemo(() => {
    return plan?.custom_activities?.teacher_announcement || '';
  }, [plan?.custom_activities?.teacher_announcement]);

  const activityOrder = useMemo(() => {
    return plan?.custom_activities?.activity_order || [];
  }, [plan?.custom_activities?.activity_order]);

  const phaseDurations = useMemo(() => {
    return plan?.custom_activities?.phase_durations || {};
  }, [plan?.custom_activities?.phase_durations]);

  const recommendedActivity = useMemo(() => {
    return plan?.custom_activities?.recommended_activity || null;
  }, [plan?.custom_activities?.recommended_activity]);

  const toggleActivityVisibility = useCallback(async (activityId: string, visible: boolean) => {
    if (!plan) return;
    const currentVis = { ...(plan.custom_activities?.activity_visibility || {}) };
    currentVis[activityId] = visible;
    return await saveCustomPlan({
      custom_activities: {
        ...(plan.custom_activities || {}),
        activity_visibility: currentVis
      }
    });
  }, [plan, saveCustomPlan]);

  const setTeacherAnnouncement = useCallback(async (announcement: string) => {
    if (!plan) return;
    return await saveCustomPlan({
      custom_activities: {
        ...(plan.custom_activities || {}),
        teacher_announcement: announcement.trim()
      }
    });
  }, [plan, saveCustomPlan]);

  const setRecommendedActivity = useCallback(async (activityId: string | null) => {
    if (!plan) return;
    return await saveCustomPlan({
      custom_activities: {
        ...(plan.custom_activities || {}),
        recommended_activity: activityId || undefined
      }
    });
  }, [plan, saveCustomPlan]);

  const isMaster = plan?.is_master ?? true;

  return {
    isActualTeacher,
    isTeacher,
    plan,
    isMaster,
    loading,
    effectiveFlashcards,
    effectiveQuestions,
    effectiveYoutube,
    customCounts,
    activityVisibility,
    teacherAnnouncement,
    activityOrder,
    phaseDurations,
    recommendedActivity,
    toggleActivityVisibility,
    setTeacherAnnouncement,
    setRecommendedActivity,
    saveCustomPlan,
    refreshPlan: loadPlan
  };
}
