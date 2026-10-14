import React from 'react';
import { 
  X, 
  Send, 
  Loader2, 
  Globe, 
  Lock, 
  Link as LinkIcon,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';
import { NewPostState } from '../types';
import { RESOURCE_TYPES, SUBJECT_OPTIONS } from '../constants';
import { useAuth } from '../../../context/AuthContext';

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  newPost: NewPostState;
  setNewPost: React.Dispatch<React.SetStateAction<NewPostState>>;
  onSubmit: (e: React.FormEvent) => void;
  posting: boolean;
}

export const CreatePostModal: React.FC<CreatePostModalProps> = ({
  isOpen,
  onClose,
  newPost,
  setNewPost,
  onSubmit,
  posting
}) => {
  const { user } = useAuth();

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 text-right max-h-[90vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between mb-6 flex-row-reverse border-b border-slate-100 dark:border-slate-800 pb-4">
            <h3 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-violet-600">
              {newPost.type === 'resource' ? 'مشاركة كنز تعليمي ومصدر دراسي 📚' : 'شاركنا إنجازك وأفكارك! 🎨'}
            </h3>
            <button 
              onClick={onClose} 
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all text-slate-400 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={onSubmit} className="space-y-5">
            {/* Post Type Selector */}
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl flex-row-reverse">
              <button
                type="button"
                onClick={() => setNewPost({ ...newPost, type: 'social' })}
                className={cn(
                  "flex-1 py-2 rounded-xl text-xs font-black transition-all cursor-pointer",
                  newPost.type === 'social' 
                    ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm" 
                    : "text-slate-500 hover:text-slate-700"
                )}
              >
                منشور عام 🎈
              </button>
              <button
                type="button"
                onClick={() => setNewPost({ ...newPost, type: 'resource' })}
                className={cn(
                  "flex-1 py-2 rounded-xl text-xs font-black transition-all cursor-pointer",
                  newPost.type === 'resource' 
                    ? "bg-emerald-600 text-white shadow-sm" 
                    : "text-slate-500 hover:text-slate-700"
                )}
              >
                مادة تعليمية 📚
              </button>
              {(user?.role === 'super_admin' || user?.role === 'school_admin') && (
                <button
                  type="button"
                  onClick={() => setNewPost({ ...newPost, type: 'news' })}
                  className={cn(
                    "flex-1 py-2 rounded-xl text-xs font-black transition-all cursor-pointer",
                    newPost.type === 'news' 
                      ? "bg-amber-600 text-white shadow-sm" 
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  إعلان رسمي 📢
                </button>
              )}
            </div>

            {/* Content Textarea */}
            <div>
              <textarea
                placeholder={
                  newPost.type === 'resource' 
                    ? "اكتب نبذة أو ملخصاً عن هذا المصدر الدراسي وكيف يساعد الزملاء..." 
                    : "ما هو الإنجاز الرائع الذي حققته اليوم؟ أو هل لديك سؤال ذكي للنقاش؟ 🤔"
                }
                value={newPost.content}
                onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
                rows={3}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-right font-medium"
                required
                dir="rtl"
              />
            </div>

            {/* Media Upload (Images) */}
            <div className="flex items-center gap-4 flex-row-reverse">
              <label className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl transition-all text-sm font-bold">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                {newPost.imageFile ? 'تغيير الصورة' : 'إرفاق صورة'}
                <input 
                  type="file" 
                  accept="image/png, image/jpeg, image/jpg, image/gif" 
                  className="hidden" 
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setNewPost({ ...newPost, imageFile: e.target.files[0] });
                    }
                  }}
                />
              </label>
              {newPost.imageFile && (
                <div className="flex items-center gap-2 flex-row-reverse text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تم إرفاق: {newPost.imageFile.name}</span>
                  <button 
                    type="button" 
                    onClick={() => setNewPost({ ...newPost, imageFile: null })}
                    className="text-rose-500 hover:text-rose-700 mr-2"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>

            {/* Resource Specific Fields */}
            {newPost.type === 'resource' && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="space-y-4 pt-1"
              >
                {/* Subject Picker */}
                <div>
                  <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5">
                    المادة الدراسية:
                  </label>
                  <select
                    value={newPost.subject}
                    onChange={(e) => setNewPost({ ...newPost, subject: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500 text-right"
                    dir="rtl"
                  >
                    {SUBJECT_OPTIONS.map(s => (
                      <option key={s.label} value={s.label}>
                        {s.icon} {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Resource Category Picker */}
                <div>
                  <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5">
                    نوع المادة والمحتوى:
                  </label>
                  <select
                    value={newPost.resourceType}
                    onChange={(e) => setNewPost({ ...newPost, resourceType: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500 text-right"
                    dir="rtl"
                  >
                    {RESOURCE_TYPES.map(r => (
                      <option key={r.label} value={r.label}>
                        {r.icon} {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Resource Title */}
                <div>
                  <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5">
                    عنوان المادة أو الملف التعليمي:
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: ملخص شامل لقواعد النحو للثانوية العامة"
                    value={newPost.linkTitle}
                    onChange={(e) => setNewPost({ ...newPost, linkTitle: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-xs transition-all text-right font-medium"
                    dir="rtl"
                  />
                </div>

                {/* Link URL */}
                <div>
                  <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5">
                    رابط المادة أو الملف (Google Drive / YouTube / موقع):
                  </label>
                  <div className="relative">
                    <LinkIcon className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="url"
                      placeholder="https://..."
                      pattern="https?://.+"
                      title="يرجى إدخال رابط يبدأ بـ http:// أو https://"
                      value={newPost.linkUrl}
                      onChange={(e) => setNewPost({ ...newPost, linkUrl: e.target.value })}
                      className="w-full pr-10 pl-4 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-xs transition-all text-right font-medium dir-ltr"
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {/* Scope: Public vs School */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setNewPost({ ...newPost, isPublic: !newPost.isPublic })}
                className={cn(
                  "flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all flex-row-reverse cursor-pointer",
                  newPost.isPublic 
                    ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900" 
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                )}
              >
                {newPost.isPublic ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{newPost.isPublic ? 'عام (مرئي لجميع الطلاب)' : 'خاص بفرعي المدرسي'}</span>
              </button>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl font-bold text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={posting || !newPost.content.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-7 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 shadow-lg shadow-indigo-500/25 transition-all disabled:opacity-50 cursor-pointer"
              >
                {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>نشر الآن 🚀</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
