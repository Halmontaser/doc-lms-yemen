import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { WifiOff, Wifi, CloudCheck, RefreshCw } from 'lucide-react';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export const OfflineIndicator: React.FC = () => {
  const { isOnline, wasOffline, resetWasOffline } = useNetworkStatus();

  // Auto-dismiss the "back online" pill after 3.5 seconds
  useEffect(() => {
    if (wasOffline && isOnline) {
      const timer = setTimeout(() => {
        resetWasOffline();
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [wasOffline, isOnline, resetWasOffline]);

  return (
    <div className="fixed top-3 inset-x-0 z-[999999] flex justify-center pointer-events-none px-4" dir="rtl">
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            key="offline-banner"
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-2 rounded-full bg-slate-950/95 border border-amber-500/40 text-amber-300 shadow-2xl shadow-black/80 backdrop-blur-xl max-w-md text-xs font-bold ring-1 ring-amber-500/20"
          >
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <WifiOff size={15} className="text-amber-400 shrink-0" />
            <span>وضع عدم الاتصال — يمكنك متابعة الدروس المحفوظة</span>
          </motion.div>
        )}

        {isOnline && wasOffline && (
          <motion.div
            key="online-banner"
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto flex items-center gap-2 px-4 py-2 rounded-full bg-slate-950/95 border border-emerald-500/40 text-emerald-300 shadow-2xl shadow-black/80 backdrop-blur-xl max-w-md text-xs font-bold ring-1 ring-emerald-500/20"
          >
            <Wifi size={15} className="text-emerald-400 shrink-0" />
            <span>تمت استعادة الاتصال — جاري مزامنة بياناتك تلقائياً</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
