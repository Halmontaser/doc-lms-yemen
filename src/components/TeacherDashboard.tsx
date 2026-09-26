import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  BookOpen, 
  FileText, 
  Sparkles, 
  Video, 
  Share2, 
  Users, 
  User, 
  Loader2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Library
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  TeacherProfile, 
  TeacherQuiz, 
  TeacherSession, 
  LessonPlan, 
  teacherService 
} from '../services/teacherService';

// Tabs
import { OverviewTab } from './TeacherDashboard/OverviewTab';
import { CoursesCurriculumTab } from './TeacherDashboard/CoursesCurriculumTab';
import { AssignedCoursesTab } from './TeacherDashboard/AssignedCoursesTab';
import { QuizExamStudioTab } from './TeacherDashboard/QuizExamStudioTab';
import { LessonPlannerTab } from './TeacherDashboard/LessonPlannerTab';
import { ClassroomsSessionsTab } from './TeacherDashboard/ClassroomsSessionsTab';
import { ClassCoursesTab } from './TeacherDashboard/ClassCoursesTab';
import { ResourceSharingTab } from './TeacherDashboard/ResourceSharingTab';
import { StudentsManagementTab } from './TeacherDashboard/StudentsManagementTab';
import { PublicTeacherProfile } from './TeacherDashboard/PublicTeacherProfile';

export const TeacherDashboard: React.FC = () => {
  const { user, profile: authProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeTab = searchParams.get('tab') || 'overview';

  const [loading, setLoading] = useState(true);
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);
  const [quizzes, setQuizzes] = useState<TeacherQuiz[]>([]);
  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [plans, setPlans] = useState<LessonPlan[]>([]);

  // Trigger modal flags when transitioning from other tabs
  const [openCreateQuiz, setOpenCreateQuiz] = useState(false);
  const [openCreateSession, setOpenCreateSession] = useState(false);
  const [openCreatePlan, setOpenCreatePlan] = useState(false);

  const loadAllTeacherData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const profileData = await teacherService.getTeacherProfile(user.id);
      // Merge with auth profile if available
      if (authProfile?.full_name) profileData.full_name = authProfile.full_name;

      setTeacherProfile(profileData);

      const [qData, sData, pData] = await Promise.all([
        teacherService.getQuizzes(user.id),
        teacherService.getSessions(user.id),
        teacherService.getLessonPlans(user.id)
      ]);

      setQuizzes(qData);
      setSessions(sData);
      setPlans(pData);
    } catch (err) {
      console.warn('Teacher dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllTeacherData();
  }, [user]);

  const handleTabChange = (tab: string) => {
    setSearchParams({ tab });
  };

  if (loading || !teacherProfile) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center text-slate-400 gap-3" dir="rtl">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        <span className="text-xs font-bold">جاري تحميل بيئة عمل المعلم الذكية...</span>
      </div>
    );
  }

  const tabsConfig = [
    { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'courses', label: 'مقرراتي المسندة', icon: BookOpen },
    { id: 'curriculum', label: 'المناهج العامة', icon: Library },
    { id: 'quiz-studio', label: 'استوديو الاختبارات', icon: Sparkles },
    { id: 'lesson-planner', label: 'دفتر التحضير', icon: FileText },
    { id: 'classes', label: 'فصول المقررات والحصص', icon: Video },
    { id: 'resources', label: 'الموارد التعليمية', icon: Share2 },
    { id: 'students', label: 'طلابي ودعوة الصف', icon: Users },
    { id: 'public-profile', label: 'ملفي وإعدادات التدريس', icon: User }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16" dir="rtl">
      {/* Secondary Horizontal Navigation for Teacher Portal Modules */}
      <div className="bg-slate-900/90 backdrop-blur-md border border-slate-800 p-2 rounded-2xl shadow-lg sticky top-16 z-20 overflow-x-auto flex items-center gap-1.5 scrollbar-none">
        {tabsConfig.map(t => {
          const Icon = t.icon;
          const isActive = activeTab === t.id || (t.id === 'classes' && activeTab === 'sessions');
          return (
            <button
              key={t.id}
              onClick={() => handleTabChange(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Tab View */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.15 }}
        >
          {activeTab === 'overview' && (
            <OverviewTab
              profile={teacherProfile}
              quizzes={quizzes}
              sessions={sessions}
              onTabChange={handleTabChange}
              onOpenCreateQuiz={() => {
                setOpenCreateQuiz(true);
                handleTabChange('quiz-studio');
              }}
              onOpenCreateSession={() => {
                handleTabChange('classes');
              }}
              onOpenCreatePlan={() => {
                setOpenCreatePlan(true);
                handleTabChange('lesson-planner');
              }}
            />
          )}

          {activeTab === 'courses' && (
            <AssignedCoursesTab
              profile={teacherProfile}
              onSelectCourseForPlan={() => {
                setOpenCreatePlan(true);
                handleTabChange('lesson-planner');
              }}
              onSelectCourseForQuiz={() => {
                setOpenCreateQuiz(true);
                handleTabChange('quiz-studio');
              }}
              onSelectCourseForSession={() => {
                handleTabChange('classes');
              }}
              onNavigateToProfileSettings={() => {
                handleTabChange('public-profile');
              }}
            />
          )}

          {activeTab === 'curriculum' && (
            <CoursesCurriculumTab
              specialization={teacherProfile.specialization}
              gradesTaught={teacherProfile.grades_taught}
              onSelectCourseForPlan={() => {
                setOpenCreatePlan(true);
                handleTabChange('lesson-planner');
              }}
              onSelectCourseForQuiz={() => {
                setOpenCreateQuiz(true);
                handleTabChange('quiz-studio');
              }}
              onSelectCourseForSession={() => {
                handleTabChange('classes');
              }}
            />
          )}

          {activeTab === 'quiz-studio' && (
            <QuizExamStudioTab
              teacherId={teacherProfile.id}
              quizzes={quizzes}
              onRefresh={loadAllTeacherData}
              isCreateOpenInitial={openCreateQuiz}
            />
          )}

          {activeTab === 'lesson-planner' && (
            <LessonPlannerTab
              teacherId={teacherProfile.id}
              plans={plans}
              onRefresh={loadAllTeacherData}
              isCreateOpenInitial={openCreatePlan}
            />
          )}

          {(activeTab === 'classes' || activeTab === 'sessions') && (
            <ClassCoursesTab
              teacherId={teacherProfile.id}
              teacherName={teacherProfile.full_name}
              specialization={teacherProfile.specialization}
            />
          )}

          {activeTab === 'resources' && (
            <ResourceSharingTab
              teacherId={teacherProfile.id}
              teacherName={teacherProfile.full_name}
              specialization={teacherProfile.specialization}
            />
          )}

          {activeTab === 'students' && (
            <StudentsManagementTab
              teacherId={teacherProfile.id}
              profile={teacherProfile}
            />
          )}

          {activeTab === 'public-profile' && (
            <PublicTeacherProfile
              initialProfile={teacherProfile}
              initialQuizzes={quizzes}
              initialSessions={sessions}
              isPreviewMode={true}
              onProfileUpdate={(updated) => setTeacherProfile(updated)}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
