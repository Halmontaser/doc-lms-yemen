import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export interface AppNotification {
  id: string;
  user_id: string;
  actor_id?: string | null;
  actor_profile?: {
    full_name?: string;
    avatar_url?: string;
  };
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'booking' | 'booking_status' | 'session' | 'points' | 'social' | 'system' | string;
  read: boolean;
  is_read: boolean;
  link?: string | null;
  data?: Record<string, any>;
  metadata?: Record<string, any>;
  reference_id?: string | null;
  tenant_id?: string | null;
  category?: string;
  created_at: string;
}

export interface SendNotificationOptions {
  userId: string;
  title?: string;
  message: string;
  type?: string;
  link?: string | null;
  data?: Record<string, any>;
  referenceId?: string | null;
  actorId?: string | null;
  tenantId?: string | null;
  playChime?: boolean;
  showToast?: boolean;
}

export interface BookingCreatedNotificationPayload {
  orderId: string;
  studentName: string;
  courseTitle: string;
  scheduledDate?: string;
  scheduledTime?: string;
  studentPhone?: string;
  price?: number;
}

export interface BookingStatusNotificationPayload {
  orderId: string;
  teacherName: string;
  courseTitle: string;
  sessionToken?: string;
  sessionLink?: string;
  notes?: string;
}

export interface SessionLiveNotificationPayload {
  title: string;
  roomToken: string;
  hostName: string;
  courseSlug?: string;
}

/**
 * Synthesizes a clean, pleasant educational notification chime using the Web Audio API.
 * Does not depend on external mp3 assets, zero network latency.
 */
export function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 cheerful harmonic chord
    
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);

      gain.gain.setValueAtTime(0, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.12, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.45);
    });
  } catch {
    // AudioContext might be blocked until user interaction
  }
}

/**
 * Dispatches a lightweight custom DOM event so any toast listener can render feedback.
 */
export function dispatchNotificationToast(notification: Partial<AppNotification>) {
  if (typeof window === 'undefined') return;
  const evt = new CustomEvent('lms:notification-toast', { detail: notification });
  window.dispatchEvent(evt);
}

/**
 * Universal Cross-cutting React Hook for LMS Yemen notifications.
 * Connects to Supabase Database, Realtime Postgres Changes, Broadcast Channels, and Local Storage.
 */
export function useAppNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const isMountedRef = useRef<boolean>(true);

  // Helper to read from local storage fallback
  const getLocalNotifications = useCallback((): AppNotification[] => {
    try {
      const raw = localStorage.getItem('lms_local_notifications');
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  }, []);

  // Synchronize state and calculate unread count
  const syncState = useCallback((items: AppNotification[]) => {
    if (!isMountedRef.current) return;
    setNotifications(items);
    const unread = items.filter(n => !n.read && !n.is_read).length;
    setUnreadCount(unread);
  }, []);

  // Fetch notifications from Supabase with fallback to localStorage
  const fetchNotifications = useCallback(async () => {
    if (!user) {
      const local = getLocalNotifications();
      syncState(local);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('notifications')
        .select(`
          id,
          user_id,
          actor_id,
          title,
          message,
          type,
          read,
          is_read,
          link,
          data,
          metadata,
          reference_id,
          tenant_id,
          category,
          created_at,
          actor_profile:actor_id(full_name, avatar_url)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(40);

      if (error || !data) {
        const local = getLocalNotifications();
        syncState(local);
      } else {
        const parsed: AppNotification[] = data.map((item: any) => ({
          ...item,
          read: item.read ?? item.is_read ?? false,
          is_read: item.is_read ?? item.read ?? false,
          data: item.data || item.metadata || {},
          metadata: item.metadata || item.data || {}
        }));

        // Merge with any fresh local items
        const local = getLocalNotifications();
        const mergedMap = new Map<string, AppNotification>();
        parsed.forEach(p => mergedMap.set(p.id, p));
        local.forEach(l => {
          if (!mergedMap.has(l.id) && (l.user_id === user.id || !l.user_id)) {
            mergedMap.set(l.id, l);
          }
        });

        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        syncState(merged);
      }
    } catch {
      const local = getLocalNotifications();
      syncState(local);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [user, getLocalNotifications, syncState]);

  // Initial load
  useEffect(() => {
    isMountedRef.current = true;
    fetchNotifications();
    return () => {
      isMountedRef.current = false;
    };
  }, [fetchNotifications]);

  // Realtime Subscriptions (Postgres Changes + Multi-tab Broadcast)
  useEffect(() => {
    if (!user?.id) return;

    // 1. Postgres Changes Channel
    const dbChannel = supabase
      .channel(`user-notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          const newRow = payload.new as AppNotification;
          playNotificationChime();
          dispatchNotificationToast(newRow);
          fetchNotifications();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    // 2. Broadcast Channel for zero-latency multi-client/multi-tab events
    const broadcastChannel = supabase
      .channel('app-notifications-broadcast')
      .on('broadcast', { event: 'notification_created' }, (payload: any) => {
        const item = payload?.payload;
        if (item && (item.user_id === user.id || item.target_user_id === user.id)) {
          playNotificationChime();
          dispatchNotificationToast(item);
          fetchNotifications();
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(dbChannel);
      supabase.removeChannel(broadcastChannel);
    };
  }, [user?.id, fetchNotifications]);

  // ---------------- Core Action Methods ---------------- //

  /**
   * Dispatch a notification to any user in the system.
   */
  const sendNotification = useCallback(
    async (options: SendNotificationOptions): Promise<AppNotification | null> => {
      const {
        userId,
        title = 'إشعار جديد',
        message,
        type = 'info',
        link = null,
        data = {},
        referenceId = null,
        actorId = user?.id || null,
        tenantId = null,
        playChime = false,
        showToast = false
      } = options;

      const fallbackId = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newNotification: AppNotification = {
        id: fallbackId,
        user_id: userId,
        actor_id: actorId,
        title,
        message,
        type,
        read: false,
        is_read: false,
        link,
        data,
        metadata: data,
        reference_id: referenceId,
        tenant_id: tenantId,
        created_at: new Date().toISOString()
      };

      // 1. Local fallback persistence
      try {
        const currentLocal = getLocalNotifications();
        const updatedLocal = [newNotification, ...currentLocal.slice(0, 50)];
        localStorage.setItem('lms_local_notifications', JSON.stringify(updatedLocal));
      } catch {}

      // 2. Immediate audio/toast if requested for local caller
      if (playChime) playNotificationChime();
      if (showToast) dispatchNotificationToast(newNotification);

      // 3. Supabase RPC atomic insertion
      try {
        const { data: rpcData, error: rpcError } = await supabase.rpc('send_app_notification', {
          p_user_id: userId,
          p_title: title,
          p_message: message,
          p_type: type,
          p_link: link,
          p_data: data,
          p_actor_id: actorId,
          p_reference_id: referenceId,
          p_tenant_id: tenantId
        });

        if (!rpcError && rpcData) {
          newNotification.id = rpcData.id;
        } else {
          // Direct fallback insert
          await supabase.from('notifications').insert({
            user_id: userId,
            actor_id: actorId,
            title,
            message,
            type,
            link,
            data,
            metadata: data,
            reference_id: referenceId,
            tenant_id: tenantId,
            read: false,
            is_read: false
          });
        }
      } catch (err) {
        console.warn('sendNotification Supabase insert fallback to local storage:', err);
      }

      // 4. Broadcast to other tabs & listeners in 0ms
      try {
        const broadcastChannel = supabase.channel('app-notifications-broadcast');
        broadcastChannel.send({
          type: 'broadcast',
          event: 'notification_created',
          payload: newNotification
        });
      } catch {}

      return newNotification;
    },
    [user?.id, getLocalNotifications]
  );

  /**
   * Mark a notification as read (updates both read & is_read).
   */
  const markAsRead = useCallback(
    async (id: string) => {
      // Optimistic update
      const updated = notifications.map(n =>
        n.id === id ? { ...n, read: true, is_read: true } : n
      );
      syncState(updated);

      try {
        const local = getLocalNotifications().map(n =>
          n.id === id ? { ...n, read: true, is_read: true } : n
        );
        localStorage.setItem('lms_local_notifications', JSON.stringify(local));
      } catch {}

      if (user?.id) {
        try {
          await supabase
            .from('notifications')
            .update({ read: true, is_read: true })
            .eq('id', id);
        } catch (err) {
          console.warn('Failed to update notification read in DB:', err);
        }
      }
    },
    [notifications, syncState, getLocalNotifications, user?.id]
  );

  /**
   * Mark all notifications as read for current user.
   */
  const markAllAsRead = useCallback(async () => {
    const updated = notifications.map(n => ({ ...n, read: true, is_read: true }));
    syncState(updated);

    try {
      const local = getLocalNotifications().map(n => ({ ...n, read: true, is_read: true }));
      localStorage.setItem('lms_local_notifications', JSON.stringify(local));
    } catch {}

    if (user?.id) {
      try {
        const { error } = await supabase.rpc('mark_all_notifications_read');
        if (error) {
          await supabase
            .from('notifications')
            .update({ read: true, is_read: true })
            .eq('user_id', user.id);
        }
      } catch (err) {
        console.warn('Failed to mark all notifications read:', err);
      }
    }
  }, [notifications, syncState, getLocalNotifications, user?.id]);

  /**
   * Delete a notification.
   */
  const deleteNotification = useCallback(
    async (id: string) => {
      const updated = notifications.filter(n => n.id !== id);
      syncState(updated);

      try {
        const local = getLocalNotifications().filter(n => n.id !== id);
        localStorage.setItem('lms_local_notifications', JSON.stringify(local));
      } catch {}

      if (user?.id) {
        try {
          await supabase.from('notifications').delete().eq('id', id);
        } catch (err) {
          console.warn('Failed to delete notification in DB:', err);
        }
      }
    },
    [notifications, syncState, getLocalNotifications, user?.id]
  );

  // ---------------- Specialized Action Helpers ---------------- //

  /**
   * Helper: Notify teacher when a student books a tutoring session.
   */
  const notifyBookingOrderCreated = useCallback(
    async (teacherUserId: string, payload: BookingCreatedNotificationPayload) => {
      return sendNotification({
        userId: teacherUserId,
        title: 'طلب حجز تدريس جديد 📅',
        message: `طلب حجز جديد من الطالب (${payload.studentName}) لمادة ${payload.courseTitle}${
          payload.scheduledDate ? ` بتاريخ ${payload.scheduledDate}` : ''
        }`,
        type: 'booking',
        link: '/teacher/dashboard',
        data: payload,
        referenceId: payload.orderId,
        playChime: true,
        showToast: true
      });
    },
    [sendNotification]
  );

  /**
   * Helper: Notify student when teacher approves, rejects, or completes a booking.
   */
  const notifyBookingOrderStatus = useCallback(
    async (
      studentUserId: string,
      status: 'confirmed' | 'rejected' | 'completed',
      payload: BookingStatusNotificationPayload
    ) => {
      let title = 'تحديث طلب التدريس الخصوصي';
      let message = '';
      let type = 'info';

      if (status === 'confirmed') {
        title = '🎉 تم تأكيد حجز التدريس الخصوصي!';
        message = `وافق المعلم ${payload.teacherName} على طلب الحجز الخاص بك لمادة ${payload.courseTitle}. اضغط للدخول إلى الجلسة.`;
        type = 'success';
      } else if (status === 'rejected') {
        title = 'اعتذار عن طلب التدريس الخصوصي';
        message = `اعتذر المعلم ${payload.teacherName} عن طلب الحجز لمادة ${payload.courseTitle}.${
          payload.notes ? ` السبب: ${payload.notes}` : ''
        }`;
        type = 'warning';
      } else {
        title = 'اكتملت جلسة التدريس الخصوصي';
        message = `تم تعليم جلسة مادة ${payload.courseTitle} مع المعلم ${payload.teacherName} كمكتملة بنجاح.`;
        type = 'info';
      }

      return sendNotification({
        userId: studentUserId,
        title,
        message,
        type,
        link: payload.sessionLink || `/session/${payload.sessionToken || payload.orderId}`,
        data: { ...payload, status },
        referenceId: payload.orderId,
        playChime: true,
        showToast: true
      });
    },
    [sendNotification]
  );

  /**
   * Helper: Notify student when rewarded with Gems/Points (Gamification & Points Economy).
   */
  const notifyPointsReward = useCallback(
    async (studentUserId: string, amount: number, reason: string) => {
      return sendNotification({
        userId: studentUserId,
        title: `💎 مبروك! حصلت على +${amount} نقطة`,
        message: reason,
        type: 'points',
        link: '/rewards',
        data: { amount, reason },
        playChime: true,
        showToast: true
      });
    },
    [sendNotification]
  );

  /**
   * Helper: Notify students that a live virtual classroom session is starting.
   */
  const notifySessionLive = useCallback(
    async (participantUserIds: string[], sessionDetails: SessionLiveNotificationPayload) => {
      const promises = participantUserIds.map(uid =>
        sendNotification({
          userId: uid,
          title: '🔴 الجلسة المباشرة بدأت الآن!',
          message: `انطلقت جلسة: "${sessionDetails.title}" مع الأستاذ ${sessionDetails.hostName}`,
          type: 'session',
          link: `/session/${sessionDetails.roomToken}`,
          data: sessionDetails,
          referenceId: sessionDetails.roomToken,
          playChime: true,
          showToast: true
        })
      );
      await Promise.allSettled(promises);
    },
    [sendNotification]
  );

  /**
   * Helper: Notify user of social interaction (like, comment, mention).
   */
  const notifySocialInteraction = useCallback(
    async (
      targetUserId: string,
      actorId: string,
      type: 'like' | 'comment' | 'mention' | 'friend_request',
      message: string,
      referenceId?: string
    ) => {
      return sendNotification({
        userId: targetUserId,
        actorId,
        title: 'تفاعل جديد في المجتمع التعليمي',
        message,
        type: 'social',
        link: referenceId ? `/wall#${referenceId}` : '/wall',
        referenceId,
        data: { interactionType: type }
      });
    },
    [sendNotification]
  );

  return {
    notifications,
    unreadCount,
    isLoading,
    fetchNotifications,
    sendNotification,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    // Specialized Action Helpers
    notifyBookingOrderCreated,
    notifyBookingOrderStatus,
    notifyPointsReward,
    notifySessionLive,
    notifySocialInteraction,
    // Sound & Toast utilities
    playChime: playNotificationChime,
    showToast: dispatchNotificationToast
  };
}
export default useAppNotifications;
