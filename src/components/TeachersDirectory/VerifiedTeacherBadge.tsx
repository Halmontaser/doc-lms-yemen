import React from 'react';
import { CheckCircle2, ShieldCheck, Sparkles, Award } from 'lucide-react';
import { TeacherProfile } from '../../services/teacherService';

export interface VerifiedTeacherBadgeProps {
  teacher?: Partial<TeacherProfile>;
  tier?: 'novice' | 'verified' | 'master' | 'pioneer';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showText?: boolean;
  interactive?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
}

export const VerifiedTeacherBadge: React.FC<VerifiedTeacherBadgeProps> = ({
  teacher,
  tier: propTier,
  size = 'md',
  showText = false,
  interactive = true,
  onClick,
  className = ''
}) => {
  const isVerified = teacher ? teacher.is_verified : true;
  const activeTier = propTier || teacher?.badge_tier || 'verified';

  if (!isVerified) return null;

  // Visual Theme Configuration based on Tier (like Twitter Blue / Gold / Grey)
  const tierConfig = {
    pioneer: {
      label: 'معلم ريادي 👑',
      badgeClass: 'bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-600 text-slate-950 shadow-amber-500/25',
      fillColor: '#f59e0b',
      iconClass: 'text-amber-500',
      pillClass: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30'
    },
    master: {
      label: 'معلم أول خبير 🎖️',
      badgeClass: 'bg-gradient-to-tr from-sky-500 via-indigo-500 to-sky-600 text-white shadow-sky-500/25',
      fillColor: '#0ea5e9',
      iconClass: 'text-sky-500',
      pillClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30'
    },
    verified: {
      label: 'معلم معتمد 🇾🇪',
      badgeClass: 'bg-gradient-to-tr from-emerald-500 via-teal-400 to-emerald-600 text-white shadow-emerald-500/25',
      fillColor: '#10b981',
      iconClass: 'text-emerald-500',
      pillClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
    },
    novice: {
      label: 'معلم مسجل',
      badgeClass: 'bg-slate-500 text-white shadow-slate-500/25',
      fillColor: '#94a3b8',
      iconClass: 'text-slate-400',
      pillClass: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30'
    }
  };

  const current = tierConfig[activeTier] || tierConfig.verified;

  // Size Configuration
  const sizeConfig = {
    xs: {
      svg: 'w-4 h-4',
      text: 'text-[9px] px-1.5 py-0.5'
    },
    sm: {
      svg: 'w-[18px] h-[18px]',
      text: 'text-[10px] px-2 py-0.5'
    },
    md: {
      svg: 'w-5 h-5',
      text: 'text-xs px-2.5 py-0.5'
    },
    lg: {
      svg: 'w-6 h-6',
      text: 'text-sm px-3 py-1'
    }
  };

  const s = sizeConfig[size] || sizeConfig.md;

  const handleClick = (e: React.MouseEvent) => {
    if (interactive && onClick) {
      e.preventDefault();
      e.stopPropagation();
      onClick(e);
    }
  };

  return (
    <span
      onClick={handleClick}
      role={interactive && onClick ? 'button' : undefined}
      tabIndex={interactive && onClick ? 0 : undefined}
      title="حساب موثق ومعتمد رسمياً من وزارة التربية والتعليم - انقر لعرض وثيقة الاعتماد"
      className={`inline-flex items-center gap-1.5 align-middle select-none transition-all ${
        interactive && onClick ? 'cursor-pointer hover:opacity-90 active:scale-95' : ''
      } ${className}`}
    >
      {/* Authentic Scalloped Verification Rosette Icon */}
      <span className="relative inline-flex items-center justify-center shrink-0">
        <svg
          viewBox="0 0 24 24"
          className={`${s.svg} drop-shadow-[0_1px_2px_rgba(0,0,0,0.22)] shrink-0`}
          aria-hidden="true"
        >
          {/* Scalloped rosette path */}
          <path
            fill={current.fillColor}
            className={current.iconClass}
            d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.79-4-4-4-.495 0-.965.084-1.4.238C14.55 2.475 13.18 1.6 11.6 1.6s-2.95.875-3.6 2.148c-.435-.154-.905-.238-1.4-.238-2.21 0-4 1.79-4 4 0 .495.084.965.238 1.4C1.575 9.55.7 10.92.7 12.5s.875 2.95 2.148 3.6c-.154.435-.238.905-.238 1.4 0 2.21 1.79 4 4 4 .495 0 .965-.084 1.4-.238.65 1.273 2.02 2.148 3.6 2.148s2.95-.875 3.6-2.148c.435.154.905.238 1.4.238 2.21 0 4-1.79 4-4 0-.495-.084-.965-.238-1.4 1.273-.65 2.148-2.02 2.148-3.6z"
          />
          {/* Inner sharp white checkmark */}
          <path
            fill="#ffffff"
            d="M10.2 16.2l-3.5-3.5 1.4-1.4 2.1 2.1 5.6-5.6 1.4 1.4z"
          />
        </svg>
      </span>

      {/* Optional verification text pill */}
      {showText && (
        <span className={`rounded-full border font-bold ${s.text} ${current.pillClass}`}>
          {current.label}
        </span>
      )}
    </span>
  );
};
