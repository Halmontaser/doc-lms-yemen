import React, { useState, useRef, useEffect } from 'react';
import { 
  Check, 
  CheckCheck, 
  Clock, 
  ExternalLink, 
  Copy, 
  CornerUpLeft, 
  Play, 
  Pause, 
  FileText, 
  Download, 
  Smile, 
  Maximize2, 
  X 
} from 'lucide-react';
import { ChatMessage } from '../types';
import { MESSAGE_REACTIONS } from '../constants';
import { cn } from '../../../lib/utils';
import { copyTextToClipboard } from '../../../lib/clipboard';

interface MessageBubbleProps {
  message: ChatMessage;
  isMe: boolean;
  onReply?: (message: ChatMessage) => void;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  currentUserId?: string;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ 
  message, 
  isMe,
  onReply,
  onToggleReaction,
  currentUserId = 'me'
}) => {
  const [copied, setCopied] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showImageLightbox, setShowImageLightbox] = useState(false);

  // Audio Player State for Voice Notes
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0); // 0 to 100
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);

  const formatTime = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleTimeString('ar-YE', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  const formatDuration = (secs?: number) => {
    if (!secs) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await copyTextToClipboard(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  // Toggle Voice Note Play / Pause
  const handleToggleAudio = () => {
    if (!audioRef.current) return;
    if (isPlayingAudio) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlayingAudio(true);
      }).catch(() => {
        setIsPlayingAudio(false);
      });
    }
  };

  const handleAudioTimeUpdate = () => {
    if (!audioRef.current) return;
    const cur = audioRef.current.currentTime;
    const audioDur = audioRef.current.duration;
    const dur = (Number.isFinite(audioDur) && audioDur > 0) ? audioDur : (message.metadata?.voice_duration || 1);
    setAudioCurrentTime(cur);
    setAudioProgress(dur > 0 ? (cur / dur) * 100 : 0);
  };

  const handleAudioSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    // In RTL, audio waveform progresses right-to-left
    const clickFromRight = rect.right - e.clientX;
    const ratio = Math.max(0, Math.min(1, clickFromRight / rect.width));
    const audioDur = audioRef.current.duration;
    const dur = (Number.isFinite(audioDur) && audioDur > 0) ? audioDur : (message.metadata?.voice_duration || 1);
    const targetTime = ratio * dur;
    if (Number.isFinite(targetTime)) {
      audioRef.current.currentTime = targetTime;
      setAudioCurrentTime(targetTime);
      setAudioProgress(ratio * 100);
    }
  };

  const handleAudioEnded = () => {
    setIsPlayingAudio(false);
    setAudioProgress(0);
    setAudioCurrentTime(0);
  };

  const handleReactionClick = (emoji: string) => {
    if (onToggleReaction) {
      onToggleReaction(message.id, emoji);
    }
    setShowReactionPicker(false);
  };

  const reactions = message.metadata?.reactions || {};
  const hasReactions = Object.keys(reactions).length > 0;
  const replyTo = message.metadata?.reply_to;

  return (
    <>
      <div
        className={cn(
          "flex w-full my-2 px-1 relative group/row",
          isMe ? "justify-end" : "justify-start"
        )}
        dir="rtl"
      >
        <div
          className={cn(
            "flex items-end gap-1.5 max-w-[88%] sm:max-w-[75%] relative",
            isMe ? "flex-row" : "flex-row-reverse"
          )}
        >
          {/* Quick action buttons on hover (positioned toward screen center) */}
          <div
            className={cn(
              "flex items-center gap-0.5 transition-opacity mb-1 shrink-0",
              "opacity-100 md:opacity-0 md:group-hover/row:opacity-100"
            )}
          >
            {/* Reaction Trigger Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowReactionPicker(prev => !prev)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                title="تفاعل"
                aria-label="تفاعل برمز تعبيري"
              >
                <Smile className="w-3.5 h-3.5" />
              </button>

              {/* Reaction Picker Popover with Dismiss Backdrop */}
              {showReactionPicker && (
                <>
                  <div
                    className="fixed inset-0 z-20 cursor-default"
                    onClick={() => setShowReactionPicker(false)}
                  />
                  <div
                    className={cn(
                      "absolute bottom-full mb-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-1.5 flex items-center gap-1 z-30 animate-in fade-in zoom-in-95",
                      isMe ? "left-0" : "right-0"
                    )}
                  >
                    {MESSAGE_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleReactionClick(emoji)}
                        className="p-1 text-base hover:scale-125 transition-transform active:scale-95 cursor-pointer rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Reply Button */}
            {onReply && (
              <button
                type="button"
                onClick={() => onReply(message)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                title="رد على الرسالة"
                aria-label="الرد على هذه الرسالة"
              >
                <CornerUpLeft className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Copy Button */}
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? "تم النسخ" : "نسخ الرسالة"}
              title={copied ? "تم النسخ" : "نسخ النص"}
              className={cn(
                "p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer",
                copied && "opacity-100 text-teal-600 dark:text-teal-400"
              )}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Bubble Surface */}
          <div
            className={cn(
              "rounded-2xl px-3.5 py-2.5 shadow-xs text-xs leading-relaxed relative break-words transition-all text-right flex flex-col gap-1.5",
              isMe
                ? "bg-teal-600 text-white rounded-bl-none shadow-teal-600/10"
                : "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-br-none shadow-slate-200/20 dark:shadow-none"
            )}
          >
            {/* Sender name for received messages */}
            {!isMe && message.sender_name && (
              <div className="font-bold text-[10px] text-teal-600 dark:text-teal-400 mb-0.5">
                {message.sender_name}
              </div>
            )}

            {/* Quoted Reply Banner */}
            {replyTo && (
              <div
                className={cn(
                  "p-2 rounded-xl text-[11px] border-r-[3px] text-right flex flex-col gap-0.5",
                  isMe
                    ? "bg-white/15 border-white/80 text-teal-50"
                    : "bg-slate-100 dark:bg-slate-900 border-teal-500 text-slate-600 dark:text-slate-300"
                )}
              >
                <span className="font-bold text-[10px] opacity-90">
                  {replyTo.sender_name || 'رسالة سابقة'}
                </span>
                <span className="line-clamp-1 opacity-80 select-none">
                  {replyTo.content}
                </span>
              </div>
            )}

            {/* Voice Note Audio Player */}
            {(message.type === 'voice' || message.metadata?.voice_url) && (
              <div className="flex items-center gap-2.5 py-1 min-w-[200px] sm:min-w-[240px]">
                <audio
                  ref={audioRef}
                  src={message.metadata?.voice_url}
                  onTimeUpdate={handleAudioTimeUpdate}
                  onEnded={handleAudioEnded}
                  preload="metadata"
                  className="hidden"
                />
                
                {/* Play / Pause button */}
                <button
                  type="button"
                  onClick={handleToggleAudio}
                  className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer shadow-sm",
                    isMe
                      ? "bg-white text-teal-700 hover:bg-teal-50"
                      : "bg-teal-600 text-white hover:bg-teal-700"
                  )}
                  title={isPlayingAudio ? "إيقاف مؤقت" : "تشغيل"}
                  aria-label={isPlayingAudio ? "إيقاف مؤقت للملاحظة الصوتية" : "تشغيل الملاحظة الصوتية"}
                >
                  {isPlayingAudio ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ms-0.5" />
                  )}
                </button>

                {/* Progress bar and Waveform with Click-to-Seek */}
                <div className="flex-1 flex flex-col gap-1">
                  <div
                    onClick={handleAudioSeek}
                    className="w-full bg-black/15 dark:bg-white/15 h-2 rounded-full overflow-hidden cursor-pointer relative py-0.5"
                    title="انقر لتقديم أو تأخير الصوت"
                  >
                    <div 
                      className={cn(
                        "h-full rounded-full transition-all duration-100",
                        isMe ? "bg-white" : "bg-teal-600"
                      )}
                      style={{ width: `${audioProgress}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[9px] font-mono opacity-80">
                    <span>{formatDuration(audioCurrentTime)}</span>
                    <span>{formatDuration(message.metadata?.voice_duration || 0)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Image Attachment Preview */}
            {(message.type === 'image' || message.metadata?.image_url) && (
              <div className="relative rounded-xl overflow-hidden mt-0.5 max-w-xs group/img">
                <img
                  src={message.metadata?.image_url}
                  alt={message.metadata?.file_name || 'صورة مرفقة'}
                  className="w-full max-h-60 object-cover rounded-xl cursor-pointer hover:opacity-95 transition-opacity"
                  onClick={() => setShowImageLightbox(true)}
                  loading="lazy"
                />
                <button
                  type="button"
                  onClick={() => setShowImageLightbox(true)}
                  className="absolute bottom-2 left-2 p-1.5 bg-black/60 hover:bg-black/80 text-white rounded-lg transition-all opacity-0 group-hover/img:opacity-100 cursor-pointer"
                  title="تكبير الصورة"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Document / File Attachment Card */}
            {(message.type === 'file' || message.metadata?.file_url) && (
              <a
                href={message.metadata?.file_url}
                download={message.metadata?.file_name || 'file'}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex items-center gap-2.5 p-2.5 rounded-xl border transition-all text-right mt-1",
                  isMe
                    ? "bg-white/10 hover:bg-white/20 border-white/20 text-white"
                    : "bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 hover:border-teal-500 text-slate-800 dark:text-slate-100"
                )}
              >
                <div className="p-2 bg-teal-500/20 text-teal-300 rounded-lg shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-xs truncate">
                    {message.metadata?.file_name || 'مستند مرفق'}
                  </div>
                  {message.metadata?.file_size && (
                    <div className="text-[10px] opacity-75 font-mono">
                      {(message.metadata.file_size / (1024 * 1024)).toFixed(2)} MB
                    </div>
                  )}
                </div>
                <Download className="w-4 h-4 shrink-0 opacity-70" />
              </a>
            )}

            {/* Text Message Content (if not just media or caption present) */}
            {message.type !== 'voice' && message.content && message.content !== 'تسجيل صوتي 🎤' && (
              <p className="whitespace-pre-wrap leading-relaxed select-text font-normal">
                {message.content}
              </p>
            )}

            {/* Lesson / Quiz link card if present */}
            {message.metadata?.link_url && (
              <a
                href={message.metadata.link_url}
                className={cn(
                  "block p-2 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-between gap-2",
                  isMe
                    ? "bg-white/10 hover:bg-white/20 text-white border-white/20"
                    : "bg-teal-50/80 dark:bg-slate-900 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800 hover:border-teal-400"
                )}
              >
                <span>{message.metadata.link_title || 'عرض النشاط التعليمي'}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}

            {/* Time and Status footer */}
            <div
              className={cn(
                "flex items-center gap-1.5 mt-0.5 justify-end text-[9px]",
                isMe ? "text-teal-100/80" : "text-slate-400 dark:text-slate-500"
              )}
            >
              <span className="font-sans">{formatTime(message.created_at)}</span>
              {isMe && (
                <span className="inline-flex items-center" title={message.status || 'sent'}>
                  {message.status === 'sending' ? (
                    <Clock className="w-2.5 h-2.5 animate-spin" />
                  ) : message.status === 'read' || message.is_read ? (
                    <CheckCheck className="w-3.5 h-3.5 text-cyan-200" />
                  ) : (
                    <Check className="w-3 h-3 text-teal-100/70" />
                  )}
                </span>
              )}
            </div>

            {/* Emoji Reactions Badges */}
            {hasReactions && (
              <div className="flex flex-wrap items-center gap-1 pt-1 -mb-1">
                {Object.entries(reactions).map(([emoji, userIds]) => {
                  if (!userIds || userIds.length === 0) return null;
                  const hasMyReaction = userIds.includes(currentUserId);
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleReactionClick(emoji)}
                      className={cn(
                        "px-1.5 py-0.5 rounded-full text-[10px] flex items-center gap-1 border transition-all cursor-pointer font-sans",
                        hasMyReaction
                          ? "bg-teal-50 dark:bg-teal-950/80 border-teal-400 text-teal-800 dark:text-teal-200 shadow-xs"
                          : "bg-white/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-teal-400"
                      )}
                      title={`${userIds.length} تفاعل`}
                    >
                      <span>{emoji}</span>
                      <span className="font-bold">{userIds.length}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {showImageLightbox && message.metadata?.image_url && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowImageLightbox(false)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
            <button
              type="button"
              onClick={() => setShowImageLightbox(false)}
              className="absolute -top-10 right-0 p-2 text-white/80 hover:text-white transition-all cursor-pointer"
              title="إغلاق"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={message.metadata.image_url}
              alt={message.metadata.file_name || 'صورة مكبرة'}
              className="max-h-[85vh] max-w-full object-contain rounded-2xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </>
  );
};