import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Sparkles, 
  Mic, 
  Square, 
  Paperclip, 
  Image as ImageIcon, 
  X, 
  CornerUpLeft, 
  Trash2,
  AlertCircle
} from 'lucide-react';
import { QUICK_EMOJIS, QUICK_REPLIES, MAX_VOICE_DURATION_SECONDS, MAX_FILE_SIZE_BYTES } from '../constants';
import { MessageType, QuotedReply } from '../types';
import { cn } from '../../../lib/utils';

interface MessageComposerProps {
  onSendMessage: (text: string, type?: MessageType, metadata?: Record<string, any>) => void;
  disabled?: boolean;
  replyingTo?: QuotedReply | null;
  onCancelReply?: () => void;
  onTyping?: (isTyping: boolean) => void;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({ 
  onSendMessage, 
  disabled,
  replyingTo,
  onCancelReply,
  onTyping
}) => {
  const [text, setText] = useState('');
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [stagedAttachment, setStagedAttachment] = useState<{
    file: File;
    dataUrl: string;
    isImage: boolean;
  } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Audio Recording States
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [text]);

  // Clean up recording timers on unmount
  useEffect(() => {
    return () => {
      if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setText(val);
    if (onTyping) {
      onTyping(val.trim().length > 0);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!text.trim() && !stagedAttachment) || disabled) return;

    if (stagedAttachment) {
      if (stagedAttachment.isImage) {
        onSendMessage(text.trim() || stagedAttachment.file.name, 'image', {
          image_url: stagedAttachment.dataUrl,
          file_name: stagedAttachment.file.name,
          file_size: stagedAttachment.file.size
        });
      } else {
        onSendMessage(text.trim() || stagedAttachment.file.name, 'file', {
          file_url: stagedAttachment.dataUrl,
          file_name: stagedAttachment.file.name,
          file_size: stagedAttachment.file.size
        });
      }
      setStagedAttachment(null);
    } else {
      onSendMessage(text.trim(), 'text');
    }

    setText('');
    if (onTyping) onTyping(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleEmojiClick = (emoji: string) => {
    onSendMessage(emoji, 'text');
  };

  const handleQuickReplyClick = (reply: string) => {
    onSendMessage(reply, 'text');
    setShowQuickReplies(false);
  };

  // --- Voice Note Recording Handlers ---
  const startRecording = async () => {
    setRecordingError(null);
    audioChunksRef.current = [];

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('التسجيل الصوتي غير مدعوم في هذا المتصفح');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') 
        ? 'audio/webm' 
        : MediaRecorder.isTypeSupported('audio/mp4') 
          ? 'audio/mp4' 
          : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        // Stop all tracks to release mic hardware
        stream.getTracks().forEach(t => t.stop());
      };

      recorder.start(250); // collect chunks every 250ms
      setIsRecording(true);
      setRecordDuration(0);

      recordIntervalRef.current = setInterval(() => {
        setRecordDuration(prev => {
          if (prev >= MAX_VOICE_DURATION_SECONDS - 1) {
            stopAndSendRecording();
            return MAX_VOICE_DURATION_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err: any) {
      console.warn('Microphone access denied or error:', err);
      setRecordingError('يرجى السماح بالوصول إلى الميكروفون للتسجيل الصوتي.');
      setTimeout(() => setRecordingError(null), 4000);
    }
  };

  const cancelRecording = () => {
    if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    audioChunksRef.current = [];
    setIsRecording(false);
    setRecordDuration(0);
  };

  const stopAndSendRecording = () => {
    if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') {
      cancelRecording();
      return;
    }

    const duration = recordDuration;
    const recorder = mediaRecorderRef.current;

    recorder.onstop = () => {
      const audioBlob = new Blob(audioChunksRef.current, { 
        type: recorder.mimeType || 'audio/webm' 
      });

      if (audioBlob.size > 100 && duration >= 1) {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Data = reader.result as string;
          onSendMessage('تسجيل صوتي 🎤', 'voice', {
            voice_url: base64Data,
            voice_duration: duration
          });
        };
        reader.readAsDataURL(audioBlob);
      }
      setIsRecording(false);
      setRecordDuration(0);
    };

    recorder.stop();
  };

  // --- File & Image Attachments ---
  const handleAttachmentClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setRecordingError('حجم الملف يتجاوز الحد المسموح به (10 ميجابايت).');
      setTimeout(() => setRecordingError(null), 4000);
      e.target.value = '';
      return;
    }

    const isImage = file.type.startsWith('image/');
    const reader = new FileReader();

    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      setStagedAttachment({
        file,
        dataUrl,
        isImage
      });
    };

    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 sm:p-3 space-y-2">
      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
        accept="image/*,.pdf,.doc,.docx,.txt"
      />

      {/* Quoted Reply Banner */}
      {replyingTo && (
        <div className="flex items-center justify-between bg-teal-50/80 dark:bg-teal-950/40 p-2 rounded-2xl border border-teal-200/80 dark:border-teal-800/80 text-xs text-right animate-in fade-in slide-in-from-bottom-1" dir="rtl">
          <div className="flex items-center gap-2 overflow-hidden flex-1">
            <CornerUpLeft className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <div className="truncate">
              <span className="font-bold text-teal-800 dark:text-teal-300 ml-1">
                الرد على {replyingTo.sender_name || 'رسالة'}:
              </span>
              <span className="text-slate-600 dark:text-slate-400 truncate">
                {replyingTo.content}
              </span>
            </div>
          </div>
          {onCancelReply && (
            <button
              type="button"
              onClick={onCancelReply}
              className="p-1 hover:bg-teal-100 dark:hover:bg-teal-900 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-all cursor-pointer mr-2 shrink-0"
              title="إلغاء الرد"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Staged Attachment Preview Tray */}
      {stagedAttachment && (
        <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/90 p-2.5 rounded-2xl border border-teal-500/40 dark:border-teal-500/30 text-xs text-right animate-in fade-in slide-in-from-bottom-1" dir="rtl">
          <div className="flex items-center gap-3 min-w-0">
            {stagedAttachment.isImage ? (
              <img
                src={stagedAttachment.dataUrl}
                alt="معاينة"
                className="w-12 h-12 object-cover rounded-xl border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 border border-teal-200 dark:border-teal-800">
                <Paperclip className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                {stagedAttachment.file.name}
              </p>
              <p className="text-[10px] text-slate-400 font-mono">
                {(stagedAttachment.file.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStagedAttachment(null)}
            className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-all cursor-pointer"
            title="إلغاء المرفق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Recording Error Notice */}
      {recordingError && (
        <div className="flex items-center gap-1.5 p-2 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded-xl text-xs" dir="rtl">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{recordingError}</span>
        </div>
      )}

      {/* Quick Emojis & Quick Replies Toggle (Only when not recording) */}
      {!isRecording && (
        <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar text-xs">
          <div className="flex items-center gap-1 shrink-0">
            {QUICK_EMOJIS.map((emoji, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleEmojiClick(emoji)}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-sm transition-all active:scale-90 cursor-pointer"
                title={`إرسال ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowQuickReplies(prev => !prev)}
            className={cn(
              "px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1 shrink-0 cursor-pointer",
              showQuickReplies
                ? "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-700"
                : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-500"
            )}
          >
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>ردود سريعة</span>
          </button>
        </div>
      )}

      {/* Quick Replies Drawer */}
      {showQuickReplies && !isRecording && (
        <div className="p-2 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="text-[10px] font-bold text-slate-400 mb-1">اختر رداً نموذجياً جاهزاً:</div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REPLIES.map((reply, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleQuickReplyClick(reply)}
                className="text-right text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-teal-600 dark:hover:text-teal-300 p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-teal-400 transition-all cursor-pointer"
              >
                {reply}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live Voice Recording Strip */}
      {isRecording ? (
        <div className="flex items-center justify-between gap-3 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-2xl animate-in fade-in duration-200" dir="rtl">
          {/* Recording pulse and timer */}
          <div className="flex items-center gap-2.5">
            <span className="flex h-3.5 w-3.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-600" />
            </span>
            <span className="text-xs font-mono font-bold text-rose-700 dark:text-rose-300">
              {formatTimer(recordDuration)}
            </span>
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 mr-1">
              جاري تسجيل ملاحظة صوتية...
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelRecording}
              className="p-2 text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/50 rounded-xl transition-all cursor-pointer"
              title="إلغاء التسجيل"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={stopAndSendRecording}
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 -scale-x-100" />
              <span>إرسال</span>
            </button>
          </div>
        </div>
      ) : (
        /* Regular Input Row */
        <form onSubmit={handleSubmit} className="flex items-end gap-1.5 sm:gap-2" dir="rtl">
          {/* Attachment button */}
          <button
            type="button"
            onClick={handleAttachmentClick}
            disabled={disabled}
            className="p-2.5 text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl transition-all cursor-pointer shrink-0"
            title="إرفاق صورة أو مستند"
            aria-label="إرفاق صورة أو مستند"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          {/* Text input */}
          <div className="relative flex-1">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={handleTextChange}
              onKeyDown={handleKeyDown}
              placeholder="اكتب رسالتك هنا... (Enter للإرسال)"
              disabled={disabled}
              aria-label="نص الرسالة"
              className="w-full pl-3 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none resize-none transition-all placeholder:text-slate-400 font-medium"
            />
          </div>

          {/* Voice Record Mic Button (if text or attachment is present show Send) */}
          {text.trim() || stagedAttachment ? (
            <button
              type="submit"
              disabled={(!text.trim() && !stagedAttachment) || disabled}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all shrink-0 cursor-pointer bg-teal-600 hover:bg-teal-500 text-white active:scale-95 shadow-sm shadow-teal-600/20"
              title="إرسال"
              aria-label="إرسال الرسالة"
            >
              <Send className="w-4 h-4 -scale-x-100" />
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              disabled={disabled}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all shrink-0 cursor-pointer shadow-sm bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-400 border border-slate-200 dark:border-slate-700 active:scale-95"
              title="تسجيل رسالة صوتية"
              aria-label="تسجيل رسالة صوتية"
            >
              <Mic className="w-4 h-4" />
            </button>
          )}
        </form>
      )}
    </div>
  );
};