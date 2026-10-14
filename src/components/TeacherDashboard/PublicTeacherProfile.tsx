import React, { useState, useEffect } from 'react';
import { 
  Star, 
  ShieldCheck, 
  Sparkles, 
  Users, 
  BookOpen, 
  Video, 
  Share2, 
  Send, 
  Check, 
  Copy, 
  MessageSquare, 
  Award, 
  MapPin, 
  School, 
  Calendar,
  ExternalLink,
  ChevronLeft,
  Filter,
  FileText,
  ThumbsUp,
  Download,
  Plus,
  X,
  Link as LinkIcon,
  Edit3,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TeacherProfile, TeacherQuiz, TeacherSession, TeacherReview, teacherService } from '../../services/teacherService';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { TeacherAssignedCoursesTable } from './TeacherAssignedCoursesTable';
import { StageTier, getGradesForStage, STAGE_TIERS } from '../../utils/curriculumTaxonomy';
import { CourseFilterModal } from './CourseFilterModal';
import { supabase } from '../../lib/supabase';

interface PublicTeacherProfileProps {
  initialProfile?: TeacherProfile;
  initialQuizzes?: TeacherQuiz[];
  initialSessions?: TeacherSession[];
  isPreviewMode?: boolean;
  onProfileUpdate?: (updated: TeacherProfile) => void;
}

interface TeacherResourceItem {
  id: string;
  title: string;
  type: string;
  subject: string;
  content: string;
  linkUrl?: string;
  likes: number;
  downloads: number;
  created_at: string;
}

export const PublicTeacherProfile: React.FC<PublicTeacherProfileProps> = ({
  initialProfile,
  initialQuizzes,
  initialSessions,
  isPreviewMode = false,
  onProfileUpdate
}) => {
  const { slug } = useParams<{ slug: string }>();
  const { user, profile: userProfile } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<TeacherProfile | null>(initialProfile || null);
  const [quizzes, setQuizzes] = useState<TeacherQuiz[]>(initialQuizzes || []);
  const [sessions, setSessions] = useState<TeacherSession[]>(initialSessions || []);
  const [reviews, setReviews] = useState<TeacherReview[]>([]);
  const [loading, setLoading] = useState(!initialProfile);
  const [isFollowing, setIsFollowing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3200);
  };

  // Filter Modal State
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  // Review Form
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [activeTab, setActiveTab] = useState<'courses' | 'quizzes' | 'sessions' | 'resources' | 'reviews' | 'about'>('courses');

  // Educational Resources (Social Wall)
  const [resources, setResources] = useState<TeacherResourceItem[]>([
    {
      id: 'res-1',
      title: 'الخلاصة الذهبية في قوانين الديناميكا والسرعة المتجهة',
      type: 'ملخص دراسي شامل',
      subject: initialProfile?.specialization || 'الفيزياء',
      content: 'تجميعة شاملة لكافة القوانين والوحدات الدولية مع نماذج تطبيقية لأسئلة الأتمتة الوزارية.',
      linkUrl: 'https://lms-yemen.com/courses-v2',
      likes: 54,
      downloads: 142,
      created_at: 'منذ يومين'
    },
    {
      id: 'res-2',
      title: 'شرح مفصل لطريقة استبعاد الخيارات الخاطئة في اختبارات الأتمتة',
      type: 'استراتيجية اختبار وزاري',
      subject: initialProfile?.specialization || 'الفيزياء',
      content: 'خطوات عملية وتدريبات سريعة لكسب الوقت والتأكد من صحة الإجابة في نماذج الثانوية العامة.',
      linkUrl: '',
      likes: 78,
      downloads: 230,
      created_at: 'منذ 4 أيام'
    }
  ]);

  // Create Resource Modal State
  const [isCreatingResource, setIsCreatingResource] = useState(false);
  const [newResTitle, setNewResTitle] = useState('');
  const [newResType, setNewResType] = useState('ملخص دراسي ذهبي');
  const [newResContent, setNewResContent] = useState('');
  const [newResLink, setNewResLink] = useState('');

  // Promotion Profile Edit Modal State
  const [isEditPromoModalOpen, setIsEditPromoModalOpen] = useState(false);
  const [promoFullName, setPromoFullName] = useState(initialProfile?.full_name || '');
  const [promoSlug, setPromoSlug] = useState(initialProfile?.slug || '');
  const [promoSpecialization, setPromoSpecialization] = useState(initialProfile?.specialization || 'الفيزياء');
  const [promoStageTier, setPromoStageTier] = useState<StageTier>(initialProfile?.stage_tier || 'secondary');
  const [promoWhatsapp, setPromoWhatsapp] = useState(initialProfile?.whatsapp_number || '');
  const [promoSchoolName, setPromoSchoolName] = useState(initialProfile?.school_name || '');
  const [promoGovernorate, setPromoGovernorate] = useState(initialProfile?.governorate || 'صنعاء');
  const [promoBio, setPromoBio] = useState(initialProfile?.bio || '');
  const [savingPromo, setSavingPromo] = useState(false);

  const handleOpenEditPromo = () => {
    if (!profile) return;
    setPromoFullName(profile.full_name || '');
    setPromoSlug(profile.slug || '');
    setPromoSpecialization(profile.specialization || 'الفيزياء');
    setPromoStageTier(profile.stage_tier || 'secondary');
    setPromoWhatsapp(profile.whatsapp_number || '');
    setPromoSchoolName(profile.school_name || '');
    setPromoGovernorate(profile.governorate || 'صنعاء');
    setPromoBio(profile.bio || '');
    setIsEditPromoModalOpen(true);
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingPromo(true);
    try {
      const stageGrades = getGradesForStage(promoStageTier);
      const cleanSlug = promoSlug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      const updated = await teacherService.updateTeacherProfile(profile.id, {
        full_name: promoFullName.trim(),
        slug: cleanSlug || profile.slug,
        specialization: promoSpecialization.trim(),
        stage_tier: promoStageTier,
        grades_taught: stageGrades,
        whatsapp_number: promoWhatsapp.trim(),
        school_name: promoSchoolName.trim(),
        governorate: promoGovernorate.trim(),
        bio: promoBio.trim()
      });
      setProfile(updated);
      if (onProfileUpdate) {
        onProfileUpdate(updated);
      }
      setSaveSuccessMsg('تم حفظ وتحديث الملف الترويجي والصفحة العامة بنجاح!');
      setIsEditPromoModalOpen(false);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Save promo error:', err);
      showToast('حدث خطأ أثناء حفظ وتحديث الملف الترويجي.', 'error');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleStageTierChange = async (newStage: StageTier) => {
    if (!profile) return;
    const stageGrades = getGradesForStage(newStage);
    const updated = {
      ...profile,
      stage_tier: newStage,
      grades_taught: stageGrades
    };
    setProfile(updated);
    if (onProfileUpdate) {
      onProfileUpdate(updated);
    }
    if (isPreviewMode) {
      try {
        await teacherService.updateTeacherProfile(profile.id, {
          stage_tier: newStage,
          grades_taught: stageGrades
        });
        setSaveSuccessMsg(`تم تعيين المرحلة (${STAGE_TIERS[newStage].title}) بنجاح!`);
        setTimeout(() => setSaveSuccessMsg(null), 3500);
      } catch (e) {
        console.warn('Update stage tier note:', e);
      }
    }
  };

  const handleSpecializationChange = async (newSpec: string) => {
    if (!profile || !newSpec.trim()) return;
    const updated = {
      ...profile,
      specialization: newSpec.trim()
    };
    setProfile(updated);
    if (onProfileUpdate) {
      onProfileUpdate(updated);
    }
    if (isPreviewMode) {
      try {
        await teacherService.updateTeacherProfile(profile.id, {
          specialization: newSpec.trim()
        });
        setSaveSuccessMsg(`تم تحديث التخصص إلى (${newSpec.trim()}) بنجاح!`);
        setTimeout(() => setSaveSuccessMsg(null), 3500);
      } catch (e) {
        console.warn('Update specialization note:', e);
      }
    }
  };

  useEffect(() => {
    async function loadData() {
      if (initialProfile) {
        const revs = await teacherService.getReviews(initialProfile.id);
        setReviews(revs);
        return;
      }

      setLoading(true);
      try {
        const teacherId = slug || 'teacher-default';
        const p = await teacherService.getTeacherProfile(teacherId);
        setProfile(p);
        const [q, s, revs] = await Promise.all([
          teacherService.getQuizzes(p.id),
          teacherService.getSessions(p.id),
          teacherService.getReviews(p.id)
        ]);
        setQuizzes(q.filter(item => item.is_public));
        setSessions(s.filter(item => !item.is_private));
        setReviews(revs);
      } catch (e) {
        console.warn('Load public teacher profile error:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [slug, initialProfile]);

  if (loading || !profile) {
    return (
      <div className="min-h-[400px] flex items-center justify-center text-slate-400 text-xs">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin ml-2" />
        جاري تحميل ملف المعلم...
      </div>
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
  const profileUrl = `${origin}/teacher/${profile.slug || profile.id}`;

  const handleCopyProfile = () => {
    navigator.clipboard.writeText(profileUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleWhatsAppContact = () => {
    const phone = profile.whatsapp_number.replace(/\D/g, '');
    const message = `مرحباً أستاذ ${profile.full_name || ''}، رأيت ملفك التعليمي على منصة مدرستي الذكية وأود الاستفسار عن دروسك ومتابعة صفك.`;
    const waUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  const handleToggleFollow = () => {
    setIsFollowing(!isFollowing);
    if (!isFollowing) {
      showToast(`أنت الآن تتابع الأستاذ ${profile.full_name}!`, 'success');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setSubmittingReview(true);
    const rev: TeacherReview = {
      id: `rev-${Date.now()}`,
      teacher_id: profile.id,
      student_id: user?.id || 'guest',
      student_name: userProfile?.full_name || 'طالب متميز',
      rating: newRating,
      review_text: newComment,
      created_at: new Date().toISOString()
    };

    await teacherService.submitReview(rev);
    setReviews([rev, ...reviews]);
    setNewComment('');
    setSubmittingReview(false);
    showToast('شكراً لك! تم إضافة تقييمك بنجاح.', 'success');
  };

  const handlePublishResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResTitle.trim() || !newResContent.trim()) {
      showToast('يرجى إدخال عنوان ووصف المورد التعليمي.', 'error');
      return;
    }

    try {
      await supabase.from('posts').insert({
        author_id: profile.id,
        content: `📚 [${newResType}] ${newResTitle}\n\n${newResContent}`,
        type: 'resource',
        is_public: true,
        metadata: {
          title: newResTitle,
          resource_type: newResType,
          subject: profile.specialization,
          link_url: newResLink,
          teacher_name: profile.full_name
        }
      });
    } catch (_e) {
      // Fallback handled
    }

    const newItem: TeacherResourceItem = {
      id: `res-${Date.now()}`,
      title: newResTitle,
      type: newResType,
      subject: profile.specialization,
      content: newResContent,
      linkUrl: newResLink,
      likes: 1,
      downloads: 0,
      created_at: 'الآن'
    };

    setResources([newItem, ...resources]);
    setIsCreatingResource(false);
    setNewResTitle('');
    setNewResContent('');
    setNewResLink('');
    showToast('تم نشر المورد التعليمي في ملفك بنجاح!', 'success');
  };

  const handleLikeResource = (resId: string) => {
    setResources(prev => prev.map(r => r.id === resId ? { ...r, likes: r.likes + 1 } : r));
  };

  const handleShareResource = (r: TeacherResourceItem) => {
    const text = `🇾🇪 مورد تعليمي مميز من الأستاذ ${profile.full_name}:\n"${r.title}"\n${r.content}\n${r.linkUrl || profileUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto" dir="rtl">
      {/* Profile Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 border border-blue-500/20 p-6 md:p-8 shadow-2xl text-white">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start justify-between gap-6 text-center md:text-right">
          {/* Avatar and Info */}
          <div className="flex flex-col md:flex-row items-center gap-5">
            <div className="relative">
              <div className="w-24 h-24 md:w-28 md:h-28 rounded-3xl bg-gradient-to-tr from-blue-600 to-indigo-500 p-1 shadow-2xl flex items-center justify-center text-4xl font-black text-white">
                {profile.full_name?.charAt(0) || 'أ'}
              </div>
              <div className="absolute -bottom-1 -right-1 bg-emerald-500 p-1.5 rounded-xl shadow-lg border-2 border-slate-950" title="معلم معتمد">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
                <h1 className="text-2xl md:text-3xl font-black">{profile.full_name}</h1>
                <span className="bg-blue-500/20 text-blue-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-blue-400/30">
                  🇾🇪 معلم معتمد
                </span>
                <span className="bg-amber-500/20 text-amber-300 text-xs font-black px-2.5 py-0.5 rounded-full border border-amber-400/30">
                  💎 {profile.reputation_points || 250} نقطة
                </span>
              </div>

              <p className="text-sm font-bold text-slate-300">
                أستاذ مادة {profile.specialization} • خبير الأتمتة الوزارية
              </p>

              <div className="flex items-center justify-center md:justify-start gap-4 text-xs text-slate-400 flex-wrap pt-1">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  {profile.governorate}
                </span>
                <span className="flex items-center gap-1">
                  <School className="w-3.5 h-3.5 text-indigo-400" />
                  {profile.school_name || 'مدارس الجمهورية اليمنية'}
                </span>
                <span className="flex items-center gap-1 text-amber-400 font-bold">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {profile.rating || 5.0} ({reviews.length} تقييم)
                </span>
                <span className="flex items-center gap-1 text-slate-300">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  {profile.followers_count || 0} طالب يتابع المعلم
                </span>
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full md:w-auto shrink-0">
            <button
              onClick={handleToggleFollow}
              className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md ${
                isFollowing 
                  ? 'bg-slate-800 text-slate-300 border border-slate-700' 
                  : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30'
              }`}
            >
              {isFollowing ? '✓ تتابع المعلم' : '+ متابعة المعلم'}
            </button>

            <button
              onClick={handleWhatsAppContact}
              className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20"
            >
              <Send className="w-3.5 h-3.5" />
              تواصل عبر واتساب
            </button>

            <button
              onClick={handleCopyProfile}
              className="w-full sm:w-auto p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer flex items-center justify-center"
              title="مشاركة رابط الملف"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Sleek Stage & Specialization Config (Teacher Dashboard Preview Mode) */}
      {isPreviewMode && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
              <Filter className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-white text-xs sm:text-sm">إعدادات المرحلة والتخصص المسند</h4>
                <span className="text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full font-bold">
                  {STAGE_TIERS[profile.stage_tier || 'secondary']?.title} • {profile.specialization}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                تعديل المرحلة التعليمية ومادة التخصص لمزامنتها مع ملفك ومقرراتك في اللوحة.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {saveSuccessMsg && (
              <span className="text-emerald-400 text-xs font-bold animate-pulse">{saveSuccessMsg}</span>
            )}
            <button
              onClick={handleOpenEditPromo}
              className="px-3.5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-purple-600/30 flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>تعديل الملف الترويجي ✏️</span>
            </button>
            <button
              onClick={() => setIsFilterModalOpen(true)}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 flex items-center gap-1.5 cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>تعديل المرحلة والتخصص ⚙️</span>
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 text-xs font-bold overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('courses')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'courses'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>المقررات والمناهج</span>
        </button>

        <button
          onClick={() => setActiveTab('quizzes')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            activeTab === 'quizzes'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          الاختبارات الوزارية ({quizzes.length})
        </button>

        <button
          onClick={() => setActiveTab('sessions')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            activeTab === 'sessions'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          الحصص التفاعلية ({sessions.length})
        </button>

        <button
          onClick={() => setActiveTab('resources')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'resources'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>الموارد والملخصات ({resources.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('reviews')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            activeTab === 'reviews'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          التقييمات والآراء ({reviews.length})
        </button>

        <button
          onClick={() => setActiveTab('about')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            activeTab === 'about'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          عن المعلم
        </button>
      </div>

      {/* TAB CONTENT */}
      {activeTab === 'courses' && (
        <TeacherAssignedCoursesTable
          profile={profile}
          selectedStage={profile.stage_tier || 'secondary'}
          selectedSpecialization={profile.specialization}
          onSelectCourseForPlan={(course) => navigate(`/teacher-dashboard?tab=lesson-planner&courseSlug=${course.subject_code}`)}
          onSelectCourseForQuiz={(course) => navigate(`/teacher-dashboard?tab=quiz-studio&courseSlug=${course.subject_code}`)}
          onSelectCourseForSession={(course) => navigate(`/teacher-dashboard?tab=classes&courseSlug=${course.subject_code}`)}
          onOpenFilterModal={() => setIsFilterModalOpen(true)}
        />
      )}

      {activeTab === 'quizzes' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-white">اختبارات منشورة بواسطة {profile.full_name}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {quizzes.map(quiz => (
              <div
                key={quiz.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
                    {quiz.subject} • الصف {quiz.grade}
                  </span>
                  <h4 className="font-bold text-white text-sm mt-2">{quiz.title}</h4>
                  {quiz.description && (
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1">{quiz.description}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">{quiz.questions?.length || 0} أسئلة أتمتة</span>
                  <a
                    href={`/quiz/${quiz.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5"
                  >
                    <span>ابدأ الاختبار الآن</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-white">الغرف التفاعلية والحصص المباشرة</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sessions.map(sess => (
              <div
                key={sess.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                    {sess.subject} • الصف {sess.grade}
                  </span>
                  <span className="text-[10px] text-slate-400">{sess.duration_minutes} دقيقة</span>
                </div>
                <h4 className="font-bold text-white text-sm">{sess.title}</h4>
                <p className="text-xs text-slate-400 line-clamp-2">{sess.description}</p>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-300 font-bold">{sess.participant_count} طالب مسجل</span>
                  <a
                    href={`/classroom/${sess.share_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors"
                  >
                    انضمام للحصة
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: EDUCATIONAL RESOURCES (Social Wall) */}
      {activeTab === 'resources' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">الموارد والملخصات المنشورة بواسطة {profile.full_name}</h3>
            {isPreviewMode && (
              <button
                onClick={() => setIsCreatingResource(true)}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-blue-600/20 flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>نشر مورد جديد</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {resources.map(res => (
              <div
                key={res.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/20">
                      {res.type}
                    </span>
                    <span className="text-[10px] text-slate-500">{res.created_at}</span>
                  </div>

                  <h4 className="font-bold text-white text-sm mt-2">{res.title}</h4>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">{res.content}</p>

                  {res.linkUrl && (
                    <a
                      href={res.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-blue-400 hover:underline"
                    >
                      <LinkIcon className="w-3 h-3" />
                      <span>رابط المرجع المرفق</span>
                    </a>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleLikeResource(res.id)}
                      className="flex items-center gap-1 text-slate-400 hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{res.likes}</span>
                    </button>
                    <span className="text-slate-500">{res.downloads} تنزيل</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleShareResource(res)}
                      className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>واتساب</span>
                    </button>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`${res.title}\n${res.content}\n${res.linkUrl || profileUrl}`);
                        showToast('تم نسخ تفاصيل المورد التعليمي إلى الحافظة.', 'info');
                      }}
                      className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors cursor-pointer"
                      title="نسخ المحتوى"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="space-y-6">
          {/* Submit Review */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <h4 className="text-sm font-bold text-white">أضف تقييمك ورأيك في شرح الأستاذ</h4>
            <form onSubmit={handleSubmitReview} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold">التقييم:</span>
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setNewRating(star)}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= newRating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                required
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="اكتب كلمة شكر أو رأيك في الاختبارات والشرح..."
                className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none focus:border-blue-500"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  {submittingReview ? 'جاري الإرسال...' : 'إرسال التقييم'}
                </button>
              </div>
            </form>
          </div>

          {/* Reviews list */}
          <div className="space-y-3">
            {reviews.map(rev => (
              <div
                key={rev.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="font-bold text-white text-xs">{rev.student_name}</div>
                  <div className="flex items-center text-amber-400">
                    {[...Array(rev.rating)].map((_, i) => (
                      <Star key={i} className="w-3 h-3 fill-current" />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-300">{rev.review_text}</p>
                <span className="text-[10px] text-slate-500 block">
                  {new Date(rev.created_at).toLocaleDateString('ar-YE')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'about' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <h3 className="text-base font-black text-white">نبذة عن الأستاذ ورؤيته التعليمية</h3>
          <p className="text-xs md:text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
            {profile.bio || `معلم معتمد لمادة ${profile.specialization} على منصة مدرستي الذكية، مكرس جهوده لتمكين طلاب اليمن من فهم المفاهيم العلمية بدقة واجتياز اختبارات الأتمتة الوزارية بأعلى الدرجات.`}
          </p>

          <div className="pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 bg-slate-800/60 rounded-xl">
              <span className="text-slate-400 block mb-1">المرحلة الدراسية:</span>
              <strong className="text-white">
                {profile.stage_tier === 'middle' ? 'المرحلة الإعدادية (7 - 9)' : profile.stage_tier === 'primary' ? 'المرحلة الابتدائية (1 - 6)' : 'المرحلة الثانوية (10 - 12)'}
              </strong>
            </div>
            <div className="p-3 bg-slate-800/60 rounded-xl">
              <span className="text-slate-400 block mb-1">المحافظة:</span>
              <strong className="text-white">{profile.governorate}</strong>
            </div>
            <div className="p-3 bg-slate-800/60 rounded-xl">
              <span className="text-slate-400 block mb-1">المدرسة:</span>
              <strong className="text-white">{profile.school_name || 'مدارس الجمهورية اليمنية'}</strong>
            </div>
          </div>
        </div>
      )}

      {/* Global Filter Modal for Profile */}
      <CourseFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        selectedStage={profile.stage_tier || 'secondary'}
        onSelectStage={handleStageTierChange}
        selectedSpecialization={profile.specialization}
        onSelectSpecialization={handleSpecializationChange}
        title="تعديل المرحلة والتخصص في الملف الشخصي"
        description="اختر المرحلة ومادة التخصص لحفظها في ملفك الشخصي ومزامنة مقرراتك تلقائياً."
      />

      {/* Create Resource Modal (For Teacher Preview Mode) */}
      <AnimatePresence>
        {isCreatingResource && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 my-8 text-right"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-black text-white">نشر مورد أو ملخص تعليمي جديد</h3>
                <button
                  onClick={() => setIsCreatingResource(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handlePublishResource} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">عنوان المورد</label>
                  <input
                    type="text"
                    required
                    value={newResTitle}
                    onChange={(e) => setNewResTitle(e.target.value)}
                    placeholder="مثال: ملخص شامل لقوانين نيوتن وحلول المسائل الوزارية"
                    className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">نوع المورد</label>
                    <select
                      value={newResType}
                      onChange={(e) => setNewResType(e.target.value)}
                      className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="ملخص دراسي ذهبي">ملخص دراسي ذهبي</option>
                      <option value="نموذج اختبار وزاري محلول">نموذج وزاري محلول</option>
                      <option value="ورقة عمل تدريبية">ورقة عمل تدريبية</option>
                      <option value="استراتيجية اختبار">استراتيجية اختبار</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">رابط خارجي (اختياري)</label>
                    <input
                      type="url"
                      value={newResLink}
                      onChange={(e) => setNewResLink(e.target.value)}
                      placeholder="https://..."
                      className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المحتوى والشرح</label>
                  <textarea
                    rows={4}
                    required
                    value={newResContent}
                    onChange={(e) => setNewResContent(e.target.value)}
                    placeholder="اكتب النقاط الرئيسية، القوانين، أو الملاحظات الهامة للطلاب..."
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreatingResource(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/30"
                  >
                    نشر في الملف
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT PROMOTION PROFILE MODAL */}
      <AnimatePresence>
        {isEditPromoModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl bg-slate-900 border border-purple-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl text-right my-6 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                <button
                  type="button"
                  onClick={() => setIsEditPromoModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black text-white">تعديل الملف الترويجي والتعريفي العام للمعلم</h3>
                  <Sparkles className="w-4 h-4 text-purple-400" />
                </div>
              </div>

              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                هذه البيانات تظهر في صفحتك العامة لجميع الطلاب وأولياء الأمور في الجمهورية اليمنية. سيتم تحديث رابط ملفك الترويجي وبياناتك فور الحفظ.
              </p>

              <form onSubmit={handleSavePromo} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">الاسم الكامل المعروض للجمهور *</label>
                    <input
                      type="text"
                      required
                      value={promoFullName}
                      onChange={(e) => setPromoFullName(e.target.value)}
                      placeholder="مثال: أ. أحمد محمد الوصابي"
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المعرف والرابط العام (Slug) *</label>
                    <input
                      type="text"
                      required
                      value={promoSlug}
                      onChange={(e) => setPromoSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                      placeholder="مثال: ahmed-physics"
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-mono font-bold outline-none focus:border-purple-500"
                    />
                    <span className="text-[10px] text-purple-400 block mt-1">
                      الرابط: lms-yemen.com/teacher/{promoSlug || 'slug'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">مادة التخصص *</label>
                    <input
                      type="text"
                      required
                      value={promoSpecialization}
                      onChange={(e) => setPromoSpecialization(e.target.value)}
                      placeholder="مثال: الفيزياء، الرياضيات..."
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المرحلة التعليمية</label>
                    <select
                      value={promoStageTier}
                      onChange={(e) => setPromoStageTier(e.target.value as StageTier)}
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="secondary">المرحلة الثانوية (10 - 12)</option>
                      <option value="middle">المرحلة الأساسية الإعدادية (7 - 9)</option>
                      <option value="primary">المرحلة الأساسية الابتدائية (1 - 6)</option>
                      <option value="all">كافة المراحل التعليمية</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">رقم الواتساب للتواصل مع الطلاب *</label>
                    <input
                      type="text"
                      required
                      value={promoWhatsapp}
                      onChange={(e) => setPromoWhatsapp(e.target.value)}
                      placeholder="مثال: 967771234567"
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المدرسة</label>
                    <input
                      type="text"
                      value={promoSchoolName}
                      onChange={(e) => setPromoSchoolName(e.target.value)}
                      placeholder="اسم المدرسة أو المجمع التربوي..."
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">المحافظة</label>
                    <input
                      type="text"
                      value={promoGovernorate}
                      onChange={(e) => setPromoGovernorate(e.target.value)}
                      placeholder="مثال: صنعاء، عدن، تعز، إب، حضرموت..."
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">النبذة التعريفية والرسالة التربوية (Bio)</label>
                    <textarea
                      rows={3}
                      value={promoBio}
                      onChange={(e) => setPromoBio(e.target.value)}
                      placeholder="نبذة عن خبراتك التدريسية، أسلوبك في تبسيط المادة، وتوجيهاتك للطلاب..."
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none resize-none focus:border-purple-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsEditPromoModalOpen(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingPromo}
                    className="px-6 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-purple-600/30 cursor-pointer disabled:opacity-50"
                  >
                    {savingPromo ? 'جاري الحفظ...' : 'حفظ وتحديث الملف الترويجي'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.95 }}
            className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl shadow-2xl text-xs font-bold backdrop-blur-md border ${
              toast.type === 'error'
                ? 'bg-rose-950/90 text-rose-200 border-rose-500/40'
                : toast.type === 'info'
                  ? 'bg-slate-900/90 text-cyan-200 border-cyan-500/40'
                  : 'bg-slate-900/90 text-emerald-300 border-emerald-500/40'
            }`}
          >
            {toast.type === 'error' ? (
              <X className="w-4 h-4 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
