import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  ShoppingBag, 
  Clock, 
  Calendar, 
  Users, 
  Check, 
  X, 
  Video, 
  Copy, 
  Plus, 
  Trash2, 
  Edit3, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Coins, 
  CreditCard, 
  DollarSign, 
  Sparkles, 
  Phone, 
  Search, 
  Eye, 
  Layers, 
  ExternalLink,
  ChevronDown,
  HelpCircle
} from 'lucide-react';
import { 
  TeacherProfile, 
  TeacherTutoringOffering, 
  TeacherAvailabilitySlot, 
  TeacherBookingOrder, 
  teacherService 
} from '../../services/teacherService';
import { Button, Modal, WhatsAppIcon, HelpTooltip } from '../ui';

export interface TeacherTutoringTabProps {
  teacherProfile: TeacherProfile;
}

const ARABIC_DAYS: Record<string, string> = {
  saturday: 'السبت',
  sunday: 'الأحد',
  monday: 'الإثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة'
};

export const TeacherTutoringTab: React.FC<TeacherTutoringTabProps> = ({ teacherProfile }) => {
  const [activeSubTab, setActiveSubTab] = useState<'orders' | 'offerings' | 'schedule'>('orders');
  
  // Data State
  const [orders, setOrders] = useState<TeacherBookingOrder[]>([]);
  const [offerings, setOfferings] = useState<TeacherTutoringOffering[]>([]);
  const [availability, setAvailability] = useState<TeacherAvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Actions Loading & Feedback
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [copiedMeetingId, setCopiedMeetingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modal: Change Payment Status
  const [paymentModalOrder, setPaymentModalOrder] = useState<TeacherBookingOrder | null>(null);
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<TeacherBookingOrder['payment_status']>('paid');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('cash_arranged');

  // Modal: Decline Order
  const [declineModalOrder, setDeclineModalOrder] = useState<TeacherBookingOrder | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  // Offering Form Modal State
  const [isOfferingModalOpen, setIsOfferingModalOpen] = useState(false);
  const [editingOffering, setEditingOffering] = useState<TeacherTutoringOffering | null>(null);
  const [offTitle, setOffTitle] = useState('');
  const [offDescription, setOffDescription] = useState('');
  const [offType, setOffType] = useState<'one_on_one' | 'small_group' | 'exam_workshop'>('one_on_one');
  const [offDuration, setOffDuration] = useState(60);
  const [offPriceYer, setOffPriceYer] = useState(4000);
  const [offPricePoints, setOffPricePoints] = useState(60);
  const [offMaxStudents, setOffMaxStudents] = useState(1);
  const [offFeatures, setOffFeatures] = useState('');

  // Slot Form State
  const [isAddingSlot, setIsAddingSlot] = useState(false);
  const [slotDay, setSlotDay] = useState<'saturday' | 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday'>('saturday');
  const [slotStartTime, setSlotStartTime] = useState('16:00');
  const [slotEndTime, setSlotEndTime] = useState('18:00');

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadAllTutoringData = useCallback(async () => {
    setLoading(true);
    try {
      const [ords, offs, avails] = await Promise.all([
        teacherService.getTeacherBookingOrders(teacherProfile.id),
        teacherService.getTeacherOfferings(teacherProfile.id),
        teacherService.getTeacherAvailability(teacherProfile.id)
      ]);
      setOrders(ords);
      setOfferings(offs);
      setAvailability(avails);
    } catch (err) {
      console.warn('TeacherTutoringTab load error:', err);
    } finally {
      setLoading(false);
    }
  }, [teacherProfile.id]);

  useEffect(() => {
    loadAllTutoringData();

    // Subscribe to realtime booking orders
    const unsubscribe = teacherService.subscribeToBookingOrders({
      teacherId: teacherProfile.id,
      onOrderCreated: (newOrder) => {
        setOrders(prev => {
          const exists = prev.some(o => o.id === newOrder.id || o.order_code === newOrder.order_code);
          if (exists) return prev;
          return [newOrder, ...prev];
        });
        showToast(`⚡ طلب حجز جديد من الطالب ${newOrder.student_name}! (${newOrder.offering_title})`);
        try {
          const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbqWE1Jkhwn9r/xWY8L0N+pd///7aEX2F8');
          audio.volume = 0.35;
          audio.play().catch(() => {});
        } catch {}
      },
      onOrderUpdated: (updatedOrder) => {
        setOrders(prev => prev.map(o => (o.id === updatedOrder.id || o.order_code === updatedOrder.order_code) ? updatedOrder : o));
        showToast(`تم تحديث حالة الحجز ${updatedOrder.order_code} (${updatedOrder.status === 'confirmed' ? 'مؤكد ✓' : updatedOrder.status})`);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [loadAllTutoringData, teacherProfile.id, showToast]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    const pendingOrders = orders.filter(o => o.status === 'pending').length;
    const confirmedOrders = orders.filter(o => o.status === 'confirmed').length;
    const completedOrders = orders.filter(o => o.status === 'completed').length;

    // Calculate revenue from confirmed and completed bookings
    const eligibleOrders = orders.filter(o => o.status === 'confirmed' || o.status === 'completed');
    const totalYer = eligibleOrders.reduce((sum, o) => sum + (o.pricing_type === 'yer' ? (Number(o.amount_yer) || 0) : 0), 0);
    const totalPoints = eligibleOrders.reduce((sum, o) => sum + (o.pricing_type === 'points' ? (Number(o.amount_points) || 0) : 0), 0);

    return {
      totalOrders,
      pendingOrders,
      confirmedOrders,
      completedOrders,
      totalYer,
      totalPoints
    };
  }, [orders]);

  // Filtered Orders
  const displayedOrders = useMemo(() => {
    return orders.filter(o => {
      if (orderFilter === 'pending' && o.status !== 'pending') return false;
      if (orderFilter === 'confirmed' && o.status !== 'confirmed') return false;
      if (orderFilter === 'completed' && o.status !== 'completed') return false;
      if (orderFilter === 'cancelled' && o.status !== 'cancelled' && o.status !== 'declined') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchName = (o.student_name || '').toLowerCase().includes(q);
        const matchCode = (o.order_code || '').toLowerCase().includes(q);
        const matchPhone = (o.student_phone || '').includes(q);
        const matchSubject = (o.subject || '').toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchPhone && !matchSubject) return false;
      }
      return true;
    });
  }, [orders, orderFilter, searchQuery]);

  // Confirm Order Action
  const handleConfirmOrder = async (order: TeacherBookingOrder) => {
    setActionLoadingId(order.id);
    try {
      const defaultMeetingLink = order.meeting_link || `/session/tutor-${order.id}`;
      const updated = await teacherService.updateBookingOrderStatus(order.id, 'confirmed', {
        meetingLink: defaultMeetingLink
      });
      setOrders(prev => prev.map(o => o.id === order.id ? updated : o));
      showToast(`تم تأكيد حجز الطالب ${order.student_name} بنجاح ✓ تم تجهيز القاعة.`);
    } catch (err) {
      console.warn('Confirm order error:', err);
      showToast('تعذر تأكيد الحجز. يرجى إعادة المحاولة.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Complete Order Action
  const handleCompleteOrder = async (order: TeacherBookingOrder) => {
    setActionLoadingId(order.id);
    try {
      const updated = await teacherService.updateBookingOrderStatus(order.id, 'completed');
      setOrders(prev => prev.map(o => o.id === order.id ? updated : o));
      showToast('تم تحديث حالة الجلسة إلى مكتملة بنجاح 🎉');
    } catch (err) {
      console.warn('Complete order error:', err);
      showToast('تعذر تحديث الحالة.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Decline Order Action
  const handleConfirmDecline = async () => {
    if (!declineModalOrder) return;
    setActionLoadingId(declineModalOrder.id);
    try {
      const updated = await teacherService.updateBookingOrderStatus(declineModalOrder.id, 'declined', {
        teacherNotes: declineReason.trim() || 'نعتذر، تعذر قبول الموعد لانشغال الأستاذ. يرجى اختيار موعد بديل.'
      });
      setOrders(prev => prev.map(o => o.id === declineModalOrder.id ? updated : o));
      showToast('تم الاعتذار عن طلب الحجز.');
      setDeclineModalOrder(null);
      setDeclineReason('');
    } catch (err) {
      console.warn('Decline order error:', err);
      showToast('تعذر الاعتذار عن الطلب.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Payment Status Update Action
  const handleSavePaymentStatus = async () => {
    if (!paymentModalOrder) return;
    setActionLoadingId(paymentModalOrder.id);
    try {
      const updated = await teacherService.updateBookingPaymentStatus(
        paymentModalOrder.id,
        selectedPaymentStatus,
        selectedPaymentMethod
      );
      setOrders(prev => prev.map(o => o.id === paymentModalOrder.id ? { ...o, payment_status: selectedPaymentStatus, payment_method: selectedPaymentMethod } : o));
      showToast('تم تحديث حالة الدفع للطلب بنجاح 💳');
      setPaymentModalOrder(null);
    } catch (err) {
      console.warn('Update payment status error:', err);
      showToast('تعذر تحديث حالة الدفع.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCopyMeetingLink = (order: TeacherBookingOrder) => {
    const rawLink = order.meeting_link || `/session/tutor-${order.order_code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    const fullLink = rawLink.startsWith('http') ? rawLink : `${window.location.origin}${rawLink}`;
    navigator.clipboard.writeText(fullLink);
    setCopiedMeetingId(order.id);
    setTimeout(() => setCopiedMeetingId(null), 2500);
    showToast('تم نسخ رابط القاعة التفاعلية بنجاح ✓');
  };

  const handleWhatsAppStudent = (order: TeacherBookingOrder) => {
    let rawDigits = (order.student_phone || '').replace(/[^\d]/g, '');
    if (rawDigits.startsWith('00967')) rawDigits = rawDigits.slice(2);
    else if (rawDigits.startsWith('0')) rawDigits = `967${rawDigits.slice(1)}`;
    else if (rawDigits && !rawDigits.startsWith('967')) rawDigits = `967${rawDigits}`;
    if (!/^967[71]\d{7,8}$/.test(rawDigits)) {
      showToast('رقم هاتف الطالب غير صالح للمراسلة عبر واتساب');
      return;
    }
    const phone = rawDigits;

    const rawLink = order.meeting_link || `/session/tutor-${order.order_code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    const meetingLink = rawLink.startsWith('http') ? rawLink : `${window.location.origin}${rawLink}`;

    const text = encodeURIComponent(
      `السلام عليكم أخي الطالب (${order.student_name})، أنا الأستاذ (${teacherProfile.full_name}).\nبخصوص حجز الجلسة الخاصة (${order.offering_title})\nرقم الطلب: ${order.order_code}\nالموعد: ${order.booking_date} الساعة ${order.booking_time} (${order.duration_minutes} دقيقة).\nرابط قاعة البث التفاعلية المباشرة:\n${meetingLink}\nأتمنى لك كل التوفيق والتميز!`
    );
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  // Offering Create / Edit
  const handleOpenOfferingModal = (offering?: TeacherTutoringOffering) => {
    if (offering) {
      setEditingOffering(offering);
      setOffTitle(offering.title);
      setOffDescription(offering.description);
      setOffType(offering.session_type || 'one_on_one');
      setOffDuration(offering.duration_minutes || 60);
      setOffPriceYer(offering.price_yer || 4000);
      setOffPricePoints(offering.price_points || 60);
      setOffMaxStudents(offering.max_students || 1);
      setOffFeatures((offering.features || []).join('\n'));
    } else {
      setEditingOffering(null);
      setOffTitle('');
      setOffDescription('');
      setOffType('one_on_one');
      setOffDuration(60);
      setOffPriceYer(4000);
      setOffPricePoints(60);
      setOffMaxStudents(1);
      setOffFeatures('شرح مخصص ومباشر 1-on-1\nحل نماذج أتمتة وزارية\nتسجيل الحصة والسبورة متاح للطالب');
    }
    setIsOfferingModalOpen(true);
  };

  const handleSaveOffering = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offTitle.trim()) return;

    const feats = offFeatures.split('\n').map(f => f.trim()).filter(Boolean);
    try {
      const saved = await teacherService.saveTeacherOffering(teacherProfile.id, {
        id: editingOffering?.id,
        title: offTitle.trim(),
        description: offDescription.trim(),
        session_type: offType,
        offering_type: offType,
        subject: teacherProfile.specialization || 'الفيزياء',
        grade: '12',
        duration_minutes: Number(offDuration) || 60,
        price_yer: Number(offPriceYer) || 0,
        price_points: Number(offPricePoints) || 0,
        max_students: Number(offMaxStudents) || 1,
        features: feats.length > 0 ? feats : ['شرح مخصص', 'نماذج أتمتة'],
        is_active: true
      });

      setOfferings(prev => {
        const next = prev.filter(o => o.id !== saved.id);
        next.unshift(saved);
        return next;
      });

      setIsOfferingModalOpen(false);
      showToast(editingOffering ? 'تم تحديث باقة التدريس بنجاح ✓' : 'تمت إضافة باقة جديدة إلى المتجر 🚀');
    } catch (err) {
      console.warn('Save offering error:', err);
      showToast('تعذر حفظ الباقة.');
    }
  };

  const handleDeleteOffering = async (offeringId: string) => {
    try {
      await teacherService.deleteTeacherOffering(offeringId, teacherProfile.id);
      setOfferings(prev => prev.filter(o => o.id !== offeringId));
      showToast('تم حذف الباقة بنجاح.');
    } catch (err) {
      console.warn('Delete offering error:', err);
      showToast('تعذر حذف الباقة.');
    }
  };

  // Slot Create / Delete
  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (slotEndTime <= slotStartTime) {
      showToast('يجب أن يكون وقت نهاية الفترة بعد وقت البدء.');
      return;
    }
    const newSlot: TeacherAvailabilitySlot = {
      id: `slot-${Date.now()}`,
      teacher_id: teacherProfile.id,
      day_of_week: slotDay,
      start_time: slotStartTime,
      end_time: slotEndTime,
      slot_type: 'any',
      is_active: true
    };
    const nextList = [...availability, newSlot];
    try {
      await teacherService.saveTeacherAvailability(teacherProfile.id, nextList);
      setAvailability(nextList);
      setIsAddingSlot(false);
      showToast('تمت إضافة فترة التوفر إلى الجدول الأسبوعي بنجاح 📅');
    } catch (err) {
      console.warn('Save slot error:', err);
      showToast('تعذر حفظ الفترة.');
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    const nextList = availability.filter(s => s.id !== slotId);
    try {
      await teacherService.saveTeacherAvailability(teacherProfile.id, nextList);
      setAvailability(nextList);
      showToast('تم حذف فترة التوفر.');
    } catch (err) {
      console.warn('Delete slot error:', err);
      showToast('تعذر حذف الفترة.');
    }
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* ── 1. Hero KPI Bar ── */}
      <div className="relative overflow-hidden rounded-3xl bg-blue-950 border border-blue-500/20 p-5 sm:p-7">
        <div className="absolute top-0 left-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-cyan-300 text-xs font-bold">
              <ShoppingBag className="w-3.5 h-3.5 text-cyan-400" />
              <span>إدارة التدريس الخصوصي والمواعيد والمدفوعات</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <span>متجر الحصص الخصوصية والمواعيد التفاعلية</span>
              <span
                className="inline-flex items-center justify-center cursor-help text-slate-400 hover:text-cyan-300"
                title="تحكم بطلبات الحجز الواردة من الطلاب وأولياء الأمور، إدارة أسعار الباقات بالريال والنقاط، وتحديد فترات التوفر الأسبوعية."
                aria-label="مساعدة: إدارة الحجوزات والباقات وفترات التوفر"
              >
                <HelpCircle className="w-4 h-4" />
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto">
            <Button
              variant="primary"
              size="md"
              onClick={() => handleOpenOfferingModal()}
              className="font-bold min-h-[44px] shadow-lg shadow-blue-600/30 w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 ml-1.5" />
              <span>إضافة باقة تدريس جديدة</span>
            </Button>
          </div>
        </div>

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-center">
            <span className="text-[11px] text-slate-300 font-bold flex items-center justify-center gap-1">
              <span>إجمالي الطلبات</span>
              <HelpTooltip content="كل طلبات الحجوزات الواردة من الطلاب." />
            </span>
            <strong className="text-xl font-black text-white font-mono mt-0.5 block">{metrics.totalOrders}</strong>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-center">
            <span className="text-[11px] text-amber-300 font-bold flex items-center justify-center gap-1">
              <span>بانتظار الموافقة</span>
              <HelpTooltip content="طلبات جديدة تنتظر قبولك أو الاعتذار لتأكيد الموعد." />
            </span>
            <strong className="text-xl font-black text-amber-400 font-mono mt-0.5 block">{metrics.pendingOrders}</strong>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-center">
            <span className="text-[11px] text-emerald-300 font-bold flex items-center justify-center gap-1">
              <span>الحصص المؤكدة</span>
              <HelpTooltip content="مواعيد الحصص التفاعلية التي تم اعتمادها بنجاح مع الطلاب." />
            </span>
            <strong className="text-xl font-black text-emerald-400 font-mono mt-0.5 block">{metrics.confirmedOrders}</strong>
          </div>

          <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 text-center">
            <span className="text-[11px] text-cyan-300 font-bold flex items-center justify-center gap-1">
              <span>الإيرادات الكلية</span>
              <HelpTooltip content="مجموع العوائد المالية ونقاط التميز المحققة من الحصص الخصوصية." />
            </span>
            <div className="flex items-center justify-center gap-2 mt-0.5 font-mono font-black text-sm text-cyan-400 flex-wrap">
              <span>{metrics.totalYer.toLocaleString('ar-YE')} ر.ي</span>
              {metrics.totalPoints > 0 && <span>• {metrics.totalPoints} 💎</span>}
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Navigation Sub-Tabs Bar ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveSubTab('orders')}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
            activeSubTab === 'orders'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>طلبات الحجز</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/20 text-white font-mono">
            {orders.length}
          </span>
          {metrics.pendingOrders > 0 && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('offerings')}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
            activeSubTab === 'offerings'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>باقات التدريس</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/20 text-white font-mono">
            {offerings.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('schedule')}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
            activeSubTab === 'schedule'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>أوقات التوفر</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/20 text-white font-mono">
            {availability.length}
          </span>
        </button>
      </div>

      {/* ── 3. SUB-TAB 1: ORDERS & INCOMING REQUESTS ── */}
      {activeSubTab === 'orders' && (
        <div className="space-y-4">
          {/* Filter Bar & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {(
                [
                  { key: 'all', label: 'الكل' },
                  { key: 'pending', label: 'قيد المراجعة' },
                  { key: 'confirmed', label: 'المؤكدة ✓' },
                  { key: 'completed', label: 'المكتملة' },
                  { key: 'cancelled', label: 'الملغية/المعتذر عنها' }
                ] as const
              ).map(filterKey => (
                <button
                  key={filterKey.key}
                  type="button"
                  onClick={() => setOrderFilter(filterKey.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    orderFilter === filterKey.key
                      ? 'bg-blue-600 text-white shadow-sm font-black'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {filterKey.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث باسم الطالب أو الكود..."
                className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Orders List */}
          {loading ? (
            <div className="py-16 text-center text-xs font-bold text-slate-400 flex flex-col items-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
              <span>جاري تحميل طلبات الحجز...</span>
            </div>
          ) : displayedOrders.length === 0 ? (
            <div className="p-10 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <Clock className="w-10 h-10 text-slate-400 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                لا توجد طلبات حجز مسجلة في هذا القسم حالياً.
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                عند قيام أي طالب أو ولي أمر بحجز جلسة معك عبر دليلك أو متجرك، ستظهر كافة تفاصيل الموعد هنا فوراً.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {displayedOrders.map(order => {
                const isPending = order.status === 'pending';
                const isConfirmed = order.status === 'confirmed';
                const isCompleted = order.status === 'completed';
                const isCancelled = order.status === 'cancelled' || order.status === 'declined';
                const isCopied = copiedMeetingId === order.id;

                const meetingLink = order.meeting_link || `/session/tutor-${order.order_code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

                return (
                  <div
                    key={order.id}
                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-4"
                  >
                    {/* Header: Student Name, Code, Price & Status */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                            {order.student_name}
                          </strong>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                            {order.student_phone}
                          </span>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                            {order.order_code}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-blue-600 dark:text-cyan-400">
                          {order.offering_title} • الصف {order.grade || '12'} ({order.subject})
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 self-start sm:self-center">
                        <div className="text-left">
                          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 block font-mono">
                            {order.pricing_type === 'points' ? `${order.amount_points || 0} 💎 نقطة` : `${(order.amount_yer ?? 0).toLocaleString('ar-YE')} ر.ي`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentModalOrder(order);
                              setSelectedPaymentStatus(order.payment_status || 'paid');
                              setSelectedPaymentMethod(order.payment_method || 'cash_arranged');
                            }}
                            className="text-[10px] font-bold text-slate-500 hover:text-blue-500 underline flex items-center gap-1 cursor-pointer"
                          >
                            <span>حالة الدفع: {order.payment_status === 'paid' ? 'تم الدفع ✓' : order.payment_status === 'points_deducted' ? 'رصيد نقاط 💎' : 'نقدي / بانتظار السداد'}</span>
                            <Edit3 className="w-3 h-3" />
                          </button>
                        </div>

                        <span className={`text-xs font-black px-3 py-1 rounded-full ${
                          isConfirmed
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                            : isPending
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                              : isCompleted
                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                        }`}>
                          {isConfirmed ? 'مؤكدة ✓' : isPending ? 'قيد المراجعة' : isCompleted ? 'مكتملة' : 'ملغية/معتذر عنها'}
                        </span>
                      </div>
                    </div>

                    {/* Schedule Time & Details Box */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 text-xs font-bold">
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Calendar className="w-4 h-4 text-blue-500 shrink-0" />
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

                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <CreditCard className="w-4 h-4 text-purple-500 shrink-0" />
                        <span>طريقة الدفع: {order.payment_method || 'نقدي / تحويل'}</span>
                      </div>
                    </div>

                    {/* Student notes / topics */}
                    {order.topic_description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/60 p-2.5 rounded-xl leading-relaxed">
                        <strong className="text-slate-800 dark:text-slate-200 block font-bold mb-0.5">ملاحظات وأهداف الطالب:</strong>
                        {order.topic_description}
                      </p>
                    )}

                    {order.teacher_notes && (
                      <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl leading-relaxed">
                        <strong className="block font-bold mb-0.5">ملاحظاتك المسجلة:</strong>
                        {order.teacher_notes}
                      </p>
                    )}

                    {/* Actions Row */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* WhatsApp Student */}
                        <button
                          type="button"
                          onClick={() => handleWhatsAppStudent(order)}
                          disabled={(order.student_phone || '').replace(/[^\d]/g, '').length < 7}
                          className="px-3.5 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 min-h-[38px] cursor-pointer"
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>مراسلة الطالب واتساب</span>
                        </button>

                        {/* Direct Classroom Action if Confirmed */}
                        {isConfirmed && (
                          <>
                            <a
                              href={meetingLink}
                              target="_blank"
                              rel="noreferrer"
                              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-blue-600/20 min-h-[38px]"
                            >
                              <Video className="w-4 h-4" />
                              <span>دخول قاعة البث المباشر</span>
                            </a>

                            <button
                              type="button"
                              onClick={() => handleCopyMeetingLink(order)}
                              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 min-h-[38px] cursor-pointer"
                              title="نسخ رابط القاعة التفاعلية"
                            >
                              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{isCopied ? 'تم النسخ ✓' : 'نسخ رابط القاعة'}</span>
                            </button>
                          </>
                        )}
                      </div>

                      {/* Status Modification Buttons */}
                      <div className="flex items-center gap-2">
                        {isPending && (
                          <>
                            <Button
                              variant="primary"
                              size="sm"
                              isLoading={actionLoadingId === order.id}
                              onClick={() => handleConfirmOrder(order)}
                              className="font-bold min-h-[38px]"
                            >
                              <Check className="w-3.5 h-3.5 ml-1" />
                              <span>قبول وتأكيد الموعد ✓</span>
                            </Button>

                            <Button
                              variant="danger"
                              size="sm"
                              isLoading={actionLoadingId === order.id}
                              onClick={() => setDeclineModalOrder(order)}
                              className="font-bold min-h-[38px]"
                            >
                              <X className="w-3.5 h-3.5 ml-1" />
                              <span>اعتذار</span>
                            </Button>
                          </>
                        )}

                        {isConfirmed && (
                          <>
                            <a
                              href={order.meeting_link || `/session/tutor-${order.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 min-h-[38px] active:scale-95"
                            >
                              <Video className="w-3.5 h-3.5" />
                              <span>دخول القاعة المباشرة 🎥</span>
                            </a>

                            <Button
                              variant="secondary"
                              size="sm"
                              isLoading={actionLoadingId === order.id}
                              onClick={() => handleCompleteOrder(order)}
                              className="font-bold min-h-[38px]"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 ml-1 text-emerald-500" />
                              <span>تعليم كمكتملة</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── 4. SUB-TAB 2: STORE PACKAGES & OFFERINGS ── */}
      {activeSubTab === 'offerings' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              باقات التدريس والمراجعة المعروضة في متجرك للطلاب:
            </h4>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleOpenOfferingModal()}
              className="font-bold"
            >
              <Plus className="w-3.5 h-3.5 ml-1" />
              <span>إضافة باقة جديدة</span>
            </Button>
          </div>

          {offerings.length === 0 ? (
            <div className="p-10 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-400 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                لم تقم بإضافة باقات تدريس حتى الآن.
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                أضف باقاتك التدريسية (1-on-1، مجموعات صغيرة، ورش أتمتة وزارية) مع تحديد الأسعار بالريال اليمني أو النقاط.
              </p>
              <div className="pt-2">
                <Button variant="primary" size="sm" onClick={() => handleOpenOfferingModal()} className="font-bold min-h-[42px]">
                  <span>إضافة أول باقة تدريس 🚀</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {offerings.map(off => (
                <div
                  key={off.id}
                  className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-cyan-400 border border-blue-500/20">
                        {off.session_type === 'one_on_one' ? 'جلسة فردية 1-on-1' : off.session_type === 'small_group' ? 'مجموعة تفاعلية' : 'ورشة أتمتة مكثفة'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold">
                        {off.duration_minutes} دقيقة
                      </span>
                    </div>

                    <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                      {off.title}
                    </h4>

                    <details className="group">
                      <summary className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>تفاصيل</span>
                      </summary>
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {off.description}
                      </p>
                    </details>

                    {/* Features preview */}
                    {off.features && off.features.length > 0 && (
                      <div className="pt-2 space-y-1">
                        {off.features.slice(0, 3).map((f, i) => (
                          <div key={i} className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                            <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span className="truncate">{f}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono block">
                        {off.price_yer.toLocaleString('ar-YE')} ر.ي
                      </span>
                      <span className="text-[10px] text-amber-500 font-bold block">
                        أو {off.price_points} 💎
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenOfferingModal(off)}
                        className="p-2 text-slate-400 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                        title="تعديل الباقة"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOffering(off.id)}
                        className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                        title="حذف الباقة"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── 5. SUB-TAB 3: WEEKLY AVAILABILITY SCHEDULE ── */}
      {activeSubTab === 'schedule' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                جدول التوفر الأسبوعي لاستقبال الحصص التفاعلية:
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تظهر هذه الفترات للطلاب عند اختيار مواعيد الحصص المباشرة.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsAddingSlot(prev => !prev)}
              className="font-bold"
            >
              <Plus className="w-3.5 h-3.5 ml-1" />
              <span>{isAddingSlot ? 'إلغاء' : 'إضافة فترة توفر جديدة'}</span>
            </Button>
          </div>

          {/* Inline Add Slot Form */}
          {isAddingSlot && (
            <form onSubmit={handleSaveSlot} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 space-y-3">
              <h5 className="text-xs font-bold text-blue-500">إضافة فترة توفر جديدة إلى الجدول:</h5>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">اليوم</label>
                  <select
                    value={slotDay}
                    onChange={(e) => setSlotDay(e.target.value as any)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold"
                  >
                    {Object.entries(ARABIC_DAYS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">وقت البدء</label>
                  <input
                    type="time"
                    value={slotStartTime}
                    onChange={(e) => setSlotStartTime(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">وقت الانتهاء</label>
                  <input
                    type="time"
                    value={slotEndTime}
                    onChange={(e) => setSlotEndTime(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button variant="primary" size="sm" type="submit" className="font-bold min-h-[40px]">
                  حفظ الفترة في الجدول
                </Button>
              </div>
            </form>
          )}

          {/* Slots Grid */}
          {availability.length === 0 ? (
            <div className="p-10 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <Calendar className="w-10 h-10 text-slate-400 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                لم تقم بتحديد فترات توفر أسبوعية بعد.
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                حدد الأيام والساعات التي تكون فيها متاحاً لاستقبال الحصص التفاعلية، ليتمكن الطلاب من حجز المواعيد بسلاسة.
              </p>
              <div className="pt-2">
                <Button variant="primary" size="sm" onClick={() => setIsAddingSlot(true)} className="font-bold min-h-[42px]">
                  <span>إضافة أول فترة توفر</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {availability.map(slot => (
                <div
                  key={slot.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between"
                >
                  <div className="space-y-0.5">
                    <strong className="text-xs font-black text-slate-900 dark:text-white block">
                      {ARABIC_DAYS[slot.day_of_week] || slot.day_of_week}
                    </strong>
                    <span className="text-xs font-mono font-bold text-blue-600 dark:text-cyan-400" dir="ltr">
                      {slot.start_time} - {slot.end_time}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteSlot(slot.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                    title="حذف الفترة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Modal: Add / Edit Offering ── */}
      <Modal
        isOpen={isOfferingModalOpen}
        onClose={() => setIsOfferingModalOpen(false)}
        title={editingOffering ? 'تعديل باقة التدريس' : 'إضافة باقة تدريس جديدة'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveOffering} className="space-y-4 text-right" dir="rtl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">عنوان الباقة *</label>
              <input
                type="text"
                value={offTitle}
                onChange={(e) => setOffTitle(e.target.value)}
                placeholder="مثال: جلسة مراجعة وزارية شاملة"
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">نوع الجلسة</label>
              <select
                value={offType}
                onChange={(e) => setOffType(e.target.value as any)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                <option value="one_on_one">جلسة فردية خاصة (1-on-1)</option>
                <option value="small_group">مجموعة تفاعلية صغيرة (2-6 طلاب)</option>
                <option value="exam_workshop">ورشة أتمتة وزارية مكثفة</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">السعر بالريال اليمني (ر.ي)</label>
              <input
                type="number"
                value={offPriceYer}
                onChange={(e) => setOffPriceYer(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">السعر بنقاط المنصة (💎)</label>
              <input
                type="number"
                value={offPricePoints}
                onChange={(e) => setOffPricePoints(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">مدة الجلسة (بالدقائق)</label>
              <input
                type="number"
                value={offDuration}
                onChange={(e) => setOffDuration(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">الحد الأقصى للطلاب</label>
              <input
                type="number"
                value={offMaxStudents}
                onChange={(e) => setOffMaxStudents(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">وصف الباقة</label>
            <textarea
              value={offDescription}
              onChange={(e) => setOffDescription(e.target.value)}
              rows={2}
              placeholder="وصف تفصيلي لما تتناوله هذه الجلسة..."
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">المميزات (ميزة في كل سطر)</label>
            <textarea
              value={offFeatures}
              onChange={(e) => setOffFeatures(e.target.value)}
              rows={3}
              placeholder="شرح مخصص 1-on-1&#10;حل نماذج أتمتة وزارية&#10;تسجيل الحصة متاح للطالب"
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
            />
          </div>

          <div className="pt-3 flex items-center justify-between">
            <Button variant="outline" size="md" onClick={() => setIsOfferingModalOpen(false)}>
              إلغاء
            </Button>
            <Button variant="primary" size="md" type="submit" className="font-bold min-h-[44px]">
              {editingOffering ? 'حفظ التعديلات' : 'نشر الباقة في المتجر'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Modal: Update Payment Status ── */}
      <Modal
        isOpen={Boolean(paymentModalOrder)}
        onClose={() => setPaymentModalOrder(null)}
        title="تحديث حالة الدفع للطلب"
        maxWidth="sm"
      >
        {paymentModalOrder && (
          <div className="space-y-4 text-right" dir="rtl">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">الطالب:</span>
                <strong>{paymentModalOrder.student_name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">المبلغ:</span>
                <strong className="font-mono text-emerald-500">
                  {paymentModalOrder.pricing_type === 'points' ? `${paymentModalOrder.amount_points} 💎` : `${(paymentModalOrder.amount_yer ?? 0).toLocaleString('ar-YE')} ر.ي`}
                </strong>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">حالة الدفع الحالية:</label>
              <select
                value={selectedPaymentStatus}
                onChange={(e) => setSelectedPaymentStatus(e.target.value as any)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                <option value="paid">تم استلام المبلغ بالكامل (مدفوع ✓)</option>
                <option value="cash_arranged">ترتيب نقدي / اتفاق مسبق</option>
                <option value="points_deducted">رصيد نقاط المنصة (💎)</option>
                <option value="hawala_pending">حوالة الكريمي / ون كاش (قيد التحقق)</option>
                <option value="unpaid">غير مدفوع (بانتظار السداد)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">طريقة الدفع:</label>
              <select
                value={selectedPaymentMethod}
                onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                <option value="cash_arranged">تسليم نقدي مباشر</option>
                <option value="kuraimi">حوالة الكريمي (حساب مميز)</option>
                <option value="one_cash">ون كاش / محفظة إلكترونية</option>
                <option value="points">رصيد نقاط وجواهر المنصة</option>
                <option value="free">جلسة مجانية تشجيعية</option>
              </select>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <Button variant="outline" size="md" onClick={() => setPaymentModalOrder(null)} className="flex-1">
                إلغاء
              </Button>
              <Button variant="primary" size="md" onClick={handleSavePaymentStatus} isLoading={actionLoadingId === paymentModalOrder.id} className="flex-1 font-bold">
                حفظ الحالة ✓
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Modal: Decline Order Reason ── */}
      <Modal
        isOpen={Boolean(declineModalOrder)}
        onClose={() => setDeclineModalOrder(null)}
        title="الاعتذار عن طلب الحجز"
        maxWidth="sm"
      >
        {declineModalOrder && (
          <div className="space-y-4 text-right" dir="rtl">
            <div className="space-y-1 text-center">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                تأكيد الاعتذار عن موعد الطالب {declineModalOrder.student_name}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                الموعد: {declineModalOrder.booking_date} الساعة {declineModalOrder.booking_time}
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">رسالة توضيحية للطالب (سبب الاعتذار):</label>
              <textarea
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="مثال: نعتذر لانشغال الأستاذ في هذا التوقيت، يرجى اختيار موعد آخر..."
                rows={3}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
              />
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <Button variant="outline" size="md" onClick={() => setDeclineModalOrder(null)} className="flex-1">
                تراجع
              </Button>
              <Button variant="danger" size="md" onClick={handleConfirmDecline} isLoading={actionLoadingId === declineModalOrder.id} className="flex-1 font-bold">
                تأكيد الاعتذار
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700/60 backdrop-blur-md flex items-center gap-2 text-xs font-bold">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default TeacherTutoringTab;
