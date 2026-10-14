import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import { DEFAULT_DEMO_FRIENDS, DEFAULT_DEMO_REQUESTS, DEMO_SAMPLE_USERS } from '../constants';
import { FriendshipRecord } from '../types';
import confetti from 'canvas-confetti';

export function useSocialFriends(activeTab: string, showToast: (text: string, type?: 'success' | 'error' | 'info') => void) {
  const { user } = useAuth();

  const [friends, setFriends] = useState<FriendshipRecord[]>([]);
  const [requests, setRequests] = useState<FriendshipRecord[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<any[]>([]);
  
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingFriends, setLoadingFriends] = useState(true);

  const getLocalFriends = useCallback((): FriendshipRecord[] => {
    try {
      const saved = localStorage.getItem('lms_social_friends');
      return saved ? JSON.parse(saved) : DEFAULT_DEMO_FRIENDS;
    } catch {
      return DEFAULT_DEMO_FRIENDS;
    }
  }, []);

  const getLocalRequests = useCallback((): FriendshipRecord[] => {
    try {
      const saved = localStorage.getItem('lms_social_requests');
      return saved ? JSON.parse(saved) : DEFAULT_DEMO_REQUESTS;
    } catch {
      return DEFAULT_DEMO_REQUESTS;
    }
  }, []);

  const getLocalOutgoingRequests = useCallback(() => {
    try {
      const saved = localStorage.getItem('lms_social_outgoing_requests');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }, []);

  const fetchFriends = useCallback(async (showLoading = true) => {
    if (showLoading) setLoadingFriends(true);
    try {
      const { data: friendships, error } = await supabase
        .from('friendships')
        .select('*')
        .or(`user_id.eq.${user?.id},friend_id.eq.${user?.id}`);

      if (error || !friendships) throw error || new Error('No friendships table');
      
      const otherUserIds = friendships?.map(f => f.user_id === user?.id ? f.friend_id : f.user_id) || [];
      const { data: profiles } = otherUserIds.length > 0 
        ? await supabase.from('profiles').select('*').in('id', otherUserIds)
        : { data: [] };
        
      const enrichedFriendships = friendships?.map(f => ({
        ...f,
        profiles: profiles?.find(p => p.id === (f.user_id === user?.id ? f.friend_id : f.user_id))
      })) || [];
      
      const accepted = enrichedFriendships.filter(f => f.status === 'accepted');
      const incomingPending = enrichedFriendships.filter(f => f.status === 'pending' && f.friend_id === user?.id);
      const outgoingPending = enrichedFriendships.filter(f => f.status === 'pending' && f.user_id === user?.id);
      
      setFriends(accepted);
      setRequests(incomingPending);
      setOutgoingRequests(outgoingPending);
    } catch (err) {
      setFriends(getLocalFriends());
      setRequests(getLocalRequests());
      setOutgoingRequests(getLocalOutgoingRequests());
    } finally {
      if (showLoading) setLoadingFriends(false);
    }
  }, [user?.id, getLocalFriends, getLocalRequests, getLocalOutgoingRequests]);

  useEffect(() => {
    fetchFriends(false);
    if (activeTab === 'friends') {
      fetchFriends(true);
    }
  }, [fetchFriends, activeTab]);

  const searchUsers = async (query: string) => {
    if (!query || query.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('full_name', `%${query.trim()}%`)
        .neq('id', user?.id || '')
        .limit(8);
      
      if (error) throw error;
      setSearchResults(data || []);
    } catch (err) {
      console.error('Search users error:', err);
      const matched = DEMO_SAMPLE_USERS.filter(u => 
        u.full_name.includes(query.trim()) && u.id !== user?.id
      );
      setSearchResults(matched.length > 0 ? matched : DEMO_SAMPLE_USERS.slice(0, 3));
    } finally {
      setSearching(false);
    }
  };

  const handleUserSearchChange = (q: string) => {
    setUserSearch(q);
    searchUsers(q);
  };

  const sendFriendRequest = async (friendId: string) => {
    if (!friendId || (user && friendId === user.id)) return;
    try {
      const { error } = await supabase
        .from('friendships')
        .insert([{ user_id: user?.id, friend_id: friendId, status: 'pending' }]);
      
      if (error) throw error;
    } catch (err) {
      console.error('Send friend request error:', err);
      showToast('تعذر إرسال الطلب عبر الخادم. تم الحفظ محلياً.', 'error');
      const updatedOutgoing = [...outgoingRequests, { friend_id: friendId, status: 'pending' }].slice(-30);
      setOutgoingRequests(updatedOutgoing);
      localStorage.setItem('lms_social_outgoing_requests', JSON.stringify(updatedOutgoing));
    }
    showToast('🚀 تم إرسال طلب الصداقة بنجاح!', 'success');
    setUserSearch('');
    setSearchResults([]);
  };

  const acceptRequest = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', requestId);
      
      if (error) throw error;
      fetchFriends(false);
    } catch (err) {
      console.error('Accept request error:', err);
      const matchingReq = requests.find(r => r.id === requestId);
      if (matchingReq) {
        const newFriends = [...friends, { ...matchingReq, status: 'accepted' as const }];
        const newRequests = requests.filter(r => r.id !== requestId);
        setFriends(newFriends);
        setRequests(newRequests);
        localStorage.setItem('lms_social_friends', JSON.stringify(newFriends));
        localStorage.setItem('lms_social_requests', JSON.stringify(newRequests));
      }
      showToast('تعذر قبول الطلب عبر الخادم. تم الحفظ محلياً.', 'error');
    }
    showToast('🎉 رائع! تم قبول طلب الصداقة وانضمام البطل إلى فريقك', 'success');
    confetti({
      particleCount: 50,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#10b981', '#6366f1', '#f59e0b']
    });
  };

  const declineRequest = async (requestId: string) => {
    const previousRequests = requests;
    setRequests(prev => prev.filter(r => r.id !== requestId));
    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', requestId);
      
      if (error) throw error;
      showToast('تم رفض طلب الصداقة', 'info');
    } catch (err) {
      console.error('Decline request error:', err);
      setRequests(previousRequests);
      const newRequests = previousRequests.filter(r => r.id !== requestId);
      setRequests(newRequests);
      localStorage.setItem('lms_social_requests', JSON.stringify(newRequests));
      showToast('تم رفض طلب الصداقة (محلياً)', 'info');
    }
  };

  const removeFriend = async (friendshipId: string) => {
    if (!window.confirm('هل أنت متأكد من رغبتك في إلغاء الصداقة؟')) return;
    
    const previousFriends = friends;
    setFriends(prev => prev.filter(f => f.id !== friendshipId));
    
    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipId);
      
      if (error) throw error;
      showToast('تم إلغاء الصداقة بنجاح', 'info');
    } catch (err) {
      console.error('Remove friend error:', err);
      setFriends(previousFriends);
      const newFriends = previousFriends.filter(f => f.id !== friendshipId);
      setFriends(newFriends);
      localStorage.setItem('lms_social_friends', JSON.stringify(newFriends));
      showToast('تم إلغاء الصداقة (محلياً)', 'info');
    }
  };

  // Real-time subscription for friendships
  useEffect(() => {
    if (!user?.id) return;
    
    const channel = supabase.channel('social-friends-changes')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'friendships'
      }, () => {
        // Refetch friends list whenever any friendship record changes
        fetchFriends(false);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, fetchFriends]);

  return {
    friends,
    requests,
    outgoingRequests,
    userSearch,
    searchResults,
    searching,
    loadingFriends,
    handleUserSearchChange,
    sendFriendRequest,
    acceptRequest,
    declineRequest,
    removeFriend
  };
}
