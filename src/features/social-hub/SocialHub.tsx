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
import { PointsGiftModal } from '../../components/Points/PointsGiftModal';
import { ReferralInviteModal } from '../../components/Points/ReferralInviteModal';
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
import { NotificationBell } from './components/NotificationBell';
import { useSocialPosts } from './hooks/useSocialPosts';
import { useSocialFriends } from './hooks/useSocialFriends';
import { GuestLockModal } from '../../components/Subscription/GuestLockModal';
import { useUgcSafety } from '../../hooks/useUgcSafety';
import { ParentalGateModal, isMinorGradeProfile, isParentalGatePassed } from '../../components/Privacy/ParentalGateModal';
import { copyTextToClipboard } from '../../lib/clipboard';

export const SocialHub: React.FC = () => {
  const { user, profile, activeTenant, isGuest } = useAuth();
  const { isUserBlocked } = useUgcSafety(user?.id);
  const [isParentalModalOpen, setIsParentalModalOpen] = useState(
    () => isMinorGradeProfile(profile?.grade) && !isParentalGatePassed()
  );
  const { gemsBalance, giftPoints, exportVoucher, refresh: refreshSubscription } = useSubscription();
  const [activeTab, setActiveTab] = useState<SocialTab>('feed');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const [guestLockModal, setGuestLockModal] = useState<{ isOpen: boolean; title?: string; description?: string } | null>(null);
  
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
    resourceType: 'ملخص دراسي',
    imageFile: null
  });
  const [posting, setPosting] = useState(false);

  // Filter for resources tab
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('الكل');

  const {
    posts,
    loadingPosts,
    expandedPostId,
    comments,
    newComment,
    submittingComment,
    setNewComment,
    handleCreatePost,
    handleDeletePost,
    handleEditPost,
    toggleLike,
    toggleComments,
    submitComment,
    handleDeleteComment,
    loadMorePosts,
    hasMore
  } = useSocialPosts(activeTab, showToast);

  const {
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
  } = useSocialFriends(activeTab, showToast);
  const loading = activeTab === 'friends' ? loadingFriends : loadingPosts;
  const isInitialLoading = loading && (activeTab === 'friends' ? (friends.length === 0 && requests.length === 0) : posts.length === 0);
  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setPosting(true);
    await handleCreatePost(newPost, () => {
      setIsCreateModalOpen(false);
      setNewPost({ 
        content: '', 
        type: 'social', 
        isPublic: false, 
        linkUrl: '', 
        linkTitle: '', 
        subject: 'عام', 
        resourceType: 'ملخص دراسي',
        imageFile: null
      });
    });
    setPosting(false);
  };

  const handleShare = async (post: Post) => {
    const url = `${window.location.origin}/social?post=${post.id}`;
    const shareText = post.type === 'resource' 
      ? `📚 كنز تعليمي: ${post.metadata?.link_title || 'مادة تعليمية قيّمة'}\nعبر المدرسة الرقمية الذكية:`
      : `✨ شاهد ما نشره زميلنا ${post.author_name || 'طالب متميز'} عبر المدرسة الرقمية الذكية:`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'المدرسة الرقمية الذكية - مجتمع الطلاب',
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

  const handleGuestCreateTrigger = () => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'مشاركة المنشورات متاحة للطلاب المسجلين',
        description: 'سجّل حسابك المجاني في ثوانٍ لنشر ملخصاتك، مشاركة المواد والكنوز التعليمية، والتفاعل مع زملائك!'
      });
      return;
    }
    setIsCreateModalOpen(true);
  };

  const handleGuestToggleLike = (postId: string, currentlyLiked: boolean) => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'الإعجاب والتفاعل متاح للطلاب المسجلين',
        description: 'سجّل حسابك المجاني في ثوانٍ للإعجاب بالمنشورات، حفظ المواد المفضلة، وكسب النقاط.'
      });
      return;
    }
    toggleLike(postId, currentlyLiked);
  };

  const handleGuestSubmitComment = (postId: string) => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'التعليقات والمناقشة متاحة للطلاب المسجلين',
        description: 'سجّل حسابك المجاني في ثوانٍ للإجابة على تساؤلات زملائك والمشاركة الفعالة في المجتمع الدراسي.'
      });
      return;
    }
    submitComment(postId);
  };

  const handleGuestSendFriendRequest = (friendId: string) => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'إضافة الأصدقاء متاحة للطلاب المسجلين',
        description: 'سجّل حسابك المجاني لتكوين شبكة زملائك، متابعة أنشطتهم، والدراسة سوياً.'
      });
      return;
    }
    sendFriendRequest(friendId);
  };

  const handleGuestGiftOpen = () => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'إهداء النقاط متاح للطلاب المسجلين',
        description: 'سجّل حسابك المجاني لتجميع النقاط والجواهر وإهدائها لزملائك الطلاب.'
      });
      return;
    }
    setIsGiftModalOpen(true);
  };

  const handleGuestReferralOpen = () => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'دعوة الأصدقاء متاحة للطلاب المسجلين',
        description: 'سجّل حسابك المجاني للحصول على كود الإحالة الخاص بك وكسب نقاط وجواهر إضافية.'
      });
      return;
    }
    setIsReferralModalOpen(true);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 text-right" dir="rtl">
      {/* Guest Observe Mode Banner */}
      {isGuest && (
        <div className="bg-gradient-to-r from-emerald-500/15 via-teal-500/15 to-cyan-500/15 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs shadow-md">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0 text-base">👁️</span>
            <div>
              <span className="font-black text-emerald-300">وضع المشاهدة (الزائر): </span>
              <span className="text-slate-300">يمكنك استعراض منشورات وموارد مجتمع الطلاب بحرية. للمشاركة والتفاعل، أنشئ حسابك المجاني!</span>
            </div>
          </div>
          <button
            onClick={() => setGuestLockModal({
              isOpen: true,
              title: 'ملتقى الطلاب متاح للطلاب المسجلين',
              description: 'سجّل حسابك المجاني في ثوانٍ لنشر الملخصات، التعليق، التفاعل مع زملائك، وكسب نقاط التميز!'
            })}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shrink-0 cursor-pointer shadow-md active:scale-95 transition-all"
          >
            إنشاء حساب مجاني 🚀
          </button>
        </div>
      )}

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
          <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-600 flex items-center gap-2 flex-row-reverse">
            ✨ ملتقى الطلاب والمجتمع التعليمي ✨
          </h2>
          <p className="text-slate-500 dark:text-slate-400 font-bold text-sm mt-1">
            تواصل مع زملائك، تبادل المواد التعليمية والملخصات، واكسب النقاط مع أبطال اليمن! 🇾🇪
          </p>
        </div>
        <div className="flex items-center gap-3">
          <NotificationBell />
          <button 
            onClick={handleGuestCreateTrigger}
            className="bg-gradient-to-r from-pink-500 to-violet-600 text-white px-6 py-3.5 rounded-2xl font-black flex items-center justify-center gap-2 hover:scale-105 active:scale-95 transition-all shadow-xl shadow-pink-500/25 cursor-pointer"
          >
            <Plus className="w-5 h-5 animate-pulse" />
            <span>مشاركة إنجاز أو مادة 🌟</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex bg-white dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 w-full sm:w-fit overflow-x-auto shadow-sm gap-1 no-scrollbar">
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
              "px-4 sm:px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 whitespace-nowrap relative shrink-0 cursor-pointer",
              activeTab === tab.id 
                ? "bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/25 scale-[1.02]" 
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
      {isInitialLoading ? (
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
              posts={posts.filter(p => !isUserBlocked(p.user_id))}
              expandedPostId={expandedPostId}
              onToggleComments={toggleComments}
              onToggleLike={handleGuestToggleLike}
              onShare={handleShare}
              onDeletePost={handleDeletePost}
              onEditPost={handleEditPost}
              comments={comments}
              newComment={newComment}
              onNewCommentChange={(postId, text) => setNewComment(prev => ({ ...prev, [postId]: text }))}
              onSubmitComment={handleGuestSubmitComment}
              onDeleteComment={handleDeleteComment}
              submittingComment={submittingComment}
              onOpenCreateModal={handleGuestCreateTrigger}
            />
          )}

          {activeTab === 'resources' && (
            <SocialResourcesTab
              posts={posts.filter(p => !isUserBlocked(p.user_id))}
              selectedSubjectFilter={selectedSubjectFilter}
              onSelectSubjectFilter={setSelectedSubjectFilter}
              expandedPostId={expandedPostId}
              onToggleComments={toggleComments}
              onToggleLike={handleGuestToggleLike}
              onShare={handleShare}
              onDeletePost={handleDeletePost}
              onEditPost={handleEditPost}
              comments={comments}
              newComment={newComment}
              onNewCommentChange={(postId, text) => setNewComment(prev => ({ ...prev, [postId]: text }))}
              onSubmitComment={handleGuestSubmitComment}
              onDeleteComment={handleDeleteComment}
              submittingComment={submittingComment}
              onOpenCreateModal={handleGuestCreateTrigger}
            />
          )}

          {activeTab === 'news' && (
            <SocialNewsTab
              posts={posts.filter(p => !isUserBlocked(p.user_id))}
              expandedPostId={expandedPostId}
              onToggleComments={toggleComments}
              onToggleLike={handleGuestToggleLike}
              onShare={handleShare}
              onDeletePost={handleDeletePost}
              onEditPost={handleEditPost}
              comments={comments}
              newComment={newComment}
              onNewCommentChange={(postId, text) => setNewComment(prev => ({ ...prev, [postId]: text }))}
              onSubmitComment={handleGuestSubmitComment}
              onDeleteComment={handleDeleteComment}
              submittingComment={submittingComment}
              onOpenCreateModal={handleGuestCreateTrigger}
            />
          )}

          {activeTab !== 'friends' && posts.length > 0 && hasMore && (
            <div className="flex justify-center mt-6">
              <button
                onClick={loadMorePosts}
                disabled={loadingPosts}
                className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-6 py-2.5 rounded-full font-bold text-sm transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
              >
                {loadingPosts ? 'جارِ التحميل...' : 'تحميل المزيد'}
              </button>
            </div>
          )}

          {activeTab === 'friends' && (
            <SocialFriendsTab
              gemsBalance={gemsBalance}
              onOpenReferralModal={handleGuestReferralOpen}
              onOpenGiftModal={handleGuestGiftOpen}
              userSearch={userSearch}
              onUserSearchChange={handleUserSearchChange}
              searching={searching}
              searchResults={searchResults}
              friends={friends}
              requests={requests}
              outgoingRequests={outgoingRequests}
              onSendFriendRequest={handleGuestSendFriendRequest}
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
        onSubmit={handleSubmitPost}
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

      {/* Guest Lock Modal */}
      {guestLockModal && (
        <GuestLockModal
          isOpen={guestLockModal.isOpen}
          onClose={() => setGuestLockModal(null)}
          title={guestLockModal.title}
          description={guestLockModal.description}
        />
      )}

      {/* COPPA / Families Parental Gate for Grades 1-6 */}
      <ParentalGateModal
        isOpen={isParentalModalOpen}
        onClose={() => setIsParentalModalOpen(false)}
        onVerified={() => setIsParentalModalOpen(false)}
        featureLabel="ملتقى الطلاب والمجتمع التفاعلي"
      />
    </div>
  );
};
