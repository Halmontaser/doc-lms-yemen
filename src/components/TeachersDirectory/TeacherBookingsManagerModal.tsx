import React, { useState, useEffect } from 'react';
import { 
  ShoppingBag, 
  Clock, 
  Calendar, 
  Users, 
  Check, 
  X, 
  Send, 
  ExternalLink, 
  Plus, 
  Trash2, 
  Edit3, 
  Sliders, 
  CheckCircle2, 
  Radio, 
  Sparkles,
  Phone,
  FileText,
  Video,
  Copy
} from 'lucide-react';
import { Modal, Button, WhatsAppIcon } from '../ui';
import { copyTextToClipboard } from '../../lib/clipboard';
import { 
  TeacherProfile, 
  TeacherTutoringOffering, 
  TeacherAvailabilitySlot, 
  TeacherBookingOrder, 
  teacherService 
} from '../../services/teacherService';

export interface TeacherBookingsManagerModalProps {
  teacher: TeacherProfile;
  isOpen: boolean;
  onClose: () => void;
  onUpdate?: () => void;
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

export const TeacherBookingsManagerModal: React.FC<TeacherBookingsManagerModalProps> = ({
  teacher,
  isOpen,
  onClose,
  onUpdate
}) => {
  const [activeTab, setActiveTab] = useState<'orders' | 'offerings' | 'schedule'>('orders');
  const [orders, setOrders] = useState<TeacherBookingOrder[]>([]);
  const [offerings, setOfferings] = useState<TeacherTutoringOffering[]>([]);
  const [availability, setAvailability] = useState<TeacherAvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'confirmed'>('all');

  // New offering form state
  const [isAddingOffering, setIsAddingOffering] = useState(false);
  const [offTitle, setOffTitle] = useState('');
  const [offDescription, setOffDescription] = useState('');
  const [offType, setOffType] = useState<'one_on_one' | 'small_group' | 'exam_workshop'>('one_on_one');
  const [offDuration, setOffDuration] = useState(60);
  const [offPriceYer, setOffPriceYer] = useState(4000);
  const [offPricePoints, setOffPricePoints] = useState(60);
  const [offMaxStudents, setOffMaxStudents] = useState(1);
  const [offFeatures, setOffFeatures] = useState('');

  // New slot form state
  const [isAddingSlot, setIsAddingSlot] = useState(false);
  const [slotDay, setSlotDay] = useState<'saturday' | 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday'>('saturday');
  const [slotStartTime, setSlotStartTime] = useState('16:00');
  const [slotEndTime, setSlotEndTime] = useState('18:00');

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [copiedMeetingId, setCopiedMeetingId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordList, offList, availList] = await Promise.all([
        teacherService.getTeacherBookingOrders(teacher.id),
        teacherService.getTeacherOfferings(teacher.id),
        teacherService.getTeacherAvailability(teacher.id)
      ]);
      setOrders(ordList);
      setOfferings(offList);
      setAvailability(availList);
    } catch (e) {
      console.warn('TeacherBookingsManagerModal load error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, teacher.id]);

  const handleConfirmOrder = async (order: TeacherBookingOrder) => {
    setActionLoadingId(order.id);
    try {
      const updated = await teacherService.updateBookingOrderStatus(order.id, 'confirmed');
      setOrders(prev => prev.map(o => o.id === order.id ? updated : o));
      if (onUpdate) onUpdate();
    } catch (e) {
      console.warn('Confirm order error:', e);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineOrder = async (order: TeacherBookingOrder) => {
    setActionLoadingId(order.id);
    try {
      const updated = await teacherService.updateBookingOrderStatus(order.id, 'declined', {
        teacherNotes: 'نعتذر، تم الاعتذار عن هذا الموعد لانشغال الأستاذ. يرجى اختيار موعد بديل.'
      });
      setOrders(prev => prev.map(o => o.id === order.id ? updated : o));
      if (onUpdate) onUpdate();
    } catch (e) {
      console.warn('Decline order error:', e);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleWhatsAppStudent = (order: TeacherBookingOrder) => {
    const cleanPhone = (order.student_phone || '').replace(/[^\d]/g, '');
    if (cleanPhone.length < 7) return;
    const phone = cleanPhone.startsWith('967') ? cleanPhone : `967${cleanPhone.replace(/^0+/, '')}`;

    const meetingLink = order.meeting_link ? `${window.location.origin}${order.meeting_link}` : `${window.location.origin}/session/tutor-${order.order_code.toLowerCase()}`;
    const text = encodeURIComponent(
      `السلام عليكم أخي الطالب (${order.student_name})، أنا الأستاذ (${teacher.full_name}).\nتم تأكيد موعد حصتك الخاصة (${order.offering_title}) بتاريخ ${order.booking_date} الساعة ${order.booking_time}.\nرابط قاعة البث التفاعلية المباشرة:\n${meetingLink}\nأتمنى لك كل التوفيق والتميز!`
    );
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  const handleCopyMeetingLink = (order: TeacherBookingOrder) => {
    const meetingLink = order.meeting_link ? `${window.location.origin}${order.meeting_link}` : `${window.location.origin}/session/tutor-${order.order_code.toLowerCase()}`;
    copyTextToClipboard(meetingLink);
    setCopiedMeetingId(order.id);
    setTimeout(() => setCopiedMeetingId(null), 2500);
  };

  const handleSaveOffering = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offTitle.trim()) return;

    const feats = offFeatures.split('\n').map(f => f.trim()).filter(Boolean);
    try {
      const created = await teacherService.saveTeacherOffering(teacher.id, {
        title: offTitle.trim(),
        description: offDescription.trim(),
        session_type: offType,
        subject: teacher.specialization || 'الفيزياء',
        grade: '12',
        duration_minutes: Number(offDuration) || 60,
        price_yer: Number(offPriceYer) || 0,
        price_points: Number(offPricePoints) || 0,
        max_students: Number(offMaxStudents) || 1,
        features: feats.length > 0 ? feats : ['شرح مخصص', 'نماذج أتمتة وزارية'],
        is_active: true
      });
      setOfferings(prev => [created, ...prev.filter(o => o.id !== created.id)]);
      setIsAddingOffering(false);
      setOffTitle('');
      setOffDescription('');
      setOffFeatures('');
    } catch (err) {
      console.warn('Save offering error:', err);
    }
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const newSlot: TeacherAvailabilitySlot = {
      id: `slot-${Date.now()}`,
      teacher_id: teacher.id,
      day_of_week: slotDay,
      start_time: slotStartTime,
      end_time: slotEndTime,
      slot_type: 'any',
      is_active: true
    };
    const nextList = [...availability, newSlot];
    try {
      await teacherService.saveTeacherAvailability(teacher.id, nextList);
      setAvailability(nextList);
      setIsAddingSlot(false);
    } catch (err) {
      console.warn('Save slot error:', err);
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    const nextList = availability.filter(s => s.id !== slotId);
    try {
      await teacherService.saveTeacherAvailability(teacher.id, nextList);
      setAvailability(nextList);
    } catch (err) {
      console.warn('Delete slot error:', err);
    }
  };

  const displayedOrders = orders.filter(o => {
    if (orderFilter === 'pending') return o.status === 'pending';
    if (orderFilter === 'confirmed') return o.status === 'confirmed';
    return true;
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="إدارة متجر الحصص الخصوصية والمواعيد"
      maxWidth="lg"
    >
      <div className="space-y-5 text-right font-sans" dir="rtl">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'orders'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>طلبات الحجز الواردة</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/20 text-white font-mono">
              {orders.filter(o => o.status === 'pending').length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('offerings')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'offerings'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>باقات المتجر والأسعار</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/20 text-white font-mono">
              {offerings.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'schedule'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>جدول التوفر الأسبوعي</span>
          </button>
        </div>

        {/* ── TAB 1: Orders / Incoming Requests ──────────────────────────────── */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(['all', 'pending', 'confirmed'] as const).map(filterKey => (
                  <button
                    key={filterKey}
                    type="button"
                    onClick={() => setOrderFilter(filterKey)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      orderFilter === filterKey
                        ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {filterKey === 'all' && 'جميع الطلبات'}
                    {filterKey === 'pending' && 'قيد المراجعة ⏳'}
                    {filterKey === 'confirmed' && 'المؤكدة ✓'}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">جاري تحميل الطلبات...</div>
            ) : displayedOrders.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 text-xs font-medium">
                لا توجد طلبات حجز مسجلة حالياً في هذا القسم.
              </div>
            ) : (
              <div className="space-y-3">
                {displayedOrders.map(order => {
                  const isPending = order.status === 'pending';
                  const isConfirmed = order.status === 'confirmed';

                  return (
                    <div
                      key={order.id}
                      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <strong className="text-sm font-black text-slate-900 dark:text-white">
                              {order.student_name}
                            </strong>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                              {order.student_phone}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isConfirmed
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : isPending
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}>
                              {isConfirmed ? 'مؤكدة ✓' : isPending ? 'قيد المراجعة ⏳' : 'ملغية/معتذر عنها'}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-sky-600 dark:text-sky-400">
                            {order.offering_title} • الصف {order.grade || '12'}
                          </p>
                        </div>

                        <div className="text-left shrink-0">
                          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 block font-mono">
                            {order.amount_yer ? `${order.amount_yer.toLocaleString('ar-YE')} ر.ي` : `${order.amount_points} 💎`}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {order.order_code}
                          </span>
                        </div>
                      </div>

                      {/* Scheduled Time & Details */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850 text-xs font-medium border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Calendar className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          <span>{order.booking_date}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>الساعة {order.booking_time} ({order.duration_minutes} د)</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Users className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{order.number_of_students} طالب</span>
                        </div>
                      </div>

                      {order.topic_description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-850 p-2 rounded-xl leading-relaxed">
                          <strong className="text-slate-800 dark:text-slate-200 block font-bold">ملاحظات الطالب وأهدافه:</strong>
                          {order.topic_description}
                        </p>
                      )}

                      {/* Action buttons */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleWhatsAppStudent(order)}
                            disabled={(order.student_phone || '').replace(/[^\d]/g, '').length < 7}
                            className={`px-3 py-1.5 border rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                              (order.student_phone || '').replace(/[^\d]/g, '').length < 7
                                ? 'bg-slate-700/20 text-slate-500 border-slate-700/30 cursor-not-allowed opacity-60'
                                : 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border-emerald-500/30 cursor-pointer'
                            }`}
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{(order.student_phone || '').replace(/[^\d]/g, '').length >= 7 ? 'مراسلة واتساب' : 'الرقم غير متوفر'}</span>
                          </button>

                          {order.meeting_link && (
                            <>
                              <a
                                href={order.meeting_link}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 min-h-[36px]"
                              >
                                <Video className="w-3.5 h-3.5" />
                                <span>دخول قاعة الجلسة</span>
                              </a>

                              <button
                                type="button"
                                onClick={() => handleCopyMeetingLink(order)}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border border-slate-300 dark:border-slate-700 min-h-[36px]"
                                title="نسخ رابط قاعة الجلسة التفاعلية"
                              >
                                {copiedMeetingId === order.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedMeetingId === order.id ? 'تم النسخ ✓' : 'نسخ رابط القاعة'}</span>
                              </button>
                            </>
                          )}
                        </div>

                        {isPending && (
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="primary"
                              size="sm"
                              isLoading={actionLoadingId === order.id}
                              onClick={() => handleConfirmOrder(order)}
                              className="font-bold"
                            >
                              <Check className="w-3.5 h-3.5 ml-1" />
                              <span>قبول وتأكيد ✓</span>
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              isLoading={actionLoadingId === order.id}
                              onClick={() => handleDeclineOrder(order)}
                              className="font-bold"
                            >
                              <X className="w-3.5 h-3.5 ml-1" />
                              <span>اعتذار</span>
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: Offerings / Store Packages ─────────────────────────────── */}
        {activeTab === 'offerings' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                باقات التدريس الخصوصي والجماعي المعروضة في ملفك:
              </h4>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsAddingOffering(prev => !prev)}
                className="font-bold"
              >
                <Plus className="w-3.5 h-3.5 ml-1" />
                <span>{isAddingOffering ? 'إلغاء' : 'إضافة باقة جديدة'}</span>
              </Button>
            </div>

            {/* Add Offering Form */}
            {isAddingOffering && (
              <form onSubmit={handleSaveOffering} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 space-y-3">
                <h5 className="text-xs font-bold text-sky-500">إضافة باقة تدريس جديدة:</h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">عنوان الباقة *</label>
                    <input
                      type="text"
                      value={offTitle}
                      onChange={(e) => setOffTitle(e.target.value)}
                      placeholder="مثال: جلسة مراجعة وزارية شاملة"
                      required
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">نوع الجلسة</label>
                    <select
                      value={offType}
                      onChange={(e) => setOffType(e.target.value as any)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold"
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
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">السعر بنقاط المنصة (💎)</label>
                    <input
                      type="number"
                      value={offPricePoints}
                      onChange={(e) => setOffPricePoints(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">وصف الباقة</label>
                  <textarea
                    value={offDescription}
                    onChange={(e) => setOffDescription(e.target.value)}
                    rows={2}
                    placeholder="تفاصيل ما يتم تغطيته في الحصة..."
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">المميزات (ميزة في كل سطر)</label>
                  <textarea
                    value={offFeatures}
                    onChange={(e) => setOffFeatures(e.target.value)}
                    rows={2}
                    placeholder="شرح مخصص 1-on-1&#10;حل نماذج أتمتة وزارية&#10;تسجيل الحصة متاح"
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button variant="primary" size="sm" type="submit" className="font-bold min-h-[40px]">
                    حفظ ونشر الباقة
                  </Button>
                </div>
              </form>
            )}

            {/* Offerings List */}
            {offerings.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 text-xs font-medium space-y-2">
                <ShoppingBag className="w-8 h-8 mx-auto text-slate-400" />
                <p>لم تقم بإضافة باقات تدريس حتى الآن.</p>
                <div className="flex justify-center pt-1">
                  <Button variant="primary" size="sm" onClick={() => setIsAddingOffering(true)} className="font-bold min-h-[40px]">
                    <Plus className="w-3.5 h-3.5 ml-1" />
                    <span>إضافة أول باقة في المتجر</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {offerings.map(off => (
                  <div
                    key={off.id}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <h5 className="text-sm font-bold text-slate-900 dark:text-white">{off.title}</h5>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{off.description}</p>
                      <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 font-bold pt-1">
                        <span className="text-emerald-500 font-mono">{off.price_yer.toLocaleString('ar-YE')} ر.ي</span>
                        <span>•</span>
                        <span className="text-amber-500 font-mono">{off.price_points} 💎</span>
                        <span>•</span>
                        <span>{off.duration_minutes} دقيقة</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => teacherService.deleteTeacherOffering(off.id).then(() => setOfferings(prev => prev.filter(o => o.id !== off.id)))}
                      className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                      title="حذف الباقة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: Weekly Availability Schedule ────────────────────────────── */}
        {activeTab === 'schedule' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  جدول التوفر ومواعيد استقبال الجلسات الأسبوعية:
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  تظهر هذه الفترات للطلاب عند حجز المواعيد.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsAddingSlot(prev => !prev)}
                className="font-bold"
              >
                <Plus className="w-3.5 h-3.5 ml-1" />
                <span>{isAddingSlot ? 'إلغاء' : 'إضافة فترة جديدة'}</span>
              </Button>
            </div>

            {/* Add Slot Form */}
            {isAddingSlot && (
              <form onSubmit={handleSaveSlot} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 space-y-3">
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
                    إضافة الفترة إلى الجدول
                  </Button>
                </div>
              </form>
            )}

            {/* Slots List */}
            {availability.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 text-xs font-medium space-y-2">
                <Calendar className="w-8 h-8 mx-auto text-slate-400" />
                <p>لم تقم بإضافة فترات توفر أسبوعية بعد.</p>
                <div className="flex justify-center pt-1">
                  <Button variant="primary" size="sm" onClick={() => setIsAddingSlot(true)} className="font-bold min-h-[40px]">
                    <Plus className="w-3.5 h-3.5 ml-1" />
                    <span>إضافة أول فترة توفر</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availability.map(slot => (
                  <div
                    key={slot.id}
                    className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                  >
                    <div>
                      <strong className="text-xs font-black text-slate-900 dark:text-white block">
                        {ARABIC_DAYS[slot.day_of_week] || slot.day_of_week}
                      </strong>
                      <span className="text-xs font-mono font-bold text-sky-600 dark:text-sky-400" dir="ltr">
                        {slot.start_time} - {slot.end_time}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteSlot(slot.id)}
                      className="p-1.5 text-rose-400 hover:text-rose-500 cursor-pointer"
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
      </div>
    </Modal>
  );
};
