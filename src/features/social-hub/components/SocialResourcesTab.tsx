import React from 'react';
import { Filter, BookOpen } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Comment, Post } from '../types';
import { SUBJECT_OPTIONS } from '../constants';
import { PostCard } from './PostCard';

interface SocialResourcesTabProps {
  posts: Post[];
  selectedSubjectFilter: string;
  onSelectSubjectFilter: (subject: string) => void;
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

export const SocialResourcesTab: React.FC<SocialResourcesTabProps> = ({
  posts,
  selectedSubjectFilter,
  onSelectSubjectFilter,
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
  const filteredPosts = posts.filter(post => {
    if (selectedSubjectFilter !== 'الكل') {
      return post.metadata?.subject === selectedSubjectFilter;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Subject Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        <span className="text-xs font-black text-slate-500 flex items-center gap-1 shrink-0 ml-1">
          <Filter className="w-3.5 h-3.5" /> تصفية المواد:
        </span>
        {['الكل', ...SUBJECT_OPTIONS.map(s => s.label)].map(subject => (
          <button
            key={subject}
            onClick={() => onSelectSubjectFilter(subject)}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 border cursor-pointer",
              selectedSubjectFilter === subject
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
            )}
          >
            {subject}
          </button>
        ))}
      </div>

      {filteredPosts.length === 0 ? (
        <div className="bg-gradient-to-b from-white to-emerald-50 dark:from-slate-800 dark:to-slate-900 p-12 rounded-[2.5rem] border-2 border-emerald-100 dark:border-slate-700 text-center shadow-lg">
          <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/50 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner">
            <BookOpen className="w-10 h-10 text-emerald-500" />
          </div>
          <h3 className="text-2xl font-black text-slate-800 dark:text-white">كنوز المعرفة بانتظارك! 📚</h3>
          <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium text-base">
            لا توجد مصادر تعليمية منشورة في هذا القسم بعد. كن أول من يشارك ملخصاً أو مرجعاً!
          </p>
          <button
            onClick={onOpenCreateModal}
            className="mt-5 px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-xl font-black text-sm shadow-md hover:scale-105 transition-all cursor-pointer"
          >
            مشاركة كنز تعليمي ✨
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredPosts.map(post => (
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
      )}
    </div>
  );
};
