import React from 'react';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { cn, formatRelativeTime } from '../../../lib/utils';
import { Comment } from '../types';
import { getAvatarColor } from '../constants';
import { useAuth } from '../../../context/AuthContext';

interface PostCommentsSectionProps {
  postId: string;
  commentsList?: Comment[];
  newCommentText: string;
  onNewCommentChange: (text: string) => void;
  onSubmitComment: (postId: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  isSubmitting: boolean;
}

export const PostCommentsSection: React.FC<PostCommentsSectionProps> = ({
  postId,
  commentsList,
  newCommentText,
  onNewCommentChange,
  onSubmitComment,
  onDeleteComment,
  isSubmitting
}) => {
  const { user } = useAuth();

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="bg-slate-50/90 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-700 px-6 py-4 space-y-4"
    >
      <div className="space-y-3">
        {!commentsList ? (
          <div className="flex justify-center p-4">
            <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
          </div>
        ) : commentsList.length === 0 ? (
          <p className="text-center text-xs text-slate-400 italic py-2">
            لا توجد تعليقات بعد. كن أول من يشجع الزميل بتعليق ذكي! 💬
          </p>
        ) : (
          commentsList.map(comment => (
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              key={comment.id} 
              className="flex gap-2.5 flex-row-reverse group"
            >
              <div className={cn("w-9 h-9 rounded-xl flex-shrink-0 flex items-center justify-center font-bold text-sm shadow-sm", getAvatarColor(comment.profiles?.full_name || ''))}>
                {comment.profiles?.avatar_url ? (
                  <img src={comment.profiles.avatar_url} alt="" className="w-full h-full object-cover rounded-xl" />
                ) : (
                  comment.profiles?.full_name?.[0] || '?'
                )}
              </div>
              <div className="flex-1 bg-white dark:bg-slate-800 p-3.5 rounded-2xl rounded-tr-none border border-slate-200/70 dark:border-slate-700 shadow-sm text-right relative">
                <div className="flex items-center justify-between mb-1.5 flex-row-reverse">
                  <span className="font-bold text-slate-900 dark:text-white text-xs">
                    {comment.profiles?.full_name || 'طالب متميز'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400 font-medium">
                      {formatRelativeTime(comment.created_at)}
                    </span>
                    {(comment.user_id === user?.id || comment.user_id === 'demo-current-user') && (
                      <button
                        onClick={() => onDeleteComment(postId, comment.id)}
                        className="text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 cursor-pointer"
                        title="حذف التعليق"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                  {comment.content}
                </p>
              </div>
            </motion.div>
          ))
        )}
      </div>
      
      {/* Add Comment Input */}
      <div className="flex gap-2 items-end pt-1">
        <div className="flex-1 relative">
          <textarea
            placeholder="اكتب تعليقاً تشجيعياً أو سؤالاً... 💬"
            value={newCommentText || ''}
            onChange={(e) => onNewCommentChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onSubmitComment(postId);
              }
            }}
            className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:border-indigo-500 outline-none text-xs resize-none text-right font-medium transition-all"
            rows={1}
            dir="rtl"
          />
        </div>
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onSubmitComment(postId)}
          disabled={!newCommentText?.trim() || isSubmitting}
          className="p-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl transition-all shadow-md disabled:opacity-40 shrink-0 cursor-pointer"
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </motion.button>
      </div>
    </motion.div>
  );
};
