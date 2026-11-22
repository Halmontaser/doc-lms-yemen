import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowRight, LayoutDashboard } from 'lucide-react';
import { FeatureId } from './types';
import { useFeature } from './useFeature';

interface FeatureGuardProps {
  feature?: FeatureId;
  featureId?: FeatureId;
  children?: React.ReactNode;
  fallback?: React.ReactNode;
  showDisabledNotice?: boolean;
}

export const FeatureGuard: React.FC<FeatureGuardProps> = ({
  feature,
  featureId,
  children,
  fallback,
  showDisabledNotice = true
}) => {
  const targetId = feature || featureId || 'study-party';
  const { isEnabled, manifest } = useFeature(targetId);
  
  // Safe navigation that degrades gracefully if outside Router context
  let navigate: (to: any) => void;
  try {
    navigate = useNavigate();
  } catch {
    navigate = (to: any) => {
      if (typeof window !== 'undefined') {
        if (typeof to === 'number') {
          window.history.go(to);
        } else if (window.location.protocol === 'file:') {
          window.location.hash = String(to);
        } else {
          window.location.href = String(to);
        }
      }
    };
  }

  if (isEnabled) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  if (!showDisabledNotice) {
    return null;
  }

  const featureName = manifest?.nameAr || manifest?.name || feature;

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6 text-right" dir="rtl">
      <div className="max-w-md w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-8 text-center shadow-2xl space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h3 className="text-xl font-black text-white">
            الميزة غير مفعّلة حالياً
          </h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            تم تعطيل ميزة <strong className="text-amber-300 font-bold">"{featureName}"</strong> في هذا الإعداد أو عبر سياسات المنصة.
          </p>
        </div>

        <div className="flex gap-3 justify-center pt-2">
          <button
            onClick={() => navigate(-1)}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>الرجوع للصفحة السابقة</span>
          </button>
          <button
            onClick={() => navigate('/')}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>لوحة التحكم الرئيسية</span>
          </button>
        </div>
      </div>
    </div>
  );
};
