import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  User, Lock, MapPin, Phone, Building, Loader2, Save, Users, GraduationCap, 
  ChevronDown, Zap, Target, CheckCircle, Bell, School, Sparkles, BookOpen, 
  Filter, Check, ArrowRight, Layers, Award, Calendar, HelpCircle, ExternalLink
} from 'lucide-react';
import { teacherService } from '../services/teacherService';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { DynamicDropdown } from './DynamicDropdown';
import { GradeSelector } from './GradeSelector';
import { subjectCategories } from '../lib/subjectIcons';
import { ShieldCheck } from 'lucide-react';
import { PrivacySettingsTab } from './Privacy/PrivacySettingsTab';
import { UserUiPreferencesCard } from './UserUiPreferencesCard';
import { PlatformInfoStrip } from './common/PlatformInfoHub';
import { toApiUrl } from '../lib/apiConfig';


export const Settings: React.FC = () => {
  const { user, profile, refreshData, activeTenant, memberships } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // AppContext Filters
  const {
    selectedGrade,
    setSelectedGrade,
    selectedSubject,
    setSelectedSubject,
    selectedStage,
    setSelectedStage,
    activeTerm,
    setActiveTerm,
    userRole: globalUserRole
  } = useAppContext();

  // Active Role detection
  const activeRole = useMemo(() => {
    const m = memberships.find(m => m.tenant_id === activeTenant?.id);
    return m?.role || profile?.role || globalUserRole || 'student';
  }, [memberships, activeTenant, profile, globalUserRole]);

  // URL Tab Support
  const tabFromUrl = searchParams.get('tab');
  const validTabs = ['profile', 'academic', 'learning', 'notifications', 'security', 'privacy', 'progress', 'communication', 'subscriptions'] as const;
  type TabType = typeof validTabs[number];

  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (tabFromUrl && (validTabs as readonly string[]).includes(tabFromUrl)) {
      if (activeRole === 'teacher' && (tabFromUrl === 'academic' || tabFromUrl === 'learning')) {
        return 'profile';
      }
      return tabFromUrl as TabType;
    }
    return (activeRole === 'parent' || activeRole === 'teacher') ? 'profile' : 'academic'; // Default tab in Settings
  });

  useEffect(() => {
    if (tabFromUrl && (validTabs as readonly string[]).includes(tabFromUrl)) {
      if (activeRole === 'teacher' && (tabFromUrl === 'academic' || tabFromUrl === 'learning')) {
        setActiveTab('profile');
        setSearchParams({ tab: 'profile' }, { replace: true });
        return;
      }
      setActiveTab(tabFromUrl as TabType);
    }
  }, [tabFromUrl, activeRole]);

  const handleTabChange = (tabId: TabType) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId }, { replace: true });
  };

  // Form States
  const [loading, setLoading] = useState(false);
  const [prefsLoading, setPrefsLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [academicLoading, setAcademicLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [prefsSuccess, setPrefsSuccess] = useState<string | null>(null);
  const [academicSuccess, setAcademicSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Academic Tab Role Perspective (User can view/customize student or teacher settings)
  const [academicRoleView, setAcademicRoleView] = useState<'student' | 'teacher'>(() => {
    return activeRole === 'teacher' ? 'teacher' : 'student';
  });

  useEffect(() => {
    if (activeRole === 'teacher') {
      setAcademicRoleView('teacher');
    }
  }, [activeRole]);

  // Academic Tab state
  const [localGrade, setLocalGrade] = useState<string>(() => selectedGrade || profile?.grade || '10');
  const [localStage, setLocalStage] = useState<string>(() => selectedStage || 'all');
  const [localTerm, setLocalTerm] = useState<'1' | '2' | 'all'>(() => activeTerm || '1');
  const [localSubject, setLocalSubject] = useState<string>(() => selectedSubject || 'all');
  const [localSchoolName, setLocalSchoolName] = useState<string>(() => profile?.school_name || activeTenant?.name || '');

  // School Teachers for display
  const [schoolTeachers, setSchoolTeachers] = useState<any[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(false);

  useEffect(() => {
    async function loadTeachers() {
      if (!activeTenant?.id) return;
      setLoadingTeachers(true);
      try {
        const { data, error } = await supabase
          .from('memberships')
          .select('user_id, role, profiles(id, full_name, avatar_url, school_name, grade)')
          .eq('tenant_id', activeTenant.id)
          .eq('role', 'teacher');
        
        if (!error && data) {
          const list = data.map(m => m.profiles).filter(Boolean);
          setSchoolTeachers(list);
        }
      } catch (err) {
        console.error('Error fetching teachers:', err);
      } finally {
        setLoadingTeachers(false);
      }
    }
    loadTeachers();
  }, [activeTenant?.id]);

  // Adaptive Prefs State
  const [learningPrefs, setLearningPrefs] = useState({
    preferred_style: 'visual',
    difficulty_level: 'intermediate'
  });

  // Notification Prefs State
  const [notificationPrefs, setNotificationPrefs] = useState({
    system_announcements: true,
    course_updates: true,
    new_badges: true,
    parent_alerts: true
  });
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifSuccess, setNotifSuccess] = useState<string | null>(null);

  // Profile Form State
  const [formData, setFormData] = useState({
    fullName: '',
    username: '',
    phone: '',
    whatsapp: '',
    city: '',
    address: '',
    schoolName: '',
    parentId: '',
    customId: ''
  });

  // Password Form State
  const [passwords, setPasswords] = useState({
    newPassword: '',
    confirmPassword: ''
  });

  useEffect(() => {
    if (user) {
      fetchLearningPrefs();
      fetchNotificationPrefs();
    }
  }, [user]);

  useEffect(() => {
    if (profile) {
      setFormData({
        fullName: profile.full_name || '',
        username: profile.username || '',
        phone: profile.phone || '',
        whatsapp: profile.whatsapp || '',
        city: profile.city || '',
        address: profile.address || '',
        schoolName: profile.school_name || '',
        parentId: profile.parent_id || '',
        // @ts-ignore
        customId: profile.custom_id || ''
      });
      if (profile.school_name && !localSchoolName) {
        setLocalSchoolName(profile.school_name);
      }
      if (profile.grade) {
        const cleanGrade = profile.grade.replace(/\D/g, '') || profile.grade;
        setLocalGrade(cleanGrade);
      }
    }
  }, [profile]);

  const fetchNotificationPrefs = async () => {
    try {
      const response = await fetch(toApiUrl('/api/notification-preferences'), {
        headers: {
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        }
      });
      const data = await response.json();
      if (data && !data.error) {
        setNotificationPrefs({
          system_announcements: data.system_announcements ?? true,
          course_updates: data.course_updates ?? true,
          new_badges: data.new_badges ?? true,
          parent_alerts: data.parent_alerts ?? true
        });
      }
    } catch (err) {
      console.error('Error fetching notification prefs:', err);
    }
  };

  const handleNotificationUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setNotifLoading(true);
    try {
      const response = await fetch(toApiUrl('/api/notification-preferences'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        },
        body: JSON.stringify(notificationPrefs)
      });
      const data = await response.json();
      if (data.success) {
        setNotifSuccess('تم تحديث إعدادات التنبيهات بنجاح!');
        setTimeout(() => setNotifSuccess(null), 3000);
      }
    } catch (err) {
      console.error('Error updating notification prefs:', err);
    } finally {
      setNotifLoading(false);
    }
  };

  const fetchLearningPrefs = async () => {
    try {
      const { data } = await supabase
        .from('user_learning_preferences')
        .select('*')
        .eq('user_id', user?.id)
        .maybeSingle();
      
      if (data) {
        setLearningPrefs({
          preferred_style: data.preferred_style || 'visual',
          difficulty_level: data.difficulty_level || 'intermediate'
        });
      }
    } catch (err) {
      console.error('Error fetching prefs:', err);
    }
  };

  const handlePrefsUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setPrefsLoading(true);
    try {
      const { error } = await supabase
        .from('user_learning_preferences')
        .upsert({
          user_id: user.id,
          ...learningPrefs,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;
      setPrefsSuccess('تم حفظ ومزامنة تفضيلات التعلم الذكي بنجاح!');
      setTimeout(() => setPrefsSuccess(null), 3000);
    } catch (err: any) {
      console.error(err);
    } finally {
      setPrefsLoading(false);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const updateData: any = {
        full_name: formData.fullName,
        username: formData.username,
        phone: formData.phone,
        whatsapp: formData.whatsapp,
        city: formData.city,
        address: formData.address,
        school_name: formData.schoolName,
      };

      const { error: updateError } = await supabase
        .from('profiles')
        .update(updateData)
        .eq('id', user.id);

      if (updateError) throw updateError;

      // If parentId is provided and role is student
      if (profile?.role === 'student' && formData.parentId.trim() && activeTenant) {
        const { data: { session } } = await supabase.auth.getSession();
        const response = await fetch(toApiUrl('/api/link-parent'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`
          },
          body: JSON.stringify({
            parentId: formData.parentId.trim(),
            tenantId: activeTenant.id
          })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'فشل في ربط الحساب مع ولي الأمر');
        }
      } else if (profile?.role === 'student' && !formData.parentId.trim()) {
        await supabase.from('profiles').update({ parent_id: null }).eq('id', user.id);
      }

      // Sync teacher profile if user is a teacher
      if (profile?.role === 'teacher' || activeRole === 'teacher') {
        try {
          await teacherService.updateTeacherProfile(user.id, {
            full_name: formData.fullName.trim(),
            whatsapp_number: formData.whatsapp.trim(),
            school_name: formData.schoolName.trim(),
            governorate: formData.city.trim()
          });
        } catch (_tErr) {
          console.warn('Sync teacher profile note:', _tErr);
        }
      }

      setSuccess('تم تحديث بيانات الملف الشخصي بنجاح!');
      await refreshData();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء تحديث الملف الشخصي');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError('كلمتا المرور غير متطابقتين');
      return;
    }

    if (passwords.newPassword.length < 6) {
      setPasswordError('يجب أن لا تقل كلمة المرور عن 6 أحرف');
      return;
    }

    setPasswordLoading(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: passwords.newPassword
      });

      if (updateError) throw updateError;

      setPasswordSuccess('تم تغيير كلمة المرور بنجاح!');
      setPasswords({ newPassword: '', confirmPassword: '' });
      setTimeout(() => setPasswordSuccess(null), 3000);
    } catch (err: any) {
      setPasswordError(err.message || 'فشل في تحديث كلمة المرور');
    } finally {
      setPasswordLoading(false);
    }
  };

  // Save Academic & Filter Settings
  const handleAcademicSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) return;

    setAcademicLoading(true);
    setAcademicSuccess(null);

    try {
      // 1. Update AppContext global state so CourseListV2 immediately filters
      if (localGrade) setSelectedGrade(localGrade);
      if (localStage) setSelectedStage(localStage);
      if (localTerm) setActiveTerm(localTerm);
      if (localSubject) setSelectedSubject(localSubject);

      // 2. Persist to Supabase profiles
      const updatePayload: any = {
        updated_at: new Date().toISOString()
      };

      if (localGrade) {
        updatePayload.grade = localGrade;
      }
      if (localSchoolName) {
        updatePayload.school_name = localSchoolName.trim();
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('id', user.id);

      if (updateError) console.warn('Could not sync profile academic data:', updateError.message);

      await refreshData();
      setAcademicSuccess('تم حفظ البيانات وتطبيق تصفية المناهج بنجاح!');
      setTimeout(() => setAcademicSuccess(null), 4000);
    } catch (err: any) {
      console.error(err);
    } finally {
      setAcademicLoading(false);
    }
  };

  const parentTabs = [
    { id: 'profile', label: 'الملف الشخصي', icon: User },
    { id: 'progress', label: 'تقدم الأبناء', icon: Target, badge: 'جديد' },
    { id: 'communication', label: 'الملاحظات والتواصل', icon: Bell },
    { id: 'subscriptions', label: 'الاشتراكات والمدفوعات', icon: Layers },
    { id: 'security', label: 'الأمان وكلمة المرور', icon: Lock },
    { id: 'privacy', label: 'الخصوصية والصلاحيات (PDPL)', icon: ShieldCheck }
  ] as const;

  const defaultTabs = [
    { id: 'academic', label: 'البيانات الأكاديمية والتصنيف', icon: GraduationCap, badge: 'ديناميكي' },
    { id: 'profile', label: 'الملف الشخصي', icon: User },
    { id: 'learning', label: 'التعلم التكيفي الذكي', icon: Zap },
    { id: 'notifications', label: 'الإشعارات والتنبيهات', icon: Bell },
    { id: 'security', label: 'الأمان وكلمة المرور', icon: Lock },
    { id: 'privacy', label: 'الخصوصية والصلاحيات (PDPL)', icon: ShieldCheck }
  ] as const;

  const teacherTabs = [
    { id: 'profile', label: 'الملف الشخصي', icon: User },
    { id: 'notifications', label: 'الإشعارات والتنبيهات', icon: Bell },
    { id: 'security', label: 'الأمان وكلمة المرور', icon: Lock },
    { id: 'privacy', label: 'الخصوصية والصلاحيات (PDPL)', icon: ShieldCheck }
  ] as const;

  const tabs = activeRole === 'parent' ? parentTabs : (activeRole === 'teacher' ? teacherTabs : defaultTabs);

  const gradesList = [
    { id: '1', name: 'الصف الأول الابتدائي', stage: 'primary' },
    { id: '2', name: 'الصف الثاني الابتدائي', stage: 'primary' },
    { id: '3', name: 'الصف الثالث الابتدائي', stage: 'primary' },
    { id: '4', name: 'الصف الرابع الابتدائي', stage: 'primary' },
    { id: '5', name: 'الصف الخامس الابتدائي', stage: 'primary' },
    { id: '6', name: 'الصف السادس الابتدائي', stage: 'primary' },
    { id: '7', name: 'الصف السابع (الأول متوسط)', stage: 'middle' },
    { id: '8', name: 'الصف الثامن (الثاني متوسط)', stage: 'middle' },
    { id: '9', name: 'الصف التاسع (الثالث متوسط)', stage: 'middle' },
    { id: '10', name: 'الصف العاشر (الأول ثانوي)', stage: 'high' },
    { id: '11', name: 'الصف الحادي عشر (الثاني ثانوي)', stage: 'high' },
    { id: '12', name: 'الصف الثاني عشر (الثالث ثانوي)', stage: 'high' },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8 text-right selection:bg-sky-500/30 selection:text-sky-200" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-3">
            <span className="p-2 rounded-2xl bg-sky-600 text-white">
              <GraduationCap className="w-6 h-6" />
            </span>
            <span>إعدادات الحساب والبيانات التعليمية</span>
            <span
              className="inline-flex items-center justify-center cursor-help text-slate-400 hover:text-sky-400"
              title="تخصيص البيانات الشخصية، الصف والمرحلة الدراسية، المواد المسندة، وتفضيلات النظام الذكية."
              aria-label="مساعدة: تخصيص البيانات الشخصية والمرحلة والمواد وتفضيلات النظام"
            >
              <HelpCircle className="w-4 h-4" />
            </span>
          </h2>
        </div>

        {/* Quick Link to Courses V2 */}
        <button
          onClick={() => navigate('/courses-v2')}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-xl text-xs font-bold transition-all self-start md:self-auto"
        >
          <Sparkles className="w-4 h-4" />
          <span>المناهج الدراسية V2</span>
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-900/90 border border-slate-800 rounded-2xl w-full sm:w-fit overflow-x-auto no-scrollbar shadow-xl">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as TabType)}
              className={cn(
                "flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap relative",
                isActive 
                  ? "bg-sky-600 text-white ring-1 ring-white/20" 
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              )}
            >
              <tab.icon className={cn("w-4 h-4", isActive ? "text-white" : "text-slate-400")} />
              <span>{tab.label}</span>
              {'badge' in tab && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="min-h-[520px]">
        <AnimatePresence mode="wait">
          {/* TAB 1: DYNAMIC ACADEMIC & CURRICULUM FILTERS */}
          {activeTab === 'academic' && (
            <motion.div
              key="academic"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
                {/* Banner Header */}
                <div className="p-6 md:p-8 border-b border-slate-800/80 bg-slate-900 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-xl font-black text-white flex items-center gap-3">
                      <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-sky-500/30">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <span>البيانات الأكاديمية وتصفية المناهج الدراسية</span>
                      <span
                        className="inline-flex items-center justify-center cursor-help text-slate-400 hover:text-sky-400"
                        title="هذه البيانات تربط ملفك تلقائياً بصفحة المناهج الدراسية V2 لتصفية المواد وفقاً للصف أو التخصص."
                        aria-label="مساعدة: البيانات الأكاديمية وتصفية المناهج"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </span>
                    </h3>
                  </div>

                  {/* Perspective Switcher */}
                  <div className="flex items-center gap-1 bg-slate-950 p-1.5 rounded-2xl border border-slate-800 self-start md:self-auto">
                    <button
                      type="button"
                      onClick={() => setAcademicRoleView('student')}
                      className={cn(
                        "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                        academicRoleView === 'student'
                          ? "bg-sky-500 text-white shadow-md shadow-sky-500/30"
                          : "text-slate-400 hover:text-white"
                      )}
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>بيانات الطالب (الصفوف)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAcademicRoleView('teacher')}
                      className={cn(
                        "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                        academicRoleView === 'teacher'
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                          : "text-slate-400 hover:text-white"
                      )}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>بيانات المعلم (المواد)</span>
                    </button>
                  </div>
                </div>

                <div className="p-6 md:p-8 space-y-8">
                  {/* STUDENT VIEW */}
                  {academicRoleView === 'student' && (
                    <div className="space-y-8">
                      {/* 1. Educational Stage */}
                      <div className="space-y-3">
                        <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                          <Layers className="w-4 h-4 text-sky-400" />
                          المرحلة الدراسية التعليمية
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          {[
                            { id: 'all', name: 'جميع المراحل' },
                            { id: 'primary', name: 'المرحلة الابتدائية (1 - 6)' },
                            { id: 'middle', name: 'المرحلة المتوسطة (7 - 9)' },
                            { id: 'high', name: 'المرحلة الثانوية (10 - 12)' }
                          ].map(stage => {
                            const isSelected = localStage === stage.id;
                            return (
                              <button
                                key={stage.id}
                                type="button"
                                onClick={() => {
                                  setLocalStage(stage.id);
                                  setSelectedStage(stage.id);
                                }}
                                className={cn(
                                  "p-3.5 rounded-2xl border text-xs font-bold transition-all text-center flex items-center justify-between",
                                  isSelected
                                    ? "bg-sky-500/15 border-sky-500 text-sky-300 shadow-md shadow-sky-500/10 scale-[1.02]"
                                    : "bg-slate-950/60 border-slate-800 text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                                )}
                              >
                                <span>{stage.name}</span>
                                {isSelected && <Check className="w-4 h-4 text-sky-400" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 2. Grade Selection */}
                      <div className="space-y-3">
                        <GradeSelector
                          label="الصف الدراسي للطالب (تصفية المناهج الافتراضية)"
                          country="YE"
                          theme="dark"
                          value={localGrade ? parseInt(localGrade, 10) : 10}
                          filterStage={localStage === 'all' ? undefined : localStage}
                          onChange={(val: number) => {
                            setLocalGrade(String(val));
                            setSelectedGrade(String(val));
                          }}
                        />
                      </div>

                      {/* 3. Term Selection */}
                      <div className="space-y-3">
                        <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-sky-400" />
                          الفصل الدراسي الافتراضي
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {[
                            { id: '1', label: 'الفصل الدراسي الأول (الترم 1)' },
                            { id: '2', label: 'الفصل الدراسي الثاني (الترم 2)' },
                            { id: 'all', label: 'جميع الفصول (المنهج الكامل)' },
                          ].map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setLocalTerm(t.id as any);
                                setActiveTerm(t.id as any);
                              }}
                              className={cn(
                                "p-3.5 rounded-2xl border text-xs font-bold transition-all text-center",
                                localTerm === t.id
                                  ? "bg-sky-500/15 border-sky-500 text-sky-300 shadow-md shadow-sky-500/10"
                                  : "bg-slate-950/60 border-slate-800 text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                              )}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* 4. School Information */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-950/60 p-6 rounded-2xl border border-slate-800/80">
                        <div className="space-y-2">
                          <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                            <School className="w-4 h-4 text-amber-400" />
                            المدرسة المسجل بها
                          </label>
                          <input
                            type="text"
                            value={localSchoolName}
                            onChange={(e) => setLocalSchoolName(e.target.value)}
                            placeholder="مثال: مدرسة النهضة الرقمية"
                            className="w-full px-4 py-3 bg-slate-900 border border-slate-700/80 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm font-bold placeholder-slate-500"
                          />
                          <p className="text-[11px] text-slate-500 font-medium">المدرسة الحالية النشطة في النظام: {activeTenant?.name || 'مدرسة عامة'}</p>
                        </div>

                        {/* Teachers in School */}
                        <div className="space-y-2">
                          <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                            <Users className="w-4 h-4 text-emerald-400" />
                            معلمو المدرسة
                          </label>
                          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 max-h-36 overflow-y-auto space-y-2">
                            {loadingTeachers ? (
                              <div className="flex items-center justify-center py-4 text-xs text-slate-400 gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
                                <span>جاري تحميل المعلمين...</span>
                              </div>
                            ) : schoolTeachers.length > 0 ? (
                              schoolTeachers.map((t, idx) => (
                                <div key={idx} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-800/50">
                                  <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center text-[10px] font-bold">
                                      {t.full_name?.[0] || 'T'}
                                    </div>
                                    <span className="font-bold text-white">{t.full_name || 'معلم'}</span>
                                  </div>
                                  <span className="text-[10px] text-slate-400">{t.grade ? `الصف ${t.grade}` : 'عام'}</span>
                                </div>
                              ))
                            ) : (
                              <div className="text-center py-3 text-slate-500 text-xs">
                                لا يوجد معلمون مخصصون في الفرع الحالي حتى الآن.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TEACHER VIEW */}
                  {academicRoleView === 'teacher' && (
                    <div className="space-y-8">
                      {/* 1. Assigned Teaching Subject */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-indigo-400" />
                            المادة الدراسية المسندة للتدريس (تصفية مناهج المعلم)
                          </label>
                          <span className="text-[11px] font-bold text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-500/20">
                            المادة المختارة: {subjectCategories.find(s => s.id === localSubject)?.name || 'جميع المواد'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                          {subjectCategories.map((sub) => {
                            const isSelected = localSubject === sub.id;
                            const IconComponent = sub.icon;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  setLocalSubject(sub.id);
                                  setSelectedSubject(sub.id);
                                }}
                                className={cn(
                                  "p-4 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-2 group relative",
                                  isSelected
                                    ? "bg-indigo-500/20 border-indigo-500 text-white scale-105"
                                    : "bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200 hover:bg-slate-800/40"
                                )}
                              >
                                <div className={cn(
                                  "p-2.5 rounded-xl transition-all",
                                  isSelected ? "bg-indigo-500 text-white" : "bg-slate-800 text-slate-400 group-hover:text-indigo-300"
                                )}>
                                  <IconComponent className="w-5 h-5" />
                                </div>
                                <span className="text-xs font-bold">{sub.name}</span>
                                {isSelected && (
                                  <span className="absolute top-2 left-2 w-2 h-2 rounded-full bg-indigo-400 ring-2 ring-indigo-400/40" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 2. Grades Taught by Teacher */}
                      <div className="space-y-3">
                        <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-indigo-400" />
                          الصفوف التي يدرسها المعلم
                        </label>
                        <select
                          value={localGrade}
                          onChange={(e) => {
                            setLocalGrade(e.target.value);
                            setSelectedGrade(e.target.value);
                          }}
                          className="w-full pr-10 pl-4 py-3 bg-slate-950/50 border border-slate-800/80 rounded-2xl text-slate-200 text-sm font-bold focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500 outline-none transition-all text-right appearance-none"
                        >
                          <option value="all">جميع الصفوف</option>
                          {gradesList.slice(6).map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 3. School & Colleagues */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-950/60 p-6 rounded-2xl border border-slate-800/80">
                        <div className="space-y-2">
                          <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                            <School className="w-4 h-4 text-amber-400" />
                            مدرسة المعلم / الفرع
                          </label>
                          <input
                            type="text"
                            value={localSchoolName}
                            onChange={(e) => setLocalSchoolName(e.target.value)}
                            placeholder="اسم المدرسة"
                            className="w-full px-4 py-3 bg-slate-900 border border-slate-700/80 rounded-xl text-white focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-bold"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-2">
                            <Users className="w-4 h-4 text-emerald-400" />
                            طاقم التدريس بالفرع
                          </label>
                          <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 text-xs text-slate-300 font-medium">
                            {schoolTeachers.length} معلمين مسجلين في هذا الفرع المدرسي.
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Feedback Message */}
                  {academicSuccess && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }} 
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm font-bold rounded-2xl flex items-center gap-3 shadow-lg shadow-emerald-500/10"
                    >
                      <CheckCircle className="w-5 h-5 shrink-0 text-emerald-400" />
                      <span>{academicSuccess}</span>
                    </motion.div>
                  )}

                  {/* Actions Row */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-800/80">
                    <div className="text-xs text-slate-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>التصفية تُحفظ تلقائياً ويتم تطبيقها فورياً على المناهج.</span>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={handleAcademicSave}
                        disabled={academicLoading}
                        className="flex-1 sm:flex-initial px-6 py-3 bg-sky-600 hover:bg-sky-500 text-white font-black text-xs rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95"
                      >
                        {academicLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        <span>حفظ وتطبيق التصفية</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate('/courses-v2')}
                        className="flex-1 sm:flex-initial px-6 py-3 bg-white/10 hover:bg-white/15 text-white font-black text-xs rounded-xl border border-white/15 transition-all flex items-center justify-center gap-2 active:scale-95"
                      >
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>فتح المناهج V2</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 2: PROFILE INFORMATION */}
          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* Teacher Promotion Profile Spotlight Banner */}
              {(profile?.role === 'teacher' || activeRole === 'teacher') && (
                <div className="bg-blue-950/80 border border-blue-500/30 rounded-3xl p-5 md:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Sparkles className="w-4 h-4 text-blue-400" />
                      <h4 className="text-sm font-black text-white">الملف الترويجي والتعريفي العام للمعلم 🎓</h4>
                      <span className="text-[10px] bg-blue-500/20 text-blue-300 px-2.5 py-0.5 rounded-full font-bold border border-blue-400/30">
                        متاح للطلاب والزوار
                      </span>
                    </div>
                    <details className="group">
                      <summary className="flex items-center gap-1.5 text-xs font-bold text-blue-300 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>تفاصيل</span>
                      </summary>
                      <p className="mt-2 text-xs text-slate-300 leading-relaxed max-w-2xl">
                        النموذج بالأسفل مخصص لحسابك الداخلي وكلمة المرور. أما ملفك الترويجي العام فهو صفحتك العامة المنشورة للطلاب لعرض اختباراتك وتخصصك والتواصل معك عبر واتساب.
                      </p>
                    </details>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => navigate('/teacher-dashboard?tab=public-profile')}
                      className="w-full sm:w-auto px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/30 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>معاينة وتعديل الملف الترويجي</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
                <div className="p-6 md:p-8 border-b border-slate-800/80 bg-slate-950/40">
                  <h3 className="text-xl font-black text-white flex items-center gap-3">
                    <div className="w-10 h-10 bg-sky-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-sky-600/30">
                      <User className="w-5 h-5" />
                    </div>
                    معلومات الملف الشخصي (الحساب الخاص)
                  </h3>
                </div>
                
                <form onSubmit={handleProfileUpdate} className="p-6 md:p-8 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-2">
                        {profile?.role === 'student' ? 'معرف الطالب' : 'معرف الحساب'} (تلقائي من النظام)
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={formData.customId}
                        className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-500 cursor-not-allowed font-mono text-sm"
                        placeholder="جاري الإنشاء..."
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-2">اسم المستخدم</label>
                      <input
                        type="text"
                        value={formData.username}
                        onChange={(e) => setFormData({...formData, username: e.target.value})}
                        className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-2">الاسم الكامل</label>
                      <input
                        type="text"
                        value={formData.fullName}
                        onChange={(e) => setFormData({...formData, fullName: e.target.value})}
                        className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-2">رقم الهاتف</label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => setFormData({...formData, phone: e.target.value})}
                          placeholder="مثال: 777123456"
                          className="w-full pl-12 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-2">المدينة / المحافظة</label>
                      <div className="relative">
                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          type="text"
                          value={formData.city}
                          onChange={(e) => setFormData({...formData, city: e.target.value})}
                          placeholder="مثال: صنعاء، عدن، تعز"
                          className="w-full pl-12 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm transition-all"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-2">اسم المدرسة</label>
                      <div className="relative">
                        <Building className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          type="text"
                          value={formData.schoolName}
                          onChange={(e) => setFormData({...formData, schoolName: e.target.value})}
                          className="w-full pl-12 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm transition-all"
                          placeholder="أدخل اسم المدرسة"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-2">العنوان السكني</label>
                    <div className="relative">
                      <MapPin className="absolute left-4 top-4 w-4 h-4 text-slate-500" />
                      <textarea
                        value={formData.address}
                        onChange={(e) => setFormData({...formData, address: e.target.value})}
                        rows={3}
                        className="w-full pl-12 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm resize-none transition-all"
                        placeholder="العنوان بالتفصيل"
                      />
                    </div>
                  </div>

                  {profile?.role === 'student' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-2">الربط مع ولي الأمر</label>
                      <DynamicDropdown 
                        type="users" 
                        filterParams={{ tenantId: activeTenant?.id, role: 'parent' }} 
                        value={formData.parentId} 
                        onChange={(val) => setFormData({...formData, parentId: val})} 
                        placeholder="ابحث عن حساب ولي الأمر..." 
                      />
                    </div>
                  )}

                  {error && (
                    <div className="p-4 bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold rounded-2xl flex items-center gap-2">
                       <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
                      {error}
                    </div>
                  )}

                  {success && (
                    <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold rounded-2xl flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                      {success}
                    </div>
                  )}

                  <div className="pt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-8 py-3.5 bg-sky-600 hover:bg-sky-500 text-white font-black text-xs rounded-xl transition-all flex items-center gap-3 disabled:opacity-70 active:scale-95"
                    >
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      <span>تحديث الملف الشخصي</span>
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {/* TAB 3: ADAPTIVE LEARNING */}
          {activeTab === 'learning' && (
            <motion.div
              key="learning"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
                <div className="p-6 md:p-8 border-b border-slate-800/80 bg-slate-950/40">
                  <h3 className="text-xl font-black text-white flex items-center gap-3">
                    <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-amber-500/30">
                      <Zap className="w-5 h-5" />
                    </div>
                    محرك التعلم التكيفي الذكي
                  </h3>
                </div>
                
                <form onSubmit={handlePrefsUpdate} className="p-6 md:p-8 space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-4">
                      <label className="block text-xs font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
                        <Target className="w-4 h-4 text-sky-400" />
                        <span>أسلوب التعلم المفضل</span>
                        <span
                          className="inline-flex items-center justify-center cursor-help text-slate-400 hover:text-sky-400"
                          title="يقوم الذكاء الاصطناعي بتخصيص طريقة تقديم المحتوى لتناسب النمط الإدراكي الأنسب لك."
                          aria-label="مساعدة: أسلوب التعلم المفضل"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                        </span>
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { id: 'visual', label: 'بصري (Visual)' },
                          { id: 'auditory', label: 'سمعي (Auditory)' },
                          { id: 'reading', label: 'قراءة وكتابة' },
                          { id: 'kinesthetic', label: 'تطبيقي وتفاعلي' }
                        ].map(style => (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() => setLearningPrefs({ ...learningPrefs, preferred_style: style.id })}
                            className={cn(
                              "px-4 py-3 rounded-2xl border text-xs font-black transition-all",
                              learningPrefs.preferred_style === style.id 
                                ? "bg-sky-500/20 border-sky-500 text-sky-300 shadow-lg shadow-sky-500/10 scale-105" 
                                : "bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white"
                            )}
                          >
                            {style.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <label className="block text-xs font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-sky-400" />
                        <span>مستوى الصعوبة المستهدف</span>
                        <span
                          className="inline-flex items-center justify-center cursor-help text-slate-400 hover:text-sky-400"
                          title="تحديد مستوى التعقيد الافتراضي للتمارين والأنشطة والمسارات المتفرعة."
                          aria-label="مساعدة: مستوى الصعوبة المستهدف"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                        </span>
                      </label>
                      <div className="space-y-3">
                        {[
                          { id: 'beginner', label: 'مبتدئ (Beginner)' },
                          { id: 'intermediate', label: 'متوسط (Intermediate)' },
                          { id: 'advanced', label: 'متقدم (Advanced)' }
                        ].map(level => (
                          <button
                            key={level.id}
                            type="button"
                            onClick={() => setLearningPrefs({ ...learningPrefs, difficulty_level: level.id })}
                            className={cn(
                              "w-full px-5 py-4 rounded-2xl border text-xs font-black transition-all flex items-center justify-between",
                              learningPrefs.difficulty_level === level.id 
                                ? "bg-sky-500/20 border-sky-500 text-sky-300 scale-[1.02] shadow-lg shadow-sky-500/10" 
                                : "bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white"
                            )}
                          >
                            <span>{level.label}</span>
                            {learningPrefs.difficulty_level === level.id && <CheckCircle className="w-4 h-4 text-sky-400" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {prefsSuccess && (
                     <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold rounded-2xl flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                        {prefsSuccess}
                    </div>
                  )}

                  <div className="flex justify-end pt-4">
                    <button
                      type="submit"
                      disabled={prefsLoading}
                      className="px-8 py-3.5 bg-sky-600 hover:bg-sky-500 text-white font-black text-xs rounded-xl transition-all flex items-center gap-3 disabled:opacity-70 active:scale-95"
                    >
                      {prefsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      <span>مزامنة نموذج الذكاء الاصطناعي</span>
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {activeTab === 'learning' && <UserUiPreferencesCard />}

          {/* TAB 4: NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <motion.div
              key="notifications"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
                <div className="p-6 md:p-8 border-b border-slate-800/80 bg-slate-950/40">
                  <h3 className="text-xl font-black text-white flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
                      <Bell className="w-5 h-5" />
                    </div>
                    إعدادات التنبيهات والإشعارات
                  </h3>
                </div>
                
                <form onSubmit={handleNotificationUpdate} className="p-6 md:p-8 space-y-6">
                  <div className="grid gap-4">
                    {[
                      { id: 'system_announcements', label: 'إعلانات النظام العامة', desc: 'التحديثات الكبرى للمنصة والإشعارات المهمة من الإدارة' },
                      { id: 'course_updates', label: 'تحديثات المناهج والدروس', desc: 'إشعار عند نشر وحدات أو دروس جديدة أو تحديث اختبارات المنهج' },
                      { id: 'new_badges', label: 'تنبيهات التفاعل والأوسمة', desc: 'إشعار فوري عند الفوز بوسام جديد أو تحقيق نقاط خبرة XP' },
                      { id: 'parent_alerts', label: 'التنبيهات الأكاديمية والتقدم', desc: 'متابعة أداء الطالب والدرجات والواجبات المكتملة' }
                    ].map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-5 rounded-2xl border border-slate-800 bg-slate-950/50 hover:bg-slate-800/40 transition-all group">
                        <div className="space-y-1">
                          <label className="font-black text-sm text-white group-hover:text-sky-400 transition-colors">{item.label}</label>
                          <p className="text-xs text-slate-400 font-medium">{item.desc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setNotificationPrefs({ ...notificationPrefs, [item.id]: !notificationPrefs[item.id as keyof typeof notificationPrefs] })}
                          className={cn(
                            "relative inline-flex h-7 w-12 items-center rounded-full transition-all focus:outline-none ring-offset-2 focus:ring-2 focus:ring-sky-500",
                            notificationPrefs[item.id as keyof typeof notificationPrefs] ? "bg-sky-500 shadow-inner" : "bg-slate-800"
                          )}
                        >
                          <span
                            className={cn(
                              "inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-all",
                              notificationPrefs[item.id as keyof typeof notificationPrefs] ? "-translate-x-6" : "-translate-x-1"
                            )}
                          />
                        </button>
                      </div>
                    ))}
                  </div>

                  {notifSuccess && (
                     <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold rounded-2xl flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                        {notifSuccess}
                    </div>
                  )}

                  <div className="flex justify-end pt-4">
                    <button
                      type="submit"
                      disabled={notifLoading}
                      className="px-8 py-3.5 bg-sky-600 hover:bg-sky-500 text-white font-black text-xs rounded-xl transition-all flex items-center gap-3 disabled:opacity-70 active:scale-95"
                    >
                      {notifLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      <span>حفظ قواعد التنبيهات</span>
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {/* TAB: PRIVACY & PERMISSIONS (PDPL) */}
          {activeTab === 'privacy' && (
            <motion.div
              key="privacy"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6"
            >
              <PrivacySettingsTab />
            </motion.div>
          )}

          {/* TAB 5: PASSWORD & SECURITY */}
          {activeTab === 'security' && (
            <motion.div
              key="security"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-2xl mx-auto"
            >
              <div className="bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
                <div className="p-6 md:p-8 border-b border-slate-800/80 bg-slate-950/40">
                  <h3 className="text-xl font-black text-white flex items-center gap-3">
                    <div className="w-10 h-10 bg-purple-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-purple-600/30">
                      <Lock className="w-5 h-5" />
                    </div>
                    الأمان وتغيير كلمة المرور
                  </h3>
                </div>
                
                <form onSubmit={handlePasswordUpdate} className="p-6 md:p-8 space-y-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-2">كلمة المرور الجديدة</label>
                    <input
                      type="password"
                      required
                      value={passwords.newPassword}
                      onChange={(e) => setPasswords({...passwords, newPassword: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm transition-all"
                      placeholder="أدخل كلمة المرور الجديدة"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-2">تأكيد كلمة المرور الجديدة</label>
                    <input
                      type="password"
                      required
                      value={passwords.confirmPassword}
                      onChange={(e) => setPasswords({...passwords, confirmPassword: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-sky-500 outline-none text-sm transition-all"
                      placeholder="أعد إدخال كلمة المرور للتأكيد"
                    />
                  </div>

                  {passwordError && (
                    <div className="p-4 bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold rounded-2xl flex items-center gap-2">
                       <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
                      {passwordError}
                    </div>
                  )}

                  {passwordSuccess && (
                    <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold rounded-2xl flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                      {passwordSuccess}
                    </div>
                  )}

                  <div className="pt-4">
                    <button
                      type="submit"
                      disabled={passwordLoading}
                      className="w-full py-3.5 bg-sky-600 hover:bg-sky-500 text-white font-black text-xs rounded-xl transition-all flex items-center justify-center gap-3 disabled:opacity-70 active:scale-95"
                    >
                      {passwordLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      <span>تحديث كلمة المرور</span>
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {activeTab === 'progress' && (
            <motion.div
              key="progress"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bg-slate-800/80 p-8 rounded-3xl border border-white/10 shadow-2xl backdrop-blur-xl relative overflow-hidden text-center min-h-[300px] flex flex-col justify-center items-center">
                <Target className="w-16 h-16 text-indigo-400 mb-4 opacity-80" />
                <h3 className="text-xl font-bold text-white mb-2">تقدم الأبناء</h3>
                <p className="text-slate-400 max-w-md mx-auto text-sm">هذه الصفحة قيد التطوير. ستتمكن قريباً من متابعة تقدم أبنائك الأكاديمي، درجاتهم في الاختبارات، ونشاطاتهم التعليمية بشكل مفصل هنا.</p>
              </div>
            </motion.div>
          )}

          {activeTab === 'communication' && (
            <motion.div
              key="communication"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bg-slate-800/80 p-8 rounded-3xl border border-white/10 shadow-2xl backdrop-blur-xl relative overflow-hidden text-center min-h-[300px] flex flex-col justify-center items-center">
                <Bell className="w-16 h-16 text-pink-400 mb-4 opacity-80" />
                <h3 className="text-xl font-bold text-white mb-2">الملاحظات والتواصل</h3>
                <p className="text-slate-400 max-w-md mx-auto text-sm">هذه الصفحة قيد التطوير. ستتمكن قريباً من استقبال الملاحظات من المعلمين والإدارة، والتواصل مع المدرسة بخصوص أبنائك.</p>
              </div>
            </motion.div>
          )}

          {activeTab === 'subscriptions' && (
            <motion.div
              key="subscriptions"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bg-slate-800/80 p-8 rounded-3xl border border-white/10 shadow-2xl backdrop-blur-xl relative overflow-hidden text-center min-h-[300px] flex flex-col justify-center items-center">
                <Layers className="w-16 h-16 text-emerald-400 mb-4 opacity-80" />
                <h3 className="text-xl font-bold text-white mb-2">الاشتراكات والمدفوعات</h3>
                <p className="text-slate-400 max-w-md mx-auto text-sm">هذه الصفحة قيد التطوير. ستتمكن قريباً من إدارة اشتراكات أبنائك، مراجعة المدفوعات السابقة، وتجديد الباقات.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="dark pt-2">
          <PlatformInfoStrip className="bg-slate-900/90 border-slate-800" />
        </div>
      </div>
    </div>
  );
};
