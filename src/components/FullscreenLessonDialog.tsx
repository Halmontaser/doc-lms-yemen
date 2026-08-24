import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Maximize2, Minimize2, CheckCircle, Loader2, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { resolveUrl, proxyR2Url } from '../lib/r2';

interface FullscreenLessonDialogProps {
  open: boolean;
  onClose: () => void;
  url?: string;
  title?: string;
  lessonTitle?: string;
  isCompleted?: boolean;
  onMarkComplete?: () => Promise<void>;
  classroomUrl?: string;
  printedPagesUrl?: string;
  htmlUrl?: string;
}

export const FullscreenLessonDialog: React.FC<FullscreenLessonDialogProps> = ({
  open,
  onClose,
  url,
  title,
  lessonTitle,
  isCompleted = false,
  onMarkComplete,
  classroomUrl,
  printedPagesUrl,
  htmlUrl,
}) => {
  const [showConfirm, setShowConfirm] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [isNativeFs, setIsNativeFs] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Listen for native fullscreen changes
  useEffect(() => {
    const handler = () => setIsNativeFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Reset confirm state when dialog opens
  useEffect(() => {
    if (open) setShowConfirm(false);
  }, [open]);

  const handleClose = useCallback(() => {
    if (onMarkComplete && !isCompleted) {
      setShowConfirm(true);
    } else {
      onClose();
    }
  }, [onMarkComplete, isCompleted, onClose]);

  const handleMarkComplete = useCallback(async () => {
    if (!onMarkComplete) { onClose(); return; }
    setCompleting(true);
    try {
      await onMarkComplete();
    } finally {
      setCompleting(false);
      setShowConfirm(false);
      onClose();
    }
  }, [onMarkComplete, onClose]);

  const handleNativeFullscreen = () => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen().catch(() => {});
      }
    }
  };

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showConfirm) {
          setShowConfirm(false);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, showConfirm, handleClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          {/* Dialog */}
          <motion.div
            ref={containerRef}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full h-full flex flex-col bg-white"
          >
            {/* Header Bar */}
            <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white shrink-0 flex-row-reverse">
              <div className="flex items-center gap-3 min-w-0">
                <ExternalLink size={18} className="text-indigo-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{title || 'محتوى تعليمي'}</p>
                  {lessonTitle && (
                    <p className="text-[10px] text-slate-400 truncate">{lessonTitle}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleNativeFullscreen}
                  className="p-2 hover:bg-white/10 rounded-lg transition-all text-white/80 hover:text-white"
                  title={isNativeFs ? 'خروج من ملء الشاشة' : 'ملء الشاشة'}
                >
                  {isNativeFs ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
                <button
                  onClick={handleClose}
                  className="p-2 hover:bg-red-500/20 rounded-lg transition-all text-white/80 hover:text-red-400"
                  title="إغلاق"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Content: Classroom or Content Iframe */}
            <div className="flex-1 bg-slate-950 relative overflow-y-auto">
              {classroomUrl ? (
                <iframe
                  src={classroomUrl}
                  title="Classroom Player"
                  className="w-full h-full min-h-[500px] border-0 bg-slate-950"
                  allow="autoplay; encrypted-media; fullscreen; microphone; camera"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-modals"
                />
              ) : url ? (
                <iframe
                  src={proxyR2Url(url)}
                  className="w-full h-full border-0"
                  allowFullScreen
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400 text-lg">
                  لم يتم توفير رابط المحتوى
                </div>
              )}
            </div>

            {/* Completion Confirmation Overlay */}
            <AnimatePresence>
              {showConfirm && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-6 z-10"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center"
                  >
                    <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle size={32} className="text-indigo-600" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mb-2">هل أكملت الدرس؟</h3>
                    <p className="text-sm text-slate-500 mb-6">
                      هل تريد تسجيل هذا الدرس كمكتمل قبل الإغلاق؟
                    </p>
                    <div className="space-y-3">
                      <button
                        onClick={handleMarkComplete}
                        disabled={completing}
                        className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-indigo-100"
                      >
                        {completing ? (
                          <Loader2 size={18} className="animate-spin" />
                        ) : (
                          <CheckCircle size={18} />
                        )}
                        {completing ? 'جاري التسجيل...' : 'نعم، إكمال الدرس'}
                      </button>
                      <button
                        onClick={() => { setShowConfirm(false); onClose(); }}
                        className="w-full py-3 border-2 border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-all"
                      >
                        لا، إغلاق فقط
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
