import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useFeature } from '../features';
import {
  Users, UserPlus, Search, Loader2, ChevronRight, GraduationCap, BookOpen,
  CheckCircle2, Plus, Edit2, Phone, MapPin, User, XCircle, Gift, Target,
  Zap, Award, Sparkles, Send, Copy, Shield, Share2, School, Flame, Gem,
  ArrowUpRight, Heart, RefreshCw, X, Calendar, Video, Clock, KeyRound, Lock, Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ParentActivityStream } from './ParentActivityStream';
import { ParentAIAssistant } from './Parent/ParentAIAssistant';
import { ParentChildAnalytics } from './ParentChildAnalytics';
import { LinkChildModal } from './Parent/LinkChildModal';
import { RewardChildModal } from './Parent/RewardChildModal';
import { SetChildGoalsModal } from './Parent/SetChildGoalsModal';
import { formatGrade, getSubjectMeta } from '../lib/subjectIcons';
import { GradeSelector } from './GradeSelector';
import { schoolAdminService, SchoolAnnouncement } from '../services/schoolAdminService';
import { teacherService, TeacherBookingOrder } from '../services/teacherService';
import { copyTextToClipboard } from '../lib/clipboard';
import { toApiUrl } from '../lib/apiConfig';
import { GifLoader } from './GifLoader';


interface Student {
  id: string;
  full_name: string;
  avatar_url: string | null;
  username: string;
  custom_id?: string;
  grade?: string;
  phone?: string;
  school_name?: string;
  school_slug?: string;
}

interface CourseProgress {
  id: string;
  title: string;
  progress: number;
  completed_lessons: number;
  total_lessons: number;
}

interface EnrichedChild {
  student: Student;
  courses: CourseProgress[];
  // Detailed analytics
  linkId?: string;
  relationship?: string;
  whatsappPhone?: string;
  dailyGoalMinutes: number;
  dailyGoalLessons: number;
  todayLessonsCompleted: number;
  gemsBalance: number;
  totalXp: number;
  streak: number;
  avgScore: number;
  totalCompleted: number;
  activePlan: string;
  isSubscribed: boolean;
  subjectMastery: Array<{ subject: string; percent: number; color?: string }>;
  todayStudyMinutes?: number;
  weeklyStudyMinutes?: number;
  onlineSessionsCount?: number;
  offlineSessionsCount?: number;
  onlineMinutes?: number;
  offlineMinutes?: number;
  courseviewerAssetsCount?: number;
  lastConnectivityMode?: 'online' | 'offline' | 'hybrid';
  activeSession?: any;
  weeklySeries?: Array<{ date: string; onlineMinutes: number; offlineMinutes: number }>;
  assetsBreakdown?: { totalLessons: number; completeLessons: number; classroomCount: number; pagesCount: number; totalBytes: number };
  courseviewerAssets?: any[];
}

export const ParentDashboard: React.FC = () => {
  const { user, profile, activeTenant, refreshData } = useAuth();
  const { isEnabled: isStudentTrackingEnabled } = useFeature('student-tracking');
  const [children, setChildren] = useState<EnrichedChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('all');
  const [activeChildTab, setActiveChildTab] = useState<'overview' | 'courses' | 'activity' | 'sessions'>('overview');
  const [parentGems, setParentGems] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [schoolAnnouncements, setSchoolAnnouncements] = useState<SchoolAnnouncement[]>([]);
  const [childrenBookings, setChildrenBookings] = useState<TeacherBookingOrder[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const isFetchingRef = useRef(false);
  const pendingRefreshRef = useRef(false);

  // Modals state
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isRewardModalOpen, setIsRewardModalOpen] = useState(false);
  const [isGoalsModalOpen, setIsGoalsModalOpen] = useState(false);
  const [isResetPwdModalOpen, setIsResetPwdModalOpen] = useState(false);
  const [isDeleteChildModalOpen, setIsDeleteChildModalOpen] = useState(false);

  // Active child for modal operations
  const [targetChild, setTargetChild] = useState<EnrichedChild | null>(null);

  // Feedback notifications & Search
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Created student credentials banner (transient in-memory confirmation)
  const [createdStudentBanner, setCreatedStudentBanner] = useState<{
    fullName: string;
    accountCode: string;
    password?: string;
    whatsappPhone?: string;
  } | null>(null);

  // Reset child password state
  const [resetPwdValue, setResetPwdValue] = useState('');
  const [resetPwdSaving, setResetPwdSaving] = useState(false);
  const [resetPwdError, setResetPwdError] = useState<string | null>(null);

  // Delete child account state
  const [deletingChild, setDeletingChild] = useState(false);
  const [deleteChildError, setDeleteChildError] = useState<string | null>(null);

  // Add Child Form State
  const [newChild, setNewChild] = useState(() => ({
    password: '',
    fullName: '',
    grade: '10',
    phone: '',
    whatsapp: '',
    city: '',
    schoolName: ''
  }));
  const [addingChild, setAddingChild] = useState(false);
  const [addChildError, setAddChildError] = useState<string | null>(null);

  const openAddStudentModal = () => {
    setAddChildError(null);
    setNewChild({
      password: '',
      fullName: '',
      grade: '10',
      phone: '',
      whatsapp: '',
      city: '',
      schoolName: ''
    });
    setIsAddModalOpen(true);
  };

  // Edit Profile Form State
  const [editProfile, setEditProfile] = useState({
    fullName: profile?.full_name || '',
    phone: profile?.phone || '',
    whatsapp: profile?.whatsapp || '',
    city: profile?.city || ''
  });
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [editProfileError, setEditProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      loadAllDashboardData();
    }
  }, [user, activeTenant]);

  // Real-time Parent Children Links Sync: auto-refresh whenever parent_student or profiles.parent_id changes
  useEffect(() => {
    if (!user?.id) return;
    const linksChannel = supabase
      .channel(`parent_children_links_${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'parent_student', filter: `parent_id=eq.${user.id}` },
        () => {
          void loadAllDashboardData(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles', filter: `parent_id=eq.${user.id}` },
        () => {
          void loadAllDashboardData(true);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(linksChannel);
    };
  }, [user?.id]);

  // Real-time Parent Sync: auto-refresh when linked child starts/completes study sessions or xAPI statements
  const childrenIdsKey = children.map((c) => c.student.id).sort().join(',');
  useEffect(() => {
    if (!user || !childrenIdsKey || !isStudentTrackingEnabled) return;
    const childIdSet = new Set(childrenIdsKey.split(',').filter(Boolean));
    const channel = supabase
      .channel(`parent_tracking_${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'student_study_sessions' },
        (payload: any) => {
          const uid = payload?.new?.user_id || payload?.old?.user_id;
          if (uid && childIdSet.has(uid)) {
            void loadAllDashboardData(true);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'xapi_statements' },
        (payload: any) => {
          const uid = payload?.new?.user_id;
          if (uid && childIdSet.has(uid)) {
            void loadAllDashboardData(true);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user?.id, childrenIdsKey, isStudentTrackingEnabled]);

  useEffect(() => {
    if (profile) {
      setEditProfile({
        fullName: profile.full_name || '',
        phone: profile.phone || '',
        whatsapp: profile.whatsapp || '',
        city: profile.city || ''
      });
    }
  }, [profile]);

  const loadAllDashboardData = async (silent = false) => {
    if (!user) return;
    if (isFetchingRef.current) {
      pendingRefreshRef.current = true;
      return;
    }
    isFetchingRef.current = true;
    if (!silent) {
      setLoading(true);
    }

    try {
      // 1. Fetch parent's own points/gems
      const { data: parentStats } = await supabase
        .from('user_stats')
        .select('gems')
        .eq('user_id', user.id)
        .maybeSingle();

      setParentGems(parentStats?.gems || 0);

      // 2. Fetch detailed analytics from API
      let apiChildren: any[] = [];
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          const res = await fetch(toApiUrl('/api/parent/children-detailed-analytics'), {
            headers: { 'Authorization': `Bearer ${session.access_token}` }
          });
          const json = await res.json();
          if (json.success && Array.isArray(json.children)) {
            apiChildren = json.children;
          }
        }
      } catch (err) {
        console.warn('Could not fetch children detailed analytics from API, falling back to direct query:', err);
      }

      // 3. Query linked student IDs directly from parent_student & direct profiles.parent_id to ensure zero-loss
      const [{ data: links, error: linksError }, { data: directStudents }] = await Promise.all([
        supabase
          .from('parent_student')
          .select('student_id, daily_goal_minutes, daily_goal_lessons, whatsapp_phone')
          .eq('parent_id', user.id),
        supabase
          .from('profiles')
          .select('id')
          .eq('parent_id', user.id)
          .eq('role', 'student'),
      ]);

      if (linksError) {
        console.warn('Could not query parent_student directly:', linksError);
      }

      const studentIds = Array.from(
        new Set([
          ...(links || []).map(l => l.student_id),
          ...(directStudents || []).map(s => s.id),
        ])
      );
      if (studentIds.length === 0 && apiChildren.length === 0) {
        setChildren([]);
        setLoading(false);
        return;
      }

      // 4. Query student profiles
      const allStudentIds = Array.from(new Set([...studentIds, ...apiChildren.map(c => c.id)]));
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, username, custom_id, grade, phone, city, school_name')
        .in('id', allStudentIds);

      if (profilesError && apiChildren.length === 0) throw profilesError;

      // 5. Query courses & progress for each student
      const enrichedList: EnrichedChild[] = await Promise.all(allStudentIds.map(async (stId) => {
        const profileMatch: any = (profiles || []).find((p: any) => p.id === stId) || {};
        const apiMatch: any = apiChildren.find((c: any) => c.id === stId) || {};
        const linkMatch: any = (links || []).find((l: any) => l.student_id === stId) || {};

        // Derive course mastery from batched API response when available; otherwise fall back to client Supabase queries
        let coursesProgress: CourseProgress[] = [];
        if (Array.isArray(apiMatch.subjectMastery)) {
          coursesProgress = apiMatch.subjectMastery.map((m: any, idx: number) => ({
            id: String(m.courseId || `course-${idx}`),
            title: String(m.subject || 'مقرر دراسي'),
            progress: Number(m.percent ?? 0),
            completed_lessons: Number(m.completedLessons ?? 0),
            total_lessons: Number(m.totalLessons ?? 0),
          }));
        } else {
          try {
            const { data: enrollments } = await supabase
              .from('enrollments')
              .select('course_id, courses(id, title, grade, subject_code)')
              .eq('user_id', stId);

            if (enrollments && enrollments.length > 0) {
              coursesProgress = await Promise.all(enrollments.map(async (enroll: any) => {
                const course = Array.isArray(enroll.courses) ? enroll.courses[0] : enroll.courses;
                if (!course) return null;

                const { data: modules } = await supabase
                  .from('modules')
                  .select('id')
                  .eq('course_id', course.id);

                const moduleIds = modules?.map(m => m.id) || [];
                if (moduleIds.length === 0) {
                  return {
                    id: course.id,
                    title: course.title,
                    progress: 0,
                    completed_lessons: 0,
                    total_lessons: 0
                  };
                }

                const { data: lessons } = await supabase
                  .from('lessons')
                  .select('id')
                  .in('module_id', moduleIds);

                const lessonIds = lessons?.map(l => l.id) || [];
                const totalLessons = lessonIds.length;
                let completedLessons = 0;

                if (lessonIds.length > 0) {
                  const { count: completed } = await supabase
                    .from('user_progress')
                    .select('progress_id', { count: 'exact', head: true })
                    .eq('user_id', stId)
                    .eq('status', 'completed')
                    .in('lesson_id', lessonIds);

                  completedLessons = completed || 0;
                }

                const progress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;
                return {
                  id: course.id,
                  title: course.title,
                  progress,
                  completed_lessons: completedLessons,
                  total_lessons: totalLessons
                };
              })).then(res => res.filter((c): c is CourseProgress => c !== null));
            }
          } catch (err) {
            console.error(`Error fetching courses for student ${stId}:`, err);
          }
        }

        const totalCompletedLessons = coursesProgress.reduce((sum, c) => sum + (c.completed_lessons || 0), 0);
        const avgCourseProgress = coursesProgress.length > 0
          ? Math.round(coursesProgress.reduce((sum, c) => sum + (c.progress || 0), 0) / coursesProgress.length)
          : 0;

        // Compose student object (keep STU-... custom_id as main username/identifier)
        const resolvedCode =
          profileMatch.custom_id ||
          apiMatch.customId ||
          apiMatch.accountCode ||
          profileMatch.username ||
          apiMatch.username ||
          '';

        const student: Student = {
          id: stId,
          full_name: apiMatch.fullName || profileMatch.full_name || resolvedCode || 'طالب',
          avatar_url: apiMatch.avatarUrl || profileMatch.avatar_url || null,
          username: resolvedCode,
          custom_id: profileMatch.custom_id || apiMatch.customId || resolvedCode,
          grade: apiMatch.grade || profileMatch.grade || '10',
          phone: profileMatch.phone || linkMatch.whatsapp_phone || '',
          school_name: apiMatch.schoolName || profileMatch.school_name || activeTenant?.name || '',
          school_slug: activeTenant?.slug || 'al-rowad'
        };

        // Real subject mastery computed strictly from enrolled courses & user_progress
        const realMastery = coursesProgress.map(c => ({
          subject: c.title,
          percent: Number(c.progress ?? 0)
        }));
        const resolvedSubjectMastery =
          Array.isArray(apiMatch.subjectMastery) && apiMatch.subjectMastery.length > 0
            ? apiMatch.subjectMastery
            : realMastery;

        return {
          student,
          courses: coursesProgress,
          linkId: apiMatch.linkId || linkMatch.student_id,
          relationship: apiMatch.relationship || 'ابن',
          whatsappPhone: apiMatch.whatsappPhone || linkMatch.whatsapp_phone || profileMatch.phone || '',
          dailyGoalMinutes: Number(apiMatch.dailyGoalMinutes ?? linkMatch.daily_goal_minutes ?? 60),
          dailyGoalLessons: Number(apiMatch.dailyGoalLessons ?? linkMatch.daily_goal_lessons ?? 2),
          todayLessonsCompleted: Number(apiMatch.todayLessonsCompleted ?? 0),
          gemsBalance: Number(apiMatch.gemsBalance ?? 0),
          totalXp: Number(apiMatch.totalXp ?? 0),
          streak: Number(apiMatch.streak ?? 0),
          avgScore: Number(apiMatch.avgScore ?? avgCourseProgress ?? 0),
          totalCompleted: Number(apiMatch.totalCompleted ?? totalCompletedLessons ?? 0),
          activePlan: apiMatch.activePlan || 'الخطة الأساسية',
          isSubscribed: Boolean(apiMatch.isSubscribed),
          subjectMastery: resolvedSubjectMastery,
          todayStudyMinutes: Number(apiMatch.todayStudyMinutes ?? 0),
          weeklyStudyMinutes: Number(apiMatch.weeklyStudyMinutes ?? 0),
          onlineSessionsCount: Number(apiMatch.onlineSessionsCount ?? 0),
          offlineSessionsCount: Number(apiMatch.offlineSessionsCount ?? 0),
          onlineMinutes: Number(apiMatch.onlineMinutes ?? 0),
          offlineMinutes: Number(apiMatch.offlineMinutes ?? 0),
          courseviewerAssetsCount: Number(apiMatch.courseviewerAssetsCount ?? 0),
          lastConnectivityMode: apiMatch.lastConnectivityMode || 'online',
          activeSession: apiMatch.activeSession || null,
          weeklySeries: Array.isArray(apiMatch.weeklySeries) ? apiMatch.weeklySeries : [],
          assetsBreakdown: apiMatch.assetsBreakdown || undefined,
          courseviewerAssets: Array.isArray(apiMatch.courseviewerAssets) ? apiMatch.courseviewerAssets : [],
        };
      }));

      setChildren(enrichedList);

      // Load school announcements for enrolled school
      try {
        const announcements = await schoolAdminService.getSchoolAnnouncements(activeTenant?.id || 'al-rowad');
        setSchoolAnnouncements(announcements);
      } catch (_) {}

      // Load tutoring booking orders for all linked children
      if (allStudentIds.length > 0) {
        try {
          setLoadingBookings(true);
          const bOrders = await teacherService.getParentChildrenBookingOrders(allStudentIds);
          setChildrenBookings(bOrders);
        } catch (bErr) {
          console.warn('Error fetching children bookings:', bErr);
        } finally {
          setLoadingBookings(false);
        }
      }

      // Default selected child (or recover if previously selected child was removed)
      if (enrichedList.length > 0 && (selectedChildId === 'all' || !enrichedList.some((c) => c.student.id === selectedChildId))) {
        setSelectedChildId(enrichedList[0].student.id);
      }
    } catch (err: any) {
      console.error('Error in loadAllDashboardData:', err);
      setStatus({ type: 'error', message: err.message || 'حدث خطأ أثناء تحميل بيانات المتابعة' });
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
      if (pendingRefreshRef.current) {
        pendingRefreshRef.current = false;
        void loadAllDashboardData(true);
      }
    }
  };

  // Add new child handler (works for Google / public parents without requiring activeTenant)
  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (newChild.fullName.trim().length < 2) {
      setAddChildError('اسم الطالب الكامل مطلوب (حرفان على الأقل)');
      return;
    }
    if (newChild.password.trim().length < 6) {
      setAddChildError('كلمة المرور يجب أن تتكون من 6 أحرف أو أرقام على الأقل');
      return;
    }

    setAddingChild(true);
    setAddChildError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('يرجى تسجيل الدخول مجدداً');

      const response = await fetch(toApiUrl('/api/students'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          ...newChild,
          tenantId: activeTenant?.id || null,
        })
      });

      const contentType = response.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await response.json() : {};
      if (!response.ok) {
        throw new Error(data.error || 'فشل إنشاء حساب الطالب');
      }

      const issuedCode = data.customId || data.username || data.accountCode || '';
      const createdPwd = newChild.password.trim();
      const createdWa = (newChild.whatsapp || newChild.phone || '').trim();
      setCreatedStudentBanner({
        fullName: newChild.fullName.trim(),
        accountCode: issuedCode,
        password: createdPwd,
        whatsappPhone: createdWa || undefined,
      });

      setIsAddModalOpen(false);
      setNewChild({
        password: '',
        fullName: '',
        grade: '10',
        phone: '',
        whatsapp: '',
        city: '',
        schoolName: ''
      });
      setSearchQuery('');
      setStatus({ type: 'success', message: `تم إنشاء وربط حساب الطالب (${issuedCode}) بنجاح! 🎉` });
      if (data.studentId) {
        setSelectedChildId(data.studentId);
      }
      await loadAllDashboardData();
    } catch (err: any) {
      setAddChildError(err.message);
    } finally {
      setAddingChild(false);
    }
  };

  // Reset child password handler (parent-controlled password update)
  const handleResetChildPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetChild) return;

    const cleanPassword = resetPwdValue.trim();
    if (cleanPassword.length < 6) {
      setResetPwdError('كلمة المرور الجديدة يجب أن تكون 6 أحرف أو أرقام على الأقل');
      return;
    }

    setResetPwdSaving(true);
    setResetPwdError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('يرجى تسجيل الدخول مجدداً');

      const response = await fetch(toApiUrl('/api/parent/reset-child-password'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          studentId: targetChild.student.id,
          newPassword: cleanPassword,
        })
      });

      const contentType = response.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await response.json() : {};
      if (!response.ok) {
        throw new Error(data.error || 'تعذر تحديث كلمة مرور الطالب');
      }

      const resolvedResetCode = data.accountCode || targetChild.student.custom_id || targetChild.student.username || '';
      setCreatedStudentBanner({
        fullName: targetChild.student.full_name,
        accountCode: resolvedResetCode,
        password: cleanPassword,
        whatsappPhone: targetChild.whatsappPhone || targetChild.student.phone || undefined,
      });
      setIsResetPwdModalOpen(false);
      setResetPwdValue('');
      setStatus({
        type: 'success',
        message: `تم تغيير كلمة مرور الطالب (${targetChild.student.full_name}) بنجاح 🔑`
      });
    } catch (err: any) {
      setResetPwdError(err.message || 'حدث خطأ أثناء تغيير كلمة المرور');
    } finally {
      setResetPwdSaving(false);
    }
  };

  // Delete child account handler
  const handleDeleteChild = async () => {
    if (!targetChild) return;
    setDeletingChild(true);
    setDeleteChildError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('يرجى تسجيل الدخول مجدداً');

      const response = await fetch(toApiUrl(`/api/parent/children/${encodeURIComponent(targetChild.student.id)}`), {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      const contentType = response.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await response.json() : {};
      if (!response.ok) {
        throw new Error(data.error || 'تعذر حذف حساب الطالب');
      }

      const deletedName = targetChild.student.full_name;
      setIsDeleteChildModalOpen(false);
      setTargetChild(null);
      setSelectedChildId('all');
      setStatus({
        type: 'success',
        message: data.unlinkedOnly
          ? `تم إلغاء ربط حساب الطالب (${deletedName}) من حسابك بنجاح`
          : `تم حذف حساب الطالب (${deletedName}) نهائياً بنجاح`
      });
      await loadAllDashboardData();
    } catch (err: any) {
      setDeleteChildError(err.message || 'حدث خطأ أثناء حذف حساب الطالب');
    } finally {
      setDeletingChild(false);
    }
  };

  // Edit Profile handler
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setUpdatingProfile(true);
    setEditProfileError(null);

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          full_name: editProfile.fullName,
          phone: editProfile.phone,
          whatsapp: editProfile.whatsapp,
          city: editProfile.city
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setIsEditProfileOpen(false);
      setStatus({ type: 'success', message: 'تم تحديث بيانات ملفك الشخصي بنجاح!' });
      await refreshData();
    } catch (err: any) {
      setEditProfileError(err.message);
    } finally {
      setUpdatingProfile(false);
    }
  };

  // Share WhatsApp report
  const handleShareChildReportWhatsApp = (childData: EnrichedChild) => {
    const studentName = childData.student.full_name;
    const gradeFormatted = formatGrade(parseInt(childData.student.grade || '10', 10));

    const coursesSummary = childData.courses.length > 0
      ? childData.courses.map(c => `• ${c.title}: إنجاز ${c.completed_lessons} من ${c.total_lessons} درساً (${c.progress}%)`).join('\n')
      : '• مسجل في المناهج والمعامل الذكية التفاعلية.';

    const savedPhone = childData.whatsappPhone || profile?.whatsapp || profile?.phone || '';
    const cleanPhone = savedPhone.replace(/[^0-9]/g, '');

    const message = 
`📊 *تقرير التفوق والمتابعة الدراسية - منصة LMS Yemen* 🇾🇪
أهلنا الكرام، إليكم ملخص إنجاز ابنكم البطل: *${studentName}*
الصف الدراسي: *${gradeFormatted}*
-----------------------------------------
🏆 معدل التمكن الأكاديمي العام: *${childData.avgScore}%*
🔥 أيام الالتزام والمذاكرة المتواصلة: *${childData.streak} أيام*
✅ إجمالي الدروس والأنشطة المكتملة: *${childData.totalCompleted} درساً ومعملاً*
⏱️ وقت المذاكرة اليوم: *${childData.todayStudyMinutes ?? 0} دقيقة* (متصل: ${childData.onlineMinutes ?? 0}د • أوفلاين: ${childData.offlineMinutes ?? 0}د)
🎯 إنجاز هدف اليوم: *${childData.todayLessonsCompleted} من ${childData.dailyGoalLessons} دروس مكتملة*
💎 رصيد نقاط التحفيز: *${childData.gemsBalance} نقطة إنجاز*
-----------------------------------------
📚 تقدم المقررات والمواد:
${coursesSummary}
-----------------------------------------
🔗 لمتابعة تفاصيل الإنجاز والمذاكرة المباشرة:
https://lms-yemen.com/dashboard
منصة LMS Yemen - معملك وأستاذك الخصوصي في بيتك 🌟`;

    const encodedText = encodeURIComponent(message);
    const waUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodedText}` : `https://wa.me/?text=${encodedText}`;
    window.open(waUrl, '_blank');
  };

  // Copy Parent ID
  const handleCopyParentId = () => {
    const idToCopy = (profile as any)?.custom_id || user?.id;
    if (idToCopy) {
      copyTextToClipboard(idToCopy);
      setStatus({ type: 'success', message: 'تم نسخ معرف ولي الأمر إلى الحافظة!' });
      setTimeout(() => setStatus(null), 3000);
    }
  };

  // Filtered children based on search
  const filteredChildren = children.filter(c =>
    (c.student.full_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.student.username || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.student.custom_id && c.student.custom_id.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Active child for single-child focus view
  const activeChild = children.find(c => c.student.id === selectedChildId) || children[0] || null;

  // Family aggregated stats
  const familyTotalLessons = children.reduce((sum, c) => sum + (c.totalCompleted || 0), 0);
  const familyTopStreak = children.reduce((max, c) => Math.max(max, c.streak || 0), 0);
  const familyAvgScore = children.length > 0
    ? Math.round(children.reduce((sum, c) => sum + (c.avgScore || 0), 0) / children.length)
    : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-3 sm:p-6 text-right font-sans" dir="rtl">
      {/* ── 1. Top Family Command Bar & Welcome Header ── */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white border border-white/10 relative overflow-hidden">
        {/* Glow ambient background effects */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-indigo-200 text-xs font-black backdrop-blur-md">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>بوابة الإشراف والمتابعة الأسرية 👨‍👩‍👧</span>
            </div>
            
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              مرحباً بك، {profile?.full_name || 'ولي الأمر الكريم'} 👋
            </h1>
            
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              تابع إنجاز أولادك لحظة بلحظة، وتعرف على درجاتهم في اختبارات الأتمتة الوزارية، وحفزهم بنقاط الجوائز لتفوق دائم في دراستهم.
            </p>

            {/* Parent Meta Chips (Parent ID & Gems) */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <div className="inline-flex items-center gap-2 bg-slate-950/60 border border-white/15 px-3 py-1.5 rounded-xl text-xs backdrop-blur-sm">
                <span className="text-slate-400 font-bold">معرف ولي الأمر:</span>
                <code className="font-mono text-indigo-300 font-bold">
                  {(profile as any)?.custom_id || user?.id?.slice(0, 8)}
                </code>
                <button
                  onClick={handleCopyParentId}
                  title="نسخ المعرف لإعطائه للابن أو المدرسة"
                  className="text-slate-400 hover:text-white transition-colors p-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl text-xs text-amber-300 font-bold">
                <Gem className="w-3.5 h-3.5 text-amber-400" />
                <span>رصيد نقاط التحفيز: {parentGems} نقطة 💎</span>
              </div>
            </div>
          </div>

          {/* Top Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setIsLinkModalOpen(true)}
              className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>ربط حساب ابن موجود</span>
            </button>

            <button
              onClick={openAddStudentModal}
              className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white border border-white/15 font-black text-xs transition-all backdrop-blur-sm flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>إنشاء حساب جديد</span>
            </button>

            <button
              onClick={() => { void loadAllDashboardData(); }}
              disabled={loading}
              className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-300 hover:text-white border border-white/15 transition-all disabled:opacity-50"
              title="تحديث قائمة الأبناء"
              aria-label="تحديث قائمة الأبناء"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={() => setIsEditProfileOpen(true)}
              className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-300 hover:text-white border border-white/15 transition-all"
              title="تعديل بيانات الملف الشخصي"
            >
              <Edit2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── مساعد ولي الأمر الذكي ── */}
        {activeChild && (
          <ParentAIAssistant
            childId={activeChild.student.id}
            childName={activeChild.student.full_name}
            grade={(activeChild.student as any)?.grade}
          />
        )}

        {/* ── Family Summary Strip (when at least 1 child is linked) ── */}
        {children.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10">
            <div className="p-3 bg-white/5 rounded-xl border border-white/5">
              <span className="text-[11px] text-slate-400 block font-bold">الأبناء المربوطين</span>
              <span className="text-lg font-black text-white">{children.length} أبناء</span>
            </div>
            <div className="p-3 bg-white/5 rounded-xl border border-white/5">
              <span className="text-[11px] text-slate-400 block font-bold">إجمالي الدروس المنجزة</span>
              <span className="text-lg font-black text-emerald-400">{familyTotalLessons} درساً</span>
            </div>
            <div className="p-3 bg-white/5 rounded-xl border border-white/5">
              <span className="text-[11px] text-slate-400 block font-bold">أعلى التزام متواصل</span>
              <span className="text-lg font-black text-amber-400">{familyTopStreak} أيام 🔥</span>
            </div>
            <div className="p-3 bg-white/5 rounded-xl border border-white/5">
              <span className="text-[11px] text-slate-400 block font-bold">متوسط التمكن العام</span>
              <span className="text-lg font-black text-indigo-300">{familyAvgScore}%</span>
            </div>
          </div>
        )}
      </div>

      {/* ── Status Toast / Alert ── */}
      <AnimatePresence>
        {status && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs sm:text-sm font-bold shadow-sm ${
              status.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {status.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <XCircle className="w-5 h-5 text-rose-600" />}
              <span>{status.message}</span>
            </div>
            <button onClick={() => setStatus(null)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dismissible Created Student Credentials Card */}
      <AnimatePresence>
        {createdStudentBanner && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 sm:p-5 rounded-2xl border bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
          >
            <div className="space-y-1 text-right">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-black text-sm">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>بيانات دخول الطالب الجديد ({createdStudentBanner.fullName})</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                اسم المستخدم / كود الطالب:{' '}
                <strong dir="ltr" className="font-mono text-base text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 px-2.5 py-0.5 rounded-lg border border-emerald-200 dark:border-emerald-700">
                  {createdStudentBanner.accountCode}
                </strong>
                {createdStudentBanner.password && (
                  <>
                    {' '}• كلمة المرور:{' '}
                    <strong dir="ltr" className="font-mono text-sm text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-emerald-200 dark:border-emerald-700">
                      {createdStudentBanner.password}
                    </strong>
                  </>
                )}
                {' '}• استخدم هذه البيانات في شاشة الدخول.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const textToCopy = createdStudentBanner.password
                    ? `معرف الطالب: ${createdStudentBanner.accountCode}\nكلمة المرور: ${createdStudentBanner.password}`
                    : createdStudentBanner.accountCode;
                  copyTextToClipboard(textToCopy);
                  setStatus({ type: 'success', message: `تم نسخ بيانات دخول الطالب (${createdStudentBanner.accountCode})` });
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ البيانات</span>
              </button>
              <a
                href={`https://wa.me/${(createdStudentBanner.whatsappPhone || '').replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                  `مرحباً ${createdStudentBanner.fullName}، هذه بيانات دخولك لمنصة المدرسة الرقمية الذكية (https://lms-yemen.com/auth):\nكود الطالب: ${createdStudentBanner.accountCode}${createdStudentBanner.password ? `\nكلمة المرور: ${createdStudentBanner.password}` : ''}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-600 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-xs font-bold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال عبر واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => setCreatedStudentBanner(null)}
                className="p-2 rounded-xl text-slate-500 hover:bg-black/5 dark:hover:bg-white/10"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── 2. Loading State ── */}
      {loading ? (
        <GifLoader
          size="lg"
          label="جارٍ تحميل وتحديث بيانات الأبناء..."
          sublabel="نستعرض سجلات المذاكرة والدرجات والأنشطة لحظياً"
          className="py-12"
        />
      ) : children.length === 0 ? (
        /* ── 3. Empty State (Zero-State Guidance) ── */
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-12 text-center space-y-6 shadow-sm">
          <div className="w-20 h-20 rounded-3xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-500/20 flex items-center justify-center mx-auto shadow-inner">
            <Users className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">لم تقم بربط أي من أبنائك بعد 👨‍👧‍👦</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              اربط حساب ابنك أو ابنتك الآن خلال 10 ثوانٍ فقط باسم المستخدم لمتابعة درجاتهم في اختبارات الأتمتة الوزارية، ومعرفة أوقات مذاكرتهم الفعلية ومكافأتهم بجوائز تفوق!
            </p>
          </div>

          {/* Simple 3-step guide for Yemeni parents */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto text-right pt-2">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center">1</span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">اسأل ابنك عن حسابه</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">اطلب اسم المستخدم الذي يسجل به الدخول للمنصة.</p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center">2</span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">اضغط زر الربط</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">أدخل اسم المستخدم واضغط تأكيد الربط فوراً وبدون أي أكواد معقدة.</p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center">3</span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">شاهد التفوق لحظياً</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">تفتح لك لوحة التحكم المباشرة لتشجيع ابنك ومكافأته بنقاط المذاكرة.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
            <button
              onClick={() => setIsLinkModalOpen(true)}
              className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg shadow-indigo-600/25 transition-all flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>ربط حساب ابن موجود الآن</span>
            </button>

            <button
              onClick={openAddStudentModal}
              className="px-6 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-black text-xs transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء حساب جديد للابن</span>
            </button>
          </div>
        </div>
      ) : (
        /* ── 4. Main Multi-Child Dashboard View ── */
        <div className="space-y-6">
          {/* ── Multi-Child Switcher Carousel Tabs ── */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar flex-1">
              {filteredChildren.map((child) => {
                const isSelected = activeChild?.student.id === child.student.id;
                const gradeLabel = formatGrade(parseInt(child.student.grade || '10', 10));

                return (
                  <button
                    key={child.student.id}
                    onClick={() => setSelectedChildId(child.student.id)}
                    className={`px-4 py-2.5 rounded-2xl border transition-all flex items-center gap-3 shrink-0 text-right cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 border-indigo-500 shadow-md shadow-indigo-500/10 ring-2 ring-indigo-500/30 text-slate-900 dark:text-white'
                        : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-sm overflow-hidden shrink-0">
                      {child.student.avatar_url ? (
                        <img src={child.student.avatar_url} alt={child.student.full_name} className="w-full h-full object-cover" />
                      ) : (
                        child.student.full_name[0] || 'T'
                      )}
                    </div>

                    <div>
                      <h4 className="text-xs font-black leading-tight flex items-center gap-1.5">
                        <span>{child.student.full_name}</span>
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                        )}
                      </h4>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                        <span>{gradeLabel}</span>
                        <span>•</span>
                        <span className="text-amber-500 font-bold flex items-center gap-0.5">
                          <Flame className="w-3 h-3" />
                          {child.streak} أيام
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick search input */}
            <div className="relative group hidden sm:block w-48">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
              <input
                type="text"
                placeholder="بحث عن ابن..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pr-8 pl-3 py-1.5 bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>

          {/* ── Active Child Command Center ── */}
          {activeChild && (
            <div className="space-y-6">
              {/* ── A. Active Child Hero & Superpower Actions Bar ── */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-2xl overflow-hidden shrink-0 border-2 border-white dark:border-slate-800">
                    {activeChild.student.avatar_url ? (
                      <img src={activeChild.student.avatar_url} alt={activeChild.student.full_name} className="w-full h-full object-cover" />
                    ) : (
                      activeChild.student.full_name[0] || 'T'
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                        {activeChild.student.full_name}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                        {activeChild.activePlan}
                      </span>
                      {activeChild.activeSession ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 animate-pulse">
                          🟢 يذاكر الآن ({activeChild.activeSession.connectivityMode === 'offline' ? 'أوفلاين' : 'متصل'})
                        </span>
                      ) : activeChild.lastConnectivityMode === 'offline' ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                          🟡 آخر مذاكرة أوفلاين (CourseViewer2)
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-slate-500 dark:text-slate-400 font-medium">
                      <span>{formatGrade(parseInt(activeChild.student.grade || '10', 10))}</span>
                      <span>•</span>
                      <span>معرف الطالب: <strong className="font-mono text-indigo-600 dark:text-indigo-400">{activeChild.student.custom_id || activeChild.student.username}</strong></span>
                      <span>•</span>
                      <span>رصيد الابن: <strong className="text-amber-500 font-bold">{activeChild.gemsBalance} نقطة 💎</strong></span>
                      {activeChild.student.school_name && (
                        <>
                          <span>•</span>
                          <a
                            href={`/school/${activeChild.student.school_slug || 'al-rowad'}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 font-bold border border-sky-200 dark:border-sky-500/20 hover:bg-sky-100 dark:hover:bg-sky-500/20 transition-all"
                            title="معاينة الصفحة الرسمية لمدرسة الابن"
                          >
                            <School className="w-3.5 h-3.5" />
                            <span>{activeChild.student.school_name}</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Superpower Buttons */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => {
                      setTargetChild(activeChild);
                      setIsRewardModalOpen(true);
                    }}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-black text-xs transition-all flex items-center justify-center gap-2"
                  >
                    <Gift className="w-4 h-4" />
                    <span>مكافأة الابن بنقاط 🎁</span>
                  </button>

                  <button
                    onClick={() => handleShareChildReportWhatsApp(activeChild)}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
                    title="مشاركة تقرير تفصيلي للإنجاز عبر تطبيق واتساب"
                  >
                    <Send className="w-4 h-4" />
                    <span>تقرير واتساب فوري 📲</span>
                  </button>

                  <button
                    onClick={() => {
                      setTargetChild(activeChild);
                      setIsGoalsModalOpen(true);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                  >
                    <Target className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                    <span>تحديد الأهداف</span>
                  </button>

                  <button
                    onClick={() => {
                      setTargetChild(activeChild);
                      setResetPwdValue('');
                      setResetPwdError(null);
                      setIsResetPwdModalOpen(true);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                    title="تغيير والتحكم بكلمة مرور حساب الطالب"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>تغيير كلمة المرور</span>
                  </button>

                  <button
                    onClick={() => {
                      setTargetChild(activeChild);
                      setDeleteChildError(null);
                      setIsDeleteChildModalOpen(true);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                    title="حذف حساب الابن"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف الحساب</span>
                  </button>
                </div>
              </div>

              {/* ── Child Subtabs Bar (Lazy-mounts heavy analytics/activity views for fast mobile performance) ── */}
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-slate-200 dark:border-slate-800">
                {[
                  { id: 'overview' as const, label: 'الإحصائيات والتقدم', shortLabel: 'الإحصائيات', icon: Sparkles },
                  { id: 'courses' as const, label: `المواد (${activeChild.courses.length})`, shortLabel: `المواد (${activeChild.courses.length})`, icon: BookOpen },
                  { id: 'activity' as const, label: 'سجل النشاط المباشر', shortLabel: 'النشاط', icon: Zap },
                  { id: 'sessions' as const, label: 'الحصص والإعلانات', shortLabel: 'الحصص', icon: Calendar },
                ].map((tab) => {
                  const TabIcon = tab.icon;
                  const isActive = activeChildTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveChildTab(tab.id)}
                      className={`min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 ${
                        isActive
                          ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/25'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <TabIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">{tab.shortLabel}</span>
                      <span className="hidden sm:inline">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* ── B. Real Academic KPIs & Subject Mastery (ParentChildAnalytics) ── */}
              {activeChildTab === 'overview' && (
              <ParentChildAnalytics
                studentId={activeChild.student.id}
                studentName={activeChild.student.full_name}
                avgScore={activeChild.avgScore}
                streak={activeChild.streak}
                totalCompleted={activeChild.totalCompleted}
                todayLessonsCompleted={activeChild.todayLessonsCompleted}
                dailyGoalLessons={activeChild.dailyGoalLessons}
                todayStudyMinutes={activeChild.todayStudyMinutes}
                dailyGoalMinutes={activeChild.dailyGoalMinutes}
                onlineSessionsCount={activeChild.onlineSessionsCount}
                offlineSessionsCount={activeChild.offlineSessionsCount}
                onlineMinutes={activeChild.onlineMinutes}
                offlineMinutes={activeChild.offlineMinutes}
                courseviewerAssetsCount={activeChild.courseviewerAssetsCount}
                lastConnectivityMode={activeChild.lastConnectivityMode}
                weeklySeries={activeChild.weeklySeries}
                assetsBreakdown={activeChild.assetsBreakdown}
                courseviewerAssets={activeChild.courseviewerAssets}
                subjectMastery={activeChild.subjectMastery}
              />
              )}

              {/* ── Official School Announcements & Notices ── */}
              {activeChildTab === 'sessions' && schoolAnnouncements.length > 0 && (
                <div className="bg-sky-900/15 p-6 sm:p-7 rounded-3xl border border-sky-500/30 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sky-500/20 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-400 flex items-center justify-center">
                        <School className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <span>تعاميم وإعلانات إدارة المدرسة 📢</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-bold border border-sky-400/30">
                            {activeChild.student.school_name || 'المدرسة المعتمدة'}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          التعاميم الرسمية وجداول الاختبارات والفعاليات الواردة من إدارة المدرسة
                        </p>
                      </div>
                    </div>

                    <a
                      href={(activeChild.student as any).school_whatsapp
                        ? `https://wa.me/${String((activeChild.student as any).school_whatsapp).replace(/[^\d]/g, '')}?text=${encodeURIComponent(`مرحباً إدارة ${activeChild.student.school_name || 'المدرسة'}، أستفسر بخصوص التعميم الصادر للطالب ${activeChild.student.full_name}`)}`
                        : `mailto:support@lms-yemen.com?subject=${encodeURIComponent(`استفسار ولي الأمر - ${activeChild.student.full_name}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{(activeChild.student as any).school_whatsapp ? 'استفسار واتساب الإدارة' : 'تواصل مع الدعم'}</span>
                    </a>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {schoolAnnouncements.map(ann => (
                      <div
                        key={ann.id}
                        className="p-4 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2 hover:border-sky-500/40 transition-all flex flex-col justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-400 font-bold">
                              {ann.badge}
                            </span>
                            <span className="text-slate-400 font-mono">
                              {new Date(ann.created_at).toLocaleDateString('ar-YE')}
                            </span>
                          </div>
                          <h4 className="text-xs font-black text-slate-900 dark:text-white line-clamp-1">
                            {ann.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-3">
                            {ann.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── C. Enrolled Curriculum & Subjects Progress Breakdown ── */}
              {activeChildTab === 'courses' && (
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-7 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 sm:space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
                  <div className="space-y-0.5">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <GraduationCap className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      <span>المقررات والمناهج الدراسية المسجلة ({activeChild.courses.length} مقررات)</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      نسبة إنجاز الدروس والوحدات التفاعلية لكل مادة دراسية
                    </p>
                  </div>
                </div>

                {activeChild.courses.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {activeChild.courses.map((course) => {
                      const meta = getSubjectMeta(course.title);
                      const SubjectIcon = meta.icon || BookOpen;
                      const isFinished = course.progress === 100;

                      return (
                        <div
                          key={course.id}
                          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:shadow-md transition-all space-y-3.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <div className={`p-2.5 rounded-xl ${meta.badgeBg || 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600'} shrink-0`}>
                                <SubjectIcon className="w-5 h-5" />
                              </div>
                              <div>
                                <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm line-clamp-1">
                                  {course.title}
                                </h4>
                                <span className="text-[10px] text-slate-400 font-semibold">
                                  {course.completed_lessons} من {course.total_lessons} درساً ومعملاً
                                </span>
                              </div>
                            </div>
                            <span className="text-sm font-black font-mono text-indigo-600 dark:text-indigo-400">
                              {course.progress}%
                            </span>
                          </div>

                          <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${course.progress}%` }}
                              transition={{ duration: 0.8, ease: 'easeOut' }}
                              className={`h-full rounded-full ${
                                isFinished
                                  ? 'bg-emerald-500'
                                  : 'bg-indigo-500'
                              }`}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className={isFinished ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}>
                              {isFinished ? 'مكتمل بنجاح 🏆' : 'قيد المذاكرة المستمرة'}
                            </span>
                            <span className="text-slate-400">
                              {course.total_lessons - course.completed_lessons > 0
                                ? `متبقي ${course.total_lessons - course.completed_lessons} دروس`
                                : 'أتم كافة الدروس'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-10 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2">
                    <GraduationCap className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                    <h5 className="text-sm font-bold text-slate-700 dark:text-slate-300">الابن غير مسجل في مواد دراسية بعد</h5>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      يمكن للابن تسجيل الدخول واختيار مواده من قائمة المناهج الدراسية، أو يمكنك تشجيعه لتسجيل مواده الأولى.
                    </p>
                  </div>
                )}
              </div>
              )}

              {/* ── D. Private Tutoring & Interactive Sessions ── */}
              {activeChildTab === 'sessions' && (
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-7 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 sm:space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                  <div className="space-y-0.5">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      <span>جلسات ومواعيد التدريس الخصوصي ({childrenBookings.filter(b => b.student_id === activeChild.student.id || b.student_name === activeChild.student.full_name).length} مواعيد)</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      متابعة الحصص الخاصة للابن، حالة اعتماد المعلم، ورابط القاعة الافتراضية
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href="/parent-bookings"
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/20 text-xs font-bold flex items-center gap-1.5 transition-all"
                    >
                      <span>جدول الحجوزات الكامل</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href="/teachers"
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 transition-all shadow-sm shadow-emerald-600/20"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>حجز حصة جديدة</span>
                    </a>
                  </div>
                </div>

                {loadingBookings ? (
                  <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                    <span>جارٍ فحص حجوزات ومواعيد الابن...</span>
                  </div>
                ) : (() => {
                  const childOrders = childrenBookings.filter(
                    b => b.student_id === activeChild.student.id || b.student_name === activeChild.student.full_name
                  );

                  if (childOrders.length === 0) {
                    return (
                      <div className="text-center py-8 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2">
                        <Calendar className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                        <h5 className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">لا توجد حصص خصوصية محجوزة للابن حالياً</h5>
                        <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                          يمكنك حجز حصة تقوية خصوصية 1-على-1 أو ورشة مراجعة وزارية مع نخبة معلمين معتمدين في شتى المواد الدراسية.
                        </p>
                        <div className="pt-2">
                          <a
                            href="/teachers"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs transition-all shadow-sm"
                          >
                            <Search className="w-3.5 h-3.5" />
                            <span>تصفح دليل المعلمين الخصوصيين</span>
                          </a>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {childOrders.slice(0, 4).map((order) => {
                        const isConfirmed = order.status === 'confirmed';
                        const isPending = order.status === 'pending';
                        const isCompleted = order.status === 'completed';

                        return (
                          <div
                            key={order.id}
                            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-500/40 transition-all flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] font-black text-indigo-600 dark:text-indigo-400">
                                      {order.order_code}
                                    </span>
                                    <span
                                      className={`text-[10px] px-2 py-0.5 rounded-full font-black border ${
                                        isConfirmed
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300'
                                          : isPending
                                          ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300'
                                          : isCompleted
                                          ? 'bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-500/15 dark:text-sky-300'
                                          : 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300'
                                      }`}
                                    >
                                      {isConfirmed ? 'مؤكد ✓' : isPending ? 'قيد المراجعة ⏳' : isCompleted ? 'مكتملة 🎉' : 'ملغية/معتذرة ❌'}
                                    </span>
                                  </div>
                                  <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-white mt-1">
                                    {order.offering_title || order.subject}
                                  </h4>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    المادة: <strong className="text-slate-700 dark:text-slate-300">{order.subject}</strong>
                                  </p>
                                </div>

                                <div className="text-left font-mono">
                                  {order.pricing_type === 'points' ? (
                                    <span className="text-xs font-black text-amber-500">
                                      {order.amount_points} 💎
                                    </span>
                                  ) : order.pricing_type === 'free' ? (
                                    <span className="text-xs font-black text-emerald-500">مجانية</span>
                                  ) : (
                                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                                      {order.amount_yer?.toLocaleString('ar-YE')} ر.ي
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                                <span className="flex items-center gap-1 font-mono text-[11px]">
                                  <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                                  {order.booking_date}
                                </span>
                                <span className="flex items-center gap-1 font-mono text-[11px]">
                                  <Clock className="w-3.5 h-3.5 text-indigo-500" />
                                  {order.booking_time} ({order.duration_minutes} دقيقة)
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                              {isConfirmed && (order.meeting_link || order.session_room_url) ? (
                                <a
                                  href={order.meeting_link || order.session_room_url}
                                  className="flex-1 py-1.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs text-center flex items-center justify-center gap-1.5 transition-all shadow-sm shadow-indigo-600/20"
                                >
                                  <Video className="w-3.5 h-3.5" />
                                  <span>دخول القاعة</span>
                                </a>
                              ) : null}

                              <a
                                href={`https://wa.me/?text=${encodeURIComponent(`السلام عليكم أستاذنا بخصوص الحجز رقم ${order.order_code} للطالب ${order.student_name} لمادة ${order.subject} بتاريخ ${order.booking_date}`)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="py-1.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1 transition-all"
                                title="تواصل مباشر بالواتساب"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>واتساب</span>
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
              )}

              {/* ── E. Live Activity Stream ── */}
              {activeChildTab === 'activity' && (
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-7 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <ParentActivityStream
                  studentId={activeChild.student.id}
                  studentName={activeChild.student.full_name}
                />
              </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── 5. Modals Integration ── */}

      {/* Reward Child Modal */}
      {targetChild && (
        <RewardChildModal
          isOpen={isRewardModalOpen}
          onClose={() => {
            setIsRewardModalOpen(false);
            setTargetChild(null);
          }}
          studentId={targetChild.student.id}
          studentName={targetChild.student.full_name}
          parentGems={parentGems}
          onSuccess={() => {
            setStatus({ type: 'success', message: `تمت مكافأة ${targetChild.student.full_name} بنجاح! 💖` });
            loadAllDashboardData();
          }}
        />
      )}

      {/* Set Goals Modal */}
      {targetChild && (
        <SetChildGoalsModal
          isOpen={isGoalsModalOpen}
          onClose={() => {
            setIsGoalsModalOpen(false);
            setTargetChild(null);
          }}
          studentId={targetChild.student.id}
          studentName={targetChild.student.full_name}
          currentGoalLessons={targetChild.dailyGoalLessons}
          currentGoalMinutes={targetChild.dailyGoalMinutes}
          currentWhatsappPhone={targetChild.whatsappPhone || ''}
          onSuccess={() => {
            setStatus({ type: 'success', message: 'تم حفظ الأهداف الدراسية وتحديث تنبيهات الواتساب بنجاح! 🎯' });
            loadAllDashboardData();
          }}
        />
      )}

      {/* Link Child Modal */}
      <LinkChildModal
        isOpen={isLinkModalOpen}
        onClose={() => setIsLinkModalOpen(false)}
        tenantId={activeTenant?.id}
        onSuccess={(linkedStudentId) => {
          setSearchQuery('');
          if (linkedStudentId) {
            setSelectedChildId(linkedStudentId);
          }
          setStatus({ type: 'success', message: 'تم ربط حساب الابن بنجاح! يمكنك الآن متابعة تفوقه.' });
          void loadAllDashboardData();
        }}
      />

      {/* Create New Child Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddModalOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-5 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">إنشاء حساب طالب جديد 👨‍🎓</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">سيتم إنشاء الحساب وربطه بحسابك كولي أمر مباشرة</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddChild} className="space-y-4 text-right">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">اسم الطالب الرباعي *</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: أحمد محمد علي حسن"
                    value={newChild.fullName}
                    onChange={(e) => setNewChild({ ...newChild, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    سيتم توليد اسم المستخدم الرسمي للطالب تلقائياً بصيغة (STU-...) فور إنشاء الحساب.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">كلمة المرور *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="6 خانات على الأقل"
                      value={newChild.password}
                      onChange={(e) => setNewChild({ ...newChild, password: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <GradeSelector
                      label="الصف الدراسي"
                      country="YE"
                      theme="auto"
                      value={newChild.grade ? parseInt(newChild.grade, 10) : 10}
                      onChange={(val: number) => setNewChild({ ...newChild, grade: String(val) })}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">رقم الهاتف / الواتساب</label>
                    <input
                      type="tel"
                      placeholder="770000000"
                      value={newChild.phone}
                      onChange={(e) => setNewChild({ ...newChild, phone: e.target.value, whatsapp: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">اسم المدرسة الحالية</label>
                    <input
                      type="text"
                      placeholder="مثال: مدرسة جمال عبد الناصر"
                      value={newChild.schoolName}
                      onChange={(e) => setNewChild({ ...newChild, schoolName: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                  </div>
                </div>

                {addChildError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>{addChildError}</span>
                  </div>
                )}

                <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="flex-1 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={addingChild}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2"
                  >
                    {addingChild ? <Loader2 className="w-4 h-4 animate-spin" /> : 'إنشاء وربط الحساب'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {isEditProfileOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditProfileOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800"
            >
              <div className="flex items-center justify-between mb-5 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <User className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">تعديل بيانات ولي الأمر</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">تحديث أرقام التواصل لتلقي تقارير الأبناء</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsEditProfileOpen(false)}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-4 text-right">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">الاسم الكامل *</label>
                  <input
                    type="text"
                    required
                    value={editProfile.fullName}
                    onChange={(e) => setEditProfile({ ...editProfile, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">رقم الهاتف الأساسي</label>
                  <input
                    type="tel"
                    placeholder="770000000"
                    value={editProfile.phone}
                    onChange={(e) => setEditProfile({ ...editProfile, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">رقم الواتساب (لتلقي الإشعارات الأسبوعية)</label>
                  <input
                    type="tel"
                    placeholder="770000000"
                    value={editProfile.whatsapp}
                    onChange={(e) => setEditProfile({ ...editProfile, whatsapp: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">المحافظة / المدينة</label>
                  <input
                    type="text"
                    placeholder="صنعاء، عدن، تعز، إب..."
                    value={editProfile.city}
                    onChange={(e) => setEditProfile({ ...editProfile, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                {editProfileError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>{editProfileError}</span>
                  </div>
                )}

                <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsEditProfileOpen(false)}
                    className="flex-1 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={updatingProfile}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2"
                  >
                    {updatingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حفظ التغييرات'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reset Child Password Modal */}
      <AnimatePresence>
        {isResetPwdModalOpen && targetChild && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsResetPwdModalOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800"
            >
              <div className="flex items-center justify-between mb-5 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <Lock className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">تغيير كلمة مرور الطالب 🔑</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {targetChild.student.full_name} • رقم الدخول:{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        {targetChild.student.custom_id || targetChild.student.username}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsResetPwdModalOpen(false)}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleResetChildPassword} className="space-y-4 text-right">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    كلمة المرور الجديدة *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="أدخل 6 أحرف أو أرقام على الأقل"
                    value={resetPwdValue}
                    onChange={(e) => setResetPwdValue(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                {resetPwdError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>{resetPwdError}</span>
                  </div>
                )}

                <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsResetPwdModalOpen(false)}
                    className="flex-1 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={resetPwdSaving}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2"
                  >
                    {resetPwdSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حفظ كلمة المرور'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Child Account Confirmation Modal */}
      <AnimatePresence>
        {isDeleteChildModalOpen && targetChild && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !deletingChild && setIsDeleteChildModalOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 text-right"
            >
              <div className="flex items-center justify-between mb-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400">
                    <Trash2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">حذف حساب الطالب</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {targetChild.student.full_name} •{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        {targetChild.student.custom_id || targetChild.student.username}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deletingChild}
                  onClick={() => setIsDeleteChildModalOpen(false)}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                هل أنت متأكد من حذف حساب الابن <strong className="text-slate-900 dark:text-white">{targetChild.student.full_name}</strong>؟ سيتم إزالة الحساب وسجلاته المرتبطة بشكل نهائي ولا يمكن التراجع عن هذا الإجراء.
              </p>

              {deleteChildError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{deleteChildError}</span>
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={deletingChild}
                  onClick={() => setIsDeleteChildModalOpen(false)}
                  className="flex-1 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={deletingChild}
                  onClick={handleDeleteChild}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-600/25 transition-all flex items-center justify-center gap-2"
                >
                  {deletingChild ? <Loader2 className="w-4 h-4 animate-spin" /> : 'تأكيد الحذف'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
