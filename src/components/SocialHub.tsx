import React, { useState, useEffect } from 'react';
import { supabase, Post, Comment } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  MessageSquare, 
  Heart, 
  Share2, 
  Send, 
  MoreHorizontal, 
  Plus, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  Globe, 
  Lock,
  Loader2,
  Trash2,
  User as UserCircle,
  Newspaper,
  BookOpen,
  Users,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatRelativeTime } from '../lib/utils';
import confetti from 'canvas-confetti';

const getBadge = (name: string) => {
  const badges = ['🚀 مستكشف', '⭐ نجم ساطع', '💡 عبقري', '🎨 فنان مبدع', '🦸‍♂️ بطل خارق', '🏆 متفوق'];
  return badges[(name?.length || 0) % badges.length];
};

const getAvatarColor = (name: string) => {
  const colors = [
    'bg-gradient-to-br from-pink-400 to-rose-500 text-white',
    'bg-gradient-to-br from-violet-400 to-purple-500 text-white',
    'bg-gradient-to-br from-sky-400 to-blue-500 text-white',
    'bg-gradient-to-br from-emerald-400 to-teal-500 text-white',
    'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
  ];
  return colors[(name?.length || 0) % colors.length];
};

export const SocialHub: React.FC = () => {
  const { user, activeTenant } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'feed' | 'resources' | 'news' | 'friends'>('feed');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newPost, setNewPost] = useState({ content: '', type: 'social', isPublic: false, linkUrl: '', linkTitle: '' });
  const [posting, setPosting] = useState(false);

  // Friends state
  const [friends, setFriends] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  // Comments state
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (user) {
      if (activeTab === 'friends') {
        fetchFriends();
      } else {
        fetchPosts();
      }
    }
  }, [user, activeTenant, activeTab]);

  const fetchFriends = async () => {
    setLoading(true);
    try {
      const { data: friendships, error } = await supabase
        .from('friendships')
        .select('*')
        .or(`user_id.eq.${user?.id},friend_id.eq.${user?.id}`);

      if (error) throw error;
      
      const otherUserIds = friendships?.map(f => f.user_id === user?.id ? f.friend_id : f.user_id) || [];
      const { data: profiles } = otherUserIds.length > 0 
        ? await supabase.from('profiles').select('*').in('id', otherUserIds)
        : { data: [] };
        
      const enrichedFriendships = friendships?.map(f => ({
        ...f,
        profiles: profiles?.find(p => p.id === (f.user_id === user?.id ? f.friend_id : f.user_id))
      })) || [];
      
      const accepted = enrichedFriendships.filter(f => f.status === 'accepted');
      const pending = enrichedFriendships.filter(f => f.status === 'pending' && f.friend_id === user?.id);
      
      setFriends(accepted);
      setRequests(pending);
    } catch (err) {
      console.error('Error fetching friends:', err);
    } finally {
      setLoading(false);
    }
  };

  const searchUsers = async (query: string) => {
    if (!query || query.length < 3) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('full_name', `%${query}%`)
        .neq('id', user?.id)
        .limit(5);
      
      if (error) throw error;
      setSearchResults(data || []);
    } catch (err) {
      console.error('Error searching users:', err);
    } finally {
      setSearching(false);
    }
  };

  const sendFriendRequest = async (friendId: string) => {
    try {
      const { error } = await supabase
        .from('friendships')
        .insert([{ user_id: user?.id, friend_id: friendId, status: 'pending' }]);
      
      if (error) throw error;
      alert('Friend request sent!');
      setUserSearch('');
      setSearchResults([]);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const acceptRequest = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', requestId);
      
      if (error) throw error;
      fetchFriends();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const removeFriend = async (friendshipId: string) => {
    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipId);
      
      if (error) throw error;
      fetchFriends();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const fetchPosts = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('posts')
        .select('*, profiles:user_id(full_name, avatar_url)')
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

      if (error) {
        // Table or view doesn't exist in Supabase schema yet, handle gracefully
        if (error.code === 'PGRST205' || error.message?.includes('posts') || error.message?.includes('post_details')) {
          setPosts([]);
          return;
        }
        console.warn('Posts query notice:', error.message);
        setPosts([]);
        return;
      }
      setPosts(data || []);
    } catch (err) {
      console.warn('Posts table or view not yet initialized:', err);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newPost.content.trim()) return;

    setPosting(true);
    try {
      const { data, error } = await supabase
        .from('posts')
        .insert([{
          user_id: user.id,
          tenant_id: activeTenant?.id,
          content: newPost.content,
          type: newPost.type,
          is_public: newPost.isPublic,
          metadata: newPost.type === 'resource' && newPost.linkUrl ? {
            link: newPost.linkUrl,
            link_title: newPost.linkTitle || newPost.linkUrl
          } : {}
        }])
        .select();

      if (error) throw error;

      setIsCreateModalOpen(false);
      setNewPost({ content: '', type: 'social', isPublic: false, linkUrl: '', linkTitle: '' });
      fetchPosts();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setPosting(false);
    }
  };

  const toggleLike = async (postId: string, currentlyLiked: boolean) => {
    if (!user) return;
    
    try {
      if (currentlyLiked) {
        await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', user.id);
      } else {
        await supabase.from('likes').insert([{ post_id: postId, user_id: user.id }]);
      }
      // Optimistic update
      setPosts(posts.map(p => p.id === postId ? { 
        ...p, 
        is_liked: !currentlyLiked, 
        likes_count: (p.likes_count || 0) + (currentlyLiked ? -1 : 1) 
      } : p));

      if (!currentlyLiked) {
        confetti({
          particleCount: 30,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#f43f5e', '#ec4899', '#8b5cf6']
        });
      }
    } catch (err) {
      console.error('Error toggling like:', err);
    }
  };

  const loadComments = async (postId: string) => {
    try {
      const { data, error } = await supabase
        .from('comments')
        .select('*, profiles!inner(full_name, avatar_url)')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
        
      if (error) throw error;
      setComments(prev => ({ ...prev, [postId]: data || [] }));
    } catch (err) {
      console.error('Error loading comments:', err);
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
    if (!user || !text?.trim()) return;

    setSubmittingComment(prev => ({ ...prev, [postId]: true }));
    try {
      const { error } = await supabase
        .from('comments')
        .insert([{ post_id: postId, user_id: user.id, content: text }]);
        
      if (error) throw error;
      
      // Reload comments and update posts count
      await loadComments(postId);
      setNewComment(prev => ({ ...prev, [postId]: '' }));
      setPosts(posts.map(p => p.id === postId ? { ...p, comments_count: (p.comments_count || 0) + 1 } : p));
    } catch (err) {
      console.error('Error submitting comment:', err);
    } finally {
      setSubmittingComment(prev => ({ ...prev, [postId]: false }));
    }
  };

  const handleShare = async (post: Post) => {
    const url = `${window.location.origin}/social?post=${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'المنهج التفاعلي الذكي - المركز الاجتماعي',
          text: `شاهد هذا المنشور من ${post.author_name || 'بطل مجهول'}`,
          url: url
        });
      } catch (err) {
        console.error('Error sharing:', err);
      }
    } else {
      navigator.clipboard.writeText(url);
      alert('تم نسخ الرابط بنجاح! 🚀');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 text-right" dir="rtl">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 flex-row-reverse">
        <div>
          <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-violet-500 flex items-center gap-2 flex-row-reverse">
            ✨ عالم الأصدقاء والمرح ✨
          </h2>
          <p className="text-slate-500 font-bold text-sm mt-1">تواصل مع أصدقائك، شارك إنجازاتك التعليمية، واكتشف أشياء مذهلة جديدة! 🚀</p>
        </div>
        <button 
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-gradient-to-r from-pink-500 to-violet-500 text-white px-6 py-3 rounded-2xl font-black flex items-center gap-2 hover:scale-105 transition-all shadow-xl shadow-pink-200"
        >
          <Plus className="w-6 h-6 animate-pulse" />
          مشاركة إنجاز جديد 🌟
        </button>
      </div>

      <div className="flex bg-white p-1 rounded-2xl border border-slate-200 w-fit overflow-x-auto">
        {[
          { id: 'feed', icon: MessageSquare, label: 'مغامرات الأصدقاء 🎈' },
          { id: 'resources', icon: BookOpen, label: 'كنوز المعرفة 📚' },
          { id: 'news', icon: Newspaper, label: 'أخبار مشوقة 📣' },
          { id: 'friends', icon: Users, label: 'فريق الأبطال 🦸‍♂️' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "px-6 py-3 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === tab.id 
                ? "bg-gradient-to-r from-sky-400 to-indigo-500 text-white shadow-xl shadow-sky-200 scale-105" 
                : "text-slate-500 hover:bg-slate-100 border-2 border-transparent hover:border-slate-200"
            )}
          >
            <tab.icon className={cn("w-5 h-5", activeTab === tab.id && "animate-bounce")} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Feed Content */}
      <div className="space-y-6">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 animate-pulse space-y-4">
                <div className="flex gap-4 flex-row-reverse">
                  <div className="w-12 h-12 bg-slate-100 rounded-full" />
                  <div className="space-y-2 flex-1 text-right">
                    <div className="h-4 bg-slate-100 rounded w-1/4 mr-0 ml-auto" />
                    <div className="h-3 bg-slate-50 rounded w-1/6 mr-0 ml-auto" />
                  </div>
                </div>
                <div className="h-20 bg-slate-50 rounded-2xl" />
              </div>
            ))}
          </div>
        ) : activeTab === 'friends' ? (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2 flex-row-reverse">
                <Users className="w-5 h-5 text-indigo-600" />
                <span>البحث عن أصدقاء جدد</span>
              </h3>
              <div className="relative">
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="ابحث باسم الطالب..."
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    searchUsers(e.target.value);
                  }}
                  className="w-full pr-12 pl-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-right"
                  dir="rtl"
                />
              </div>

              {searchResults.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                  {searchResults.map(u => (
                    <div key={u.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100 flex-row-reverse">
                      <div className="flex items-center gap-3 flex-row-reverse">
                        <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold overflow-hidden">
                          {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : u.full_name?.[0]}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-slate-900 text-sm">{u.full_name}</p>
                          <p className="text-xs text-slate-500 uppercase font-black tracking-widest">{u.role === 'student' ? 'طالب' : u.role === 'teacher' ? 'معلم' : 'ولي أمر'}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => sendFriendRequest(u.id)}
                        className="bg-indigo-600 text-white px-4 py-1.5 rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all shadow-sm"
                      >
                        طلب صداقة
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {requests.length > 0 && (
              <div className="bg-amber-50/30 p-6 rounded-3xl border border-amber-200/50">
                <h3 className="font-bold text-amber-900 mb-4 flex items-center gap-2 text-sm italic flex-row-reverse">
                  <span>طلبات الصداقة الواردة ({requests.length})</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {requests.map(r => (
                    <div key={r.id} className="bg-white p-4 rounded-2xl border border-amber-200 flex items-center justify-between shadow-sm flex-row-reverse">
                      <div className="flex items-center gap-3 flex-row-reverse">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600 font-bold">
                          {r.profiles?.full_name?.[0]}
                        </div>
                        <p className="font-bold text-slate-900 text-sm text-right">{r.profiles?.full_name}</p>
                      </div>
                      <button 
                        onClick={() => acceptRequest(r.id)}
                        className="bg-emerald-600 text-white px-4 py-1.5 rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all"
                      >
                        قبول الطلب
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white p-6 rounded-3xl border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2 flex-row-reverse">
                <span>قائمة أصدقائي ({friends.length})</span>
              </h3>
              {friends.length === 0 ? (
                <p className="text-center py-8 text-slate-400 text-sm italic">لا يوجد أصدقاء مضافون بعد. ابدأ بالبحث في الأعلى وإضافتهم!</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {friends.map(f => {
                    const friend = f.friend_id === user?.id ? f.user_id : f.friend_id; 
                    return (
                      <div key={f.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-center text-center group hover:bg-white hover:shadow-md transition-all relative">
                        <button 
                          onClick={() => removeFriend(f.id)}
                          className="absolute top-2 left-2 p-1.5 bg-red-50 text-red-600 rounded-lg opacity-0 group-hover:opacity-100 transition-all hover:bg-red-100"
                          title="إلغاء الصداقة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <div className={cn("w-16 h-16 rounded-full flex items-center justify-center font-black text-2xl mb-3 shadow-lg border-4 border-white transform group-hover:rotate-12 transition-all", getAvatarColor(f.profiles?.full_name))}>
                          {f.profiles?.avatar_url ? (
                            <img src={f.profiles.avatar_url} alt={f.profiles.full_name} className="w-full h-full object-cover rounded-full" />
                          ) : (
                            f.profiles?.full_name?.[0] || '?'
                          )}
                        </div>
                        <h4 className="font-black text-slate-800 truncate w-full">{f.profiles?.full_name}</h4>
                        <p className="text-[10px] text-white bg-indigo-500 px-2 py-0.5 rounded-full font-black tracking-widest mt-1 shadow-sm">
                          {getBadge(f.profiles?.full_name)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : posts.length === 0 ? (
          <div className="bg-gradient-to-b from-white to-sky-50 p-12 rounded-[2.5rem] border-2 border-sky-100 text-center shadow-lg">
            <div className="w-24 h-24 bg-sky-100 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
              <MessageSquare className="w-12 h-12 text-sky-400" />
            </div>
            <h3 className="text-2xl font-black text-slate-800">الساحة هادئة جداً! 🤫</h3>
            <p className="text-slate-500 mt-3 font-medium text-lg">كن أنت البطل الأول وشارك فكرة ممتعة أو سؤالاً ذكياً مع الأصدقاء!</p>
          </div>
        ) : (
          posts.map((post) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-[2rem] border-2 border-slate-100 shadow-lg hover:shadow-xl transition-all overflow-hidden"
            >
              {/* Post Header */}
              <div className="p-6 flex items-start justify-between flex-row-reverse">
                <div className="flex items-center gap-4 flex-row-reverse">
                  <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl shadow-md border-2 border-white transform rotate-3 hover:rotate-0 transition-all", getAvatarColor(post.author_name))}>
                    {post.author_avatar ? (
                      <img src={post.author_avatar} alt={post.author_name} className="w-full h-full object-cover rounded-xl" />
                    ) : (
                      post.author_name?.[0] || '?'
                    )}
                  </div>
                  <div className="text-right">
                    <h4 className="font-black text-slate-900 flex items-center gap-2 flex-row-reverse">
                      <span className="text-lg">{post.author_name || 'بطل مجهول 🦸‍♂️'}</span>
                      <span className="px-2 py-1 bg-amber-100 text-amber-700 rounded-lg text-[10px] font-black shadow-sm">
                        {getBadge(post.author_name)}
                      </span>
                      {post.type === 'resource' && (
                        <span className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded-lg text-[10px] uppercase font-black shadow-sm">كنز تعليمي 💎</span>
                      )}
                      {post.type === 'news' && (
                        <span className="px-2 py-1 bg-sky-100 text-sky-700 rounded-lg text-[10px] uppercase font-black shadow-sm">إعلان هام 📢</span>
                      )}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-slate-400 font-medium flex-row-reverse">
                      <span>{formatRelativeTime(post.created_at)}</span>
                      <span>•</span>
                      {post.is_public ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    </div>
                  </div>
                </div>
                <button className="p-2 hover:bg-slate-50 rounded-xl transition-all text-slate-400">
                  <MoreHorizontal className="w-5 h-5" />
                </button>
              </div>

              {/* Post Content */}
              <div className="px-6 pb-6 text-right">
                <p className="text-slate-800 whitespace-pre-wrap leading-relaxed text-lg font-medium">{post.content}</p>
                {post.metadata?.link && (
                  <a 
                    href={post.metadata.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 flex items-center gap-4 p-4 bg-gradient-to-r from-emerald-50 to-teal-50 border-2 border-emerald-100 rounded-2xl group hover:shadow-md transition-all shadow-sm flex-row-reverse"
                  >
                    <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-emerald-600 shadow-sm border border-emerald-100 group-hover:scale-105 transition-transform flex-shrink-0">
                      <LinkIcon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0 text-right">
                      <h5 className="text-sm font-bold text-slate-900 truncate group-hover:text-emerald-700 transition-colors">
                        {post.metadata.link_title || post.metadata.link}
                      </h5>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{post.metadata.link}</p>
                    </div>
                    <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
                       <Share2 className="w-4 h-4" />
                    </div>
                  </a>
                )}
              </div>

              {/* Post Actions */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between flex-row-reverse">
                <div className="flex items-center gap-2 flex-row-reverse">
                  <motion.button 
                    whileTap={{ scale: 0.8 }}
                    onClick={() => toggleLike(post.id, post.is_liked || false)}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-black transition-all flex-row-reverse shadow-sm",
                      post.is_liked ? "text-white bg-gradient-to-r from-rose-400 to-pink-500 border-none" : "text-slate-500 bg-white border-2 border-slate-200 hover:border-pink-300 hover:text-pink-500"
                    )}
                  >
                    <Heart className={cn("w-5 h-5", post.is_liked && "fill-current animate-pulse")} />
                    <span>{post.likes_count || 0}</span>
                  </motion.button>
                  <button 
                    onClick={() => toggleComments(post.id)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-black text-slate-500 bg-white border-2 border-slate-200 hover:border-indigo-300 hover:text-indigo-500 transition-all flex-row-reverse shadow-sm"
                  >
                    <MessageSquare className="w-5 h-5" />
                    <span>{post.comments_count || 0}</span>
                  </button>
                </div>
                <button 
                  onClick={() => handleShare(post)}
                  className="p-2 text-slate-400 hover:text-sky-500 hover:bg-sky-50 rounded-xl transition-all font-bold"
                >
                  <Share2 className="w-5 h-5" />
                </button>
              </div>

              {/* Comments Section */}
              <AnimatePresence>
                {expandedPostId === post.id && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-slate-50 border-t border-slate-100 px-6 py-4"
                  >
                    <div className="space-y-4 mb-4">
                      {!comments[post.id] ? (
                        <div className="flex justify-center p-4">
                          <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                        </div>
                      ) : comments[post.id].length === 0 ? (
                        <p className="text-center text-sm text-slate-500 italic py-2">لا توجد تعليقات بعد. كن أول من يعلق!</p>
                      ) : (
                        comments[post.id].map(comment => (
                          <motion.div 
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            key={comment.id} 
                            className="flex gap-3 flex-row-reverse"
                          >
                            <div className={cn("w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center font-black text-lg shadow-sm border-2 border-white", getAvatarColor(comment.profiles?.full_name))}>
                              {comment.profiles?.avatar_url ? (
                                <img src={comment.profiles.avatar_url} alt="Avatar" className="w-full h-full object-cover rounded-lg" />
                              ) : (
                                comment.profiles?.full_name?.[0] || '?'
                              )}
                            </div>
                            <div className="flex-1 bg-white p-4 rounded-2xl rounded-tr-none border-2 border-slate-100 shadow-sm text-right">
                              <div className="flex items-center justify-between mb-2 flex-row-reverse">
                                <span className="font-black text-slate-900 text-sm flex items-center gap-1">
                                  {comment.profiles?.full_name || 'بطل مجهول'}
                                </span>
                                <span className="text-[10px] text-slate-400 font-bold bg-slate-50 px-2 py-0.5 rounded-md">{formatRelativeTime(comment.created_at)}</span>
                              </div>
                              <p className="text-sm text-slate-700 font-medium">{comment.content}</p>
                            </div>
                          </motion.div>
                        ))
                      )}
                    </div>
                    
                    {/* Add Comment Input */}
                    <div className="flex gap-3 items-end">
                      <div className="flex-1 relative">
                        <textarea
                          placeholder="اكتب تعليقاً مشجعاً... 💬"
                          value={newComment[post.id] || ''}
                          onChange={(e) => setNewComment(prev => ({ ...prev, [post.id]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              submitComment(post.id);
                            }
                          }}
                          className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-2xl focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none text-sm resize-none text-right font-medium transition-all"
                          rows={1}
                          dir="rtl"
                        />
                      </div>
                      <motion.button 
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => submitComment(post.id)}
                        disabled={!newComment[post.id]?.trim() || submittingComment[post.id]}
                        className="p-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl transition-all shadow-lg disabled:opacity-50 flex-shrink-0"
                      >
                        {submittingComment[post.id] ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                      </motion.button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))

        )}
      </div>

      {/* Create Post Modal */}
      <AnimatePresence>
        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCreateModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-8 border border-slate-200 text-right"
            >
              <div className="flex items-center justify-between mb-6 flex-row-reverse border-b-2 border-slate-100 pb-4">
                <h3 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-violet-500">
                  شاركنا أفكارك وإبداعاتك! 🎨
                </h3>
                <button onClick={() => setIsCreateModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-all">
                  <Plus className="w-5 h-5 text-slate-400 rotate-45" />
                </button>
              </div>

              <form onSubmit={handleCreatePost} className="space-y-6">
                <div>
                  <textarea
                    placeholder={newPost.type === 'resource' ? "اكتب وصفاً للكنز التعليمي الذي وجدته..." : "ما هو الإنجاز الرائع الذي حققته اليوم؟ أو هل لديك سؤال ذكي؟ 🤔"}
                    value={newPost.content}
                    onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
                    rows={4}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-slate-800 text-right"
                    required
                    dir="rtl"
                  />
                </div>

                {newPost.type === 'resource' && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-4 pt-2"
                  >
                    <div className="relative">
                      <LinkIcon className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="url"
                        placeholder="رابط المصدر التعليمي (URL) *"
                        value={newPost.linkUrl}
                        onChange={(e) => setNewPost({ ...newPost, linkUrl: e.target.value })}
                        required={newPost.type === 'resource'}
                        className="w-full pr-12 pl-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm transition-all text-right"
                        dir="rtl"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="عنوان المصدر التعليمي *"
                      value={newPost.linkTitle}
                      onChange={(e) => setNewPost({ ...newPost, linkTitle: e.target.value })}
                      required={newPost.type === 'resource'}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm transition-all text-right"
                      dir="rtl"
                    />
                  </motion.div>
                )}

                <div className="flex flex-wrap items-center gap-4 flex-row-reverse">
                  <div className="flex items-center gap-2 bg-slate-50 p-1 rounded-xl border border-slate-200 flex-row-reverse">
                    <button
                      type="button"
                      onClick={() => setNewPost({ ...newPost, type: 'social' })}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                        newPost.type === 'social' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      منشور عام
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewPost({ ...newPost, type: 'resource' })}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                        newPost.type === 'resource' ? "bg-white text-emerald-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      مصدر تعليمي
                    </button>
                    {(user?.role === 'super_admin' || user?.role === 'school_admin') && (
                      <button
                        type="button"
                        onClick={() => setNewPost({ ...newPost, type: 'news' })}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                          newPost.type === 'news' ? "bg-white text-amber-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                        )}
                      >
                        إعلان رسمي
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setNewPost({ ...newPost, isPublic: !newPost.isPublic })}
                    className={cn(
                      "flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold border transition-all flex-row-reverse",
                      newPost.isPublic 
                        ? "bg-slate-900 text-white border-slate-900" 
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    {newPost.isPublic ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    <span>{newPost.isPublic ? 'عام (للجميع)' : 'خاص بمدرستي'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-100 flex-row-reverse">
                  <div className="flex items-center gap-2 flex-row-reverse">
                    <button type="button" className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all">
                      <ImageIcon className="w-5 h-5" />
                    </button>
                    <button type="button" className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all">
                      <LinkIcon className="w-5 h-5" />
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={posting || !newPost.content.trim()}
                    className="bg-indigo-600 text-white px-8 py-2.5 rounded-2xl font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50"
                  >
                    {posting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                    نشر الآن
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
