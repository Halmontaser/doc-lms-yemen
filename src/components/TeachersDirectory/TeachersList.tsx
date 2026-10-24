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
  Video,
  UserPlus,
  UserCheck,
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth, GUEST_USER_ID } from '../../context/AuthContext';
import { Button, Badge, Modal, WhatsAppIcon } from '../ui';
import { teacherService, TeacherProfile } from '../../services/teacherService';
import { VerifiedTeacherBadge } from './VerifiedTeacherBadge';
import { TeacherVerificationModal } from './TeacherVerificationModal';
import { TeacherBookingModal } from './TeacherBookingModal';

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
  const { user, profile: userProfile, isGuest } = useAuth();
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
  const [bookingTeacher, setBookingTeacher] = useState<TeacherProfile | null>(null);

  // Load Teachers & Followed IDs on Mount
  useEffect(() => {
    let isMounted = true;
    const initData = async () => {
      try {
        const teachersData = await teacherService.getPublicTeachersList();

        if (isMounted) {
          setTeachers(teachersData);

          if (user?.id && !isGuest && user.id !== GUEST_USER_ID) {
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
  }, [user?.id, isGuest]);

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
    if (!user || isGuest || user.id === GUEST_USER_ID || (userProfile as any)?.role === 'guest') {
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
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 border border-sky-500/20 p-5 sm:p-8">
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
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 pb-3 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'all'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30 font-black'
                : 'bg-white dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/5'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>جميع المعلمين</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-black/30 text-slate-700 dark:text-white font-mono font-bold">
              {teachers.filter(t => t.is_public !== false).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!user || isGuest || user?.id === GUEST_USER_ID || (userProfile as any)?.role === 'guest') {
                setIsGuestModalOpen(true);
                return;
              }
              setActiveTab('following');
            }}
            className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'following'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30 font-black'
                : 'bg-white dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/5'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
            <span>المعلمون الذين أتابعهم</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-mono font-bold">
              {followedTeacherIds.length}
            </span>
          </button>
        </div>

        {/* My Bookings Shortcut Button */}
        <button
          type="button"
          onClick={() => {
            if (!user || isGuest || user?.id === GUEST_USER_ID || (userProfile as any)?.role === 'guest') {
              setIsGuestModalOpen(true);
              return;
            }
            navigate('/my-bookings');
          }}
          className="min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 border border-amber-500/30 shrink-0"
        >
          <Calendar className="w-4 h-4 text-amber-500" />
          <span>حجوزاتي ومواعيدي الدراسية 📅</span>
        </button>
      </div>

      {/* ── 2. Dynamic Filter Studio ────────────────────────────────────────── */}
      <section className="bg-white/80 dark:bg-slate-900/70 backdrop-blur-xl p-4 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60 dark:border-white/5">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
            <Filter className="w-4 h-4 text-sky-500 dark:text-sky-400" />
            <span>تصفية المعلمين حسب التخصص والمحافظة:</span>
          </div>

          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold transition-all active:scale-95 cursor-pointer self-start sm:self-auto min-h-[36px]"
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
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
              <span>بحث سريع:</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="اسم الأستاذ، المدرسة، أو المحافظة..."
                className="w-full min-h-[44px] px-3.5 pr-3 pl-8 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500/50 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* B. Subject Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              <span>المادة الدراسية:</span>
            </label>
            <div className="relative">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full min-h-[44px] px-3.5 pr-3 pl-8 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500/50 appearance-none cursor-pointer transition-colors"
              >
                {dynamicSubjects.map(sub => (
                  <option key={sub.id} value={sub.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {sub.label} {sub.count !== undefined ? `(${sub.count})` : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* C. Area / Governorate Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span>المحافظة:</span>
            </label>
            <div className="relative">
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                className="w-full min-h-[44px] px-3.5 pr-3 pl-8 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500/50 appearance-none cursor-pointer transition-colors"
              >
                {dynamicAreas.map(area => (
                  <option key={area.id} value={area.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {area.label} {area.count !== undefined ? `(${area.count})` : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Subject Categories Quick Pills & Verified Quick Toggle */}
        <div className="pt-2 border-t border-slate-200/60 dark:border-white/5 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {/* Verified Quick-Toggle Pill */}
          <button
            type="button"
            onClick={() => setVerifiedOnly(prev => !prev)}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              verifiedOnly
                ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/40 shadow-sm ring-1 ring-emerald-500/30'
                : 'bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${verifiedOnly ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
            <span>معتمدون فقط 🇾🇪</span>
            <span className="mr-1 text-[10px] opacity-80">
              ({teachers.filter(t => t.is_public !== false && t.is_verified).length})
            </span>
          </button>

          {dynamicSubjects.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedSubject(cat.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedSubject === cat.id
                  ? 'bg-sky-500/20 text-sky-800 dark:text-sky-300 border border-sky-500/40 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-200 dark:border-white/5'
              }`}
            >
              {cat.label}
              {cat.count !== undefined && (
                <span className="mr-1.5 text-[10px] opacity-80">({cat.count})</span>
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
        <div className="py-16 text-center bg-white/80 dark:bg-slate-900/80 rounded-3xl p-8 border border-slate-200/80 dark:border-white/10 space-y-3 shadow-sm">
          <Users className="w-12 h-12 text-slate-400 dark:text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {activeTab === 'following' ? 'لم تقم بمتابعة أي معلم بعد' : 'لا يوجد معلمون مطابقون للشروط المحددة'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed font-medium">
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
              currentUserId={user?.id}
              onToggleFollow={handleToggleFollow}
              onOpenVerificationModal={(t) => setSelectedTeacherForVerification(t)}
              onOpenBooking={(t) => {
                if ((userProfile as any)?.role === 'teacher') {
                  showToast('حجز الحصص والدروس متاح للطلاب وأولياء الأمور فقط.');
                  return;
                }
                setBookingTeacher(t);
              }}
            />
          ))}
        </motion.div>
      )}

      {/* Teacher Tutoring Session Booking Modal */}
      {bookingTeacher && (
        <TeacherBookingModal
          teacher={bookingTeacher}
          isOpen={Boolean(bookingTeacher)}
          onClose={() => setBookingTeacher(null)}
          onOrderCreated={(order) => {
            showToast(`تم تسجيل طلب حجز الجلسة بنجاح (${order.order_code}) 🎉`);
          }}
        />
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
              onClick={() => {
                const currentPath = window.location.pathname + window.location.search;
                navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
              }}
            >
              إنشاء حساب جديد مجاناً 🚀
            </Button>
            <Button
              variant="outline"
              size="md"
              className="w-full font-bold min-h-[44px]"
              onClick={() => {
                const currentPath = window.location.pathname + window.location.search;
                navigate(`/auth?mode=login&redirect=${encodeURIComponent(currentPath)}`);
              }}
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
  currentUserId?: string | null;
  onToggleFollow: (teacher: TeacherProfile) => void;
  onOpenVerificationModal: (teacher: TeacherProfile) => void;
  onOpenBooking: (teacher: TeacherProfile) => void;
}> = ({ teacher, selectedSubject, isFollowing, isFollowLoading, currentUserId, onToggleFollow, onOpenVerificationModal, onOpenBooking }) => {
  const navigate = useNavigate();
  const isOwnCard = Boolean(currentUserId && (currentUserId === teacher.id || currentUserId === teacher.user_id));

  // Dynamic stage tier label
  const stageLabel = useMemo(() => {
    if (teacher.stage_tier === 'primary') return 'التعليم الأساسي (الابتدائي)';
    if (teacher.stage_tier === 'middle') return 'التعليم الأساسي (الإعدادي)';
    if ((teacher.stage_tier as string) === 'basic') return 'التعليم الأساسي';
    if (teacher.stage_tier === 'all') return 'كافة المراحل التعليمية';
    return 'المرحلة الثانوية';
  }, [teacher.stage_tier]);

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

  const teacherProfileUrl = `/t/${teacher.slug || teacher.id}${selectedSubject && selectedSubject !== 'all' ? `?subject=${encodeURIComponent(selectedSubject)}` : ''}`;

  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }}
      onClick={() => navigate(teacherProfileUrl, { state: { teacher } })}
      className="relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-gradient-to-r before:from-emerald-500 before:via-teal-400 before:to-sky-500 before:opacity-0 group-hover:before:opacity-100 before:transition-opacity bg-white dark:bg-slate-900/90 hover:bg-slate-50/90 dark:hover:bg-slate-850 border border-slate-200/90 dark:border-white/10 hover:border-emerald-500/50 dark:hover:border-emerald-500/40 rounded-3xl p-5 sm:p-6 transition-all duration-300 flex flex-col justify-between shadow-sm hover:shadow-xl hover:-translate-y-0.5 group cursor-pointer select-none"
    >
      <div className="space-y-4">
        {/* Top: Avatar, Name & Single High-Contrast Verified Badge */}
        <div className="flex items-start gap-3.5">
          <div className="relative shrink-0">
            {teacher.avatar_url ? (
              <img
                src={teacher.avatar_url}
                alt={teacher.full_name}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-emerald-500/30 dark:border-sky-400/30 shadow-md group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-sky-600 text-white font-black text-xl flex items-center justify-center border border-white/20 select-none group-hover:scale-105 transition-transform duration-300">
                {initials}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-sky-300 transition-colors">
                  {teacher.full_name}
                </h3>
                {teacher.is_verified && (
                  <VerifiedTeacherBadge
                    teacher={teacher}
                    size="sm"
                    interactive
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenVerificationModal(teacher);
                    }}
                  />
                )}
              </div>
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-black shrink-0">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{Number(teacher.rating || 5.0).toFixed(1)}</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({teacher.reviews_count || 0})</span>
              </div>
            </div>

            <p className="text-xs font-bold text-sky-600 dark:text-sky-400 truncate flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-sky-500 shrink-0" />
              <span>{teacher.specialization}</span>
            </p>

            {/* Stage Tier & Grades Badges */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                {stageLabel}
              </span>
              {teacher.grades_taught && teacher.grades_taught.length > 0 && (
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-200/60 dark:border-slate-700/60">
                  الصفوف: {teacher.grades_taught.join('، ')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 truncate pt-0.5">
              <span className="flex items-center gap-1 truncate">
                <School className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{teacher.school_name || 'مدرسة معتمدة'}</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 shrink-0">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{teacher.governorate || 'اليمن'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Bio */}
        {teacher.bio && (
          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed font-normal bg-slate-50/90 dark:bg-slate-950/40 p-2.5 rounded-xl border border-slate-200/80 dark:border-white/5">
            {teacher.bio}
          </p>
        )}

        {/* Metric Badges Grid */}
        <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-200/80 dark:border-white/5 text-center">
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold">المتابعون</span>
            <span className="text-xs font-black text-slate-900 dark:text-white flex items-center justify-center gap-1 mt-0.5">
              <Users className="w-3.5 h-3.5 text-emerald-500" />
              {teacher.followers_count || 0}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold">الاختبارات</span>
            <span className="text-xs font-black text-slate-900 dark:text-white flex items-center justify-center gap-1 mt-0.5">
              <BookOpen className="w-3.5 h-3.5 text-sky-500" />
              {teacher.quizzes_count || 0}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold">الحصص</span>
            <span className="text-xs font-black text-slate-900 dark:text-white flex items-center justify-center gap-1 mt-0.5">
              <Video className="w-3.5 h-3.5 text-amber-500" />
              {teacher.sessions_count || 0}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Action Hub with Follow button & WhatsApp Contact */}
      <div 
        className="pt-4 mt-4 border-t border-slate-100 dark:border-white/5 flex items-center gap-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Follow/Unfollow Button OR Own Profile Badge */}
        {isOwnCard ? (
          <div className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1.5 select-none cursor-default shadow-sm">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>حسابك كمعلم</span>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenBooking(teacher);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 shrink-0 cursor-pointer"
              title="حجز موعد جلسة تدريس واستذكار تفاعلية"
            >
              <Calendar className="w-3.5 h-3.5 text-amber-300" />
              <span>حجز حصة ⚡</span>
            </button>

            <Button
              variant={isFollowing ? 'secondary' : 'primary'}
              size="sm"
              isLoading={isFollowLoading}
              onClick={() => onToggleFollow(teacher)}
              className="flex-1 font-bold min-h-[44px]"
            >
              {isFollowing ? (
                <>
                  <UserCheck className="w-4 h-4 ml-1.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                  <span>✓ تتابع</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 ml-1.5 shrink-0" />
                  <span>متابعة</span>
                </>
              )}
            </Button>
          </>
        )}

        {/* WhatsApp Contact */}
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 shrink-0"
            title="تواصل مباشر عبر واتساب"
          >
            <WhatsAppIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>واتساب</span>
          </a>
        )}
      </div>
    </motion.div>
  );
};

export default TeachersList;
