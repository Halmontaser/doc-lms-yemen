import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Calendar, 
  Clock, 
  Users, 
  Video, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  ExternalLink, 
  Copy, 
  Check, 
  Phone, 
  MessageSquare, 
  Filter, 
  RefreshCw, 
  Sparkles, 
  ChevronLeft, 
  Trash2, 
  Coins, 
  CreditCard,
  GraduationCap,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth, GUEST_USER_ID } from '../../context/AuthContext';
import { 
  TeacherBookingOrder, 
  teacherService 
} from '../../services/teacherService';
import { Button, Modal, WhatsAppIcon } from '../ui';
import { playNotificationChime } from '../../hooks';
import { copyTextToClipboard } from '../../lib/clipboard';

export interface MyBookingsViewProps {
  isParentView?: boolean;
  linkedChildren?: Array<{ id: string; name: string }>;
  selectedChildId?: string;
  onSelectChild?: (childId: string) => void;
  onNavigateToTeachers?: () => void;
  showHeader?: boolean;
}

const EMPTY_LINKED_CHILDREN: Array<{ id: string; name: string }> = [];

export const MyBookingsView: React.FC<MyBookingsViewProps> = ({
  isParentView = false,
  linkedChildren = EMPTY_LINKED_CHILDREN,
  selectedChildId = 'all',
  onSelectChild,
  onNavigateToTeachers,
  showHeader = true
}) => {
  const { user, profile, isGuest } = useAuth();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<TeacherBookingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'confirmed' | 'pending' | 'completed' | 'cancelled'>('all');
  const [childFilter, setChildFilter] = useState<string>(selectedChildId);
  const [copiedLinkOrderId, setCopiedLinkOrderId] = useState<string | null>(null);

  // Cancellation Modal State
  const [cancellingOrder, setCancellingOrder] = useState<TeacherBookingOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const effectiveRole = isParentView || profile?.role === 'parent' ? 'parent' : 'student';
  const childIdsKey = useMemo(() => (linkedChildren || []).map(c => c.id).sort().join(','), [linkedChildren]);

  const loadOrders = useCallback(async (isSilent = false) => {
    if (!user?.id || isGuest || user.id === GUEST_USER_ID) {
      if (typeof localStorage !== 'undefined') {
        try {
          const raw = localStorage.getItem('lms_booking_orders') || localStorage.getItem('all_booking_orders');
          const localList = raw ? JSON.parse(raw) : [];
          setOrders(localList);
        } catch {
          setOrders([]);
        }
      } else {
        setOrders([]);
      }
      setLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (!isSilent) {
      setLoading(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      if (effectiveRole === 'parent' && childIdsKey) {
        const childIds = childIdsKey.split(',').filter(Boolean);
        const data = await teacherService.getParentChildrenBookingOrders(childIds);
        setOrders(data);
      } else {
        const data = await teacherService.getStudentBookingOrders(user.id);
        setOrders(data);
      }
    } catch (err) {
      console.warn('Error loading my bookings:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id, isGuest, effectiveRole, childIdsKey]);

  // Initial load or identity switch
  useEffect(() => {
    loadOrders(false);
  }, [user?.id, effectiveRole, childIdsKey]);

  // Dedicated realtime listener subscription (independent of loadOrders)
  useEffect(() => {
    const targetStudentId = user?.id || GUEST_USER_ID;

    const unsubscribe = teacherService.subscribeToBookingOrders({
      studentId: targetStudentId,
      onOrderCreated: (newOrder) => {
        setOrders(prev => {
          const exists = prev.some(o => o.id === newOrder.id || o.order_code === newOrder.order_code);
          if (exists) return prev;
          return [newOrder, ...prev];
        });
      },
      onOrderUpdated: (updatedOrder) => {
        setOrders(prev => prev.map(o => (o.id === updatedOrder.id || o.order_code === updatedOrder.order_code) ? updatedOrder : o));
        playNotificationChime();
        if (updatedOrder.status === 'confirmed') {
          showToast(`🎉 تم تأكيد موعد جلستك مع الأستاذ ${updatedOrder.teacher_name || ''}! يمكنك الآن دخول القاعة.`);
        } else if (updatedOrder.status === 'completed') {
          showToast(`🎓 اكتملت جلسة التدريس الخصوصي بنجاح مع الأستاذ ${updatedOrder.teacher_name || ''}.`);
        } else if (updatedOrder.status === 'declined') {
          showToast(`اعتذر الأستاذ ${updatedOrder.teacher_name || ''} عن الموعد. ${updatedOrder.teacher_notes ? `السبب: ${updatedOrder.teacher_notes}` : ''}`);
        } else {
          showToast(`تم تحديث موعد الجلسة: ${updatedOrder.order_code}`);
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [user?.id, showToast]);

  useEffect(() => {
    if (selectedChildId) {
      setChildFilter(selectedChildId);
    }
  }, [selectedChildId]);

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      // Parent child filter
      if (effectiveRole === 'parent' && childFilter !== 'all') {
        if (order.student_id !== childFilter) return false;
      }

      // Status filter
      if (filterTab === 'confirmed') return order.status === 'confirmed';
      if (filterTab === 'pending') return order.status === 'pending';
      if (filterTab === 'completed') return order.status === 'completed';
      if (filterTab === 'cancelled') return order.status === 'cancelled' || order.status === 'declined';
      return true;
    });
  }, [orders, effectiveRole, childFilter, filterTab]);

  // Counts
  const counts = useMemo(() => {
    return {
      all: orders.length,
      confirmed: orders.filter(o => o.status === 'confirmed').length,
      pending: orders.filter(o => o.status === 'pending').length,
      completed: orders.filter(o => o.status === 'completed').length,
      cancelled: orders.filter(o => o.status === 'cancelled' || o.status === 'declined').length
    };
  }, [orders]);

  const handleCopyMeetingLink = (order: TeacherBookingOrder) => {
    const rawLink = order.meeting_link || `/session/tutor-${order.order_code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    const fullLink = rawLink.startsWith('http') ? rawLink : `${window.location.origin}${rawLink}`;
    copyTextToClipboard(fullLink);
    setCopiedLinkOrderId(order.id);
    setTimeout(() => setCopiedLinkOrderId(null), 2500);
    showToast('تم نسخ رابط القاعة التفاعلية بنجاح ✓');
  };

  const handleWhatsAppTeacher = (order: TeacherBookingOrder) => {
    let rawDigits = (order.teacher_phone || '').replace(/[^\d]/g, '');
    if (rawDigits.startsWith('00967')) rawDigits = rawDigits.slice(2);
    else if (rawDigits.startsWith('0')) rawDigits = `967${rawDigits.slice(1)}`;
    else if (rawDigits && !rawDigits.startsWith('967')) rawDigits = `967${rawDigits}`;

    const phone = /^967[71]\d{7,8}$/.test(rawDigits) ? rawDigits : '';
    const meetingLink = order.meeting_link ? `${window.location.origin}${order.meeting_link}` : `${window.location.origin}/session/tutor-${order.order_code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    const text = encodeURIComponent(
      `السلام عليكم أستاذ ${order.teacher_name || ''}، بخصوص حجز الجلسة التفاعلية (${order.offering_title})\nرقم الحجز: ${order.order_code}\nالموعد: ${order.booking_date} الساعة ${order.booking_time}\nاسم الطالب: ${order.student_name}\nرابط القاعة: ${meetingLink}`
    );
    const waUrl = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(waUrl, '_blank');
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancellingOrder || !user?.id) return;
    setIsCancelling(true);
    try {
      await teacherService.cancelBookingOrder(cancellingOrder.id, user.id, cancelReason.trim());
      setOrders(prev => prev.map(o => o.id === cancellingOrder.id ? { ...o, status: 'cancelled', teacher_notes: cancelReason.trim() || 'تم الإلغاء بواسطة الطالب' } : o));
      showToast('تم إلغاء طلب الحجز بنجاح.');
      setCancellingOrder(null);
      setCancelReason('');
    } catch (err) {
      console.warn('Cancel order error:', err);
      showToast('تعذر إلغاء الحجز، يرجى إعادة المحاولة.');
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* ── 1. Top Header & Stats ── */}
      {showHeader && (
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 border border-sky-500/20 p-5 sm:p-7">
          <div className="absolute top-0 left-0 w-72 h-72 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold">
                <Calendar className="w-3.5 h-3.5 text-sky-400" />
                <span>{effectiveRole === 'parent' ? 'سجل حجوزات ومواعيد الأبناء' : 'مواعيدي وجلساتي الدراسية الخصوصية'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {effectiveRole === 'parent' ? 'متابعة مواعيد وحصص الأبناء التفاعلية' : 'جلسات المذاكرة والاستذكار مع نخبة المعلمين'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                تابع حالة مواعيدك المحجوزة، ادخل قاعة البث المباشر فور تأكيد الموعد، وتواصل مباشرة مع المعلمين المعتمدين.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto">
              <Button
                variant="primary"
                size="md"
                onClick={() => onNavigateToTeachers ? onNavigateToTeachers() : navigate('/teachers')}
                className="font-bold min-h-[44px] shadow-lg shadow-sky-600/25 w-full sm:w-auto"
              >
                <Sparkles className="w-4 h-4 ml-1.5 text-amber-300 fill-amber-300" />
                <span>حجز موعد جديد من دليل المعلمين</span>
              </Button>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-center">
              <span className="text-[11px] text-slate-400 font-bold block">إجمالي الحجوزات</span>
              <strong className="text-lg font-black text-white font-mono mt-0.5 block">{counts.all}</strong>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center">
              <span className="text-[11px] text-emerald-300 font-bold block">المؤكدة والقادمة ✓</span>
              <strong className="text-lg font-black text-emerald-400 font-mono mt-0.5 block">{counts.confirmed}</strong>
            </div>

            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center">
              <span className="text-[11px] text-amber-300 font-bold block">قيد مراجعة الأستاذ ⏳</span>
              <strong className="text-lg font-black text-amber-400 font-mono mt-0.5 block">{counts.pending}</strong>
            </div>

            <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-center">
              <span className="text-[11px] text-sky-300 font-bold block">الجلسات المكتملة 🎉</span>
              <strong className="text-lg font-black text-sky-400 font-mono mt-0.5 block">{counts.completed}</strong>
            </div>
          </div>
        </div>
      )}

      {/* ── 2. Parent Child Selector Carousel (If Parent View) ── */}
      {effectiveRole === 'parent' && linkedChildren.length > 1 && (
        <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 px-2 shrink-0">
            تصفية حسب الابن:
          </span>
          <button
            type="button"
            onClick={() => {
              setChildFilter('all');
              if (onSelectChild) onSelectChild('all');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              childFilter === 'all'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            جميع الأبناء ({orders.length})
          </button>
          {linkedChildren.map(c => {
            const count = orders.filter(o => o.student_id === c.id).length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setChildFilter(c.id);
                  if (onSelectChild) onSelectChild(c.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  childFilter === c.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <span>{c.name}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 text-white font-mono">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── 3. Status Filters Bar ── */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          {(
            [
              { key: 'all', label: 'جميع الحجوزات', count: counts.all },
              { key: 'confirmed', label: 'المؤكدة القادمة ✓', count: counts.confirmed },
              { key: 'pending', label: 'قيد المراجعة ⏳', count: counts.pending },
              { key: 'completed', label: 'المكتملة 🎉', count: counts.completed },
              { key: 'cancelled', label: 'الملغية / المعتذر عنها', count: counts.cancelled }
            ] as const
          ).map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterTab(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                filterTab === tab.key
                  ? 'bg-sky-600 text-white shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                filterTab === tab.key ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => loadOrders(true)}
          className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
          title="تحديث البيانات"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing || loading ? 'animate-spin text-sky-500' : ''}`} />
        </button>
      </div>

      {/* ── 4. Orders List Cards ── */}
      {loading ? (
        <div className="py-16 text-center text-xs font-bold text-slate-400 flex flex-col items-center gap-2">
          <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
          <span>جاري تحميل بيانات المواعيد والحجوزات...</span>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-10 rounded-3xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-sky-500/10 text-sky-500 flex items-center justify-center mx-auto">
            <Calendar className="w-7 h-7" />
          </div>
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            {filterTab === 'all' 
              ? 'لا توجد أي حجوزات مسجلة حتى الآن.' 
              : 'لا توجد حجوزات في هذا القسم حالياً.'}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            يمكنك تصفح دليل المعلمين المعتمدين واختيار الأستاذ الأنسب لحجز حصة استذكار فردية أو جماعية مع حل بنك أسئلة الأتمتة الوزارية.
          </p>
          <div className="pt-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => onNavigateToTeachers ? onNavigateToTeachers() : navigate('/teachers')}
              className="font-bold min-h-[42px]"
            >
              <span>تصفح دليل المعلمين 🚀</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredOrders.map(order => {
            const isPending = order.status === 'pending';
            const isConfirmed = order.status === 'confirmed';
            const isCompleted = order.status === 'completed';
            const isCancelled = order.status === 'cancelled' || order.status === 'declined';
            const isCopied = copiedLinkOrderId === order.id;

            const meetingLink = order.meeting_link || `/session/tutor-${order.order_code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

            return (
              <div
                key={order.id}
                className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-4"
              >
                {/* Header row: Offering title, Code & Status */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                        {order.offering_title}
                      </h4>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        {order.order_code}
                      </span>
                      {effectiveRole === 'parent' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                          الطالب: {order.student_name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      المادة: <strong className="text-slate-800 dark:text-slate-200">{order.subject}</strong> • الصف: <strong className="text-slate-800 dark:text-slate-200">{order.grade || '12'}</strong>
                      {order.teacher_name && (
                        <span> • الأستاذ: <strong className="text-sky-600 dark:text-sky-400">{order.teacher_name}</strong></span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <span className={`text-xs font-black px-3 py-1 rounded-full flex items-center gap-1.5 ${
                      isConfirmed
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                        : isPending
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          : isCompleted
                            ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                    }`}>
                      {isConfirmed && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {isPending && <Clock className="w-3.5 h-3.5 text-amber-500" />}
                      {isCompleted && <Sparkles className="w-3.5 h-3.5" />}
                      {isCancelled && <XCircle className="w-3.5 h-3.5" />}
                      <span>
                        {isConfirmed && 'موعد مؤكد ✓'}
                        {isPending && 'قيد مراجعة الأستاذ ⏳'}
                        {isCompleted && 'جلسة مكتملة 🎉'}
                        {isCancelled && (order.status === 'declined' ? 'اعتذر الأستاذ عن الموعد' : 'حجز ملغي ❌')}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Details Row (Date, Time, Duration, Payment) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 text-xs font-bold">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <Calendar className="w-4 h-4 text-sky-500 shrink-0" />
                    <span>{order.booking_date}</span>
                  </div>

                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                    <span dir="ltr">الساعة {order.booking_time} ({order.duration_minutes} د)</span>
                  </div>

                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <Users className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{order.number_of_students} طالب</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {order.pricing_type === 'points' ? (
                      <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1 font-mono">
                        <Coins className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        <span>{order.amount_points} 💎 (نقاط)</span>
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                        {order.amount_yer.toLocaleString('ar-YE')} ر.ي
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 font-normal">
                      ({order.payment_status === 'paid' || order.payment_status === 'points_deducted' ? 'مدفوع ✓' : 'اتفاق نقدي'})
                    </span>
                  </div>
                </div>

                {/* Student's goals or teacher's notes */}
                {order.topic_description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/60 p-2.5 rounded-xl leading-relaxed">
                    <strong className="text-slate-800 dark:text-slate-200 block font-bold mb-0.5">أهداف ومواضيع الجلسة المحددة:</strong>
                    {order.topic_description}
                  </p>
                )}

                {order.teacher_notes && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl leading-relaxed">
                    <strong className="block font-bold mb-0.5">ملاحظة من الأستاذ:</strong>
                    {order.teacher_notes}
                  </p>
                )}

                {/* Action Buttons Hub */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Enter Virtual Classroom if Confirmed */}
                    {isConfirmed && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (meetingLink.startsWith('/')) {
                              navigate(meetingLink);
                            } else {
                              window.open(meetingLink, '_blank');
                            }
                          }}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-2 min-h-[38px] active:scale-95 cursor-pointer"
                        >
                          <Video className="w-4 h-4" />
                          <span>دخول قاعة البث المباشر 🎥</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyMeetingLink(order)}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 min-h-[38px] cursor-pointer"
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{isCopied ? 'تم النسخ ✓' : 'نسخ رابط القاعة'}</span>
                        </button>
                      </>
                    )}

                    {isCompleted && (
                      <div className="px-3.5 py-2 bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 rounded-xl text-xs font-black flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-sky-500" />
                        <span>اكتملت الجلسة بنجاح 🎓</span>
                      </div>
                    )}

                    {/* WhatsApp Action */}
                    <button
                      type="button"
                      onClick={() => handleWhatsAppTeacher(order)}
                      className="px-3.5 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 min-h-[38px] cursor-pointer active:scale-95"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>مراسلة وتأكيد بالواتساب</span>
                    </button>
                  </div>

                  {/* Cancel Action if Still Pending */}
                  {isPending && (
                    <button
                      type="button"
                      onClick={() => {
                        setCancellingOrder(order);
                        setCancelReason('');
                      }}
                      className="px-3 py-1.5 text-rose-500 hover:bg-rose-500/10 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      إلغاء الطلب
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Cancel Order Confirmation Modal ── */}
      <Modal
        isOpen={Boolean(cancellingOrder)}
        onClose={() => setCancellingOrder(null)}
        title="تأكيد إلغاء حجز الجلسة"
        maxWidth="sm"
      >
        {cancellingOrder && (
          <div className="space-y-4 text-right" dir="rtl">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>

            <div className="space-y-1 text-center">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                هل أنت متأكد من رغبتك في إلغاء هذا الحجز؟
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                رقم الحجز: <strong className="font-mono">{cancellingOrder.order_code}</strong> ({cancellingOrder.offering_title})
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">سبب الإلغاء (اختياري للأستاذ):</label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="مثال: تغيير الموعد، أو ظروف عائلية..."
                rows={2}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
              />
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setCancellingOrder(null)}
                className="font-bold flex-1 min-h-[42px]"
              >
                تراجع
              </Button>
              <Button
                variant="danger"
                size="md"
                onClick={handleConfirmCancelOrder}
                isLoading={isCancelling}
                className="font-bold flex-1 min-h-[42px]"
              >
                تأكيد الإلغاء
              </Button>
            </div>
          </div>
        )}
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

export default MyBookingsView;
