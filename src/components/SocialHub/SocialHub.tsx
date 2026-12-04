import React, { useState, useEffect } from 'react';
import { supabase, Post, Comment } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { 
  MessageSquare, 
  Plus, 
  Newspaper, 
  BookOpen, 
  Users, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import confetti from 'canvas-confetti';
import { useSubscription } from '../../hooks/useSubscription';
import { PointsGiftModal } from '../Points/PointsGiftModal';
import { ReferralInviteModal } from '../Points/ReferralInviteModal';
import { 
  SocialTab, 
  ToastNotification, 
  NewPostState, 
  FriendshipRecord 
} from './types';
import { 
  DEFAULT_DEMO_POSTS, 
  DEFAULT_DEMO_FRIENDS, 
  DEFAULT_DEMO_REQUESTS, 
  DEMO_SAMPLE_USERS, 
  DEFAULT_DEMO_COMMENTS 
} from './constants';
import { CreatePostModal } from './components/CreatePostModal';
import { SocialFeedTab } from './components/SocialFeedTab';
import { SocialResourcesTab } from './components/SocialResourcesTab';
import { SocialNewsTab } from './components/SocialNewsTab';
import { SocialFriendsTab } from './components/SocialFriendsTab';
import { copyTextToClipboard } from '../../lib/clipboard';

export const SocialHub: React.FC = () => {
  const { user, profile, activeTenant } = useAuth();
  const { gemsBalance, giftPoints, exportVoucher, refresh: refreshSubscription } = useSubscription();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<SocialTab>('feed');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  
  // Toast notifications
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast(prev => prev?.text === text ? null : prev);
    }, 3500);
  };

  // New post state
  const [newPost, setNewPost] = useState<NewPostState>({
    content: '',
    type: 'social',
    isPublic: false,
    linkUrl: '',
    linkTitle: '',
    subject: 'عام',
    resourceType: 'ملخص دراسي'
  });
  const [posting, setPosting] = useState(false);

  // Friends state
  const [friends, setFriends] = useState<FriendshipRecord[]>([]);
  const [requests, setRequests] = useState<FriendshipRecord[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  // Comments state
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<Record<string, boolean>>({});

  // Filter for resources tab
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('الكل');

  // Load initial data
  useEffect(() => {
    fetchFriends(false);
    if (activeTab === 'friends') {
      fetchFriends(true);
    } else {
      fetchPosts();
    }
  }, [user, activeTenant, activeTab]);

  const getLocalFriends = (): FriendshipRecord[] => {
    try {
      const saved = localStorage.getItem('lms_social_friends');
      return saved ? JSON.parse(saved) : DEFAULT_DEMO_FRIENDS;
    } catch {
      return DEFAULT_DEMO_FRIENDS;
    }
  };

  const getLocalRequests = (): FriendshipRecord[] => {
    try {
      const saved = localStorage.getItem('lms_social_requests');
      return saved ? JSON.parse(saved) : DEFAULT_DEMO_REQUESTS;
    } catch {
      return DEFAULT_DEMO_REQUESTS;
    }
  };

  const getLocalOutgoingRequests = () => {
    try {
      const saved = localStorage.getItem('lms_social_outgoing_requests');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  };

  const fetchFriends = async (showLoading = true) => {
    if (showLoading) setLoading(true);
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
      // Resilient local fallback
      setFriends(getLocalFriends());
      setRequests(getLocalRequests());
      setOutgoingRequests(getLocalOutgoingRequests());
    } finally {
      if (showLoading) setLoading(false);
    }
  };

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
      
      if (error || !data || data.length === 0) {
        // Fallback to sample users
        const matched = DEMO_SAMPLE_USERS.filter(u => 
          u.full_name.includes(query.trim()) && u.id !== user?.id
        );
        setSearchResults(matched.length > 0 ? matched : DEMO_SAMPLE_USERS.slice(0, 3));
      } else {
        setSearchResults(data);
      }
    } catch (err) {
      const matched = DEMO_SAMPLE_USERS.filter(u => u.full_name.includes(query.trim()));
      setSearchResults(matched.length > 0 ? matched : DEMO_SAMPLE_USERS.slice(0, 3));
    } finally {
      setSearching(false);
    }
  };

  const sendFriendRequest = async (friendId: string) => {
    if (!friendId || (user && friendId === user.id)) return;
    try {
      const { error } = await supabase
        .from('friendships')
        .insert([{ user_id: user?.id, friend_id: friendId, status: 'pending' }]);
      
      if (error) throw error;
    } catch (err) {
      // Local fallback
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
      // Local fallback
      const matchingReq = requests.find(r => r.id === requestId);
      if (matchingReq) {
        const newFriends = [...friends, { ...matchingReq, status: 'accepted' as const }];
        const newRequests = requests.filter(r => r.id !== requestId);
        setFriends(newFriends);
        setRequests(newRequests);
        localStorage.setItem('lms_social_friends', JSON.stringify(newFriends));
        localStorage.setItem('lms_social_requests', JSON.stringify(newRequests));
      }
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
    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', requestId);
      
      if (error) throw error;
    } catch (err) {
      // Local fallback
      const newRequests = requests.filter(r => r.id !== requestId);
      setRequests(newRequests);
      localStorage.setItem('lms_social_requests', JSON.stringify(newRequests));
    }
    setRequests(prev => prev.filter(r => r.id !== requestId));
    showToast('تم رفض طلب الصداقة', 'info');
  };

  const removeFriend = async (friendshipId: string) => {
    if (!window.confirm('هل أنت متأكد من رغبتك في إلغاء الصداقة؟')) return;
    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipId);
      
      if (error) throw error;
      fetchFriends(false);
    } catch (err) {
      const newFriends = friends.filter(f => f.id !== friendshipId);
      setFriends(newFriends);
      localStorage.setItem('lms_social_friends', JSON.stringify(newFriends));
    }
    showToast('تم إلغاء الصداقة بنجاح', 'info');
  };

  const getLocalPosts = (): Post[] => {
    try {
      const saved = localStorage.getItem('lms_social_posts');
      return saved ? JSON.parse(saved) : DEFAULT_DEMO_POSTS;
    } catch {
      return DEFAULT_DEMO_POSTS;
    }
  };

  const fetchPosts = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('post_details').select('*')
        .order('created_at', { ascending: false });

      if (activeTab === 'resources') {
        query = query.eq('type', 'resource');
      } else if (activeTab === 'news') {
        query = query.eq('type', 'news');
      }

      if (activeTenant && activeTenant.slug !== 'general') {
        query = query.eq('tenant_id', activeTenant.id);
      }

      let { data, error } = await query.limit(30);

      if (error || !data || data.length === 0) {
        // Fallback to local posts
        const local = getLocalPosts();
        let filtered = local;
        if (activeTab === 'resources') {
          filtered = local.filter(p => p.type === 'resource');
        } else if (activeTab === 'news') {
          filtered = local.filter(p => p.type === 'news');
        }
        setPosts(filtered);
        return;
      }
      setPosts(data);
    } catch (err) {
      const local = getLocalPosts();
      setPosts(local);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPost.content.trim()) return;

    setPosting(true);
    const metadata: Record<string, any> = {};
    if (newPost.type === 'resource') {
      if (newPost.linkUrl) {
        metadata.link = newPost.linkUrl;
        metadata.link_title = newPost.linkTitle || newPost.linkUrl;
      }
      metadata.subject = newPost.subject || 'عام';
      metadata.resource_type = newPost.resourceType || 'ملخص دراسي';
    }

    const createdPost: Post = {
      id: `post-${Date.now()}`,
      user_id: user?.id || 'demo-current-user',
      tenant_id: activeTenant?.id || null,
      content: newPost.content,
      type: newPost.type,
      is_public: newPost.isPublic,
      metadata,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      author_name: profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'أنا (بطل المنصة)',
      likes_count: 0,
      comments_count: 0,
      is_liked: false
    };

    try {
      if (user) {
        await supabase.from('posts').insert([{
          user_id: user.id,
          tenant_id: activeTenant?.id,
          content: newPost.content,
          type: newPost.type,
          is_public: newPost.isPublic,
          metadata
        }]);
      }
    } catch (err) {
      // local fallback handled below
    }

    // Always update local state with cap to prevent quota overflow
    const allLocal = [createdPost, ...getLocalPosts()].slice(0, 50);
    localStorage.setItem('lms_social_posts', JSON.stringify(allLocal));
    setPosts(prev => [createdPost, ...prev]);

    setIsCreateModalOpen(false);
    setNewPost({ 
      content: '', 
      type: 'social', 
      isPublic: false, 
      linkUrl: '', 
      linkTitle: '', 
      subject: 'عام', 
      resourceType: 'ملخص دراسي' 
    });
    setPosting(false);
    showToast('🌟 تم نشر مشاركتك بنجاح على الحائط!', 'success');
    confetti({ particleCount: 30, spread: 60, origin: { y: 0.8 } });
  };

  const handleDeletePost = async (postId: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا المنشور نهائياً؟')) return;
    try {
      if (user) {
        await supabase.from('posts').delete().eq('id', postId).eq('user_id', user.id);
      }
    } catch (err) {
      // local fallback
    }

    setPosts(prev => prev.filter(p => p.id !== postId));
    const allLocal = getLocalPosts().filter(p => p.id !== postId);
    localStorage.setItem('lms_social_posts', JSON.stringify(allLocal));
    showToast('تم حذف المنشور بنجاح', 'info');
  };

  const toggleLike = async (postId: string, currentlyLiked: boolean) => {
    try {
      if (user) {
        if (currentlyLiked) {
          await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', user.id);
        } else {
          await supabase.from('likes').insert([{ post_id: postId, user_id: user.id }]);
        }
      }
    } catch (err) {
      // local fallback
    }

    // Optimistic update
    const updated = posts.map(p => p.id === postId ? { 
      ...p, 
      is_liked: !currentlyLiked, 
      likes_count: (p.likes_count || 0) + (currentlyLiked ? -1 : 1) 
    } : p);

    setPosts(updated);
    localStorage.setItem('lms_social_posts', JSON.stringify(updated));

    if (!currentlyLiked) {
      confetti({
        particleCount: 35,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#f43f5e', '#ec4899', '#8b5cf6', '#10b981']
      });
    }
  };

  const loadComments = async (postId: string) => {
    try {
      const { data, error } = await supabase
        .from('comments')
        .select('*, profiles:user_id(full_name, avatar_url)')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
        
      if (error || !data || data.length === 0) {
        const saved = localStorage.getItem(`lms_comments_${postId}`);
        const localComments = saved ? JSON.parse(saved) : (DEFAULT_DEMO_COMMENTS[postId] || []);
        setComments(prev => ({ ...prev, [postId]: localComments }));
        return;
      }
      setComments(prev => ({ ...prev, [postId]: data }));
    } catch (err) {
      const saved = localStorage.getItem(`lms_comments_${postId}`);
      const localComments = saved ? JSON.parse(saved) : (DEFAULT_DEMO_COMMENTS[postId] || []);
      setComments(prev => ({ ...prev, [postId]: localComments }));
    }
  };

  const toggleComments = (postId: string) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
    } else {
      setExpandedPostId(postId);
      if (!comments[postId]) {
        loadComments(postId);
      }
    }
  };

  const submitComment = async (postId: string) => {
    const text = newComment[postId];
    if (!text?.trim()) return;

    setSubmittingComment(prev => ({ ...prev, [postId]: true }));
    const newCommentObj: Comment = {
      id: `comment-${Date.now()}`,
      post_id: postId,
      user_id: user?.id || 'demo-current-user',
      content: text.trim(),
      created_at: new Date().toISOString(),
      profiles: {
        id: user?.id || 'demo-current-user',
        full_name: profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'أنا (بطل المنصة)',
        avatar_url: profile?.avatar_url || '',
        role: profile?.role || 'student'
      } as any
    };

    try {
      if (user) {
        await supabase.from('comments').insert([{ post_id: postId, user_id: user.id, content: text.trim() }]);
      }
    } catch (err) {
      // local fallback
    }

    const currentPostComments = comments[postId] || DEFAULT_DEMO_COMMENTS[postId] || [];
    const updatedComments = [...currentPostComments, newCommentObj].slice(-100);
    setComments(prev => ({ ...prev, [postId]: updatedComments }));
    localStorage.setItem(`lms_comments_${postId}`, JSON.stringify(updatedComments));

    setNewComment(prev => ({ ...prev, [postId]: '' }));
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, comments_count: (p.comments_count || 0) + 1 } : p));
    setSubmittingComment(prev => ({ ...prev, [postId]: false }));
    showToast('💬 تم نشر تعليقك المشجع بنجاح!', 'success');
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (!window.confirm('هل تريد حذف هذا التعليق؟')) return;
    try {
      if (user) {
        await supabase.from('comments').delete().eq('id', commentId).eq('user_id', user.id);
      }
    } catch (err) {
      // local fallback
    }

    const updated = (comments[postId] || []).filter(c => c.id !== commentId);
    setComments(prev => ({ ...prev, [postId]: updated }));
    localStorage.setItem(`lms_comments_${postId}`, JSON.stringify(updated));
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, comments_count: Math.max(0, (p.comments_count || 1) - 1) } : p));
    showToast('تم حذف التعليق', 'info');
  };

  const handleShare = async (post: Post) => {
    const url = `${window.location.origin}/social?post=${post.id}`;
    const shareText = post.type === 'resource' 
      ? `📚 كنز تعليمي: ${post.metadata?.link_title || 'مادة تعليمية قيّمة'}\nعبر منصة المنهج التفاعلي اليمني:`
      : `✨ شاهد ما نشره زميلنا ${post.author_name || 'طالب متميز'} عبر منصة المنهج التفاعلي:`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'المنهج التفاعلي الذكي - المركز الاجتماعي',
          text: shareText,
          url: url
        });
      } catch (err) {
        // user cancelled or share failed
      }
    } else {
      copyTextToClipboard(`${shareText}\n${url}`);
      showToast('🚀 تم نسخ رابط المشاركة إلى الحافظة!', 'success');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 text-right" dir="rtl">
      {/* Toast Notification Banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -25, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -25, scale: 0.95 }}
            className={cn(
              "fixed top-6 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-2xl font-black text-sm flex items-center gap-3 backdrop-blur-md border border-white/20 transition-all",
              toast.type === 'success' ? "bg-emerald-600/95 text-white" :
              toast.type === 'error' ? "bg-rose-600/95 text-white" :
              "bg-slate-900/95 text-white"
            )}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-300" />}
            {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-300" />}
            {toast.type === 'info' && <Sparkles className="w-5 h-5 text-sky-300" />}
            <span>{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header & New Post Trigger */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 flex-row-reverse">
        <div>
          <h2 className="text-3xl font-black text-pink-500 flex items-center gap-2 flex-row-reverse">
            ملتقى الطلاب والمجتمع التعليمي
          </h2>
          <p className="text-slate-500 dark:text-slate-400 font-bold text-sm mt-1">
            تواصل مع زملائك، تبادل المواد التعليمية والملخصات، واكسب النقاط مع أبطال اليمن! 🇾🇪
          </p>
        </div>
        <button 
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-gradient-to-r from-pink-500 to-violet-600 text-white px-6 py-3.5 rounded-2xl font-black flex items-center justify-center gap-2 hover:scale-105 active:scale-95 transition-all shadow-xl shadow-pink-500/25 cursor-pointer"
        >
          <Plus className="w-5 h-5 animate-pulse" />
          <span>مشاركة إنجاز أو مادة 🌟</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex bg-white dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 w-fit overflow-x-auto shadow-sm gap-1">
        {[
          { id: 'feed', icon: MessageSquare, label: 'مغامرات الأصدقاء 🎈' },
          { id: 'resources', icon: BookOpen, label: 'كنوز المعرفة 📚' },
          { id: 'news', icon: Newspaper, label: 'أخبار مشوقة 📣' },
          { 
            id: 'friends', 
            icon: Users, 
            label: 'فريق الأبطال 🦸‍♂️',
            badgeCount: requests.length
          }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as SocialTab)}
            className={cn(
              "px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2.5 whitespace-nowrap relative cursor-pointer",
              activeTab === tab.id 
                ? "bg-sky-600 text-white scale-[1.02]" 
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
            )}
          >
            <tab.icon className={cn("w-4 h-4", activeTab === tab.id && "animate-bounce")} />
            <span>{tab.label}</span>
            {tab.badgeCount !== undefined && tab.badgeCount > 0 && (
              <span className="bg-rose-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-sm mr-1">
                {tab.badgeCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 animate-pulse space-y-4">
              <div className="flex gap-4 flex-row-reverse">
                <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-full" />
                <div className="space-y-2 flex-1 text-right">
                  <div className="h-4 bg-slate-100 dark:bg-slate-700 rounded w-1/4 mr-0 ml-auto" />
                  <div className="h-3 bg-slate-50 dark:bg-slate-750 rounded w-1/6 mr-0 ml-auto" />
                </div>
              </div>
              <div className="h-20 bg-slate-50 dark:bg-slate-750 rounded-2xl" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {activeTab === 'feed' && (
            <SocialFeedTab
              posts={posts}
              expandedPostId={expandedPostId}
              onToggleComments={toggleComments}
              onToggleLike={toggleLike}
              onShare={handleShare}
              onDeletePost={handleDeletePost}
              comments={comments}
              newComment={newComment}
              onNewCommentChange={(postId, text) => setNewComment(prev => ({ ...prev, [postId]: text }))}
              onSubmitComment={submitComment}
              onDeleteComment={handleDeleteComment}
              submittingComment={submittingComment}
              onOpenCreateModal={() => setIsCreateModalOpen(true)}
            />
          )}

          {activeTab === 'resources' && (
            <SocialResourcesTab
              posts={posts}
              selectedSubjectFilter={selectedSubjectFilter}
              onSelectSubjectFilter={setSelectedSubjectFilter}
              expandedPostId={expandedPostId}
              onToggleComments={toggleComments}
              onToggleLike={toggleLike}
              onShare={handleShare}
              onDeletePost={handleDeletePost}
              comments={comments}
              newComment={newComment}
              onNewCommentChange={(postId, text) => setNewComment(prev => ({ ...prev, [postId]: text }))}
              onSubmitComment={submitComment}
              onDeleteComment={handleDeleteComment}
              submittingComment={submittingComment}
              onOpenCreateModal={() => setIsCreateModalOpen(true)}
            />
          )}

          {activeTab === 'news' && (
            <SocialNewsTab
              posts={posts}
              expandedPostId={expandedPostId}
              onToggleComments={toggleComments}
              onToggleLike={toggleLike}
              onShare={handleShare}
              onDeletePost={handleDeletePost}
              comments={comments}
              newComment={newComment}
              onNewCommentChange={(postId, text) => setNewComment(prev => ({ ...prev, [postId]: text }))}
              onSubmitComment={submitComment}
              onDeleteComment={handleDeleteComment}
              submittingComment={submittingComment}
              onOpenCreateModal={() => setIsCreateModalOpen(true)}
            />
          )}

          {activeTab === 'friends' && (
            <SocialFriendsTab
              gemsBalance={gemsBalance}
              onOpenReferralModal={() => setIsReferralModalOpen(true)}
              onOpenGiftModal={() => setIsGiftModalOpen(true)}
              userSearch={userSearch}
              onUserSearchChange={(q) => {
                setUserSearch(q);
                searchUsers(q);
              }}
              searching={searching}
              searchResults={searchResults}
              friends={friends}
              requests={requests}
              outgoingRequests={outgoingRequests}
              onSendFriendRequest={sendFriendRequest}
              onAcceptRequest={acceptRequest}
              onDeclineRequest={declineRequest}
              onRemoveFriend={removeFriend}
            />
          )}
        </>
      )}

      {/* Create Post / Resource Modal */}
      <CreatePostModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        newPost={newPost}
        setNewPost={setNewPost}
        onSubmit={handleCreatePost}
        posting={posting}
      />

      {/* Points Gifting & Voucher Export Modal */}
      {isGiftModalOpen && (
        <PointsGiftModal
          isOpen={isGiftModalOpen}
          onClose={() => setIsGiftModalOpen(false)}
          currentGems={gemsBalance}
          onGiftSuccess={() => {
            refreshSubscription();
            showToast('🎁 تم إهداء النقاط بنجاح!', 'success');
          }}
          giftPoints={giftPoints}
          exportVoucher={exportVoucher}
        />
      )}

      {/* Referral & Invite Rewards Modal */}
      {isReferralModalOpen && (
        <ReferralInviteModal
          isOpen={isReferralModalOpen}
          onClose={() => setIsReferralModalOpen(false)}
          referralCode={profile?.referral_code || ''}
          currentGems={gemsBalance}
        />
      )}
    </div>
  );
};
