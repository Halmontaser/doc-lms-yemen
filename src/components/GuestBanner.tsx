import React, { useState } from 'react';
import { Sparkles, UserPlus, X, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface GuestBannerProps {
  className?: string;
}

export const GuestBanner: React.FC<GuestBannerProps> = ({ className = '' }) => {
  const { isGuest } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const navigate = useNavigate();

  if (!isGuest || dismissed) return null;

  const handleSignUp = () => {
    const currentPath = window.location.pathname + window.location.search;
    navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
  };

  return (
    <div
      className={`bg-gradient-to-r from-amber-500/15 via-emerald-500/15 to-teal-500/15 border-b border-emerald-500/20 px-3 sm:px-4 py-2 text-slate-100 flex items-center justify-between gap-3 text-xs backdrop-blur-md z-30 ${className}`}
      dir="rtl"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="p-1 rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
        </span>
        <p className="truncate text-[11px] sm:text-xs">
          <span className="font-bold text-emerald-300">وضع الطالب الزائر: </span>
          <span className="text-slate-300">الدرس الأول في كل وحدة متاح مجاناً للمعاينة والتجربة.</span>
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={handleSignUp}
          className="px-2.5 sm:px-3 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-[10px] sm:text-xs flex items-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
        >
          <UserPlus className="w-3 h-3" />
          <span>إنشاء حساب مجاني</span>
        </button>

        <button
          onClick={() => setDismissed(true)}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          title="إخفاء الإشعار"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
