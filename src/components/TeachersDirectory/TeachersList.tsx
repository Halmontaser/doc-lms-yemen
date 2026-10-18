import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { 
  Search, 
  BookOpen, 
  Filter, 
  Star, 
  MessageSquare, 
  School, 
  MapPin, 
  RotateCcw, 
  CheckCircle2, 
  ExternalLink, 
  ShieldCheck, 
  ChevronDown, 
  X, 
  Loader2, 
  Users, 
  Check, 
  Plus, 
  Sparkles, 
  Award,
  Video
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { Button, Badge, Modal } from '../ui';
import { teacherService, TeacherProfile } from '../../services/teacherService';
import { VerifiedTeacherBadge } from './VerifiedTeacherBadge';
import { TeacherVerificationModal } from './TeacherVerificationModal';

interface SubjectMeta {
  id: string;
  label: string;
}

const KNOWN_SUBJECTS: SubjectMeta[] = [
  { id: 'رياضيات', label: 'الرياضيات والجبر' },
  { id: 'فيزياء', label: 'الفيزياء والمعمل الافتراضي' },
  { id: 'كيمياء', label: 'الكيمياء العامة' },
  { id: 'أحياء', label: 'الأحياء والعلوم' },
  { id: 'عربي', label: 'اللغة العربية والنحو' },
  { id: 'إنجليزي', label: 'اللغة الإنجليزية' },
  { id: 'إسلامية', label: 'القرآن الكريم والإسلامية' },
];

export const TeachersList: React.FC = () => {
  const { user, profile: userProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // URL Query Sync
  const initialSubject = searchParams.get('subject') || 'all';
  const initialArea = searchParams.get('area') || 'all';
  const initialSearch = searchParams.get('q') || '';
  const initialVerified = searchParams.get('verified') === '1';

  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Tab State (All vs Following)
  const [activeTab, setActiveTab] = useState<'all' | 'following'>('all');
  const [followedTeacherIds, setFollowedTeacherIds] = useState<string[]>([]);
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
  const [followLoadingMap, setFollowLoadingMap] = useState<Record<string, boolean>>({});
  const [isGuestModalOpen, setIsGuestModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Filter States
  const [selectedSubject, setSelectedSubject] = useState<string>(initialSubject);
  const [selectedArea, setSelectedArea] = useState<string>(initialArea);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(initialVerified);
  const [selectedTeacherForVerification, setSelectedTeacherForVerification] = useState<TeacherProfile | null>(null);

  // Load Teachers & Followed IDs on Mount
  useEffect(() => {
    let isMounted = true;
    const initData = async () => {
      try {
        const teachersData = await teacherService.getPublicTeachersList();

        if (isMounted) {
          setTeachers(teachersData);

          if (user?.id) {
            const followedIds = await teacherService.getFollowedTeacherIds(user.id);
            if (isMounted) {
              setFollowedTeacherIds(followedIds);
              const map: Record<string, boolean> = {};
              followedIds.forEach(id => { map[id] = true; });
              setFollowingMap(map);
            }
          }
        }
      } catch (err) {
        console.warn('TeachersList init note:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initData();
    return () => { isMounted = false; };
  }, [user?.id]);

  // Debounced URL search parameters sync
  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (selectedSubject !== 'all') params.set('subject', selectedSubject);
      if (selectedArea !== 'all') params.set('area', selectedArea);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (verifiedOnly) params.set('verified', '1');
      setSearchParams(params, { replace: true });
    }, 300);

    return () => clearTimeout(timer);
  }, [selectedSubject, selectedArea, searchQuery, verifiedOnly, setSearchParams]);

  // Dynamic Subjects with live teacher counts
  const dynamicSubjects = useMemo(() => {
    const list = KNOWN_SUBJECTS.map(sub => {
      const count = teachers.filter(t => (t.specialization || '').toLowerCase().includes(sub.id.toLowerCase())).length;
      return { ...sub, count };
    });
    return [{ id: 'all', label: 'جميع المواد', count: teachers.length }, ...list];
  }, [teachers]);

  // Dynamic Areas (Governorates) with live teacher counts
  const dynamicAreas = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of teachers) {
      const gov = (t.governorate || '').trim();
      if (gov) {
        counts.set(gov, (counts.get(gov) || 0) + 1);
      }
    }

    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ id: name, label: name, count }));

    return [{ id: 'all', label: 'جميع المحافظات', count: teachers.length }, ...sorted];
  }, [teachers]);

  // Follow/unfollow toggle handler
  const handleToggleFollow = async (teacher: TeacherProfile) => {
    if (!user || (userProfile as any)?.role === 'guest') {
      setIsGuestModalOpen(true);
      return;
    }

    if (user.id === teacher.id || user.id === teacher.user_id) {
      showToast('هذا حسابك الشخصي كمعلم.');
      return;
    }

    const currentStatus = !!followingMap[teacher.id];
    setFollowLoadingMap(prev => ({ ...prev, [teacher.id]: true }));

    try {
      if (currentStatus) {
        const res = await teacherService.unfollowTeacher(teacher.id, user.id);
        setFollowingMap(prev => ({ ...prev, [teacher.id]: false }));
        setFollowedTeacherIds(prev => prev.filter(id => id !== teacher.id));
        setTeachers(prev => prev.map(t => t.id === teacher.id ? { ...t, followers_count: res.followersCount } : t));
        showToast(`تم إلغاء متابعة الأستاذ ${teacher.full_name}.`);
      } else {
        const res = await teacherService.followTeacher(teacher.id, user.id);
        setFollowingMap(prev => ({ ...prev, [teacher.id]: true }));
        setFollowedTeacherIds(prev => [...prev, teacher.id]);
        setTeachers(prev => prev.map(t => t.id === teacher.id ? { ...t, followers_count: res.followersCount } : t));
        showToast(`أنت الآن تتابع الأستاذ ${teacher.full_name} بنجاح!`);
      }
    } catch (err) {
      console.warn('Follow toggle error:', err);
      showToast('تعذر تحديث حالة المتابعة، يرجى إعادة المحاولة.');
    } finally {
      setFollowLoadingMap(prev => ({ ...prev, [teacher.id]: false }));
    }
  };

  // Dynamic Filter Logic (is_public, Following tab, Subject, Area, Live Search)
  const filteredTeachers = useMemo(() => {
    return teachers.filter(t => {
      // 0. Only show public teacher profiles (teachers who enabled public visibility)
      if (t.is_public === false) return false;

      // 0.1 Following tab filter
      if (activeTab === 'following' && !followingMap[t.id]) return false;

      // 0.2 Verified-only filter
      if (verifiedOnly && !t.is_verified) return false;

      // 1. Dynamic Subject filter
      if (selectedSubject !== 'all') {
        const s = selectedSubject.toLowerCase();
        const spec = (t.specialization || '').toLowerCase();
        if (!spec.includes(s)) return false;
      }

      // 2. Dynamic Area (Governorate) filter
      if (selectedArea !== 'all') {
        const gov = (t.governorate || '').trim().toLowerCase();
        if (gov !== selectedArea.toLowerCase()) return false;
      }

      // 3. Search query (name, specialization, school, governorate, bio)
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const name = (t.full_name || '').toLowerCase();
        const spec = (t.specialization || '').toLowerCase();
        const school = (t.school_name || '').toLowerCase();
        const gov = (t.governorate || '').toLowerCase();
        const bio = (t.bio || '').toLowerCase();
        if (!name.includes(q) && !spec.includes(q) && !school.includes(q) && !gov.includes(q) && !bio.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [teachers, activeTab, followingMap, selectedSubject, selectedArea, searchQuery, verifiedOnly]);

  // Reset all active filters
  const handleResetFilters = useCallback(() => {
    setSelectedSubject('all');
    setSelectedArea('all');
    setSearchQuery('');
    setVerifiedOnly(false);
  }, []);

  const hasActiveFilters = selectedSubject !== 'all' || selectedArea !== 'all' || searchQuery.trim() !== '' || verifiedOnly;

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-3 sm:px-6 py-4 md:py-6" dir="rtl">
      {/* ── 1. Hero Header & Mission Banner ─────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-sky-950/60 to-slate-900 border border-sky-500/20 p-5 sm:p-8 shadow-xl">
        <div className="absolute top-0 left-0 w-80 h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none translate-x-1/2 translate-y-1/2" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 text-right">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <span>كادر تربوي معتمد وفق معايير وزارة التربية والتعليم 🇾🇪</span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight">
              دليل المعلمين المتميزين
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed font-medium">
              تصفح نخبة المعلمين المعتمدين في الجمهورية اليمنية، وتابع ملفاتهم للوصول السريع إلى بنوك الاختبارات الوزارية المؤتمتة والحصص التفاعلية.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-2.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 text-center">
              <div className="text-lg font-black text-emerald-400">{filteredTeachers.length}</div>
              <div className="text-[10px] font-bold text-slate-400">معلماً معتمداً</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 1.1 Navigation Tabs (All vs Following) ────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'all'
              ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30'
              : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>جميع المعلمين</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/30 text-white font-mono">
            {teachers.filter(t => t.is_public !== false).length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!user || (userProfile as any)?.role === 'guest') {
              setIsGuestModalOpen(true);
              return;
            }
            setActiveTab('following');
          }}
          className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'following'
              ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30'
              : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>المعلمون الذين أتابعهم</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
            {followedTeacherIds.length}
          </span>
        </button>
      </div>

      {/* ── 2. Dynamic Filter Studio ────────────────────────────────────────── */}
      <section className="glass-surface p-4 sm:p-6 rounded-3xl border border-white/10 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-3 border-b border-white/5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Filter className="w-4 h-4 text-sky-400" />
            <span>تصفية المعلمين حسب التخصص والمحافظة:</span>
          </div>

          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold transition-all active:scale-95 cursor-pointer self-start sm:self-auto min-h-[36px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة ضبط التصفية</span>
            </button>
          )}
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* A. Live Search */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-sky-400" />
              <span>بحث سريع:</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="اسم الأستاذ، المدرسة، أو المحافظة..."
                className="w-full min-h-[44px] px-3.5 pr-3 pl-8 rounded-2xl bg-slate-900 border border-slate-700/80 text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500/50 placeholder:text-slate-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* B. Subject Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span>المادة الدراسية:</span>
            </label>
            <div className="relative">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full min-h-[44px] px-3.5 pr-3 pl-8 rounded-2xl bg-slate-900 border border-slate-700/80 text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500/50 appearance-none cursor-pointer"
              >
                {dynamicSubjects.map(sub => (
                  <option key={sub.id} value={sub.id}>
                    {sub.label} {sub.count !== undefined ? `(${sub.count})` : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* C. Area / Governorate Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              <span>المحافظة:</span>
            </label>
            <div className="relative">
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                className="w-full min-h-[44px] px-3.5 pr-3 pl-8 rounded-2xl bg-slate-900 border border-slate-700/80 text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500/50 appearance-none cursor-pointer"
              >
                {dynamicAreas.map(area => (
                  <option key={area.id} value={area.id}>
                    {area.label} {area.count !== undefined ? `(${area.count})` : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Subject Categories Quick Pills & Verified Quick Toggle */}
        <div className="pt-2 border-t border-white/5 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {/* Verified Quick-Toggle Pill */}
          <button
            type="button"
            onClick={() => setVerifiedOnly(prev => !prev)}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              verifiedOnly
                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50 shadow-sm shadow-emerald-500/20 ring-1 ring-emerald-500/40'
                : 'bg-slate-900/60 text-slate-300 hover:text-white border border-white/10'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${verifiedOnly ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
            <span>معتمدون فقط 🇾🇪</span>
            <span className="mr-1 text-[10px] opacity-75">
              ({teachers.filter(t => t.is_public !== false && t.is_verified).length})
            </span>
          </button>

          {dynamicSubjects.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedSubject(cat.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedSubject === cat.id
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'bg-slate-900/50 text-slate-400 hover:text-slate-200 border border-white/5'
              }`}
            >
              {cat.label}
              {cat.count !== undefined && (
                <span className="mr-1.5 text-[10px] opacity-75">({cat.count})</span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* ── 3. Teacher Results Grid ─────────────────────────────────────────── */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
          <p className="text-sm font-bold text-slate-400">جاري تحميل قائمة المعلمين المعتمدين...</p>
        </div>
      ) : filteredTeachers.length === 0 ? (
        <div className="py-16 text-center glass-surface rounded-3xl p-8 border border-white/10 space-y-3">
          <Users className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">
            {activeTab === 'following' ? 'لم تقم بمتابعة أي معلم بعد' : 'لا يوجد معلمون مطابقون للشروط المحددة'}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            {activeTab === 'following'
              ? 'تصفح قائمة جميع المعلمين وتابع معلمي موادك لتلقي تحديثات دروسهم واختباراتهم أولاً بأول.'
              : 'جرب اختيار مادة دراسية أخرى، أو محافظة أخرى، أو مسح نص البحث للعثور على المعلمين المطلوبين.'}
          </p>
          {activeTab === 'following' ? (
            <Button variant="primary" size="md" onClick={() => setActiveTab('all')} className="min-h-[44px]">
              استعراض جميع المعلمين
            </Button>
          ) : (
            <Button variant="secondary" size="md" onClick={handleResetFilters} className="min-h-[44px]">
              إعادة ضبط الفلاتر
            </Button>
          )}
        </div>
      ) : (
        <motion.div
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
        >
          {filteredTeachers.map(teacher => (
            <TeacherCard 
              key={teacher.id} 
              teacher={teacher} 
              selectedSubject={selectedSubject}
              isFollowing={!!followingMap[teacher.id]}
              isFollowLoading={!!followLoadingMap[teacher.id]}
              onToggleFollow={handleToggleFollow}
              onOpenVerificationModal={(t) => setSelectedTeacherForVerification(t)}
            />
          ))}
        </motion.div>
      )}

      {/* Teacher Verification Accreditation Credential Modal */}
      <TeacherVerificationModal
        teacher={selectedTeacherForVerification}
        isOpen={Boolean(selectedTeacherForVerification)}
        onClose={() => setSelectedTeacherForVerification(null)}
      />

      {/* Guest Authentication Modal */}
      <Modal
        isOpen={isGuestModalOpen}
        onClose={() => setIsGuestModalOpen(false)}
        title="متابعة المعلمين المتميزين"
        maxWidth="sm"
      >
        <div className="space-y-4 text-center py-2" dir="rtl">
          <div className="w-12 h-12 rounded-full bg-sky-500/10 text-sky-500 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              انضم إلى المنصة الوطنية للتعليم الذكي
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
              يتطلب متابعة المعلمين وتلقي تحديثاتهم وإشعارات بنوك الأسئلة تسجيل حساب طالب أو تسجيل الدخول.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2">
            <Button
              variant="primary"
              size="md"
              className="w-full font-bold min-h-[44px]"
              onClick={() => navigate('/auth?mode=register')}
            >
              إنشاء حساب جديد مجاناً
            </Button>
            <Button
              variant="outline"
              size="md"
              className="w-full font-bold min-h-[44px]"
              onClick={() => navigate('/auth?mode=login')}
            >
              تسجيل الدخول
            </Button>
          </div>
        </div>
      </Modal>

      {/* Toast Alert */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700/60 backdrop-blur-md flex items-center gap-2 text-xs font-bold"
          >
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ── Teacher Card Component ─────────────────────────────────────────────────────
const TeacherCard: React.FC<{ 
  teacher: TeacherProfile; 
  selectedSubject?: string;
  isFollowing: boolean;
  isFollowLoading: boolean;
  onToggleFollow: (teacher: TeacherProfile) => void;
  onOpenVerificationModal: (teacher: TeacherProfile) => void;
}> = ({ teacher, selectedSubject, isFollowing, isFollowLoading, onToggleFollow, onOpenVerificationModal }) => {
  const navigate = useNavigate();

  // Create clean initials if no avatar
  const initials = useMemo(() => {
    const parts = (teacher.full_name || 'أستاذ').split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`;
    return parts[0]?.[0] || 'أ';
  }, [teacher.full_name]);

  // Clean WhatsApp greeting with strict Yemeni E.164 phone validation
  const whatsappUrl = useMemo(() => {
    const rawDigits = (teacher.whatsapp_number || '').replace(/[^\d]/g, '');
    if (!rawDigits) return null;
    let phone = rawDigits;
    if (phone.startsWith('00967')) phone = phone.slice(2);
    else if (phone.startsWith('0')) phone = `967${phone.slice(1)}`;
    else if (!phone.startsWith('967')) phone = `967${phone}`;

    // Valid Yemeni mobile: 967 + 9 digits starting with 7 or 1 (total 12 digits)
    if (!/^967[71]\d{7,8}$/.test(phone)) return null;

    const text = encodeURIComponent(
      `السلام عليكم أستاذ ${teacher.full_name || ''}، أنا طالب عبر منصة المدرسة الرقمية الذكية (LMS Yemen) وأود الاستفسار حول مقررك والأنشطة التعليمية.`
    );
    return `https://wa.me/${phone}?text=${text}`;
  }, [teacher.whatsapp_number, teacher.full_name]);

  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }}
      className="bg-slate-900/80 hover:bg-slate-900 border border-white/10 hover:border-sky-500/30 rounded-3xl p-5 sm:p-6 transition-all duration-200 flex flex-col justify-between shadow-md hover:shadow-xl group"
    >
      <div className="space-y-4">
        {/* Top: Avatar, Name & Verified Badge */}
        <div className="flex items-start gap-3.5">
          <div className="relative shrink-0">
            {teacher.avatar_url ? (
              <img
                src={teacher.avatar_url}
                alt={teacher.full_name}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-sky-400/30 shadow-md"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-600 via-indigo-600 to-purple-600 text-white font-black text-lg flex items-center justify-center border border-white/15 shadow-md">
                {initials}
              </div>
            )}
            {teacher.is_verified && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onOpenVerificationModal(teacher);
                }}
                className="absolute -bottom-1 -left-1 rounded-full cursor-pointer focus:outline-none transition-transform hover:scale-110 active:scale-95"
                title="معلم معتمد رسمياً - انقر لعرض شهادة التوثيق والاعتماد الوزاري"
              >
                <VerifiedTeacherBadge
                  teacher={teacher}
                  size="xs"
                  interactive={false}
                />
              </button>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                <Link to={`/teacher/${teacher.slug || teacher.id}`}>
                  <h3 className="font-black text-sm sm:text-base text-white truncate group-hover:text-sky-300 transition-colors">
                    {teacher.full_name}
                  </h3>
                </Link>
                {teacher.is_verified && (
                  <VerifiedTeacherBadge
                    teacher={teacher}
                    size="sm"
                    interactive
                    onClick={() => onOpenVerificationModal(teacher)}
                  />
                )}
              </div>
              <div className="flex items-center gap-1 text-amber-400 text-xs font-black shrink-0">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span>{teacher.rating || 4.9}</span>
                <span className="text-[10px] text-slate-400 font-normal">({teacher.reviews_count || 18})</span>
              </div>
            </div>

            <p className="text-xs font-bold text-sky-400 truncate">
              {teacher.specialization}
            </p>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 truncate">
              <span className="flex items-center gap-1 truncate">
                <School className="w-3 h-3 text-slate-500 shrink-0" />
                <span className="truncate">{teacher.school_name || 'مدرسة معتمدة'}</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 shrink-0">
                <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                <span>{teacher.governorate || 'اليمن'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Bio */}
        {teacher.bio && (
          <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed font-normal bg-slate-950/40 p-2.5 rounded-xl border border-white/5">
            {teacher.bio}
          </p>
        )}

        {/* Metric Badges Grid */}
        <div className="grid grid-cols-3 gap-1.5 py-2 px-3 bg-slate-950/40 rounded-xl border border-white/5 text-center">
          <div>
            <span className="text-[10px] text-slate-400 block font-medium">المتابعون</span>
            <span className="text-xs font-black text-white flex items-center justify-center gap-0.5 mt-0.5">
              <Users className="w-3 h-3 text-emerald-400" />
              {teacher.followers_count || 0}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-medium">الاختبارات</span>
            <span className="text-xs font-black text-white flex items-center justify-center gap-0.5 mt-0.5">
              <BookOpen className="w-3 h-3 text-sky-400" />
              {teacher.quizzes_count || 0}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-medium">الحصص</span>
            <span className="text-xs font-black text-white flex items-center justify-center gap-0.5 mt-0.5">
              <Video className="w-3 h-3 text-amber-400" />
              {teacher.sessions_count || 0}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Action Hub with Follow button, Profile button, WhatsApp */}
      <div className="pt-4 mt-4 border-t border-white/5 flex items-center gap-2">
        {/* Follow/Unfollow Button */}
        <Button
          variant={isFollowing ? 'secondary' : 'primary'}
          size="sm"
          isLoading={isFollowLoading}
          onClick={() => onToggleFollow(teacher)}
          className="flex-1 font-bold min-h-[44px]"
        >
          {isFollowing ? (
            <>
              <Check className="w-3.5 h-3.5 ml-1 text-emerald-400" />
              <span>✓ تتابع</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 ml-1" />
              <span>+ متابعة</span>
            </>
          )}
        </Button>

        {/* View Profile */}
        <button
          type="button"
          onClick={() => {
            const url = selectedSubject && selectedSubject !== 'all'
              ? `/t/${teacher.slug || teacher.id}?subject=${encodeURIComponent(selectedSubject)}`
              : `/t/${teacher.slug || teacher.id}`;
            navigate(url);
          }}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 border border-white/10 cursor-pointer shrink-0"
        >
          <span>الملف</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
        </button>

        {/* WhatsApp Contact */}
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 shrink-0"
            title="تواصل مباشر عبر واتساب"
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">واتساب</span>
          </a>
        )}
      </div>
    </motion.div>
  );
};

export default TeachersList;
