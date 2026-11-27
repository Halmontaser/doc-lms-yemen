import React from 'react';
import { 
  Heart, 
  MessageSquare, 
  Share2, 
  Trash2, 
  Edit2,
  BookOpen,  
  Newspaper, 
  Globe, 
  Lock, 
  FileText, 
  ExternalLink 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatRelativeTime } from '../../../lib/utils';
import { Comment, Post } from '../types';
import { getAvatarColor, getBadge } from '../constants';
import { useAuth } from '../../../context/AuthContext';
import { PostCommentsSection } from './PostCommentsSection';
import { UgcModerationControls } from '../../../components/Privacy/UgcModerationControls';

interface PostCardProps {
  post: Post;
  isExpanded: boolean;
  onToggleComments: (postId: string) => void;
  onToggleLike: (postId: string, currentlyLiked: boolean) => void;
  onShare: (post: Post) => void;
  onDeletePost: (postId: string) => void;
  onEditPost: (postId: string, content: string) => void;
  commentsList?: Comment[];
  newCommentText: string;
  onNewCommentChange: (text: string) => void;
  onSubmitComment: (postId: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  isSubmittingComment: boolean;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  isExpanded,
  onToggleComments,
  onToggleLike,
  onShare,
  onDeletePost,
  onEditPost,
  commentsList,
  newCommentText,
  onNewCommentChange,
  onSubmitComment,
  onDeleteComment,
  isSubmittingComment
}) => {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = React.useState(false);
  const [editContent, setEditContent] = React.useState(post.content);

  const handleSaveEdit = () => {
    if (editContent.trim() && editContent !== post.content) {
      onEditPost(post.id, editContent);
    }
    setIsEditing(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "bg-white dark:bg-slate-800 rounded-[2rem] border-2 shadow-md hover:shadow-xl transition-all overflow-hidden",
        post.type === 'resource' 
          ? "border-emerald-100 dark:border-emerald-900/50" 
          : post.type === 'news'
          ? "border-amber-100 dark:border-amber-900/50"
          : "border-slate-100 dark:border-slate-700"
      )}
    >
      {/* Post Header */}
      <div className="p-6 flex items-start justify-between flex-row-reverse">
        <div className="flex items-center gap-4 flex-row-reverse">
          <div className={cn("w-13 h-13 rounded-2xl flex items-center justify-center font-black text-xl shadow-md border-2 border-white dark:border-slate-700 transform rotate-2 hover:rotate-0 transition-all", getAvatarColor(post.author_name || ''))}>
            {post.author_avatar ? (
              <img src={post.author_avatar} alt={post.author_name} className="w-full h-full object-cover rounded-2xl" />
            ) : (
              post.author_name?.[0] || '?'
            )}
          </div>
          <div className="text-right">
            <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-2 flex-row-reverse flex-wrap">
              <span className="text-base">{post.author_name || 'بطل متميز 🦸‍♂️'}</span>
              <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-lg text-[10px] font-black">
                {getBadge(post.author_name || '')}
              </span>
              {post.type === 'resource' && (
                <span className="px-2.5 py-0.5 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-lg text-[10px] font-black flex items-center gap-1">
                  <BookOpen className="w-3 h-3" />
                  <span>كنز تعليمي 💎</span>
                </span>
              )}
              {post.type === 'news' && (
                <span className="px-2.5 py-0.5 bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 rounded-lg text-[10px] font-black flex items-center gap-1">
                  <Newspaper className="w-3 h-3" />
                  <span>إعلان هام 📢</span>
                </span>
              )}
              {post.metadata?.subject && (
                <span className="px-2 py-0.5 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 rounded-lg text-[10px] font-black border border-teal-200 dark:border-teal-800">
                  {post.metadata.subject}
                </span>
              )}
            </h4>
            <div className="flex items-center gap-2 text-xs text-slate-400 font-medium flex-row-reverse mt-0.5">
              <span>{formatRelativeTime(post.created_at)}</span>
              <span>•</span>
              {post.is_public ? (
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Globe className="w-3 h-3" /> عام
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Lock className="w-3 h-3" /> خاص
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Edit / Delete or Report / Block Actions */}
        {(post.user_id === user?.id || post.user_id === 'demo-current-user') ? (
          <div className="flex gap-1">
            <button 
              onClick={() => setIsEditing(!isEditing)}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700/50 text-slate-400 hover:text-indigo-500 rounded-xl transition-all cursor-pointer"
              title="تعديل هذا المنشور"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button 
              onClick={() => onDeletePost(post.id)}
              className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 rounded-xl transition-all cursor-pointer"
              title="حذف هذا المنشور"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <UgcModerationControls
            targetType="post"
            targetId={post.id}
            authorId={post.user_id}
            authorName={post.author_name}
          />
        )}
      </div>

      {/* Post Content */}
      <div className="px-6 pb-4 text-right">
        {isEditing ? (
          <div className="space-y-3">
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full min-h-[100px] p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 resize-none text-slate-800 dark:text-slate-200"
              dir="auto"
            />
            <div className="flex justify-end gap-2">
              <button 
                onClick={() => {
                  setIsEditing(false);
                  setEditContent(post.content);
                }}
                className="px-4 py-2 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
              >
                إلغاء
              </button>
              <button 
                onClick={handleSaveEdit}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-black transition-all cursor-pointer"
              >
                حفظ التعديل
              </button>
            </div>
          </div>
        ) : (
          <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed text-base font-medium">
            {post.content}
          </p>
        )}
        
        {/* Post Image */}
        {post.metadata?.image_url && (
          <div className="mt-4 rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800">
            <img 
              src={post.metadata.image_url} 
              alt="مرفق المنشور" 
              className="w-full max-h-96 object-cover hover:scale-105 transition-transform duration-500"
            />
          </div>
        )}

        {/* Educational Resource Card (if shared material) */}
        {post.type === 'resource' && post.metadata?.link && (
          <div className="mt-4 p-4 bg-gradient-to-r from-emerald-50/70 to-teal-50/60 dark:from-emerald-950/20 dark:to-teal-950/20 border-2 border-emerald-200/80 dark:border-emerald-800/60 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3 flex-row-reverse text-right flex-1 min-w-0">
              <div className="w-12 h-12 bg-emerald-600 text-white rounded-xl flex items-center justify-center shadow-md shrink-0">
                <FileText className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-row-reverse">
                  <span className="text-[10px] font-black px-2 py-0.5 bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 rounded-md">
                    {post.metadata?.resource_type || 'مادة دراسية'}
                  </span>
                  {post.metadata?.subject && (
                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                      • {post.metadata.subject}
                    </span>
                  )}
                </div>
                <h5 className="font-bold text-slate-900 dark:text-white text-sm truncate mt-0.5">
                  {post.metadata.link_title || post.metadata.link}
                </h5>
                <p className="text-xs text-slate-400 truncate dir-ltr text-right">{post.metadata.link}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-end">
              <a 
                href={post.metadata.link}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح المصدر</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Post Actions: Like, Comment, Share */}
      <div className="px-6 py-3.5 bg-slate-50/80 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between flex-row-reverse">
        <div className="flex items-center gap-2 flex-row-reverse">
          {/* Like Button */}
          <motion.button 
            whileTap={{ scale: 0.85 }}
            onClick={() => onToggleLike(post.id, post.is_liked || false)}
            className={cn(
              "flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex-row-reverse shadow-sm cursor-pointer",
              post.is_liked 
                ? "text-white bg-gradient-to-r from-rose-500 to-pink-500 border-none shadow-rose-500/20" 
                : "text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-pink-300 hover:text-pink-500"
            )}
          >
            <Heart className={cn("w-4 h-4", post.is_liked && "fill-current animate-pulse")} />
            <span>{post.likes_count || 0}</span>
          </motion.button>

          {/* Comment Button */}
          <button 
            onClick={() => onToggleComments(post.id)}
            className={cn(
              "flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all flex-row-reverse shadow-sm cursor-pointer",
              isExpanded
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800"
                : "text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-indigo-300 hover:text-indigo-500"
            )}
          >
            <MessageSquare className="w-4 h-4" />
            <span>{post.comments_count || 0}</span>
          </button>
        </div>

        {/* Share Button */}
        <button 
          onClick={() => onShare(post)}
          className="p-2 text-slate-400 hover:text-sky-500 hover:bg-sky-50 dark:hover:bg-slate-800 rounded-xl transition-all font-bold cursor-pointer"
          title="مشاركة هذا المنشور"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      {/* Comments Section */}
      <AnimatePresence>
        {isExpanded && (
          <PostCommentsSection
            postId={post.id}
            commentsList={commentsList}
            newCommentText={newCommentText}
            onNewCommentChange={onNewCommentChange}
            onSubmitComment={onSubmitComment}
            onDeleteComment={onDeleteComment}
            isSubmitting={isSubmittingComment}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};
