import React, { useState, useEffect, useMemo } from 'react';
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
  CheckCircle2,
  Trash2,
  AlertCircle,
  UserPlus,
  UserCheck,
  GraduationCap,
  Zap,
  Radio,
  FileCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TeacherProfile, TeacherQuiz, TeacherSession, TeacherReview, teacherService } from '../../services/teacherService';
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useAuth, GUEST_USER_ID } from '../../context/AuthContext';
import { StageTier, getGradesForStage, STAGE_TIERS } from '../../utils/curriculumTaxonomy';
import { CourseFilterModal } from './CourseFilterModal';
import { supabase } from '../../lib/supabase';
import { Button, Card, Badge, Modal, WhatsAppIcon } from '../ui';
import { VerifiedTeacherBadge } from '../TeachersDirectory/VerifiedTeacherBadge';
import { TeacherVerificationModal } from '../TeachersDirectory/TeacherVerificationModal';
import { TeacherVerificationApplyModal } from '../TeachersDirectory/TeacherVerificationApplyModal';
import { TeacherStoreShowcase } from '../TeachersDirectory/TeacherStoreShowcase';
import { TeacherBookingModal } from '../TeachersDirectory/TeacherBookingModal';
import { TeacherBookingsManagerModal } from '../TeachersDirectory/TeacherBookingsManagerModal';
import { TeacherTutoringOffering } from '../../services/teacherService';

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
  const { user, profile: userProfile, isGuest } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSubject = searchParams.get('subject') || '';

  const location = useLocation();
  const routerStateTeacher = (location.state as any)?.teacher as TeacherProfile | undefined;

  const [profile, setProfile] = useState<TeacherProfile | null>(initialProfile || routerStateTeacher || null);

  // Dynamic Subject-Aware Theme Gradient & Accent
  const theme = useMemo(() => {
    const spec = (profile?.specialization || '').toLowerCase();
    if (spec.includes('رياضيات') || spec.includes('math')) {
      return {
        gradient: 'from-blue-950 via-indigo-950 to-slate-950 border-blue-500/30',
        glow: 'bg-blue-500/15',
        avatarGrad: 'from-blue-600 via-indigo-600 to-sky-600',
        badgeColor: 'text-blue-300 bg-blue-500/20 border-blue-400/30',
        titleColor: 'text-blue-200'
      };
    }
    if (spec.includes('كيمياء') || spec.includes('chem')) {
      return {
        gradient: 'from-teal-950 via-emerald-950 to-slate-950 border-teal-500/30',
        glow: 'bg-teal-500/15',
        avatarGrad: 'from-teal-600 via-emerald-600 to-cyan-600',
        badgeColor: 'text-teal-300 bg-teal-500/20 border-teal-400/30',
        titleColor: 'text-teal-200'
      };
    }
    if (spec.includes('عربي') || spec.includes('لغة عربية') || spec.includes('نحو')) {
      return {
        gradient: 'from-amber-950 via-orange-950 to-slate-950 border-amber-500/30',
        glow: 'bg-amber-500/15',
        avatarGrad: 'from-amber-600 via-orange-600 to-yellow-600',
        badgeColor: 'text-amber-300 bg-amber-500/20 border-amber-400/30',
        titleColor: 'text-amber-200'
      };
    }
    if (spec.includes('إنجليزي') || spec.includes('english')) {
      return {
        gradient: 'from-purple-950 via-indigo-950 to-slate-950 border-purple-500/30',
        glow: 'bg-purple-500/15',
        avatarGrad: 'from-purple-600 via-violet-600 to-indigo-600',
        badgeColor: 'text-purple-300 bg-purple-500/20 border-purple-400/30',
        titleColor: 'text-purple-200'
      };
    }
    if (spec.includes('أحياء') || spec.includes('احياء') || spec.includes('علوم')) {
      return {
        gradient: 'from-emerald-950 via-teal-950 to-slate-950 border-emerald-500/30',
        glow: 'bg-emerald-500/15',
        avatarGrad: 'from-emerald-600 via-green-600 to-teal-600',
        badgeColor: 'text-emerald-300 bg-emerald-500/20 border-emerald-400/30',
        titleColor: 'text-emerald-200'
      };
    }
    if (spec.includes('إسلامية') || spec.includes('قرآن')) {
      return {
        gradient: 'from-emerald-950 via-slate-900 to-teal-950 border-emerald-500/30',
        glow: 'bg-emerald-500/15',
        avatarGrad: 'from-emerald-600 via-teal-600 to-sky-600',
        badgeColor: 'text-emerald-300 bg-emerald-500/20 border-emerald-400/30',
        titleColor: 'text-emerald-200'
      };
    }
    // Default (Physics / General)
    return {
      gradient: 'from-cyan-950 via-blue-950 to-slate-950 border-cyan-500/30',
      glow: 'bg-cyan-500/15',
      avatarGrad: 'from-cyan-600 via-sky-600 to-blue-600',
      badgeColor: 'text-cyan-300 bg-cyan-500/20 border-cyan-400/30',
      titleColor: 'text-cyan-200'
    };
  }, [profile?.specialization]);

  // Authenticate owner: preview mode or logged-in teacher matches profile identity
  const isOwner = useMemo(() => {
    if (isPreviewMode) return true;
    if (!profile) return false;
    if (user?.id && (user.id === profile.user_id || user.id === profile.id)) return true;
    if (userProfile?.id && (userProfile.id === profile.user_id || userProfile.id === profile.id)) return true;
    if (user?.email && profile.email && user.email.toLowerCase() === profile.email.toLowerCase()) return true;
    if (userProfile?.username && profile.slug && userProfile.username.toLowerCase() === profile.slug.toLowerCase()) return true;
    return false;
  }, [isPreviewMode, user, userProfile, profile]);
  const [quizzes, setQuizzes] = useState<TeacherQuiz[]>(initialQuizzes || []);

  const filteredQuizzes = useMemo(() => {
    if (!urlSubject) return quizzes;
    const s = urlSubject.toLowerCase();
    const matched = quizzes.filter(q => (q.subject || '').toLowerCase().includes(s));
    return matched.length > 0 ? matched : quizzes;
  }, [quizzes, urlSubject]);
  const [sessions, setSessions] = useState<TeacherSession[]>(initialSessions || []);

  const filteredSessions = useMemo(() => {
    if (!urlSubject) return sessions;
    const s = urlSubject.toLowerCase();
    const matched = sessions.filter(sess => (sess.subject || '').toLowerCase().includes(s));
    return matched.length > 0 ? matched : sessions;
  }, [sessions, urlSubject]);
  const [reviews, setReviews] = useState<TeacherReview[]>([]);
  const [loading, setLoading] = useState(!initialProfile && !routerStateTeacher);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [isGuestAuthModalOpen, setIsGuestAuthModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' | 'warning' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3200);
  };

  // Filter Modal State
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  // Teacher Social Verification Modals State
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [isApplyVerificationOpen, setIsApplyVerificationOpen] = useState(false);

  // Review CRUD State
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [guestStudentName, setGuestStudentName] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editingReview, setEditingReview] = useState<TeacherReview | null>(null);
  const [deleteConfirmReview, setDeleteConfirmReview] = useState<TeacherReview | null>(null);
  const [deletingReview, setDeletingReview] = useState(false);
  const [selectedStarFilter, setSelectedStarFilter] = useState<number | 'all'>('all');
  const [activeTab, setActiveTab] = useState<'about' | 'store' | 'quizzes' | 'sessions' | 'resources' | 'reviews'>('about');

  // Tutoring Store & Bookings State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [selectedOfferingForBooking, setSelectedOfferingForBooking] = useState<TeacherTutoringOffering | null>(null);
  const [isStoreManagerOpen, setIsStoreManagerOpen] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'store') setActiveTab('store');
    else if (tabParam === 'sessions') setActiveTab('sessions');
    else if (tabParam === 'quizzes') setActiveTab('quizzes');
    else if (tabParam === 'reviews') setActiveTab('reviews');
    else if (tabParam === 'resources') setActiveTab('resources');
    else if (tabParam === 'about') setActiveTab('about');
  }, [searchParams]);

  const currentStudentId = (!isGuest && user?.id !== GUEST_USER_ID) ? (user?.id || userProfile?.id || null) : null;
  const existingStudentReview = useMemo(() => {
    if (!currentStudentId) return null;
    return reviews.find(r => r.student_id === currentStudentId) || null;
  }, [reviews, currentStudentId]);

  const ratingStats = useMemo(() => {
    const total = reviews.length;
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach(r => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
      counts[star] = (counts[star] || 0) + 1;
    });
    const avg = total > 0 
      ? Number((reviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / total).toFixed(1))
      : (profile?.rating || 4.9);
    return {
      total,
      avg: Math.min(5, Math.max(1, avg)),
      counts,
      percentages: {
        5: total ? Math.round((counts[5] / total) * 100) : 0,
        4: total ? Math.round((counts[4] / total) * 100) : 0,
        3: total ? Math.round((counts[3] / total) * 100) : 0,
        2: total ? Math.round((counts[2] / total) * 100) : 0,
        1: total ? Math.round((counts[1] / total) * 100) : 0
      }
    };
  }, [reviews, profile?.rating]);

  const displayedReviews = useMemo(() => {
    if (selectedStarFilter === 'all') return reviews;
    return reviews.filter(r => Math.round(Number(r.rating) || 5) === selectedStarFilter);
  }, [reviews, selectedStarFilter]);

  // Educational Resources (Social Wall)
  const [resources, setResources] = useState<TeacherResourceItem[]>([
    {
      id: 'res-1',
      title: 'الخلاصة الذهبية في قوانين الديناميكا والسرعة المتجهة',
      type: 'ملخص دراسي شامل',
      subject: initialProfile?.specialization || 'الفيزياء',
      content: 'تجميعة شاملة لكافة القوانين والوحدات الدولية مع نماذج تطبيقية لأسئلة الأتمتة الوزارية.',
      linkUrl: '/courses-v2',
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
  const [promoHourlyRateYer, setPromoHourlyRateYer] = useState<number>(initialProfile?.hourly_rate_yer || 4000);
  const [promoIntroVideoUrl, setPromoIntroVideoUrl] = useState(initialProfile?.intro_video_url || '');
  const [promoYearsExperience, setPromoYearsExperience] = useState<number>(initialProfile?.years_of_experience || 5);
  const [promoIsPublic, setPromoIsPublic] = useState(initialProfile?.is_public ?? true);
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
    setPromoHourlyRateYer(profile.hourly_rate_yer || 4000);
    setPromoIntroVideoUrl(profile.intro_video_url || '');
    setPromoYearsExperience(profile.years_of_experience || 5);
    setPromoIsPublic(profile.is_public ?? true);
    setIsEditPromoModalOpen(true);
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingPromo(true);
    try {
      const stageGrades = getGradesForStage(promoStageTier);
      const cleanSlug = promoSlug.trim().toLowerCase().replace(/[^\w\u0600-\u06FF-]/g, '-');
      const updated = await teacherService.updateTeacherProfile(profile.id, {
        full_name: promoFullName.trim(),
        slug: cleanSlug || profile.slug,
        specialization: promoSpecialization.trim(),
        stage_tier: promoStageTier,
        grades_taught: stageGrades,
        whatsapp_number: promoWhatsapp.trim(),
        school_name: promoSchoolName.trim(),
        governorate: promoGovernorate.trim(),
        bio: promoBio.trim(),
        hourly_rate_yer: Number(promoHourlyRateYer) || 4000,
        intro_video_url: promoIntroVideoUrl.trim(),
        years_of_experience: Number(promoYearsExperience) || 5,
        is_public: promoIsPublic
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
    if (isOwner) {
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
    if (isOwner) {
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
        if (user?.id) {
          const isF = await teacherService.isFollowingTeacher(initialProfile.id, user.id);
          setIsFollowing(isF);
        }
        return;
      }

      const targetId = (slug && slug !== 'teacher-default') ? slug : (routerStateTeacher?.id || routerStateTeacher?.slug || 'teacher-default');
      if (!profile) setLoading(true);

      try {
        const p = await teacherService.getTeacherProfile(targetId);
        setProfile(p);
        const [q, s, revs] = await Promise.all([
          teacherService.getQuizzes(p.id),
          teacherService.getSessions(p.id),
          teacherService.getReviews(p.id)
        ]);
        setQuizzes(q.filter(item => item.is_public));
        setSessions(s.filter(item => !item.is_private));
        setReviews(revs);
        if (user?.id) {
          const isF = await teacherService.isFollowingTeacher(p.id, user.id);
          setIsFollowing(isF);
        }
      } catch (e) {
        console.warn('Load public teacher profile error:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [slug, initialProfile, user?.id]);

  if (loading && !profile) {
    return (
      <div className="min-h-[400px] flex items-center justify-center text-slate-400 text-xs">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin ml-2" />
        جاري تحميل ملف المعلم...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center text-slate-400 text-sm gap-4 p-8 text-center" dir="rtl">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 text-2xl">
          🔍
        </div>
        <p className="font-bold text-slate-700 dark:text-slate-300">لم يتم العثور على ملف المعلم المطلوب.</p>
        <p className="text-xs text-slate-500">قد يكون الرابط غير صحيح أو تم تعديل اسم المستخدم الخاص بالمعلم.</p>
        <button
          onClick={() => navigate('/teachers')}
          className="mt-2 px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-bold hover:bg-sky-600 transition-colors"
        >
          العودة لدليل المعلمين
        </button>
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
    let rawPhone = (profile?.whatsapp_number || '').replace(/\D/g, '');
    if (rawPhone.startsWith('00967')) rawPhone = rawPhone.slice(2);
    else if (rawPhone.startsWith('0')) rawPhone = `967${rawPhone.slice(1)}`;
    else if (rawPhone && !rawPhone.startsWith('967')) rawPhone = `967${rawPhone}`;
    const phone = rawPhone;
    const message = `مرحباً أستاذ ${profile.full_name || ''}، رأيت ملفك التعليمي على منصة مدرستي الذكية وأود الاستفسار عن دروسك ومتابعة صفك.`;
    const waUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  const handleToggleFollow = async () => {
    if (!profile) return;
    if (!user || isGuest || user.id === GUEST_USER_ID) {
      setIsGuestAuthModalOpen(true);
      return;
    }
    if (isOwner) {
      showToast('هذا حسابك الشخصي كمعلم.', 'info');
      return;
    }

    setIsFollowLoading(true);
    try {
      if (isFollowing) {
        const res = await teacherService.unfollowTeacher(profile.id, user.id);
        setIsFollowing(false);
        setProfile(prev => prev ? { ...prev, followers_count: res.followersCount } : null);
        showToast(`تم إلغاء متابعة الأستاذ ${profile.full_name}.`, 'info');
      } else {
        const res = await teacherService.followTeacher(profile.id, user.id);
        setIsFollowing(true);
        setProfile(prev => prev ? { ...prev, followers_count: res.followersCount } : null);
        showToast(`أنت الآن تتابع الأستاذ ${profile.full_name} بنجاح!`, 'success');
      }
    } catch (err) {
      console.warn('Follow toggle error:', err);
      showToast('تعذر تحديث حالة المتابعة، يرجى المحاولة ثانية.', 'error');
    } finally {
      setIsFollowLoading(false);
    }
  };

  const handleStartEdit = (rev: TeacherReview) => {
    if (!user || isGuest || user?.id === GUEST_USER_ID) {
      setIsGuestAuthModalOpen(true);
      return;
    }
    setEditingReview(rev);
    setNewRating(rev.rating);
    setNewComment(rev.review_text);
    const formElem = document.getElementById('review-form-anchor');
    if (formElem) {
      formElem.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCancelEdit = () => {
    setEditingReview(null);
    setNewRating(5);
    setNewComment('');
  };

  const handleStartDelete = (rev: TeacherReview) => {
    if (!user || isGuest || user?.id === GUEST_USER_ID) {
      setIsGuestAuthModalOpen(true);
      return;
    }
    setDeleteConfirmReview(rev);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmReview || !profile) return;
    setDeletingReview(true);
    try {
      await teacherService.deleteReview(deleteConfirmReview.id, deleteConfirmReview.student_id, profile.id);
      const updated = reviews.filter(r => r.id !== deleteConfirmReview.id);
      setReviews(updated);
      
      const newStats = teacherService.calculateTeacherRating(updated);
      setProfile(prev => prev ? { ...prev, rating: newStats.rating, reviews_count: newStats.reviews_count } : null);

      if (editingReview?.id === deleteConfirmReview.id) {
        handleCancelEdit();
      }
      showToast('تم حذف التقييم بنجاح.', 'info');
    } catch (e) {
      console.warn('Error deleting review:', e);
      showToast('حدث خطأ أثناء حذف التقييم.', 'error');
    } finally {
      setDeletingReview(false);
      setDeleteConfirmReview(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !profile) return;

    if (!user || isGuest || user?.id === GUEST_USER_ID) {
      setIsGuestAuthModalOpen(true);
      return;
    }

    if (userProfile?.role === 'teacher') {
      showToast('كتابة التقييمات مخصصة للطلاب فقط. حسابك مسجل كمعلم.', 'warning');
      return;
    }

    setSubmittingReview(true);
    try {
      if (editingReview) {
        // UPDATE existing review
        const updated = await teacherService.updateReview(
          editingReview.id,
          { rating: newRating, review_text: newComment.trim() },
          editingReview.student_id,
          profile.id
        );

        if (updated) {
          const nextReviews = reviews.map(r => r.id === editingReview.id ? updated : r);
          setReviews(nextReviews);
          const newStats = teacherService.calculateTeacherRating(nextReviews);
          setProfile(prev => prev ? { ...prev, rating: newStats.rating, reviews_count: newStats.reviews_count } : null);
          showToast('تم تحديث وتعديل تقييمك بنجاح! ✨', 'success');
        }
        handleCancelEdit();
      } else {
        // CREATE new review
        const studentDisplayName = userProfile?.full_name || (user ? 'طالب متميز' : (guestStudentName.trim() || 'طالب متميز (زائر)'));
        const studentId = user?.id || userProfile?.id || `guest-${Date.now()}`;
        const newRev = await teacherService.submitReview({
          teacher_id: profile.id,
          student_id: studentId,
          student_name: studentDisplayName,
          student_avatar: userProfile?.avatar_url || '',
          rating: newRating,
          review_text: newComment.trim()
        });

        // If this student already had a review in local state, replace it; otherwise prepend
        const existingIdx = reviews.findIndex(r => r.student_id === studentId || r.id === newRev.id);
        let nextReviews: TeacherReview[];
        if (existingIdx >= 0) {
          nextReviews = [...reviews];
          nextReviews[existingIdx] = newRev;
        } else {
          nextReviews = [newRev, ...reviews];
        }

        setReviews(nextReviews);
        const newStats = teacherService.calculateTeacherRating(nextReviews);
        setProfile(prev => prev ? { ...prev, rating: newStats.rating, reviews_count: newStats.reviews_count } : null);
        setNewComment('');
        setGuestStudentName('');
        showToast('شكراً لك! تم إضافة تقييمك بنجاح. ⭐', 'success');
      }
    } catch (err) {
      console.warn('Submit review error:', err);
      showToast('حدث خطأ أثناء حفظ التقييم.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handlePublishResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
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
    <div className="space-y-6 max-w-5xl mx-auto pb-28 md:pb-8 font-sans" dir="rtl">
      {/* Profile Header Banner */}
      <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-r ${theme.gradient} border p-6 md:p-8 shadow-2xl text-white`}>
        <div className={`absolute top-0 right-0 w-80 h-80 ${theme.glow} rounded-full blur-3xl pointer-events-none`} />

        <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start justify-between gap-6 text-center md:text-right">
          {/* Avatar and Info */}
          <div className="flex flex-col md:flex-row items-center gap-5">
            <div className="relative shrink-0">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name}
                  className="w-24 h-24 md:w-28 md:h-28 rounded-3xl object-cover border-2 border-white/20 shadow-2xl"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                    const fallbackEl = document.getElementById(`avatar-monogram-${profile.id || profile.slug}`);
                    if (fallbackEl) fallbackEl.style.display = 'flex';
                  }}
                />
              ) : null}
              <div
                id={`avatar-monogram-${profile.id || profile.slug}`}
                className={`w-24 h-24 md:w-28 md:h-28 rounded-3xl bg-gradient-to-tr ${theme.avatarGrad} p-1 shadow-2xl items-center justify-center text-4xl font-black text-white ${profile.avatar_url ? 'hidden' : 'flex'}`}
              >
                {profile.full_name?.charAt(0) || 'أ'}
              </div>
              {profile.is_verified ? (
                <button
                  type="button"
                  onClick={() => setIsVerificationModalOpen(true)}
                  className="absolute -bottom-1 -right-1 z-10 bg-white dark:bg-slate-900 rounded-full p-0.5 shadow-md cursor-pointer transition-transform hover:scale-110 active:scale-95 focus:outline-none border border-slate-100 dark:border-slate-800"
                  title="حساب موثق ومعتمد رسمياً من وزارة التربية والتعليم 🇾🇪 - انقر لعرض وثيقة الاعتماد"
                >
                  <VerifiedTeacherBadge teacher={profile} size="md" interactive={false} />
                </button>
              ) : isOwner ? (
                <button
                  type="button"
                  onClick={() => setIsApplyVerificationOpen(true)}
                  className="absolute -bottom-1 -right-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-emerald-400 p-1.5 rounded-xl shadow-lg border-2 border-slate-950 transition-all cursor-pointer"
                  title="طلب توثيق الحساب والاعتماد الوزاري"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </button>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
                <h1 className="text-2xl md:text-3xl font-black text-white">{profile.full_name}</h1>
                {profile.is_verified && (
                  <VerifiedTeacherBadge
                    teacher={profile}
                    size="lg"
                    showText
                    interactive
                    onClick={() => setIsVerificationModalOpen(true)}
                  />
                )}
                <span className="bg-amber-500/20 text-amber-300 text-xs font-black px-2.5 py-0.5 rounded-full border border-amber-400/30">
                  💎 {profile.reputation_points || 250} نقطة
                </span>
                {isOwner && (
                  <Badge variant={profile.is_public !== false ? 'ocean' : 'neutral'} dot size="sm">
                    {profile.is_public !== false ? '🌐 متاح في دليل المعلمين' : '🔒 ملف خاص'}
                  </Badge>
                )}
              </div>

              <p className={`text-sm font-bold ${theme.titleColor}`}>
                أستاذ مادة {profile.specialization} • خبير الأتمتة الوزارية
              </p>

              {/* Stage Tier and Grades */}
              <div className="flex items-center justify-center md:justify-start gap-1.5 flex-wrap pt-0.5">
                {profile.stage_tier && (
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${theme.badgeColor} border`}>
                    {STAGE_TIERS[profile.stage_tier]?.title || 'المرحلة الثانوية'}
                  </span>
                )}
                {profile.grades_taught && profile.grades_taught.length > 0 && (
                  <span className="text-xs font-medium text-slate-300 bg-white/10 px-2.5 py-0.5 rounded-full border border-white/10">
                    الصفوف: {profile.grades_taught.join('، ')}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-center md:justify-start gap-4 text-xs text-slate-300 flex-wrap pt-1">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-sky-400" />
                  {profile.governorate}
                </span>
                <span className="flex items-center gap-1">
                  <School className="w-3.5 h-3.5 text-indigo-400" />
                  {profile.school_name || 'مدارس الجمهورية اليمنية'}
                </span>
                <span className="flex items-center gap-1 text-amber-300 font-bold">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {profile.rating || 5.0} ({reviews.length} تقييم)
                </span>
                <span className="flex items-center gap-1 text-emerald-300 font-bold">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  {profile.followers_count || 0} طالب يتابع المعلم
                </span>
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full md:w-auto shrink-0">
            {isOwner ? (
              <>
                {profile.is_verified ? (
                  <button
                    type="button"
                    onClick={() => setIsVerificationModalOpen(true)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
                    <span>وثيقة الاعتماد الوزاري 🇾🇪</span>
                  </button>
                ) : profile.verification_status === 'pending' ? (
                  <div className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-black shadow-md bg-amber-500/20 border border-amber-500/40 text-amber-200 flex items-center justify-center gap-1.5 cursor-default">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                    <span>طلب التوثيق قيد المراجعة ⏳</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsApplyVerificationOpen(true)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
                    <span>طلب توثيق الحساب 🛡️</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsStoreManagerOpen(true)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 flex items-center justify-center gap-1.5 active:scale-95"
                  title="إدارة متجر الحصص التفاعلية، الطلبات الواردة، وجدول المواعيد"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-950" />
                  <span>متجر الحصص والحجوزات 🛒</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenEditPromo}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تعديل الملف الترويجي ✏️</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsFilterModalOpen(true)}
                  className="w-full sm:w-auto px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-sky-600/20 active:scale-95"
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>تعديل المقررات والتخصص ⚙️</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!user || isGuest || user?.id === GUEST_USER_ID) {
                      setIsGuestAuthModalOpen(true);
                      return;
                    }
                    if (userProfile?.role === 'teacher') {
                      showToast('حجز الجلسات متاح لحسابات الطلاب فقط. حسابك مسجل كمعلم.', 'warning');
                      return;
                    }
                    setSelectedOfferingForBooking(null);
                    setIsBookingModalOpen(true);
                  }}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 flex items-center justify-center gap-1.5 active:scale-95"
                  title="حجز جلسة استذكار فردية أو جماعية مع المعلم"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-950" />
                  <span>احجز حصة تفاعلية 📅</span>
                </button>

                <Button
                  variant={isFollowing ? 'secondary' : 'primary'}
                  size="md"
                  isLoading={isFollowLoading}
                  onClick={handleToggleFollow}
                  className="w-full sm:w-auto font-black shadow-md min-h-[44px]"
                >
                  {isFollowing ? (
                    <>
                      <UserCheck className="w-4 h-4 ml-1.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                      <span>✓ تتابع المعلم</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4 ml-1.5 shrink-0" />
                      <span>متابعة المعلم</span>
                    </>
                  )}
                </Button>

                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    if (!user || isGuest || user.id === GUEST_USER_ID) {
                      setIsGuestAuthModalOpen(true);
                      return;
                    }
                    navigate(`/chat?user=${profile.user_id || profile.id}`);
                  }}
                  className="w-full sm:w-auto font-black bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white min-h-[44px] shadow-sm shadow-teal-600/30"
                  leftIcon={<MessageSquare className="w-4 h-4 text-white shrink-0" />}
                >
                  محادثة فورية
                </Button>

                <Button
                  variant="outline"
                  size="md"
                  onClick={handleWhatsAppContact}
                  className="w-full sm:w-auto font-black border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 min-h-[44px]"
                  leftIcon={<WhatsAppIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                >
                  تواصل عبر واتساب
                </Button>
              </>
            )}

            <button
              type="button"
              onClick={handleCopyProfile}
              className="w-full sm:w-auto p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer flex items-center justify-center min-h-[40px] min-w-[40px]"
              title="مشاركة رابط الملف"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Subject Context Banner (when navigating from directory with a specific subject) */}
      {urlSubject && (
        <div className="bg-sky-500/10 border border-sky-500/30 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs shadow-sm">
          <div className="flex items-center gap-2.5 text-sky-300 font-bold">
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <span>
              عرض مقررات واختبارات الأستاذ {profile.full_name} في مادة: <strong className="text-white underline">{urlSubject}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('subject');
              setSearchParams(next, { replace: true });
            }}
            className="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 font-bold text-xs transition-colors cursor-pointer shrink-0"
          >
            عرض جميع المواد
          </button>
        </div>
      )}

      {/* Sleek Stage & Specialization Config (Teacher Dashboard & Owner Mode) */}
      {isOwner && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Filter className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">إعدادات المرحلة والتخصص المسند</h4>
                <span className="text-[10px] bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 px-2 py-0.5 rounded-full font-bold">
                  {STAGE_TIERS[profile.stage_tier || 'secondary']?.title} • {profile.specialization}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                تعديل المرحلة التعليمية ومادة التخصص لمزامنتها مع ملفك ومقرراتك في اللوحة.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {saveSuccessMsg && (
              <span className="text-emerald-500 dark:text-emerald-400 text-xs font-bold animate-pulse">{saveSuccessMsg}</span>
            )}
            <button
              onClick={handleOpenEditPromo}
              className="px-3.5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-purple-600/30 flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>تعديل الملف الترويجي ✏️</span>
            </button>
            <button
              onClick={() => setIsFilterModalOpen(true)}
              className="px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-sky-600/20 flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>تعديل المرحلة والتخصص ⚙️</span>
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 text-xs font-bold overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('about')}
          className={`min-h-[44px] px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'about'
              ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30 font-black'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>عن المعلم</span>
        </button>

        <button
          onClick={() => setActiveTab('store')}
          className={`min-h-[44px] px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'store'
              ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30 font-black'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Calendar className={`w-3.5 h-3.5 ${activeTab === 'store' ? 'text-slate-950' : 'text-amber-500 dark:text-amber-400'}`} />
          <span>متجر الحصص والحجز 📅</span>
        </button>

        <button
          onClick={() => setActiveTab('quizzes')}
          className={`min-h-[44px] px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'quizzes'
              ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30 font-black'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>الاختبارات الوزارية ({filteredQuizzes.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('sessions')}
          className={`min-h-[44px] px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'sessions'
              ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30 font-black'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>الحصص التفاعلية ({filteredSessions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('resources')}
          className={`min-h-[44px] px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'resources'
              ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30 font-black'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>الموارد والملخصات ({resources.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('reviews')}
          className={`min-h-[44px] px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'reviews'
              ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30 font-black'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>التقييمات والآراء ({reviews.length})</span>
        </button>
      </div>

      {activeTab === 'quizzes' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">اختبارات منشورة بواسطة {profile.full_name}</h3>
          {filteredQuizzes.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-500 dark:text-slate-400 text-xs font-medium">
              لا توجد اختبارات منشورة حالياً في هذه المادة.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredQuizzes.map(quiz => (
                <div
                  key={quiz.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 flex flex-col justify-between"
                >
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                      {quiz.subject} • الصف {quiz.grade}
                    </span>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-2">{quiz.title}</h4>
                    {quiz.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-1">{quiz.description}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{quiz.questions?.length || 0} أسئلة أتمتة</span>
                    <a
                      href={`/quiz/${quiz.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-sm"
                    >
                      <span>ابدأ الاختبار الآن</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">قاعات الجلسات التفاعلية وغرف الاستذكار المباشر 🎙️</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                حصص صوتية ومرئية مباشرة لشرح المنهاج والمراجعات الوزارية
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!user || isGuest || user?.id === GUEST_USER_ID) {
                  setIsGuestAuthModalOpen(true);
                  return;
                }
                setActiveTab('store');
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/30 text-xs font-bold transition-all flex items-center gap-1.5 self-start cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
              <span>حجز حصة خصوصية جديدة 📅</span>
            </button>
          </div>

          {/* Terminology Disambiguation Note */}
          <div className="bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-3 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-900 dark:text-white">💡 توضيح المصطلحات:</span>
            <span>🏫 <strong>الفصول المدرسية:</strong> الشعب المقيدة والمقررات</span>
            <span>•</span>
            <span>🎙️ <strong>قاعة الجلسة التفاعلية:</strong> غرف البث والاستذكار المباشر</span>
            <span>•</span>
            <span>🤖 <strong>قاعة OpenMAIC الذكية:</strong> بيئة محاكاعة الدرس الافتراضية المدمجة</span>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-500 dark:text-slate-400 text-xs font-medium">
              لا توجد حصص تفاعلية مجدولة حالياً في هذه المادة. يمكنك حجز جلسة خاصة عبر متجر الحصص!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSessions.map(sess => (
              <div
                key={sess.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {sess.subject} • الصف {sess.grade}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{sess.duration_minutes} دقيقة</span>
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">{sess.title}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 font-medium">{sess.description}</p>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-700 dark:text-slate-300 font-bold">{sess.participant_count} طالب مسجل</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user || isGuest || user?.id === GUEST_USER_ID) {
                        setIsGuestAuthModalOpen(true);
                        return;
                      }
                      window.open(`/session/${sess.share_token}`, '_blank');
                    }}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>دخول قاعة الجلسة التفاعلية 🎙️</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {/* TAB: TUTORING STORE & APPOINTMENT BOOKING */}
      {activeTab === 'store' && profile && (
        <TeacherStoreShowcase
          teacher={profile}
          isOwner={isOwner}
          onOpenBooking={(offering) => {
            if (!user || isGuest || user?.id === GUEST_USER_ID) {
              setIsGuestAuthModalOpen(true);
              return;
            }
            if (userProfile?.role === 'teacher') {
              showToast('حجز الجلسات متاح لحسابات الطلاب فقط. حسابك مسجل كمعلم.', 'warning');
              return;
            }
            setSelectedOfferingForBooking(offering);
            setIsBookingModalOpen(true);
          }}
          onManageStore={() => setIsStoreManagerOpen(true)}
        />
      )}

      {/* TAB: EDUCATIONAL RESOURCES (Social Wall) */}
      {activeTab === 'resources' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">الموارد والملخصات المنشورة بواسطة {profile.full_name}</h3>
            {isOwner && (
              <button
                type="button"
                onClick={() => setIsCreatingResource(true)}
                className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-black rounded-xl transition-all shadow-md shadow-sky-600/20 flex items-center gap-1.5 cursor-pointer active:scale-95"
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
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                      {res.type}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{res.created_at}</span>
                  </div>

                  <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-2">{res.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap font-medium">{res.content}</p>

                  {res.linkUrl && (
                    <a
                      href={res.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 hover:underline font-bold"
                    >
                      <LinkIcon className="w-3 h-3" />
                      <span>رابط المرجع المرفق</span>
                    </a>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleLikeResource(res.id)}
                      className="flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer font-bold"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{res.likes}</span>
                    </button>
                    <span className="text-slate-500 dark:text-slate-400 font-medium">{res.downloads} تنزيل</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleShareResource(res)}
                      className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer border border-emerald-200 dark:border-emerald-800"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>واتساب</span>
                    </button>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`${res.title}\n${res.content}\n${res.linkUrl || profileUrl}`);
                        showToast('تم نسخ تفاصيل المورد التعليمي إلى الحافظة.', 'info');
                      }}
                      className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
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
          {/* 1. Rating Overview & Distribution Breakdown */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Overall Score */}
              <div className="md:col-span-5 text-center md:text-right border-b md:border-b-0 md:border-l border-slate-100 dark:border-slate-800 pb-5 md:pb-0 md:pl-6 space-y-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">تقييم الطلاب العام للأستاذ</span>
                <div className="flex items-center justify-center md:justify-start gap-3">
                  <span className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
                    {ratingStats.avg}
                  </span>
                  <div className="space-y-1 text-right">
                    <div className="flex items-center text-amber-400">
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= Math.round(ratingStats.avg)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      بناءً على <strong className="text-slate-800 dark:text-slate-200">{ratingStats.total}</strong> تقييم
                    </div>
                  </div>
                </div>
              </div>

              {/* Star Distribution Progress Bars */}
              <div className="md:col-span-7 space-y-2">
                {[5, 4, 3, 2, 1].map(stars => {
                  const count = ratingStats.counts[stars] || 0;
                  const pct = ratingStats.percentages[stars as keyof typeof ratingStats.percentages] || 0;
                  return (
                    <button
                      key={stars}
                      type="button"
                      onClick={() => setSelectedStarFilter(selectedStarFilter === stars ? 'all' : stars)}
                      className={`w-full flex items-center gap-3 text-xs transition-colors p-1 rounded-lg cursor-pointer ${
                        selectedStarFilter === stars ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-1 w-12 font-bold shrink-0 text-slate-700 dark:text-slate-300">
                        <span>{stars}</span>
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      </div>
                      <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-12 text-left font-medium text-slate-400 text-[11px] shrink-0">
                        {count} ({pct}%)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Star Filter Pills */}
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 flex-wrap text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-bold ml-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                <span>تصفية:</span>
              </span>
              <button
                type="button"
                onClick={() => setSelectedStarFilter('all')}
                className={`px-3 py-1 rounded-xl font-bold transition-all cursor-pointer ${
                  selectedStarFilter === 'all'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                الكل ({ratingStats.total})
              </button>
              {[5, 4, 3, 2, 1].map(stars => (
                <button
                  key={stars}
                  type="button"
                  onClick={() => setSelectedStarFilter(stars)}
                  className={`px-3 py-1 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    selectedStarFilter === stars
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <span>{stars}</span>
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  <span>({ratingStats.counts[stars] || 0})</span>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Review Form Anchor & Existing Review / Edit Mode Form */}
          <div id="review-form-anchor" className="space-y-3">
            {/* If the current student has an existing review and NOT currently editing it: Show My Review Banner */}
            {existingStudentReview && !editingReview && (
              <div className="bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-purple-500/10 border border-sky-500/30 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold text-xs">
                      ✓
                    </div>
                    <div>
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                        تقييمك المنشور لهذا المعلم
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        لقد قمت بتقييم الأستاذ مسبقاً، ويمكنك تعديل رأيك أو حذفه في أي وقت.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(existingStudentReview)}
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartDelete(existingStudentReview)}
                      className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-600 dark:text-rose-300 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer border border-rose-200 dark:border-rose-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>

                <div className="bg-white/80 dark:bg-slate-900/80 rounded-xl p-3.5 border border-sky-500/20 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-amber-400">
                      {[1, 2, 3, 4, 5].map(s => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${s <= existingStudentReview.rating ? 'fill-current' : 'text-slate-300 dark:text-slate-700'}`}
                        />
                      ))}
                    </div>
                    {existingStudentReview.updated_at && (
                      <span className="text-[10px] text-sky-600 dark:text-sky-400 font-bold bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-full border border-sky-500/20">
                        تم التعديل
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200 font-medium whitespace-pre-wrap">
                    {existingStudentReview.review_text}
                  </p>
                </div>
              </div>
            )}

            {/* Review Form (Create or Edit Mode) */}
            {(!user || isGuest || user?.id === GUEST_USER_ID) ? (
              <div className="bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 text-center space-y-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                  <Star className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    تقييم وشكر الأستاذ {profile.full_name} متاح للطلاب المسجلين
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    سجّل حسابك المجاني في ثوانٍ لمشاركة تجربتك في أسلوب شرح المعلم واختباراته، ومساعدة زملائك الطلاب!
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsGuestAuthModalOpen(true)}
                  className="font-bold min-h-[40px] px-5"
                >
                  إنشاء حساب وتقييم المعلم 🌟
                </Button>
              </div>
            ) : userProfile?.role === 'teacher' ? (
              <div className="bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 text-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-5 h-5 text-sky-400" />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  حسابك مسجل كمعلم في المنصة
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  كتابة تقييمات المعلمين مخصصة للطلاب وأولياء الأمور لتشجيع المعلم ومشاركة تجربتهم التعليمية.
                </p>
              </div>
            ) : (!existingStudentReview || editingReview) && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                      {editingReview ? <Edit3 className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {editingReview ? `تعديل تقييمك للأستاذ ${profile.full_name}` : `أضف تقييمك ورأيك في شرح الأستاذ ${profile.full_name}`}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {editingReview ? 'عدّل درجة النجوم ومحتوى التعليق ثم اضغط حفظ التعديلات.' : 'شارك زملاءك الطلاب تجربتك واستفادتك من الدروس والاختبارات.'}
                      </p>
                    </div>
                  </div>

                  {editingReview && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      إلغاء التعديل
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmitReview} className="space-y-4">
                  {/* Star Rating Selector */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 bg-slate-50 dark:bg-slate-850 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800">
                    <span className="text-xs text-slate-700 dark:text-slate-300 font-bold shrink-0">
                      درجة التقييم:
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setNewRating(star)}
                          className="p-1 cursor-pointer transition-transform hover:scale-110 active:scale-95"
                          title={`${star} نجوم`}
                        >
                          <Star
                            className={`w-6 h-6 transition-colors ${
                              star <= newRating ? 'text-amber-400 fill-amber-400' : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="text-xs font-bold text-amber-500 mr-2">
                        {newRating === 5 ? 'ممتاز جداً 🌟' : newRating === 4 ? 'جيد جداً ✨' : newRating === 3 ? 'جيد 👍' : newRating === 2 ? 'مقبول' : 'يحتاج تحسين'}
                      </span>
                    </div>
                  </div>

                  {/* Guest Name input if unauthenticated */}
                  {!user && (
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        اسمك (أو اسم الشهرة):
                      </label>
                      <input
                        type="text"
                        value={guestStudentName}
                        onChange={(e) => setGuestStudentName(e.target.value)}
                        placeholder="مثال: محمد العمري (طالب ثالث ثانوي)"
                        className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none focus:border-sky-500"
                      />
                    </div>
                  )}

                  {/* Comment Textarea */}
                  <div className="space-y-1">
                    <textarea
                      rows={3}
                      required
                      minLength={5}
                      maxLength={1000}
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="اكتب كلمة شكر أو رأيك في أسلوب الشرح والاختبارات الوزارية..."
                      className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none focus:border-sky-500 leading-relaxed font-medium"
                    />
                    <div className="flex justify-between items-center text-[10px] text-slate-400">
                      <span>الحد الأدنى 5 حروف</span>
                      <span>{newComment.length} / 1000 حرف</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {editingReview && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={submittingReview || newComment.trim().length < 5}
                      className="px-6 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {submittingReview ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>جاري الحفظ...</span>
                        </>
                      ) : editingReview ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>حفظ التعديلات</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>إرسال التقييم</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* 3. Reviews List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                آراء الطلاب ({displayedReviews.length})
              </h4>
              {selectedStarFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedStarFilter('all')}
                  className="text-xs text-sky-600 dark:text-sky-400 font-bold hover:underline"
                >
                  عرض جميع التقييمات
                </button>
              )}
            </div>

            {displayedReviews.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-500 dark:text-slate-400 text-xs font-medium space-y-2">
                <MessageSquare className="w-8 h-8 text-slate-400 mx-auto opacity-50" />
                <p>لا توجد تقييمات مطابقة لهذا الفلتر حالياً.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedReviews.map(rev => {
                  const isAuthor = Boolean(currentStudentId && (rev.student_id === currentStudentId || userProfile?.id === rev.student_id));
                  const canDelete = isAuthor || isOwner;
                  const canEdit = isAuthor;
                  const studentInitial = (rev.student_name || 'ط')[0] || 'ط';

                  return (
                    <div
                      key={rev.id}
                      className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 transition-all ${
                        isAuthor ? 'border-sky-500/40 bg-sky-500/[0.02]' : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        {/* Student Info */}
                        <div className="flex items-center gap-3">
                          {rev.student_avatar ? (
                            <img
                              src={rev.student_avatar}
                              alt={rev.student_name}
                              className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center shadow-sm">
                              {studentInitial}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                                {rev.student_name || 'طالب متميز'}
                              </span>
                              {isAuthor && (
                                <span className="text-[10px] bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 font-bold px-1.5 py-0.5 rounded-md border border-sky-300 dark:border-sky-800">
                                  تقييمي
                                </span>
                              )}
                              {rev.updated_at && (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                                  (معدل)
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">
                              {new Date(rev.created_at).toLocaleDateString('ar-YE')}
                            </span>
                          </div>
                        </div>

                        {/* Rating Stars & Action Buttons */}
                        <div className="flex items-center gap-2">
                          <div className="flex items-center text-amber-400 ml-1">
                            {[1, 2, 3, 4, 5].map(i => (
                              <Star
                                key={i}
                                className={`w-3.5 h-3.5 ${
                                  i <= rev.rating ? 'fill-current' : 'text-slate-300 dark:text-slate-700'
                                }`}
                              />
                            ))}
                          </div>

                          {/* Author / Moderator Actions */}
                          {(canEdit || canDelete) && (
                            <div className="flex items-center gap-1 pt-0.5">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(rev)}
                                  className="p-1.5 text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                                  title="تعديل تقييمي"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleStartDelete(rev)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                                  title={isAuthor ? "حذف تقييمي" : "إزالة التعليق كإشراف"}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Review Text */}
                      <p className="text-xs text-slate-700 dark:text-slate-200 font-medium leading-relaxed whitespace-pre-wrap">
                        {rev.review_text}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'about' && (
        <div className="space-y-6">
          {/* Main Bio Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-500/20 to-blue-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold shadow-inner">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">نبذة عن الأستاذ ورؤيته التعليمية</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">ملف تعريفي معتمد في الجمهورية اليمنية 🇾🇪</p>
                </div>
              </div>

              {profile.is_verified && (
                <button
                  type="button"
                  onClick={() => setIsVerificationModalOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold hover:bg-emerald-500/20 transition-all cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>معتمد رسمياً من وزارة التربية والتعليم</span>
                </button>
              )}
            </div>

            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap font-medium bg-slate-50/70 dark:bg-slate-850/60 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800">
              {profile.bio || `معلم معتمد لمادة ${profile.specialization} على منصة مدرستي الذكية، مكرس جهوده لتمكين طلاب اليمن من فهم المفاهيم العلمية بدقة واجتياز اختبارات الأتمتة الوزارية بأعلى الدرجات.`}
            </p>

            {/* Key Info Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <BookOpen className="w-4 h-4 text-sky-500 shrink-0" />
                  <span className="font-bold">المرحلة الدراسية:</span>
                </div>
                <strong className="text-slate-900 dark:text-white font-black block text-sm">
                  {profile.stage_tier === 'middle' ? 'المرحلة الإعدادية (7 - 9)' : profile.stage_tier === 'primary' ? 'المرحلة الابتدائية (1 - 6)' : 'المرحلة الثانوية (10 - 12)'}
                </strong>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="font-bold">المحافظة:</span>
                </div>
                <strong className="text-slate-900 dark:text-white font-black block text-sm">{profile.governorate}</strong>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <School className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span className="font-bold">المدرسة:</span>
                </div>
                <strong className="text-slate-900 dark:text-white font-black block text-sm truncate">{profile.school_name || 'مدارس الجمهورية اليمنية'}</strong>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Award className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="font-bold">التخصص والخبرة:</span>
                </div>
                <strong className="text-slate-900 dark:text-white font-black block text-sm">{profile.specialization} • بنك الأسئلة</strong>
              </div>
            </div>
          </div>

          {/* Certified Specializations & Learning Scope Showcase */}
          <div className="bg-gradient-to-br from-slate-900 to-indigo-950 border border-indigo-500/20 rounded-3xl p-6 md:p-8 text-white shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-black">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base sm:text-lg font-black text-white">المقررات والتخصصات المعتمدة للأستاذ</h4>
                  <p className="text-xs text-indigo-200">المنهاج التفاعلي والتدريس المتوافق مع بنك الأسئلة الوزاري</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-xl bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-bold">
                  {profile.specialization}
                </span>
                <span className="px-3 py-1 rounded-xl bg-purple-500/20 border border-purple-400/30 text-purple-300 text-xs font-bold">
                  {STAGE_TIERS[profile.stage_tier || 'secondary']?.title}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-amber-400 font-bold">
                  <Zap className="w-4 h-4" />
                  <span>أتمتة الاختبارات الوزارية</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  تدريب مستمر على أنماط أسئلة الاختبارات الوزارية المؤتمتة، مع تحليل استراتيجيات الحل السريع وتجنب المصائد الشائعة.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-sky-400 font-bold">
                  <Radio className="w-4 h-4" />
                  <span>حصص تفاعلية وبث مباشر</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  شروحات مباشرة عبر قاعات البث التفاعلي وغرف الاستذكار الجماعية مع إمكانية طرح الأسئلة الفورية ومناقشة المسائل.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-bold">
                  <Calendar className="w-4 h-4" />
                  <span>جلسات استذكار خصوصية</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  حجز حصص فردية مباشرة مع المعلم لتقوية المفاهيم الصعبة ومراجعة المنهج والمتابعة الأكاديمية الخاصة.
                </p>
              </div>
            </div>

            {/* Quick CTAs for Students */}
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('store')}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl text-xs font-black bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 transition-all shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <Calendar className="w-4 h-4 text-slate-950" />
                <span>حجز حصة خصوصية مع الأستاذ 📅</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('quizzes')}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl text-xs font-black bg-white/10 hover:bg-white/15 text-white transition-all border border-white/10 flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileCheck className="w-4 h-4 text-sky-400" />
                <span>تصفح بنك الاختبارات المنشورة ({quizzes.length}) 📝</span>
              </button>
            </div>
          </div>

          {/* Academic Impact Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{profile.followers_count || 0}</span>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">طالب يتابع المعلم</p>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-2xl font-black text-amber-500">{profile.rating || 5.0} ★</span>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">تقييم الطلاب ({reviews.length})</p>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-2xl font-black text-sky-600 dark:text-sky-400">{quizzes.length}</span>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">اختبار أتمتة متاح</p>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-2xl font-black text-purple-600 dark:text-purple-400">{profile.reputation_points || 250}</span>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">نقطة سمعة أكاديمية 💎</p>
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
              className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 my-8 text-right"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-base font-black text-slate-900 dark:text-white">نشر مورد أو ملخص تعليمي جديد</h3>
                <button
                  onClick={() => setIsCreatingResource(false)}
                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handlePublishResource} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">عنوان المورد</label>
                  <input
                    type="text"
                    required
                    value={newResTitle}
                    onChange={(e) => setNewResTitle(e.target.value)}
                    placeholder="مثال: ملخص شامل لقوانين نيوتن وحلول المسائل الوزارية"
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none focus:border-sky-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">نوع المورد</label>
                    <select
                      value={newResType}
                      onChange={(e) => setNewResType(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none focus:border-sky-500"
                    >
                      <option value="ملخص دراسي ذهبي">ملخص دراسي ذهبي</option>
                      <option value="نموذج اختبار وزاري محلول">نموذج وزاري محلول</option>
                      <option value="ورقة عمل تدريبية">ورقة عمل تدريبية</option>
                      <option value="استراتيجية اختبار">استراتيجية اختبار</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">رابط خارجي (اختياري)</label>
                    <input
                      type="url"
                      value={newResLink}
                      onChange={(e) => setNewResLink(e.target.value)}
                      placeholder="https://..."
                      className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">المحتوى والشرح</label>
                  <textarea
                    rows={4}
                    required
                    value={newResContent}
                    onChange={(e) => setNewResContent(e.target.value)}
                    placeholder="اكتب النقاط الرئيسية، القوانين، أو الملاحظات الهامة للطلاب..."
                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreatingResource(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black shadow-md shadow-sky-600/30 cursor-pointer active:scale-95 transition-all"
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
              className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-purple-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl text-right my-6 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
                <button
                  type="button"
                  onClick={() => setIsEditPromoModalOpen(false)}
                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">تعديل الملف الترويجي والتعريفي العام للمعلم</h3>
                  <Sparkles className="w-4 h-4 text-purple-500 dark:text-purple-400" />
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 leading-relaxed font-medium">
                هذه البيانات تظهر في صفحتك العامة لجميع الطلاب وأولياء الأمور في الجمهورية اليمنية. سيتم تحديث رابط ملفك الترويجي وبياناتك فور الحفظ.
              </p>

              <form onSubmit={handleSavePromo} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">الاسم الكامل المعروض للجمهور *</label>
                    <input
                      type="text"
                      required
                      value={promoFullName}
                      onChange={(e) => setPromoFullName(e.target.value)}
                      placeholder="مثال: أ. أحمد محمد الوصابي"
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">المعرف والرابط العام (Slug) *</label>
                    <input
                      type="text"
                      required
                      value={promoSlug}
                      onChange={(e) => setPromoSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                      placeholder="مثال: ahmed-physics"
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-mono font-bold outline-none focus:border-purple-500"
                    />
                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold block mt-1">
                      الرابط: lms-yemen.com/teacher/{promoSlug || 'slug'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">مادة التخصص *</label>
                    <input
                      type="text"
                      required
                      value={promoSpecialization}
                      onChange={(e) => setPromoSpecialization(e.target.value)}
                      placeholder="مثال: الفيزياء، الرياضيات..."
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">المرحلة التعليمية</label>
                    <select
                      value={promoStageTier}
                      onChange={(e) => setPromoStageTier(e.target.value as StageTier)}
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none focus:border-purple-500"
                    >
                      <option value="secondary">المرحلة الثانوية (10 - 12)</option>
                      <option value="middle">المرحلة الأساسية الإعدادية (7 - 9)</option>
                      <option value="primary">المرحلة الأساسية الابتدائية (1 - 6)</option>
                      <option value="all">كافة المراحل التعليمية</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">رقم الواتساب للتواصل مع الطلاب *</label>
                    <input
                      type="text"
                      required
                      value={promoWhatsapp}
                      onChange={(e) => setPromoWhatsapp(e.target.value)}
                      placeholder="مثال: 967771234567"
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">المدرسة</label>
                    <input
                      type="text"
                      value={promoSchoolName}
                      onChange={(e) => setPromoSchoolName(e.target.value)}
                      placeholder="اسم المدرسة أو المجمع التربوي..."
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">المحافظة</label>
                    <input
                      type="text"
                      value={promoGovernorate}
                      onChange={(e) => setPromoGovernorate(e.target.value)}
                      placeholder="مثال: صنعاء، عدن، تعز، إب، حضرموت..."
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">سعر الحصة الخصوصية (ريال يمني)</label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={promoHourlyRateYer}
                      onChange={(e) => setPromoHourlyRateYer(Number(e.target.value) || 0)}
                      placeholder="4000"
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">سنوات الخبرة التدريسية</label>
                    <input
                      type="number"
                      min={1}
                      max={45}
                      value={promoYearsExperience}
                      onChange={(e) => setPromoYearsExperience(Number(e.target.value) || 1)}
                      placeholder="5"
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">رابط الفيديو التعريفي (YouTube / Drive)</label>
                    <input
                      type="url"
                      value={promoIntroVideoUrl}
                      onChange={(e) => setPromoIntroVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1">النبذة التعريفية والرسالة التربوية (Bio)</label>
                    <textarea
                      rows={3}
                      value={promoBio}
                      onChange={(e) => setPromoBio(e.target.value)}
                      placeholder="نبذة عن خبراتك التدريسية، أسلوبك في تبسيط المادة، وتوجيهاتك للطلاب..."
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none resize-none focus:border-purple-500"
                    />
                  </div>

                  <div className="sm:col-span-2 p-3 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-900 dark:text-white">
                        إتاحة الملف للجمهور (الظهور في دليل المعلمين الوطني)
                      </label>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        عند التفعيل، سيظهر ملفك في قائمة المعلمين ويتمكن الطلاب في كافة المحافظات من متابعتك وحضور حصصك.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPromoIsPublic(!promoIsPublic)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        promoIsPublic ? 'bg-sky-500' : 'bg-slate-400 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                          promoIsPublic ? '-translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsEditPromoModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingPromo}
                    className="px-6 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-purple-600/30 cursor-pointer disabled:opacity-50 active:scale-95"
                  >
                    {savingPromo ? 'جاري الحفظ...' : 'حفظ وتحديث الملف الترويجي'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Guest Authentication Modal */}
      <Modal
        isOpen={isGuestAuthModalOpen}
        onClose={() => setIsGuestAuthModalOpen(false)}
        title="متابعة المعلم المتميز"
        maxWidth="sm"
      >
        <div className="space-y-4 text-center py-2" dir="rtl">
          <div className="w-12 h-12 rounded-full bg-sky-500/10 text-sky-500 dark:text-sky-400 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              انضم إلى طلاب الأستاذ {profile.full_name}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
              سجّل حسابك المجاني في ثوانٍ لمتابعة معلمك المفضل، وتلقي إشعارات الحصص التفاعلية، والتدرب على نماذج الاختبارات المؤتمتة الخاصة به.
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <Button 
              variant="primary" 
              onClick={() => {
                const currentPath = window.location.pathname + window.location.search;
                navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
              }}
              className="w-full font-bold min-h-[44px]"
            >
              إنشاء حساب جديد مجاناً 🚀
            </Button>
            <Button 
              variant="outline" 
              onClick={() => {
                const currentPath = window.location.pathname + window.location.search;
                navigate(`/auth?mode=login&redirect=${encodeURIComponent(currentPath)}`);
              }}
              className="w-full font-bold min-h-[44px]"
            >
              تسجيل الدخول
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Review Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteConfirmReview)}
        onClose={() => setDeleteConfirmReview(null)}
        title="تأكيد حذف التقييم"
        maxWidth="sm"
      >
        <div className="space-y-4" dir="rtl">
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold">هل أنت متأكد من رغبتك في حذف هذا التقييم؟</p>
              <p className="text-slate-600 dark:text-slate-300">
                سيتم إزالة رأيك وتقييمك وتحديث المتوسط العام لتقييم الأستاذ فوراً.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeleteConfirmReview(null)}
              disabled={deletingReview}
            >
              إلغاء
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={handleConfirmDelete}
              isLoading={deletingReview}
            >
              تأكيد الحذف
            </Button>
          </div>
        </div>
      </Modal>

      {/* Teacher Verification Accreditation Credential Modal */}
      <TeacherVerificationModal
        teacher={profile}
        isOpen={isVerificationModalOpen}
        onClose={() => setIsVerificationModalOpen(false)}
      />

      {/* Teacher Self-Service Verification Application Modal (for Profile Owner) */}
      {profile && (
        <TeacherVerificationApplyModal
          teacher={profile}
          isOpen={isApplyVerificationOpen}
          onClose={() => setIsApplyVerificationOpen(false)}
          onApplied={(updated) => {
            setProfile(updated);
            if (onProfileUpdate) onProfileUpdate(updated);
            showToast('تم تقديم طلب التوثيق بنجاح! سيتم مراجعته وتفعيله رسمياً.', 'success');
          }}
        />
      )}

      {/* Student Tutoring Session Booking Modal */}
      {profile && (
        <TeacherBookingModal
          teacher={profile}
          preselectedOffering={selectedOfferingForBooking}
          isOpen={isBookingModalOpen}
          onClose={() => {
            setIsBookingModalOpen(false);
            setSelectedOfferingForBooking(null);
          }}
          onBookingSuccess={(order) => {
            showToast(`تم إرسال طلب الحجز بنجاح! كود الحجز: ${order.order_code} 🇾🇪`, 'success');
          }}
        />
      )}

      {/* Teacher Tutoring Store & Bookings Management Modal */}
      {profile && (
        <TeacherBookingsManagerModal
          teacher={profile}
          isOpen={isStoreManagerOpen}
          onClose={() => setIsStoreManagerOpen(false)}
        />
      )}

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
                : toast.type === 'warning'
                  ? 'bg-amber-950/90 text-amber-200 border-amber-500/40'
                  : toast.type === 'info'
                    ? 'bg-slate-900/90 text-cyan-200 border-cyan-500/40'
                    : 'bg-slate-900/90 text-emerald-300 border-emerald-500/40'
            }`}
          >
            {toast.type === 'error' ? (
              <X className="w-4 h-4 text-rose-400" />
            ) : toast.type === 'warning' ? (
              <AlertCircle className="w-4 h-4 text-amber-400" />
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
