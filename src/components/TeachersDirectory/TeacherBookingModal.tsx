import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Calendar, 
  Clock, 
  Users, 
  Zap, 
  Coins, 
  CheckCircle2, 
  ChevronRight, 
  ChevronLeft, 
  X, 
  Send, 
  Check, 
  Copy, 
  Sparkles,
  Phone,
  FileText,
  AlertCircle
} from 'lucide-react';
import { Modal, Button, WhatsAppIcon } from '../ui';
import { 
  TeacherProfile, 
  TeacherTutoringOffering, 
  TeacherAvailabilitySlot, 
  TeacherBookingOrder, 
  teacherService 
} from '../../services/teacherService';
import { useAuth, GUEST_USER_ID } from '../../context/AuthContext';
import { useSubscription } from '../../hooks/useSubscription';
import { useAppNotifications } from '../../hooks';
import { copyTextToClipboard } from '../../lib/clipboard';

export interface TeacherBookingModalProps {
  teacher: TeacherProfile;
  initialOffering?: TeacherTutoringOffering | null;
  preselectedOffering?: TeacherTutoringOffering | null;
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated?: (order: TeacherBookingOrder) => void;
  onBookingSuccess?: (order: TeacherBookingOrder) => void;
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

export const TeacherBookingModal: React.FC<TeacherBookingModalProps> = ({
  teacher,
  initialOffering,
  preselectedOffering,
  isOpen,
  onClose,
  onOrderCreated,
  onBookingSuccess
}) => {
  const navigate = useNavigate();
  const { user, profile: userProfile, isGuest } = useAuth();
  const { gemsBalance } = useSubscription();
  const { notifyBookingOrderCreated } = useAppNotifications();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [offerings, setOfferings] = useState<TeacherTutoringOffering[]>([]);
  const [availability, setAvailability] = useState<TeacherAvailabilitySlot[]>([]);
  const [bookedSlots, setBookedSlots] = useState<{ date: string; time: string }[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  // Form selections
  const effectiveInitial = preselectedOffering || initialOffering || null;
  const [selectedOffering, setSelectedOffering] = useState<TeacherTutoringOffering | null>(effectiveInitial);

  useEffect(() => {
    if (preselectedOffering) setSelectedOffering(preselectedOffering);
    else if (initialOffering) setSelectedOffering(initialOffering);
  }, [preselectedOffering, initialOffering]);
  const [selectedSlot, setSelectedSlot] = useState<TeacherAvailabilitySlot | null>(null);
  const [bookingDate, setBookingDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [bookingTime, setBookingTime] = useState<string>('16:00');

  // Student Details
  const [studentName, setStudentName] = useState(userProfile?.full_name || '');
  const [studentPhone, setStudentPhone] = useState(userProfile?.whatsapp || '');
  const [topicDescription, setTopicDescription] = useState('');
  const [numberOfStudents, setNumberOfStudents] = useState<number>(1);
  const [pricingType, setPricingType] = useState<'yer' | 'points'>('yer');

  // State after submission
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<TeacherBookingOrder | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const fallbackDefaultOffering: TeacherTutoringOffering = useMemo(() => ({
    id: 'default-custom-session',
    teacher_id: teacher.id,
    title: `جلسة استذكار وتقوية خاصة في ${teacher.specialization || 'المنهج'}`,
    description: 'جلسة تدريس تفاعلية مباشرة فردية (1-on-1) لمراجعة الدروس وحل نماذج الأتمتة الوزارية.',
    session_type: 'one_on_one',
    subject: teacher.specialization || 'الفيزياء',
    grade: '12',
    duration_minutes: 60,
    price_yer: 4000,
    price_points: 60,
    max_students: 1,
    features: ['شرح مخصص ومباشر', 'حل بنك أسئلة الأتمتة الوزارية', 'دعم شبكات 2G/3G الخفيفة'],
    is_active: true
  }), [teacher.id, teacher.specialization]);

  useEffect(() => {
    if (userProfile?.full_name && !studentName) setStudentName(userProfile.full_name);
    if (userProfile?.whatsapp && !studentPhone) setStudentPhone(userProfile.whatsapp);
  }, [userProfile]);

  useEffect(() => {
    if (initialOffering) {
      setSelectedOffering(initialOffering);
    }
  }, [initialOffering]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const [off, avail, booked] = await Promise.all([
          teacherService.getTeacherOfferings(teacher.id),
          teacherService.getTeacherAvailability(teacher.id),
          teacherService.getTeacherBookedSlots(teacher.id)
        ]);
        if (isMounted) {
          const effectiveList = off.length > 0 ? off : [fallbackDefaultOffering];
          setOfferings(effectiveList);
          setAvailability(avail);
          setBookedSlots(booked);
          if (!selectedOffering) {
            setSelectedOffering(effectiveList[0]);
          }
          if (avail.length > 0) {
            // Find first available slot that is not booked
            const firstOpenSlot = avail.find(s => !booked.some(b => b.time === s.start_time)) || avail[0];
            setSelectedSlot(firstOpenSlot);
            setBookingTime(firstOpenSlot.start_time);
          }
        }
      } catch (err) {
        console.warn('Booking modal load error:', err);
      } finally {
        if (isMounted) setLoadingInitial(false);
      }
    }
    if (isOpen) {
      loadData();
    }

    const handleAvailUpdate = (e: any) => {
      if (!e.detail?.teacherId || e.detail?.teacherId === teacher.id) {
        teacherService.getTeacherBookedSlots(teacher.id).then(res => {
          if (isMounted) setBookedSlots(res);
        });
      }
    };
    window.addEventListener('teacher_availability_updated', handleAvailUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('teacher_availability_updated', handleAvailUpdate);
    };
  }, [teacher.id, isOpen, fallbackDefaultOffering]);

  // Compute pricing
  const currentPriceYer = selectedOffering ? selectedOffering.price_yer : 4000;
  const currentPricePoints = selectedOffering ? selectedOffering.price_points : 60;
  const hasEnoughPoints = gemsBalance >= currentPricePoints;

  const handleConfirmOrder = async () => {
    if (!user || isGuest || user?.id === GUEST_USER_ID) {
      const currentPath = window.location.pathname + window.location.search;
      navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    if (userProfile?.role === 'teacher') {
      setSubmitError('حجز الجلسات التعليمية متاح لحسابات الطلاب فقط. حسابك مسجل كمعلم.');
      return;
    }

    if (!studentName.trim() || !studentPhone.trim()) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await teacherService.createBookingOrder({
        teacher_id: teacher.id,
        teacher_name: teacher.full_name,
        teacher_phone: teacher.whatsapp_number,
        teacher_avatar: teacher.avatar_url,
        teacher_specialization: teacher.specialization,
        student_id: user?.id || 'guest-student',
        student_name: studentName.trim(),
        student_phone: studentPhone.trim(),
        student_avatar: userProfile?.avatar_url,
        offering_id: selectedOffering?.id,
        offering_title: selectedOffering?.title || 'جلسة تدريس خصوصية',
        session_type: selectedOffering?.session_type || 'one_on_one',
        subject: selectedOffering?.subject || teacher.specialization || 'الفيزياء',
        grade: selectedOffering?.grade || '12',
        topic_description: topicDescription.trim(),
        booking_date: bookingDate,
        booking_time: bookingTime,
        duration_minutes: selectedOffering?.duration_minutes || 60,
        number_of_students: numberOfStudents,
        pricing_type: pricingType,
        amount_yer: pricingType === 'yer' ? currentPriceYer : 0,
        amount_points: pricingType === 'points' ? currentPricePoints : 0,
        payment_method: pricingType === 'points' ? 'points_wallet' : 'cash_arranged'
      });

      setCreatedOrder(order);
      setStep(5); // Success step

      // Notify the teacher via cross-cutting notification system
      try {
        await notifyBookingOrderCreated(teacher.user_id || teacher.id, {
          orderId: order.id,
          studentName: studentName.trim(),
          courseTitle: selectedOffering?.title || 'جلسة تدريس خصوصية',
          scheduledDate: bookingDate,
          scheduledTime: bookingTime,
          studentPhone: studentPhone.trim(),
          price: pricingType === 'yer' ? currentPriceYer : currentPricePoints
        });
      } catch (notifErr) {
        console.warn('Teacher booking notification dispatch:', notifErr);
      }

      if (onOrderCreated) {
        onOrderCreated(order);
      }
      if (onBookingSuccess) {
        onBookingSuccess(order);
      }
    } catch (err: any) {
      console.error('Booking order error:', err);
      setSubmitError(err?.message || 'حدث خطأ أثناء إرسال طلب الحجز. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const rawTeacherDigits = (teacher.whatsapp_number || '').replace(/[^\d]/g, '');
  let normalizedTeacherPhone = rawTeacherDigits;
  if (normalizedTeacherPhone.startsWith('00967')) normalizedTeacherPhone = normalizedTeacherPhone.slice(2);
  else if (normalizedTeacherPhone.startsWith('0')) normalizedTeacherPhone = `967${normalizedTeacherPhone.slice(1)}`;
  else if (normalizedTeacherPhone && !normalizedTeacherPhone.startsWith('967')) normalizedTeacherPhone = `967${normalizedTeacherPhone}`;
  const hasValidTeacherPhone = /^967[71]\d{7,8}$/.test(normalizedTeacherPhone);

  const handleWhatsAppNotify = () => {
    if (!createdOrder || !hasValidTeacherPhone) return;

    const text = encodeURIComponent(
      `السلام عليكم أستاذ ${teacher.full_name}، أنا الطالب (${createdOrder.student_name}).\nلقد قمت بحجز (${createdOrder.offering_title}) عبر المنصة الوطنية للتعليم الذكي (LMS Yemen).\nرقم الطلب: ${createdOrder.order_code}\nالتاريخ: ${createdOrder.booking_date} الساعة ${createdOrder.booking_time}\nالموضوع: ${createdOrder.topic_description || 'مراجعة المنهج وحل أسئلة الأتمتة'}\nيرجى تأكيد الموعد وإرسال رابط قاعة الجلسة التفاعلية.`
    );
    window.open(`https://wa.me/${normalizedTeacherPhone}?text=${text}`, '_blank');
  };

  const handleCopyOrderCode = () => {
    if (!createdOrder) return;
    copyTextToClipboard(createdOrder.order_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 3000);
  };

  const handleCopyAllDetails = () => {
    if (!createdOrder) return;
    const summary = `🇾🇪 حجز موعد جلسة تدريس خصوصية (منصة LMS Yemen)\nالأستاذ: ${teacher.full_name}\nكود الحجز: ${createdOrder.order_code}\nالباقة: ${createdOrder.offering_title}\nالتاريخ: ${createdOrder.booking_date} الساعة ${createdOrder.booking_time}\nالطالب: ${createdOrder.student_name} (${createdOrder.student_phone})\nطريقة الدفع: ${createdOrder.pricing_type === 'points' ? `${createdOrder.amount_points} نقطة 💎` : `${(createdOrder.amount_yer ?? 0).toLocaleString('ar-YE')} ر.ي`}`;
    copyTextToClipboard(summary);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 3000);
  };

  const handleResetAndClose = () => {
    setStep(1);
    setCreatedOrder(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleResetAndClose}
      title="حجز موعد جلسة دراسية تفاعلية"
      maxWidth="md"
    >
      <div className="space-y-5 text-right font-sans" dir="rtl">
        {/* Step Progression Bar (only for steps 1-4) */}
        {step < 5 && (
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center text-[11px] font-mono">
                {step}
              </span>
              <span className="text-slate-800 dark:text-slate-200">
                {step === 1 && '1. اختيار باقة الجلسة'}
                {step === 2 && '2. تحديد الموعد واليوم'}
                {step === 3 && '3. بيانات الطالب والأهداف'}
                {step === 4 && '4. تأكيد الطلب والدفع'}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-medium">الخطوة {step} من 4</span>
          </div>
        )}

        {/* Guest Lock Banner */}
        {(!user || isGuest || user?.id === GUEST_USER_ID) && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
              <span className="text-base">🔒</span>
              <div>
                <p className="font-bold">حجز الجلسات الخصوصية متاح للطلاب المسجلين</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">سجّل حسابك لحفظ مواعيدك مع الأستاذ {teacher.full_name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const currentPath = window.location.pathname + window.location.search;
                navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer shadow-sm transition-all"
            >
              تسجيل حساب مجاني 🚀
            </button>
          </div>
        )}

        {/* ── STEP 1: Choose Offering ────────────────────────────────────────── */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                اختر نوع الجلسة التعليمية مع الأستاذ {teacher.full_name}:
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                تُعقد الجلسات عبر قاعة البث التفاعلية المباشرة مع إمكانية مشاركة السبورة الذكية والتسجيل.
              </p>
            </div>

            <div className="space-y-2.5">
              {offerings.map(off => {
                const isSelected = selectedOffering?.id === off.id;
                return (
                  <div
                    key={off.id}
                    onClick={() => setSelectedOffering(off)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 shadow-md ring-1 ring-sky-500/30'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {off.title}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold shrink-0">
                          {off.duration_minutes} دقيقة
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 leading-relaxed font-medium">
                        {off.description}
                      </p>
                    </div>

                    <div className="text-left shrink-0">
                      <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 block font-mono">
                        {(off.price_yer ?? 0).toLocaleString('ar-YE')} ر.ي
                      </span>
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold block">
                        أو {off.price_points} 💎
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 flex justify-end">
              <Button
                variant="primary"
                size="md"
                onClick={() => setStep(2)}
                disabled={!selectedOffering}
                className="font-bold min-h-[44px]"
              >
                <span>المتابعة لاختيار الموعد</span>
                <ChevronLeft className="w-4 h-4 mr-1" />
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 2: Pick Available Slot & Date ──────────────────────────────── */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                اختر الموعد المناسب من جدول توفر الأستاذ:
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                الباقة المختارة: <strong className="text-sky-600 dark:text-sky-400">{selectedOffering?.title}</strong> ({selectedOffering?.duration_minutes} دقيقة)
              </p>
            </div>

            {/* Availability Slots Grid */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                المواعيد الأسبوعية المتاحة للأستاذ:
              </label>
              {availability.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium">
                  لم يحدد الأستاذ فترات أسبوعية ثابتة، يمكنك تحديد التاريخ والوقت المناسبين لك أدناه مباشرة.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {availability.map(slot => {
                    const isSelected = selectedSlot?.id === slot.id;
                    const isBooked = bookedSlots.some(b => b.date === bookingDate && b.time === slot.start_time);
                    return (
                      <button
                        type="button"
                        key={slot.id}
                        disabled={isBooked}
                        onClick={() => {
                          if (!isBooked) {
                            setSelectedSlot(slot);
                            setBookingTime(slot.start_time);
                          }
                        }}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          isBooked
                            ? 'opacity-60 bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 cursor-not-allowed'
                            : isSelected
                            ? 'bg-sky-600 text-white border-sky-600 shadow-md font-bold cursor-pointer'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400 cursor-pointer'
                        }`}
                      >
                        <span className="text-xs font-black block">
                          {ARABIC_DAYS[slot.day_of_week] || slot.day_of_week}
                        </span>
                        <span className="text-[11px] font-mono block mt-0.5" dir="ltr">
                          {slot.start_time} - {slot.end_time}
                        </span>
                        {isBooked && (
                          <span className="inline-block mt-1 text-[10px] font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/40 px-1.5 py-0.5 rounded">
                            محجوز ❌
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Specific Date & Time Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-sky-500" />
                  <span>تاريخ الجلسة المطلوب:</span>
                </label>
                <input
                  type="date"
                  value={bookingDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-500" />
                  <span>وقت البدء:</span>
                </label>
                <input
                  type="time"
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {bookedSlots.some(b => b.date === bookingDate && b.time === bookingTime) && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>هذا الموعد محجوز مسبقاً لدى الأستاذ في هذا التاريخ. يرجى اختيار موعد أو يوم آخر.</span>
              </div>
            )}

            <div className="pt-3 flex items-center justify-between">
              <Button variant="secondary" size="md" onClick={() => setStep(1)}>
                <ChevronRight className="w-4 h-4 ml-1" />
                <span>السابق</span>
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => setStep(3)}
                disabled={!bookingDate || !bookingTime || bookedSlots.some(b => b.date === bookingDate && b.time === bookingTime)}
                className="font-bold min-h-[44px]"
              >
                <span>المتابعة لبيانات الطالب</span>
                <ChevronLeft className="w-4 h-4 mr-1" />
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Student Details & Goals ─────────────────────────────────── */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                بيانات الطالب والأهداف التعليمية للجلسة:
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                ساعد الأستاذ على تحضير المحتوى وأسئلة الأتمتة المخصصة لاحتياجاتك.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">اسم الطالب الرباعي *</label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="مثال: أصيل محمد اليماني"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-500" />
                  <span>رقم الواتساب للتواصل وتأكيد الحجز *</span>
                </label>
                <input
                  type="tel"
                  value={studentPhone}
                  onChange={(e) => setStudentPhone(e.target.value)}
                  placeholder="مثال: 771234567"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                  dir="ltr"
                />
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">
                  أدخل رقم الهاتف لتأكيد الموعد واستلام رابط القاعة التفاعلية (7 أو 9 أرقام).
                </span>
              </div>

              {selectedOffering?.session_type !== 'one_on_one' && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-sky-500" />
                    <span>عدد الطلاب المشاركين في الحصة (الحد الأقصى {selectedOffering?.max_students || 6}):</span>
                  </label>
                  <select
                    value={numberOfStudents}
                    onChange={(e) => setNumberOfStudents(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {[...Array(selectedOffering?.max_students || 6)].map((_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1} {i === 0 ? 'طالب (أنا فقط)' : 'طلاب'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-sky-500" />
                  <span>المواضيع أو المسائل المحددة التي ترغب في مراجعتها:</span>
                </label>
                <textarea
                  value={topicDescription}
                  onChange={(e) => setTopicDescription(e.target.value)}
                  rows={3}
                  placeholder="مثال: أريد مراجعة الفصل الثالث (قوانين نيوتن وحركة المقذوفات) مع حل نماذج أسئلة وزارية لأتمتة 2024..."
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div className="pt-3 flex items-center justify-between">
              <Button variant="secondary" size="md" onClick={() => setStep(2)}>
                <ChevronRight className="w-4 h-4 ml-1" />
                <span>السابق</span>
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => setStep(4)}
                disabled={!studentName.trim() || studentPhone.replace(/[^\d]/g, '').length < 7}
                className="font-bold min-h-[44px]"
              >
                <span>المتابعة للدفع والتأكيد</span>
                <ChevronLeft className="w-4 h-4 mr-1" />
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 4: Payment Preference & Summary ────────────────────────────── */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                تأكيد حجز الجلسة واختيار طريقة الدفع:
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                راجع ملخص موعد الجلسة واختر الطريقة الأنسب لك.
              </p>
            </div>

            {/* Order Summary Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">الأستاذ:</span>
                <strong className="text-slate-900 dark:text-white font-bold">{teacher.full_name} ({teacher.specialization})</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">الباقة ونوع الجلسة:</span>
                <strong className="text-sky-600 dark:text-sky-400 font-bold">{selectedOffering?.title}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">الموعد والتاريخ:</span>
                <strong className="text-slate-900 dark:text-white font-bold font-mono">{bookingDate} الساعة {bookingTime} ({selectedOffering?.duration_minutes} دقيقة)</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">الطالب:</span>
                <span className="text-slate-900 dark:text-white font-bold">{studentName} ({studentPhone})</span>
              </div>
              {numberOfStudents > 1 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">عدد الطلاب:</span>
                  <span className="text-slate-900 dark:text-white font-bold">{numberOfStudents} طلاب</span>
                </div>
              )}
            </div>

            {/* Payment Options */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                اختر طريقة الدفع:
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Option A: Cash / Kuraimi / Hawala */}
                <div
                  onClick={() => setPricingType('yer')}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1 ${
                    pricingType === 'yer'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500/30'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-900 dark:text-white">تحويل نقدي / الكريمي</span>
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono">
                      {(currentPriceYer ?? 0).toLocaleString('ar-YE')} ر.ي
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                    يتم التحويل عبر الكريمي، ون كاش، أو الاتفاق مع الأستاذ بعد تأكيد الطلب.
                  </p>
                </div>

                {/* Option B: Points Wallet */}
                <div
                  onClick={() => hasEnoughPoints && setPricingType('points')}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1 ${
                    !hasEnoughPoints ? 'opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800/40 border-slate-200' :
                    pricingType === 'points'
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 ring-1 ring-amber-500/30'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      <span>رصيد النقاط 💎</span>
                    </span>
                    <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                      {currentPricePoints} نقطة
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                    رصيدك الحالي: <strong>{gemsBalance} نقطة</strong>.
                    {!hasEnoughPoints && ' (نقاطك غير كافية حالياً)'}
                  </p>
                </div>
              </div>
            </div>

            {userProfile?.role === 'teacher' && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />
                <span>حسابك مسجل كمعلم. حجز الجلسات التعليمية والدروس الخصوصية مخصص للطلاب وأولياء الأمور فقط.</span>
              </div>
            )}

            {submitError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="pt-3 flex items-center justify-between">
              <Button variant="secondary" size="md" onClick={() => setStep(3)}>
                <ChevronRight className="w-4 h-4 ml-1" />
                <span>السابق</span>
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={handleConfirmOrder}
                isLoading={submitting}
                disabled={userProfile?.role === 'teacher'}
                className="font-bold min-h-[44px]"
              >
                <Zap className="w-4 h-4 ml-1.5 text-amber-300" />
                <span>إرسال طلب الحجز الآن ✓</span>
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 5: Success & WhatsApp Notification ─────────────────────────── */}
        {step === 5 && createdOrder && (
          <div className="space-y-4 text-center py-3">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto border border-emerald-500/20">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-1">
              <h4 className="text-base font-black text-slate-900 dark:text-white">
                تم تسجيل طلب حجز الجلسة بنجاح! 🎉
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed font-medium">
                تم إرسال الطلب إلى الأستاذ <strong>{teacher.full_name}</strong>. يرجى إرسال تفاصيل الحجز عبر واتساب للتأكيد الفوري واستلام رابط قاعة البث.
              </p>
            </div>

            {/* Order Code Pill */}
            <div className="inline-flex items-center gap-2 p-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-bold">كود الحجز:</span>
              <strong className="text-sky-600 dark:text-sky-400 font-mono font-black text-sm">
                {createdOrder.order_code}
              </strong>
              <button
                type="button"
                onClick={handleCopyOrderCode}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                title="نسخ كود الحجز"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Direct WhatsApp Call-to-Action & Copy Action */}
            <div className="pt-2 flex flex-col gap-2.5 max-w-sm mx-auto">
              <button
                type="button"
                onClick={handleWhatsAppNotify}
                disabled={!hasValidTeacherPhone}
                className={`w-full py-3 px-4 rounded-2xl text-white text-xs font-black transition-all flex items-center justify-center gap-2 shadow-lg min-h-[44px] ${
                  hasValidTeacherPhone
                    ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/30 cursor-pointer active:scale-95'
                    : 'bg-slate-400 dark:bg-slate-700 cursor-not-allowed opacity-60'
                }`}
              >
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                <span>{hasValidTeacherPhone ? 'إرسال تفاصيل الحجز للأستاذ عبر واتساب 📱' : 'رقم واتساب الأستاذ غير متوفر'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyAllDetails}
                className="w-full py-2.5 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-300 dark:border-slate-700 min-h-[44px]"
              >
                {copiedAll ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                <span>{copiedAll ? 'تم نسخ كامل تفاصيل الحجز بنجاح!' : 'نسخ كامل تفاصيل الحجز للمشاركة'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleResetAndClose();
                  navigate('/my-bookings');
                }}
                className="w-full py-2.5 px-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-indigo-600/30 min-h-[44px]"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>متابعة حالة الطلب في قائمة حجوزاتي 📅</span>
              </button>

              <Button
                variant="outline"
                size="md"
                onClick={handleResetAndClose}
                className="font-bold min-h-[44px]"
              >
                إغلاق والعودة للملف
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
