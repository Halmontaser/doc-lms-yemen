import React from 'react';
import { MessageSquare, ExternalLink, GraduationCap, School, UserCheck } from 'lucide-react';
import { ContactItem } from '../types';
import { WhatsAppIcon } from '../../../components/ui';
import { cn } from '../../../lib/utils';

interface ContactCardProps {
  contact: ContactItem;
  onStartChat: (contact: ContactItem) => void;
  onWhatsAppClick?: (contact: ContactItem) => void;
}

export const ContactCard: React.FC<ContactCardProps> = ({
  contact,
  onStartChat,
  onWhatsAppClick
}) => {
  const getRoleBadge = () => {
    if (contact.category === 'tutoring') {
      return { label: 'جلسة تدريس 💎', bg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700' };
    }
    switch (contact.role) {
      case 'teacher':
        return { label: 'معلم معتمد 🎓', bg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' };
      case 'student':
        return { label: 'طالب 📚', bg: 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800' };
      case 'parent':
        return { label: 'ولي أمر 👨‍👧‍👦', bg: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' };
      case 'school_admin':
      case 'super_admin':
      case 'admin':
        return { label: 'إدارة المدرسة 🏫', bg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' };
      default:
        return { label: 'عضو', bg: 'bg-slate-50 text-slate-700 border-slate-200' };
    }
  };

  const badge = getRoleBadge();

  return (
    <div className="p-4 bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3 text-right">
      <div className="flex items-start gap-3 flex-row-reverse">
        {/* Avatar with status indicator */}
        <div className="relative shrink-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-600 text-white font-bold text-lg flex items-center justify-center shadow-md overflow-hidden">
            {contact.avatar_url ? (
              <img src={contact.avatar_url} alt={contact.full_name} className="w-full h-full object-cover" />
            ) : (
              contact.full_name?.[0] || '?'
            )}
          </div>
          {contact.is_online ? (
            <span
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-white dark:border-slate-800 rounded-full"
              title="متصل الآن"
            />
          ) : (
            <span
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-slate-400 border-2 border-white dark:border-slate-800 rounded-full"
              title="غير متصل"
            />
          )}
        </div>

        {/* Contact info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-row-reverse justify-end flex-wrap">
            <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">
              {contact.full_name}
            </h4>
            <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border", badge.bg)}>
              {badge.label}
            </span>
          </div>

          {(contact.specialization || contact.grade) && (
            <p className="text-[11px] text-teal-600 dark:text-teal-400 font-bold mt-0.5 truncate">
              {contact.specialization || contact.grade}
            </p>
          )}

          {contact.bio && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-1">
              {contact.bio}
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
        <button
          type="button"
          onClick={() => onStartChat(contact)}
          className="flex-1 py-2 px-3 bg-teal-600 hover:bg-teal-700 active:scale-95 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-teal-600/20 cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>محادثة فورية</span>
        </button>

        {contact.whatsapp_number && (
          <button
            type="button"
            onClick={() => onWhatsAppClick ? onWhatsAppClick(contact) : undefined}
            className="p-2 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 rounded-xl border border-emerald-200 dark:border-emerald-800 transition-all cursor-pointer"
            title="تواصل عبر واتساب"
          >
            <WhatsAppIcon className="w-4 h-4" />
          </button>
        )}

        {contact.teacher_slug && (
          <a
            href={`/t/${contact.teacher_slug}`}
            className="p-2 bg-slate-50 dark:bg-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl border border-slate-200 dark:border-slate-600 transition-all"
            title="عرض الملف التعريفي"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>
    </div>
  );
};
