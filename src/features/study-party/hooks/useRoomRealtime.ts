import { useEffect, useRef, useState, useCallback } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import type { Message, Peer, TargetLessonSyncPayload } from '../types';

interface UseRoomRealtimeOptions {
  enabled: boolean;
  roomCode: string;
  onMessageReceived?: (msg: Message) => void;
  onTargetSyncReceived?: (payload: TargetLessonSyncPayload) => void;
}

export function useRoomRealtime({
  enabled,
  roomCode,
  onMessageReceived,
  onTargetSyncReceived
}: UseRoomRealtimeOptions) {
  const { user, profile } = useAuth();
  const [peers, setPeers] = useState<Peer[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const selfKeyRef = useRef<string>(
    user?.id || `guest_${Math.random().toString(36).slice(2, 8)}`
  );

  useEffect(() => {
    if (user?.id) {
      selfKeyRef.current = user.id;
    }
  }, [user?.id]);

  useEffect(() => {
    if (!enabled || !roomCode.trim()) {
      setPeers([]);
      return;
    }

    const safeRoom = roomCode.replace(/[^a-zA-Z0-9_-]/g, '');
    const channel = supabase.channel(`study_party_room:${safeRoom}`, {
      config: {
        presence: { key: selfKeyRef.current }
      }
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<Record<string, any>>();
        const connected: Peer[] = [];
        Object.entries(state).forEach(([key, entries]) => {
          if (key === selfKeyRef.current) return;
          const latest = (entries[entries.length - 1] ?? {}) as Record<string, any>;
          connected.push({
            id: key,
            name: latest.name || 'طالب مشارك',
            avatar: latest.avatar || '',
            status: 'active',
            isMuted: Boolean(latest.isMuted),
            isVideoOn: Boolean(latest.isVideoOn),
            score: Number(latest.score) || 0
          });
        });
        setPeers(connected);
      })
      .on('broadcast', { event: 'room_message' }, ({ payload }) => {
        if (!payload || payload.sender === selfKeyRef.current) return;
        onMessageReceived?.(payload as Message);
      })
      .on('broadcast', { event: 'study_target_sync' }, ({ payload }) => {
        if (!payload || payload.senderId === selfKeyRef.current) return;
        onTargetSyncReceived?.(payload as TargetLessonSyncPayload);
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          channel
            .track({
              name: profile?.full_name || 'طالب متميز',
              avatar: profile?.avatar_url || '',
              isMuted: false,
              isVideoOn: true,
              joinedAt: new Date().toISOString()
            })
            .catch(() => {});
        }
      });

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [enabled, roomCode, profile?.full_name, profile?.avatar_url, onMessageReceived, onTargetSyncReceived]);

  const broadcastMessage = useCallback((msg: Message) => {
    if (!channelRef.current) return;
    channelRef.current.send({
      type: 'broadcast',
      event: 'room_message',
      payload: {
        ...msg,
        sender: selfKeyRef.current
      }
    }).catch(() => {});
  }, []);

  const broadcastTargetSync = useCallback(
    (payload: TargetLessonSyncPayload) => {
      if (!channelRef.current) return;
      channelRef.current
        .send({
          type: 'broadcast',
          event: 'study_target_sync',
          payload: {
            ...payload,
            senderId: selfKeyRef.current,
            senderName: profile?.full_name || 'زميلك في الغرفة'
          }
        })
        .catch(() => {});
    },
    [profile?.full_name]
  );

  return {
    peers,
    broadcastMessage,
    broadcastTargetSync
  };
}
