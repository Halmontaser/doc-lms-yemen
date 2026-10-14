import React, { useRef, useEffect } from 'react';
import { Bell, Check, Heart, MessageSquare, UserPlus, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatRelativeTime } from '../../../lib/utils';
import { useNotifications, AppNotification } from '../hooks/useNotifications';
import { getAvatarColor } from '../constants';

export const NotificationBell: React.FC = () => {
  const { notifications, unreadCount, isOpen, setIsOpen, markAsRead, markAllAsRead } = useNotifications();
  const menuRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [setIsOpen]);

  const getIcon = (type: string) => {
    switch (type) {
      case 'like': return <Heart className="w-4 h-4 text-rose-500 fill-current" />;
      case 'comment': return <MessageSquare className="w-4 h-4 text-indigo-500" />;
      case 'friend_request': 
      case 'friend_accept': return <UserPlus className="w-4 h-4 text-emerald-500" />;
      default: return <Info className="w-4 h-4 text-sky-500" />;
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-3 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 hover:scale-105 transition-all text-slate-400 hover:text-indigo-600 dark:text-slate-300 cursor-pointer"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[10px] font-black flex items-center justify-center rounded-full border-2 border-white dark:border-slate-800">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-80 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden z-50 text-right"
            dir="rtl"
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h4 className="font-black text-slate-800 dark:text-white">الإشعارات</h4>
              {unreadCount > 0 && (
                <button 
                  onClick={markAllAsRead}
                  className="text-[10px] font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 dark:text-indigo-400 px-2.5 py-1 rounded-lg hover:bg-indigo-100 transition-colors"
                >
                  تحديد الكل كمقروء
                </button>
              )}
            </div>

            <div className="max-h-[60vh] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-slate-400 font-medium text-sm">
                  لا توجد إشعارات حالياً
                </div>
              ) : (
                notifications.map((notif) => (
                  <div 
                    key={notif.id}
                    onClick={() => !notif.is_read && markAsRead(notif.id)}
                    className={cn(
                      "p-4 border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer flex gap-3 flex-row-reverse items-start",
                      !notif.is_read ? "bg-indigo-50/30 dark:bg-indigo-900/10" : ""
                    )}
                  >
                    <div className="relative shrink-0 mt-1">
                      {notif.profiles?.avatar_url ? (
                        <img src={notif.profiles.avatar_url} className="w-10 h-10 rounded-xl object-cover shadow-sm" />
                      ) : (
                        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center font-black text-white shadow-sm", getAvatarColor(notif.profiles?.full_name || ''))}>
                          {notif.profiles?.full_name?.[0] || '?'}
                        </div>
                      )}
                      <div className="absolute -bottom-1 -right-1 bg-white dark:bg-slate-900 rounded-full p-0.5 shadow-sm">
                        {getIcon(notif.type)}
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 text-right">
                      <p className="text-sm text-slate-800 dark:text-slate-200">
                        <span className="font-black text-indigo-600 dark:text-indigo-400 ml-1">
                          {notif.profiles?.full_name || 'شخص ما'}
                        </span>
                        {notif.message}
                      </p>
                      <span className="text-[10px] text-slate-400 font-medium block mt-1">
                        {formatRelativeTime(notif.created_at)}
                      </span>
                    </div>

                    {!notif.is_read && (
                      <div className="w-2 h-2 rounded-full bg-indigo-600 mt-2 shrink-0 shadow-sm shadow-indigo-200" />
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
