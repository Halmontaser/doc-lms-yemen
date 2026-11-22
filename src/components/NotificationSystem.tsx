import React, { useState, useEffect, useRef } from 'react';
import { supabase, Notification } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { teacherService } from '../services/teacherService';
import { 
  Bell, 
  Check, 
  X, 
  Info, 
  AlertCircle, 
  CheckCircle, 
  AlertTriangle,
  Share2,
  Phone,
  MessageCircle,
  ExternalLink,
  CheckCheck,
  Trash2,
  Settings,
  Calendar,
  Sparkles,
  Video
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, getAppOrigin } from '../lib/utils';

const DEFAULT_DEMO_NOTIFICATIONS: Notification[] = [
  {
    id: 'demo-notif-1',
    user_id: 'current-user',
    tenant_id: 'general',
    title: '🎁 تم تفعيل فترة الدخول المجاني لـ 4 أشهر!',
    message: 'بمناسبة إطلاق المنصة، جميع الدروس والحلول النموذجية متاحة مجاناً لجميع الطلاب وأولياء الأمور.',
    type: 'success',
    read: false,
    link: '/subscriptions',
    created_at: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
  },
  {
    id: 'demo-notif-2',
    user_id: 'current-user',
    tenant_id: 'general',
    title: '💎 هدية ترحيبية: 100 نقطة في محفظتك',
    message: 'مبروك! تمت إضافة نقاط مجانية إلى محفظتك لتجربة الإهداءات وفتح مميزات الذكاء الاصطناعي.',
    type: 'info',
    read: false,
    link: '/social',
    created_at: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
  },
  {
    id: 'demo-notif-3',
    user_id: 'current-user',
    tenant_id: 'general',
    title: '📚 مصدر دراسي جديد: ملخص الرياضيات 2025',
    message: 'قام زملاؤك بنشر ملخص شامل في المركز الاجتماعي، تفضل بالاطلاع وتحميل الملف.',
    type: 'info',
    read: true,
    link: '/social',
    created_at: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
  }
];

export const NotificationSystem: React.FC = () => {
  const { user, profile, activeTenant } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [showSettings, setShowSettings] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        setIsOpen(false);
        setShowSettings(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setShowSettings(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // WhatsApp notification recipient phone (parent or student phone)
  const [whatsappPhone, setWhatsappPhone] = useState<string>(() => {
    return localStorage.getItem('lms_whatsapp_notify_phone') || profile?.whatsapp || profile?.phone || '';
  });

  useEffect(() => {
    if (profile?.whatsapp && !localStorage.getItem('lms_whatsapp_notify_phone')) {
      setWhatsappPhone(profile.whatsapp);
    }
  }, [profile]);

  useEffect(() => {
    fetchNotifications();

    if (!user) return;

    // Subscribe to real-time notifications
    const subscription = supabase
      .channel(`notifications:${user.id}_${Math.random().toString(36).substring(7)}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newNotification = payload.new as Notification;
          setNotifications((prev) => [newNotification, ...prev]);
          setUnreadCount((prev) => prev + 1);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const updatedNotification = payload.new as Notification;
          setNotifications((prev) =>
            prev.map((n) => (n.id === updatedNotification.id ? updatedNotification : n))
          );
          if (updatedNotification.read) {
            setUnreadCount((prev) => Math.max(0, prev - 1));
          }
        }
      )
      .subscribe();

    // 2. Subscribe to realtime booking events (orders created / status updated)
    const unsubscribeBookings = teacherService.subscribeToBookingOrders({
      teacherId: user?.id,
      studentId: user?.id,
      onOrderCreated: (order) => {
        const isTargetTeacher = profile?.role === 'teacher' || user?.id === order.teacher_id || user?.id === order.teacher_user_id;
        if (isTargetTeacher) {
          const newNotif: Notification = {
            id: `notif-booking-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            tenant_id: activeTenant?.id || 'general',
            user_id: user?.id || 'teacher',
            title: 'طلب حجز جلسة تدريس جديدة ⚡',
            message: `طلب الطالب ${order.student_name} حجز موعد (${order.offering_title}) بتاريخ ${order.booking_date} الساعة ${order.booking_time}.`,
            type: 'info',
            read: false,
            link: '/teacher-dashboard?tab=tutoring',
            created_at: new Date().toISOString()
          };
          setNotifications((prev) => [newNotif, ...prev.filter(n => n.id !== newNotif.id)]);
          setUnreadCount((prev) => prev + 1);
        }
      },
      onOrderUpdated: (order) => {
        const isTargetStudent = user?.id === order.student_id;
        if (isTargetStudent) {
          const newNotif: Notification = {
            id: `notif-status-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            tenant_id: activeTenant?.id || 'general',
            user_id: user?.id || 'student',
            title: order.status === 'confirmed' ? 'تم تأكيد موعد جلستك الدراسية بنجاح! 🎉' : 'تحديث حالة الحجز',
            message: order.status === 'confirmed' 
              ? `أكّد الأستاذ ${order.teacher_name || ''} موعد جلسة (${order.offering_title}). يمكنك الآن الانضمام لقاعة البث المباشر.`
              : `تم تحديث حالة طلبك ${order.order_code} إلى: ${order.status}`,
            type: order.status === 'confirmed' ? 'success' : 'info',
            read: false,
            link: order.meeting_link || '/teachers',
            created_at: new Date().toISOString()
          };
          setNotifications((prev) => [newNotif, ...prev.filter(n => n.id !== newNotif.id)]);
          setUnreadCount((prev) => prev + 1);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
      unsubscribeBookings();
    };
  }, [user, activeTenant, profile?.role]);

  const getLocalNotifications = (): Notification[] => {
    try {
      const saved = localStorage.getItem('lms_local_notifications');
      return saved ? JSON.parse(saved) : DEFAULT_DEMO_NOTIFICATIONS;
    } catch {
      return DEFAULT_DEMO_NOTIFICATIONS;
    }
  };

  const fetchNotifications = async () => {
    if (!user) {
      const local = getLocalNotifications();
      setNotifications(local);
      setUnreadCount(local.filter(n => !n.read).length);
      return;
    }

    try {
      let query = supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id);

      if (activeTenant) {
        query = query.eq('tenant_id', activeTenant.id);
      }

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(30);

      if (error || !data || data.length === 0) {
        const local = getLocalNotifications();
        setNotifications(local);
        setUnreadCount(local.filter(n => !n.read).length);
        return;
      }

      setNotifications(data);
      setUnreadCount(data.filter((n) => !n.read).length);
    } catch (err) {
      const local = getLocalNotifications();
      setNotifications(local);
      setUnreadCount(local.filter(n => !n.read).length);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      if (user) {
        await supabase.from('notifications').update({ read: true, is_read: true }).eq('id', id);
      }
    } catch {
      // local fallback
    }

    const updated = notifications.map(n => n.id === id ? { ...n, read: true, is_read: true } : n);
    setNotifications(updated);
    setUnreadCount(updated.filter(n => !n.read && !(n as any).is_read).length);
    localStorage.setItem('lms_local_notifications', JSON.stringify(updated));
  };

  const markAllAsRead = async () => {
    try {
      if (user) {
        await supabase.rpc('mark_all_notifications_read');
        await supabase
          .from('notifications')
          .update({ read: true, is_read: true })
          .eq('user_id', user.id);
      }
    } catch {
      // local fallback
    }

    const updated = notifications.map(n => ({ ...n, read: true, is_read: true }));
    setNotifications(updated);
    setUnreadCount(0);
    localStorage.setItem('lms_local_notifications', JSON.stringify(updated));
  };

  const deleteNotification = (id: string) => {
    const updated = notifications.filter(n => n.id !== id);
    setNotifications(updated);
    setUnreadCount(updated.filter(n => !n.read).length);
    localStorage.setItem('lms_local_notifications', JSON.stringify(updated));
  };

  const saveWhatsappPhone = (phone: string) => {
    setWhatsappPhone(phone);
    localStorage.setItem('lms_whatsapp_notify_phone', phone.trim());
  };

  const shareToWhatsApp = (notification: Notification) => {
    const cleanPhone = whatsappPhone.replace(/\D/g, '');
    const dateStr = new Date(notification.created_at).toLocaleDateString('ar-YE');
    
    const message = 
      `🔔 *تنبيه من منصة المنهج اليمني التفاعلي* 🇾🇪\n\n` +
      `📌 *${notification.title}*\n` +
      `📝 ${notification.message}\n` +
      `⏰ التاريخ: ${dateStr}\n` +
      (notification.link ? `\n🔗 *رابط المتابعة:* ${getAppOrigin()}${notification.link.startsWith('/') ? '' : '/'}${notification.link}\n` : '\n') +
      `✨ منصة المنهج الذكي - نحو بيئة تعليمية متكاملة`;

    const encoded = encodeURIComponent(message);
    const targetUrl = cleanPhone 
      ? `https://wa.me/${cleanPhone}?text=${encoded}` 
      : `https://wa.me/?text=${encoded}`;

    window.open(targetUrl, '_blank');
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'booking':
      case 'booking_status':
        return <div className="p-2 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400"><Calendar className="w-4 h-4" /></div>;
      case 'points':
        return <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"><Sparkles className="w-4 h-4" /></div>;
      case 'session':
        return <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"><Video className="w-4 h-4" /></div>;
      case 'success': 
        return <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"><CheckCircle className="w-4 h-4" /></div>;
      case 'warning': 
        return <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"><AlertTriangle className="w-4 h-4" /></div>;
      case 'error': 
        return <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"><AlertCircle className="w-4 h-4" /></div>;
      default: 
        return <div className="p-2 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400"><Info className="w-4 h-4" /></div>;
    }
  };

  const displayedNotifications = notifications.filter(n => {
    if (filter === 'unread') return !n.read;
    return true;
  });

  return (
    <div className="relative" dir="rtl">
      {/* Bell Button */}
      <button
        ref={triggerRef}
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer"
        title="التنبيهات والإشعارات"
        aria-label="قائمة التنبيهات"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-black flex items-center justify-center rounded-full border-2 border-slate-900 animate-pulse">
            {unreadCount > 99 ? '+99' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/10 dark:bg-black/30 backdrop-blur-[1px]"
              onMouseDown={() => {
                setIsOpen(false);
                setShowSettings(false);
              }}
              onClick={() => {
                setIsOpen(false);
                setShowSettings(false);
              }}
            />
            <motion.div
              ref={popoverRef}
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden text-right"
            >
              {/* Popover Header */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/60">
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>مركز التنبيهات</span>
                  </h3>
                  {unreadCount > 0 && (
                    <span className="bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 text-[10px] font-black px-2 py-0.5 rounded-full">
                      {unreadCount} جديد
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>قراءة الكل</span>
                    </button>
                  )}
                  <button
                    onClick={() => setShowSettings(!showSettings)}
                    className={cn(
                      "p-1.5 rounded-lg transition-all cursor-pointer",
                      showSettings ? "bg-indigo-100 dark:bg-indigo-900 text-indigo-600" : "text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    )}
                    title="إعدادات واتساب"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* WhatsApp Linking Settings Drawer */}
              <AnimatePresence>
                {showSettings && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-3.5 bg-emerald-50/80 dark:bg-emerald-950/30 border-b border-emerald-100 dark:border-emerald-800/40 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-black text-emerald-800 dark:text-emerald-300">
                      <span className="flex items-center gap-1.5">
                        <MessageCircle className="w-4 h-4 text-emerald-600" />
                        <span>رقم واتساب ولي الأمر / الطالب</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400">
                      عند النقر على زر واتساب، سيتم إرسال التقرير والتنبيه فورياً إلى هذا الرقم:
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="tel"
                        placeholder="مثال: 967770000000"
                        value={whatsappPhone}
                        onChange={(e) => saveWhatsappPhone(e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 rounded-xl text-xs font-bold outline-none dir-ltr text-left"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Filter Tabs */}
              <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-100 dark:border-slate-800 text-xs font-bold">
                <button
                  onClick={() => setFilter('all')}
                  className={cn(
                    "px-2.5 py-1 rounded-lg transition-all",
                    filter === 'all' 
                      ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black" 
                      : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  جميع التنبيهات ({notifications.length})
                </button>
                <button
                  onClick={() => setFilter('unread')}
                  className={cn(
                    "px-2.5 py-1 rounded-lg transition-all",
                    filter === 'unread' 
                      ? "bg-rose-600 text-white font-black" 
                      : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  غير المقروءة ({unreadCount})
                </button>
              </div>

              {/* Notification List */}
              <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {displayedNotifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    <Bell className="w-8 h-8 mx-auto mb-2 opacity-30 text-slate-400" />
                    <p className="font-bold text-xs">لا توجد تنبيهات في هذا القسم حالياً ✨</p>
                  </div>
                ) : (
                  displayedNotifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={cn(
                        "p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-start gap-3 relative group",
                        !notification.read ? "bg-indigo-50/40 dark:bg-indigo-950/20" : ""
                      )}
                    >
                      <div className="shrink-0 mt-0.5">
                        {getIcon(notification.type)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1">
                          <h4 className={cn(
                            "text-xs font-bold text-slate-900 dark:text-white leading-snug",
                            !notification.read && "font-black text-indigo-950 dark:text-indigo-200"
                          )}>
                            {notification.title}
                          </h4>
                          {!notification.read && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0 mt-1" />
                          )}
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                          {notification.message}
                        </p>

                        <div className="flex items-center justify-between mt-2.5 pt-1.5 border-t border-slate-100/60 dark:border-slate-800/60">
                          <span className="text-[10px] text-slate-400 font-medium">
                            {new Date(notification.created_at).toLocaleDateString('ar-YE', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>

                          {/* Quick Actions: WhatsApp Share + Open Link + Mark Read */}
                          <div className="flex items-center gap-1.5">
                            {/* WhatsApp Share Button */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                shareToWhatsApp(notification);
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 text-[10px] font-black flex items-center gap-1 border border-emerald-200/60 dark:border-emerald-800/60 transition-all cursor-pointer active:scale-95"
                              title="إرسال إلى واتساب"
                            >
                              <MessageCircle className="w-3 h-3 text-emerald-600" />
                              <span>واتساب 📲</span>
                            </button>

                            {/* Open Link */}
                            {notification.link && (
                              <a
                                href={notification.link}
                                onClick={() => {
                                  if (!notification.read) markAsRead(notification.id);
                                  setIsOpen(false);
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                                title="فتح الرابط"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}

                            {/* Mark Read Check */}
                            {!notification.read && (
                              <button
                                onClick={() => markAsRead(notification.id)}
                                className="p-1 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-all cursor-pointer"
                                title="تحديد كمقروء"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                            )}

                            {/* Delete */}
                            <button
                              onClick={() => deleteNotification(notification.id)}
                              className="p-1 rounded-lg text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              title="حذف التنبيه"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Popover Footer */}
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 text-center">
                <p className="text-[10px] text-slate-400 font-bold">
                  منصة المنهج التفاعلي اليمني • جميع الإشعارات مشفرة ومؤمنة 🔒
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
