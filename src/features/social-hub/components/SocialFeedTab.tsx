import React from 'react';
import { MessageSquare } from 'lucide-react';
import { Comment, Post } from '../types';
import { PostCard } from './PostCard';

interface SocialFeedTabProps {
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

export const SocialFeedTab: React.FC<SocialFeedTabProps> = ({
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
  if (posts.length === 0) {
    return (
      <div className="bg-gradient-to-b from-white to-sky-50 dark:from-slate-800 dark:to-slate-900 p-12 rounded-[2.5rem] border-2 border-sky-100 dark:border-slate-700 text-center shadow-lg">
        <div className="w-20 h-20 bg-sky-100 dark:bg-sky-900/50 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner">
          <MessageSquare className="w-10 h-10 text-sky-500" />
        </div>
        <h3 className="text-2xl font-black text-slate-800 dark:text-white">الساحة بانتظار مشاركتك! 🚀</h3>
        <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium text-base">
          كن البطل الأول وشارك إنجازك أو فكرة تعليمية ذكية مع زملائك!
        </p>
        <button
          onClick={onOpenCreateModal}
          className="mt-5 px-6 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-600 text-white rounded-xl font-black text-sm shadow-md hover:scale-105 transition-all cursor-pointer"
        >
          مشاركة الآن ✨
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {posts.map(post => (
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
