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
  ChevronLeft
} from 'lucide-react';
import { motion } from 'motion/react';
import { TeacherProfile, TeacherQuiz, TeacherSession, TeacherReview, teacherService } from '../../services/teacherService';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { TeacherAssignedCoursesTable } from './TeacherAssignedCoursesTable';
import { StageTier, getGradesForStage, STAGE_TIERS } from '../../utils/curriculumTaxonomy';

interface PublicTeacherProfileProps {
  initialProfile?: TeacherProfile;
  initialQuizzes?: TeacherQuiz[];
  initialSessions?: TeacherSession[];
  isPreviewMode?: boolean;
  onProfileUpdate?: (updated: TeacherProfile) => void;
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

  // Review Form
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [activeTab, setActiveTab] = useState<'courses' | 'quizzes' | 'sessions' | 'reviews' | 'about'>('courses');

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
        setSaveSuccessMsg(`تم حفظ وتعيين المرحلة (${STAGE_TIERS[newStage].title}) في إعدادات ملفك بنجاح!`);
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
        setSaveSuccessMsg(`تم تحديث مادة التخصص إلى (${newSpec.trim()}) بنجاح!`);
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
      alert(`أنت الآن تتابع الأستاذ ${profile.full_name}! ستصلك تنبيهات عند نشر اختبارات أو بدء حصص مباشرة.`);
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
    alert('شكراً لك! تم إضافة تقييمك بنجاح.');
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
                  {profile.school_name || 'مدارس الرواد'}
                </span>
                <span className="flex items-center gap-1 text-amber-400 font-bold">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {profile.rating || 4.9} ({reviews.length} تقييم)
                </span>
                <span className="flex items-center gap-1 text-slate-300">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  {profile.followers_count || 38} طالب يتابع المعلم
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

      {/* Teaching Stage & Subject Settings Card (Teacher Dashboard Mode) */}
      {isPreviewMode && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">⚙️</span>
                <h3 className="text-base font-black text-white">
                  إعدادات المرحلة التعليمية ومواد التدريس (حفظ تلقائي للملف)
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                حدد المرحلة التعليمية وتخصصك المعتمد. يتم حفظ هذه الحالة في ملفك الشخصي وتُطبق تلقائياً لترشيح مقرراتك في تبويب &quot;مقرراتي المسندة&quot;.
              </p>
            </div>

            {saveSuccessMsg && (
              <div className="px-3.5 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl text-xs font-bold animate-pulse flex items-center gap-1.5 shrink-0">
                <Check className="w-3.5 h-3.5" />
                <span>{saveSuccessMsg}</span>
              </div>
            )}
          </div>

          {/* Stage Tier Selector */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <span className="text-xs font-bold text-slate-300 block">المرحلة الدراسية المسندة:</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['secondary', 'middle', 'primary', 'all'] as StageTier[]).map(stageKey => {
                const info = STAGE_TIERS[stageKey];
                const isSelected = (profile.stage_tier || 'secondary') === stageKey;
                return (
                  <button
                    key={stageKey}
                    type="button"
                    onClick={() => handleStageTierChange(stageKey)}
                    className={`p-3 rounded-2xl text-right transition-all cursor-pointer border flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-blue-600/15 border-blue-500 text-white shadow-md shadow-blue-500/10 ring-1 ring-blue-500/30'
                        : 'bg-slate-800/80 border-slate-700/80 text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xl">{info.icon}</span>
                      {isSelected && (
                        <span className="text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded-full font-black">
                          المرحلة النشطة
                        </span>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-white">{info.title}</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">{info.scopeLabel}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Specialization Tags */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <span className="text-xs font-bold text-slate-300 block">تخصص المادة (انقر للاختيار أو التبديل السريع):</span>
            <div className="flex items-center gap-2 flex-wrap">
              {[
                'الفيزياء والرياضيات',
                'الفيزياء',
                'الرياضيات',
                'الكيمياء',
                'الأحياء والعلوم',
                'اللغة العربية',
                'اللغة الإنجليزية',
                'القرآن الكريم والتربية الإسلامية',
                'الاجتماعيات والتاريخ',
                'الحاسوب وتكنولوجيا المعلومات'
              ].map(spec => {
                const isCurrent = profile.specialization === spec;
                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => handleSpecializationChange(spec)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      isCurrent
                        ? 'bg-blue-600 text-white border-blue-500 shadow-sm shadow-blue-600/20'
                        : 'bg-slate-800/80 text-slate-400 border-slate-700/60 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {spec}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 text-xs font-bold overflow-x-auto">
        <button
          onClick={() => setActiveTab('courses')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            activeTab === 'courses'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>المقررات والمناهج المسندة</span>
        </button>

        <button
          onClick={() => setActiveTab('quizzes')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            activeTab === 'quizzes'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          الاختبارات الوزارية والتفاعلية ({quizzes.length})
        </button>

        <button
          onClick={() => setActiveTab('sessions')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            activeTab === 'sessions'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          الحصص التفاعلية المباشرة ({sessions.length})
        </button>

        <button
          onClick={() => setActiveTab('reviews')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            activeTab === 'reviews'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          تقييمات وآراء الطلاب ({reviews.length})
        </button>

        <button
          onClick={() => setActiveTab('about')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            activeTab === 'about'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          عن المعلم والمنهج
        </button>
      </div>

      {/* TAB CONTENT */}
      {activeTab === 'courses' && (
        <TeacherAssignedCoursesTable
          profile={profile}
          isEditable={isPreviewMode}
          onStageTierChange={handleStageTierChange}
          onSelectCourseForPlan={(course) => navigate(`/teacher-dashboard?tab=lesson-planner&courseSlug=${course.subject_code}`)}
          onSelectCourseForQuiz={(course) => navigate(`/teacher-dashboard?tab=quiz-studio&courseSlug=${course.subject_code}`)}
          onSelectCourseForSession={(course) => navigate(`/teacher-dashboard?tab=classes&courseSlug=${course.subject_code}`)}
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
                    href={`/demo?quizId=${quiz.id}`}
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
                className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
              />

              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {submittingReview ? 'جاري الإرسال...' : 'نشر التقييم'}
              </button>
            </form>
          </div>

          {/* Reviews list */}
          <div className="space-y-3">
            {reviews.map(rev => (
              <div key={rev.id} className="bg-slate-900 border border-slate-800/80 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-xs">{rev.student_name}</span>
                    <div className="flex text-amber-400">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3 h-3 fill-current" />
                      ))}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {new Date(rev.created_at).toLocaleDateString('ar-YE')}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{rev.review_text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'about' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-4 text-xs text-slate-300 leading-relaxed">
          <h3 className="text-sm font-bold text-white">النبذة والخبرات الأكاديمية</h3>
          <p>{profile.bio || 'معلم متخصص في المنهاج اليمني للتعليم العام والثانوي، مع التركيز على تبسيط المفاهيم عبر المحاكاة الرقمية وإعداد نماذج الاختبارات الوزارية المؤتمتة الحديثة.'}</p>
          
          <div className="pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="font-bold text-white block mb-1">الصفوف التي يدرسها المعلم:</span>
              <div className="flex gap-2">
                {(profile.grades_taught || ['10', '11', '12']).map(g => (
                  <span key={g} className="px-2.5 py-1 bg-slate-800 rounded-lg text-slate-300 text-xs font-bold">
                    الصف {g}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <span className="font-bold text-white block mb-1">المدرسة والمركز التعليمي:</span>
              <span className="text-slate-300">{profile.school_name || 'مدارس الرواد النموذجية'} ({profile.governorate})</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
