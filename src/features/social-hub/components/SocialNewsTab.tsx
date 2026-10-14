import React from 'react';
import { Newspaper } from 'lucide-react';
import { Comment, Post } from '../types';
import { PostCard } from './PostCard';

interface SocialNewsTabProps {
  posts: Post[];
  expandedPostId: string | null;
  onToggleComments: (postId: string) => void;
  onToggleLike: (postId: string, currentlyLiked: boolean) => void;
  onShare: (post: Post) => void;
  onDeletePost: (postId: string) => void;
  onEditPost: (postId: string, content: string) => void;
  comments: Record<string, Comment[]>;
  newComment: Record<string, string>;
  onNewCommentChange: (postId: string, text: string) => void;
  onSubmitComment: (postId: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  submittingComment: Record<string, boolean>;
  onOpenCreateModal: () => void;
}

export const SocialNewsTab: React.FC<SocialNewsTabProps> = ({
  posts,
  expandedPostId,
  onToggleComments,
  onToggleLike,
  onShare,
  onDeletePost,
  onEditPost,
  comments,
  newComment,
  onNewCommentChange,
  onSubmitComment,
  onDeleteComment,
  submittingComment,
  onOpenCreateModal
}) => {
  const newsPosts = posts.filter(p => p.type === 'news');

  if (newsPosts.length === 0) {
    return (
      <div className="bg-gradient-to-b from-white to-amber-50 dark:from-slate-800 dark:to-slate-900 p-12 rounded-[2.5rem] border-2 border-amber-100 dark:border-slate-700 text-center shadow-lg">
        <div className="w-20 h-20 bg-amber-100 dark:bg-amber-900/50 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner">
          <Newspaper className="w-10 h-10 text-amber-500" />
        </div>
        <h3 className="text-2xl font-black text-slate-800 dark:text-white">الأخبار والإعلانات المدرسية 📣</h3>
        <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium text-base">
          لا توجد إعلانات رسمية جديدة في الوقت الحالي. ترقبوا المستجدات والتحديثات الهامة قريباً!
        </p>
        <button
          onClick={onOpenCreateModal}
          className="mt-5 px-6 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-xl font-black text-sm shadow-md hover:scale-105 transition-all cursor-pointer"
        >
          نشر إعلان رسمي 📢
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {newsPosts.map(post => (
        <PostCard
          key={post.id}
          post={post}
          isExpanded={expandedPostId === post.id}
          onToggleComments={onToggleComments}
          onToggleLike={onToggleLike}
          onShare={onShare}
          onDeletePost={onDeletePost}
          onEditPost={onEditPost}
          commentsList={comments[post.id]}
          newCommentText={newComment[post.id] || ''}
          onNewCommentChange={(text) => onNewCommentChange(post.id, text)}
          onSubmitComment={onSubmitComment}
          onDeleteComment={onDeleteComment}
          isSubmittingComment={submittingComment[post.id] || false}
        />
      ))}
    </div>
  );
};
