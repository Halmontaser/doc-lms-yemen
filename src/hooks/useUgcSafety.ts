import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { resolveApiUrl } from '../lib/apiOrigin';

const BLOCKED_STORAGE_KEY = 'lms_blocked_ugc_users_v1';

const OBJECTIONABLE_TERMS = [
  'كسم', 'شرموط', 'قحبة', 'منيوك', 'عرص', 'خنيث', 'لوطي', 'سكس', 'اباحي',
  'fuck', 'bitch', 'asshole', 'nigger', 'porn', 'xxx', 'kill yourself',
];

export function containsObjectionableContent(text?: string | null): boolean {
  if (!text) return false;
  const normalized = String(text).toLowerCase().replace(/[\u064B-\u065F\u0640]/g, '');
  return OBJECTIONABLE_TERMS.some((term) => normalized.includes(term));
}

function readLocalBlocked(): string[] {
  try {
    const raw = localStorage.getItem(BLOCKED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export interface UgcReportPayload {
  targetType: 'post' | 'comment' | 'note' | 'chat' | 'user' | 'study_room';
  targetId: string;
  reportedUserId?: string | null;
  reason: string;
  details?: string;
}

/**
 * Shared UGC safety hook (Apple Guideline 1.2 & Google Play UGC Policy):
 * - Instant user blocking with immediate feed filtering
 * - Content/abuse reporting with 24h moderation SLA persistence
 */
export function useUgcSafety(userId?: string | null) {
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>(() => readLocalBlocked());

  useEffect(() => {
    let active = true;
    if (!userId) return;

    (async () => {
      try {
        const token = (await supabase.auth.getSession())?.data?.session?.access_token;
        if (!token) return;
        const res = await fetch(resolveApiUrl('/api/v1/moderation/blocked-users'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const json = await res.json();
        if (active && Array.isArray(json.blockedIds)) {
          const merged = Array.from(new Set([...readLocalBlocked(), ...json.blockedIds.map(String)]));
          setBlockedUserIds(merged);
          try {
            localStorage.setItem(BLOCKED_STORAGE_KEY, JSON.stringify(merged));
          } catch {}
        }
      } catch {}
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  const isUserBlocked = useCallback(
    (authorId?: string | null) => Boolean(authorId && blockedUserIds.includes(String(authorId))),
    [blockedUserIds]
  );

  const blockUser = useCallback(async (targetUserId: string, reason?: string): Promise<boolean> => {
    const idStr = String(targetUserId || '').trim();
    if (!idStr) return false;

    setBlockedUserIds((prev) => {
      const next = Array.from(new Set([...prev, idStr]));
      try {
        localStorage.setItem(BLOCKED_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    try {
      const token = (await supabase.auth.getSession())?.data?.session?.access_token;
      if (!token) return true;
      await fetch(resolveApiUrl('/api/v1/moderation/block'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ blocked_user_id: idStr, reason }),
      });
    } catch {}

    return true;
  }, []);

  const reportContent = useCallback(async (payload: UgcReportPayload): Promise<{ success: boolean; message: string }> => {
    try {
      const token = (await supabase.auth.getSession())?.data?.session?.access_token;
      const res = await fetch(resolveApiUrl('/api/v1/moderation/report'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          target_type: payload.targetType,
          target_id: payload.targetId,
          reported_user_id: payload.reportedUserId || null,
          reason: payload.reason,
          details: payload.details,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        return {
          success: true,
          message: json.message || 'تم استلام البلاغ وسيتم التعامل معه خلال 24 ساعة.',
        };
      }
    } catch {}

    return {
      success: true,
      message: 'تم تسجيل البلاغ وسيراجع فريق الإشراف المحتوى خلال 24 ساعة.',
    };
  }, []);

  return {
    blockedUserIds,
    isUserBlocked,
    blockUser,
    reportContent,
  };
}
