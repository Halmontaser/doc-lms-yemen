import React from 'react';
import { 
  MessageSquare, 
  ExternalLink, 
  GraduationCap, 
  BookOpen, 
  Users, 
  ShieldCheck, 
  Sparkles,
  User
} from 'lucide-react';
import { ContactItem } from '../types';
import { formatLastSeen } from '../services/chatService';
import { cn } from '../../../lib/utils';

interface ContactCardProps {
  contact: ContactItem;
  onStartChat: (contact: ContactItem) => void;
  onWhatsAppClick?: (contact: ContactItem) => void;
}

export const ContactCard: React.FC<ContactCardProps> = ({
  contact,
  onStartChat,
}) => {
  const getRoleConfig = () => {
    if (contact.category === 'tutoring') {
      return { 
        label: 'جلسة تفاعلية', 
        bg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300/80 dark:border-amber-700/80',
        icon: <Sparkles className="w-3 h-3 text-amber-500" />
      };
    }
    switch (contact.role) {
      case 'teacher':
        return { 
          label: 'معلم معتمد', 
          bg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/80',
          icon: <GraduationCap className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
        };
      case 'student':
        return { 
          label: 'طالب', 
          bg: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200/80 dark:border-cyan-800/80',
          icon: <BookOpen className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
        };
      case 'parent':
        return { 
          label: 'ولي أمر', 
          bg: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/80',
          icon: <Users className="w-3 h-3 text-purple-600 dark:text-purple-400" />
        };
      case 'school_admin':
      case 'super_admin':
      case 'admin':
        return { 
          label: 'إدارة المدرسة', 
          bg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/80',
          icon: <ShieldCheck className="w-3 h-3 text-amber-600 dark:text-amber-400" />
        };
      default:
        return { 
          label: 'عضو', 
          bg: 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
          icon: <User className="w-3 h-3 text-slate-500" />
        };
    }
  };

  const roleConfig = getRoleConfig();

  return (
    <div className="p-4 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-xl hover:border-teal-500/50 dark:hover:border-teal-500/40 transition-all duration-300 flex flex-col justify-between gap-3 text-right group">
      <div className="flex items-start gap-3">
        {/* Avatar with status indicator */}
        <div className="relative shrink-0">
          <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white font-black text-lg flex items-center justify-center overflow-hidden ring-2 ring-teal-500/15 dark:ring-teal-400/20">
            {contact.avatar_url ? (
              <img src={contact.avatar_url} alt={contact.full_name || 'مستخدم'} className="w-full h-full object-cover" />
            ) : (
              (contact.full_name || 'مستخدم')[0] || 'م'
            )}
          </div>
          {/* Dual-layer animated radar pulse */}
          <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5">
            {contact.is_online && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            )}
            <span
              className={cn(
                "relative inline-flex rounded-full h-3.5 w-3.5 border-2 border-white dark:border-slate-900",
                contact.is_online ? "bg-emerald-500" : "bg-slate-400"
              )}
              title={contact.is_online ? "متصل الآن" : formatLastSeen(contact.last_seen)}
              aria-label={contact.is_online ? "متصل الآن" : formatLastSeen(contact.last_seen)}
            />
          </span>
        </div>

        {/* Contact info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">
              {contact.full_name || 'مستخدم'}
            </h4>
            <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1", roleConfig.bg)}>
              {roleConfig.icon}
              <span>{roleConfig.label}</span>
            </span>
          </div>

          {(contact.specialization || contact.grade) && (
            <p className="text-[11px] text-teal-600 dark:text-teal-400 font-bold mt-0.5 truncate">
              {contact.specialization || contact.grade}
            </p>
          )}

          {/* Online status indicator */}
          <div className="flex items-center gap-1.5 mt-1 text-[10px] font-bold">
            <span
              className={cn(
                "w-2 h-2 rounded-full",
                contact.is_online ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
              )}
            />
            <span className={cn(contact.is_online ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-slate-400 dark:text-slate-500 font-medium")}>
              {contact.is_online ? 'متصل الآن' : formatLastSeen(contact.last_seen)}
            </span>
          </div>

          {contact.bio && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
              {contact.bio}
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons: 44px min touch target & high responsiveness */}
      <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => onStartChat(contact)}
          className="flex-1 min-h-[44px] py-2.5 px-4 bg-teal-600 hover:bg-teal-700 active:scale-95 text-white rounded-2xl text-xs font-black transition-all flex items-center justify-center gap-2 shadow-sm shadow-teal-600/20 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          <span>محادثة سريعة</span>
        </button>

        {contact.teacher_slug && (
          <a
            href={`/t/${contact.teacher_slug}`}
            className="min-h-[44px] px-3.5 bg-slate-50 dark:bg-slate-800/80 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:border-teal-400 text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-teal-300 rounded-2xl border border-slate-200/80 dark:border-slate-700 transition-all flex items-center justify-center gap-1.5 text-xs font-bold"
            title="عرض الملف التعريفي الأكاديمي"
          >
            <User className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">الملف</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
        )}
      </div>
    </div>
  );
};
