import { useState, useCallback, useEffect } from 'react';
import { supabase, Post, Comment } from '../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import { DEFAULT_DEMO_POSTS, DEFAULT_DEMO_COMMENTS } from '../constants';
import { NewPostState } from '../types';
import { containsObjectionableContent } from '../../../hooks/useUgcSafety';
import confetti from 'canvas-confetti';

export function useSocialPosts(activeTab: string, showToast: (text: string, type?: 'success' | 'error' | 'info') => void) {
  const { user, profile, activeTenant } = useAuth();
  
  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const POSTS_PER_PAGE = 15;
  
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<Record<string, boolean>>({});

  const getLocalPosts = useCallback((): Post[] => {
    try {
      const saved = localStorage.getItem('lms_social_posts');
      return saved ? JSON.parse(saved) : DEFAULT_DEMO_POSTS;
    } catch {
      return DEFAULT_DEMO_POSTS;
    }
  }, []);

  const fetchPosts = useCallback(async (isLoadMore = false) => {
    if (!isLoadMore) {
      setLoadingPosts(true);
      setPage(1);
    }
    
    const currentPage = isLoadMore ? page + 1 : 1;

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

      // Offset-based pagination
      const from = (currentPage - 1) * POSTS_PER_PAGE;
      const to = from + POSTS_PER_PAGE - 1;
      
      let { data, error } = await query.range(from, to);

      if (error) {
        console.error('Fetch posts error:', error);
        if (!isLoadMore) {
            const local = getLocalPosts();
            let filtered = local;
            if (activeTab === 'resources') {
              filtered = local.filter(p => p.type === 'resource');
            } else if (activeTab === 'news') {
              filtered = local.filter(p => p.type === 'news');
            }
            setPosts(filtered);
            setHasMore(false);
        }
        return;
      }
      
      if (data) {
        let newData = data;
        
        // Merge local demo posts if user is using the demo account (not logged in)
        if (!user && !isLoadMore) {
          const local = getLocalPosts().filter(p => p.id.startsWith('post-') || p.user_id === 'demo-current-user');
          let filteredLocal = local;
          if (activeTab === 'resources') {
            filteredLocal = local.filter(p => p.type === 'resource');
          } else if (activeTab === 'news') {
            filteredLocal = local.filter(p => p.type === 'news');
          }
          newData = [...filteredLocal, ...data];
        }

        if (isLoadMore) {
            setPosts(prev => {
                // Ensure no duplicates
                const existingIds = new Set(prev.map(p => p.id));
                const uniqueNewData = data.filter(p => !existingIds.has(p.id));
                return [...prev, ...uniqueNewData];
            });
        } else {
            setPosts(newData);
        }
        setHasMore(data.length === POSTS_PER_PAGE);
        setPage(currentPage);
      }
    } catch (err) {
      console.error('Fetch posts exception:', err);
      if (!isLoadMore) {
        const local = getLocalPosts();
        setPosts(local);
        setHasMore(false);
      }
    } finally {
      if (!isLoadMore) setLoadingPosts(false);
    }
  }, [activeTab, activeTenant, getLocalPosts, page, user]);

  const loadMorePosts = useCallback(() => {
    if (!loadingPosts && hasMore) {
      fetchPosts(true);
    }
  }, [fetchPosts, loadingPosts, hasMore]);

  useEffect(() => {
    if (activeTab !== 'friends') {
      fetchPosts();
    }
  }, [fetchPosts, activeTab]);

  const handleCreatePost = async (newPost: NewPostState, onSuccess?: () => void) => {
    if (!newPost.content.trim()) return;
    if (containsObjectionableContent(newPost.content)) {
      showToast('يحتوي النص على عبارات غير لائقة ومخالفة لميثاق السلوك.', 'error');
      return;
    }

    const metadata: Record<string, any> = {};
    if (newPost.type === 'resource') {
      if (newPost.linkUrl) {
        metadata.link = newPost.linkUrl;
        metadata.link_title = newPost.linkTitle || newPost.linkUrl;
      }
      metadata.subject = newPost.subject || 'عام';
      metadata.resource_type = newPost.resourceType || 'ملخص دراسي';
    }

    let imageUrl = null;
    if (newPost.imageFile && user) {
      try {
        const fileExt = newPost.imageFile.name.split('.').pop();
        const fileName = `${user.id}-${Date.now()}.${fileExt}`;
        const { error: uploadError, data } = await supabase.storage
          .from('social_media')
          .upload(fileName, newPost.imageFile, { upsert: false });
          
        if (uploadError) {
          console.error('Upload error:', uploadError);
          showToast('حدث خطأ أثناء رفع الصورة', 'error');
        } else if (data) {
          const { data: publicUrlData } = supabase.storage
            .from('social_media')
            .getPublicUrl(data.path);
          imageUrl = publicUrlData.publicUrl;
          metadata.image_url = imageUrl;
        }
      } catch (e) {
        console.error('Storage exception:', e);
      }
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

    let finalPost = { ...createdPost };

    try {
      if (user) {
        const { data: newDbPost, error: insertError } = await supabase.from('posts').insert([{
          user_id: user.id,
          tenant_id: activeTenant?.id,
          content: newPost.content,
          type: newPost.type,
          is_public: newPost.isPublic,
          metadata
        }]).select().single();
        
        if (insertError) {
          console.error('Insert post error:', insertError);
          showToast('تعذر الحفظ في قاعدة البيانات. تم الحفظ محلياً.', 'error');
        }
        
        if (newDbPost) {
          finalPost.id = newDbPost.id;
          finalPost.created_at = newDbPost.created_at;
        }
      }
    } catch (err) {
      console.error('Failed to insert post:', err);
      showToast('تعذر الحفظ في قاعدة البيانات. تم الحفظ محلياً.', 'error');
    }

    const allLocal = [finalPost, ...getLocalPosts()].slice(0, 50);
    localStorage.setItem('lms_social_posts', JSON.stringify(allLocal));
    setPosts(prev => [finalPost, ...prev]);
    
    if (onSuccess) onSuccess();
    
    showToast('🌟 تم نشر مشاركتك بنجاح على الحائط!', 'success');
    confetti({ particleCount: 30, spread: 60, origin: { y: 0.8 } });
  };

  const handleDeletePost = async (postId: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا المنشور نهائياً؟')) return;
    
    const previousPosts = posts;
    setPosts(prev => prev.filter(p => p.id !== postId));
    
    try {
      if (user) {
        const { error } = await supabase.from('posts').delete().eq('id', postId).eq('user_id', user.id);
        if (error) throw error;
      }
      
      const allLocal = getLocalPosts().filter(p => p.id !== postId);
      localStorage.setItem('lms_social_posts', JSON.stringify(allLocal));
      showToast('تم حذف المنشور بنجاح', 'info');
    } catch (err) {
      console.error('Failed to delete post:', err);
      setPosts(previousPosts); 
      showToast('حدث خطأ أثناء حذف المنشور.', 'error');
    }
  };

  const handleEditPost = async (postId: string, newContent: string) => {
    const previousPosts = posts;
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, content: newContent } : p));
    
    try {
      if (user) {
        const { error } = await supabase.from('posts').update({ content: newContent }).eq('id', postId).eq('user_id', user.id);
        if (error) throw error;
      }
      
      const allLocal = getLocalPosts().map(p => p.id === postId ? { ...p, content: newContent } : p);
      localStorage.setItem('lms_social_posts', JSON.stringify(allLocal));
      showToast('تم تعديل المنشور بنجاح', 'success');
    } catch (err) {
      console.error('Failed to edit post:', err);
      setPosts(previousPosts); 
      showToast('حدث خطأ أثناء تعديل المنشور.', 'error');
    }
  };

  const toggleLike = async (postId: string, currentlyLiked: boolean) => {
    const previousPosts = posts;
    const updated = posts.map(p => p.id === postId ? { 
      ...p, 
      is_liked: !currentlyLiked, 
      likes_count: (p.likes_count || 0) + (currentlyLiked ? -1 : 1) 
    } : p);
    setPosts(updated);

    try {
      if (user) {
        if (currentlyLiked) {
          const { error } = await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', user.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('likes').insert([{ post_id: postId, user_id: user.id }]);
          if (error) throw error;
        }
      }
      localStorage.setItem('lms_social_posts', JSON.stringify(updated));
      
      if (!currentlyLiked) {
        confetti({
          particleCount: 35,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#f43f5e', '#ec4899', '#8b5cf6', '#10b981']
        });
      }
    } catch (err) {
      console.error('Toggle like error:', err);
      setPosts(previousPosts); 
      showToast('حدث خطأ أثناء الإعجاب.', 'error');
    }
  };

  const loadComments = useCallback(async (postId: string) => {
    try {
      const { data, error } = await supabase
        .from('comments')
        .select('*, profiles:user_id(full_name, avatar_url)')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
        
      if (error) throw error;
      setComments(prev => ({ ...prev, [postId]: data || [] }));
    } catch (err) {
      console.error('Exception loading comments:', err);
      const saved = localStorage.getItem(`lms_comments_${postId}`);
      const localComments = saved ? JSON.parse(saved) : (DEFAULT_DEMO_COMMENTS[postId] || []);
      setComments(prev => ({ ...prev, [postId]: localComments }));
    }
  }, []);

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
    if (containsObjectionableContent(text)) {
      showToast('يحتوي التعليق على عبارات مخالفة لميثاق السلوك.', 'error');
      return;
    }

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

    let finalComment = { ...newCommentObj };
    try {
      if (user) {
        const { data: insertedComment, error: insertError } = await supabase.from('comments').insert([{ 
          post_id: postId, 
          user_id: user.id, 
          content: text.trim() 
        }]).select().single();

        if (insertError) throw insertError;

        if (insertedComment) {
          finalComment.id = insertedComment.id;
          finalComment.created_at = insertedComment.created_at;
        }
      }
    } catch (err) {
      console.error('Failed to submit comment:', err);
      showToast('تعذر الحفظ في قاعدة البيانات. تم الحفظ محلياً.', 'error');
    }

    const currentPostComments = comments[postId] || DEFAULT_DEMO_COMMENTS[postId] || [];
    const updatedComments = [...currentPostComments, finalComment].slice(-100);
    setComments(prev => ({ ...prev, [postId]: updatedComments }));
    localStorage.setItem(`lms_comments_${postId}`, JSON.stringify(updatedComments));

    setNewComment(prev => ({ ...prev, [postId]: '' }));
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, comments_count: (p.comments_count || 0) + 1 } : p));
    setSubmittingComment(prev => ({ ...prev, [postId]: false }));
    showToast('💬 تم نشر تعليقك المشجع بنجاح!', 'success');
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (!window.confirm('هل تريد حذف هذا التعليق؟')) return;
    
    const previousComments = comments[postId] || [];
    const previousPosts = posts;
    
    const updated = previousComments.filter(c => c.id !== commentId);
    setComments(prev => ({ ...prev, [postId]: updated }));
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, comments_count: Math.max(0, (p.comments_count || 1) - 1) } : p));
    
    try {
      if (user) {
        const { error } = await supabase.from('comments').delete().eq('id', commentId).eq('user_id', user.id);
        if (error) throw error;
      }
      localStorage.setItem(`lms_comments_${postId}`, JSON.stringify(updated));
      showToast('تم حذف التعليق', 'info');
    } catch (err) {
      console.error('Delete comment error:', err);
      setComments(prev => ({ ...prev, [postId]: previousComments }));
      setPosts(previousPosts);
      showToast('حدث خطأ أثناء حذف التعليق.', 'error');
    }
  };

  // Real-time subscriptions for immediate sync across browsers
  useEffect(() => {
    const channel = supabase.channel('social-hub-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => {
        fetchPosts();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'likes' }, () => {
        fetchPosts();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, (payload) => {
        const newRecord = payload.new as any;
        const oldRecord = payload.old as any;
        if (newRecord?.post_id) {
          loadComments(newRecord.post_id);
          fetchPosts(); // To update comments count accurately
        } else if (oldRecord?.post_id) {
          loadComments(oldRecord.post_id);
          fetchPosts();
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPosts, loadComments]);

  return {
    posts,
    loadingPosts,
    expandedPostId,
    comments,
    newComment,
    submittingComment,
    setNewComment,
    fetchPosts,
    handleCreatePost,
    handleDeletePost,
    handleEditPost,
    toggleLike,
    toggleComments,
    submitComment,
    handleDeleteComment,
    loadMorePosts,
    hasMore
  };
}
