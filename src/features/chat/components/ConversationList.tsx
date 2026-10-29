import React, { useState } from 'react';
import { Search, Pin, MessageSquare, Plus, Volume2, VolumeX, MoreVertical } from 'lucide-react';
import { Conversation } from '../types';
import { cn } from '../../../lib/utils';

interface ConversationListProps {
  conversations: Conversation[];
  activeConversationId?: string;
  onSelectConversation: (conv: Conversation) => void;
  onOpenContactsTab: () => void;
  onTogglePin?: (conversationId: string) => void;
  onToggleMute?: (conversationId: string) => void;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onOpenContactsTab,
  onTogglePin,
  onToggleMute
}) => {
  const [filterQuery, setFilterQuery] = useState('');
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const filtered = conversations.filter(c => {
    if (showUnreadOnly && (!c.unread_count || c.unread_count === 0)) return false;
    if (!filterQuery.trim()) return true;
    const q = filterQuery.trim().toLowerCase();
    const titleMatch = (c.title || '').toLowerCase().includes(q);
    const lastMsgMatch = (c.last_message_text || '').toLowerCase().includes(q);
    return titleMatch || lastMsgMatch;
  });

  const formatLastTime = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      const now = new Date();
      if (date.toDateString() === now.toDateString()) {
        return date.toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' });
      }
      return date.toLocaleDateString('ar-YE', { month: 'numeric', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 text-right">
      {/* Header and New Chat Button */}
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span>المحادثات ({conversations.length})</span>
        </h3>

        <button
          type="button"
          onClick={onOpenContactsTab}
          className="p-1.5 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 text-teal-700 dark:text-teal-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1 border border-teal-200 dark:border-teal-800 cursor-pointer"
          title="جهات الاتصال"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">جهات الاتصال</span>
        </button>
      </div>

      {/* Filter search & Unread Pills */}
      <div className="p-2.5 border-b border-slate-100 dark:border-slate-800/60 space-y-2">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="بحث في المحادثات..."
            className="w-full pr-8 pl-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-1 focus:ring-teal-500 outline-none transition-all text-right font-medium"
            dir="rtl"
          />
        </div>

        {/* Filter Chips: All vs Unread */}
        <div className="flex items-center gap-1 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setShowUnreadOnly(false)}
            className={cn(
              "px-2.5 py-1 rounded-lg transition-all cursor-pointer",
              !showUnreadOnly
                ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-black"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            )}
          >
            الكل
          </button>
          <button
            type="button"
            onClick={() => setShowUnreadOnly(true)}
            className={cn(
              "px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1",
              showUnreadOnly
                ? "bg-teal-600 text-white font-black shadow-xs"
                : "text-slate-500 hover:text-teal-600 dark:hover:text-teal-400"
            )}
          >
            <span>غير المقروءة</span>
            {conversations.some(c => c.unread_count > 0) && (
              <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
            )}
          </button>
        </div>
      </div>

      {/* Conversations Stream */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/50">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-400 space-y-2">
            <MessageSquare className="w-10 h-10 mx-auto opacity-30" />
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {showUnreadOnly ? 'لا توجد رسائل غير مقروءة' : 'لا توجد محادثات مطابقة'}
            </p>
            <button
              onClick={onOpenContactsTab}
              className="text-xs text-teal-600 dark:text-teal-400 font-bold hover:underline cursor-pointer"
            >
              استعرض جهات الاتصال لبدء محادثة
            </button>
          </div>
        ) : (
          filtered.map(conv => {
            const isActive = conv.id === activeConversationId;
            const otherName = conv.title || conv.other_participant?.profile?.full_name || 'محادثة';
            const otherAvatar = conv.other_participant?.profile?.avatar_url;

            return (
              <div
                key={conv.id}
                className={cn(
                  "relative group flex items-center transition-all",
                  isActive
                    ? "bg-teal-50/80 dark:bg-teal-950/40 border-r-4 border-r-teal-600"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(conv)}
                  aria-current={isActive ? 'true' : undefined}
                  className="w-full p-3 flex items-center gap-3 text-right cursor-pointer focus-visible:ring-2 focus-visible:ring-teal-500 rounded-2xl outline-none"
                >
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white font-bold text-base flex items-center justify-center overflow-hidden">
                      {otherAvatar ? (
                        <img src={otherAvatar} alt={otherName} className="w-full h-full object-cover" />
                      ) : (
                        otherName[0] || 'م'
                      )}
                    </div>
                    {conv.is_pinned && (
                      <span className="absolute -top-1 -right-1 bg-amber-500 text-white p-0.5 rounded-full z-10 shadow-xs">
                        <Pin className="w-2.5 h-2.5 fill-current" />
                      </span>
                    )}
                    {/* Live Online Radar Pulse or Slate Badge */}
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                      {conv.other_participant?.profile?.is_online && (
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      )}
                      <span
                        className={cn(
                          "relative inline-flex rounded-full h-3 w-3 border-2 border-white dark:border-slate-800",
                          conv.other_participant?.profile?.is_online ? "bg-emerald-500" : "bg-slate-400/80"
                        )}
                        title={conv.other_participant?.profile?.is_online ? "متصل الآن" : "غير متصل"}
                        aria-label={conv.other_participant?.profile?.is_online ? "متصل الآن" : "غير متصل"}
                      />
                    </span>
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <h4 className={cn("text-xs truncate font-black", isActive ? "text-teal-900 dark:text-teal-200" : "text-slate-800 dark:text-slate-200")}>
                        {otherName}
                      </h4>
                      <div className="flex items-center gap-1 shrink-0">
                        {conv.is_muted && (
                          <VolumeX className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {formatLastTime(conv.last_message_at)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex-1">
                        {conv.last_message_text || 'لا توجد رسائل بعد'}
                      </p>
                      {conv.unread_count > 0 && (
                        <span className="px-1.5 py-0.5 bg-teal-600 text-white text-[9px] font-black rounded-full shrink-0">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {/* Mobile options trigger (desktop reveals on hover) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuId(prev => (prev === conv.id ? null : conv.id));
                  }}
                  className="md:hidden absolute left-1 top-2 p-1.5 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 rounded-lg cursor-pointer"
                  aria-label="خيارات المحادثة"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {/* Quick Actions: hover on desktop, tap-to-open on touch */}
                <div className={cn(
                  "absolute left-2 top-1/2 -translate-y-1/2 items-center gap-1 bg-white/95 dark:bg-slate-800/95 shadow-md p-1 rounded-xl border border-slate-200 dark:border-slate-700 z-20",
                  openMenuId === conv.id ? "flex" : "hidden md:group-hover:flex"
                )}>
                  {onTogglePin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePin(conv.id);
                      }}
                      className={cn(
                        "p-1.5 rounded-lg transition-all cursor-pointer",
                        conv.is_pinned
                          ? "text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                          : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100"
                      )}
                      title={conv.is_pinned ? "إلغاء التثبيت" : "تثبيت في الأعلى"}
                    >
                      <Pin className={cn("w-3.5 h-3.5", conv.is_pinned && "fill-current")} />
                    </button>
                  )}
                  {onToggleMute && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleMute(conv.id);
                      }}
                      className={cn(
                        "p-1.5 rounded-lg transition-all cursor-pointer",
                        conv.is_muted
                          ? "text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100"
                      )}
                      title={conv.is_muted ? "إلغاء كتم الإشعارات" : "كتم الإشعارات"}
                    >
                      {conv.is_muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};