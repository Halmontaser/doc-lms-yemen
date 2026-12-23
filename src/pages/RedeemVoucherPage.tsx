import React, { useState, useEffect } from 'react';
import { useSearchParams, useParams, useNavigate, Link } from 'react-router-dom';
import { 
  Ticket, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  ShieldCheck, 
  ArrowRight, 
  KeyRound, 
  Loader2, 
  Clock, 
  Gift, 
  GraduationCap, 
  QrCode,
  School,
  LogIn
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { resolveApiUrl } from '../lib/apiOrigin';
import { isMobileApp } from '../lib/mobileBridge';
import { playNotificationChime } from '../hooks/useAppNotifications';
import { aiClient } from '../services/aiClient';

interface VoucherPreviewData {
  type: 'subscription' | 'points' | 'ai_credits';
  code: string;
  planId?: string;
  planName?: string;
  durationDays?: number;
  isRedeemed?: boolean;
  tenantId?: string;
  amount?: number;
}

export const RedeemVoucherPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { code: urlParamCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const { user, profile, isGuest, session } = useAuth();

  const initialCode = (
    urlParamCode || 
    searchParams.get('code') || 
    (() => {
      try {
        return sessionStorage.getItem('pending_voucher_code') || '';
      } catch (_) {
        return '';
      }
    })()
  ).trim().toUpperCase();
  const [code, setCode] = useState(initialCode);
  const [preview, setPreview] = useState<VoucherPreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successResult, setSuccessResult] = useState<{ planName?: string; expiresAt?: string; points?: number; aiCredits?: number; aiBalance?: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Auto-format and normalize code
  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.toUpperCase();
    setCode(val);
    setPreview(null);
    setError(null);
  };

  // Fetch voucher preview whenever code changes and has valid length
  useEffect(() => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 6) {
      setPreview(null);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setLoadingPreview(true);
      setError(null);
      try {
        const res = await fetch(resolveApiUrl(`/api/vouchers/preview?code=${encodeURIComponent(clean)}`));
        const data = await res.json();
        if (active) {
          if (res.ok && data.success) {
            setPreview(data);
          } else {
            const aiPrev = await aiClient.previewCreditVoucher(clean).catch(() => ({ found: false as const }));
            if (!active) return;
            if (aiPrev.found) {
              setPreview({
                type: 'ai_credits',
                code: aiPrev.code || clean,
                amount: aiPrev.credits,
                isRedeemed: aiPrev.isRedeemed,
              });
            } else {
              setPreview(null);
              if (clean.length >= 10) {
                setError(data.error || 'كود البطاقة غير صحيح أو غير مسجل');
              }
            }
          }
        }
      } catch (err: any) {
        if (active) {
          console.warn('Voucher preview fetch error:', err);
        }
      } finally {
        if (active) setLoadingPreview(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [code]);

  // Execute redemption
  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setError('يرجى إدخال كود البطاقة');
      return;
    }

    if (!user || isGuest) {
      // Store code for auto-redemption after auth
      try {
        sessionStorage.setItem('pending_voucher_code', cleanCode);
      } catch (_) {}
      navigate(`/auth?redirect=${encodeURIComponent(`/redeem?code=${cleanCode}`)}`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // Resolve valid auth token
      let token = session?.access_token;
      if (!token) {
        const { data: sessionData } = await supabase.auth.getSession();
        token = sessionData?.session?.access_token;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Determine endpoint based on preview or code lookup
      let isAiVoucher = preview?.type === 'ai_credits';
      if (!isAiVoucher && !preview) {
        const aiPrev = await aiClient.previewCreditVoucher(cleanCode).catch(() => ({ found: false as const }));
        if (aiPrev.found) isAiVoucher = true;
      }

      if (isAiVoucher) {
        const aiRes = await aiClient.redeemCreditVoucher(cleanCode);
        if (!aiRes.ok || !aiRes.data?.ok) {
          throw new Error(aiRes.data?.error || 'فشل شحن قسيمة الذكاء الاصطناعي.');
        }
        try {
          sessionStorage.removeItem('pending_voucher_code');
        } catch (_) {}
        playNotificationChime();
        confetti({
          particleCount: 80,
          spread: 80,
          origin: { y: 0.6 }
        });
        setSuccessResult({
          aiCredits: aiRes.data.credits,
          aiBalance: aiRes.data.balance,
        });
        return;
      }

      const isPointsVoucher = preview?.type === 'points' || cleanCode.includes('PTS');
      const endpoint = isPointsVoucher
        ? '/api/points/redeem-voucher'
        : '/api/subscriptions/redeem-voucher';

      const res = await fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        headers,
        body: JSON.stringify({ code: cleanCode, tenantId: preview?.tenantId })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'فشل تفعيل البطاقة. يرجى التحقق من الكود.');
      }

      // Clear pending voucher from session storage on success
      try {
        sessionStorage.removeItem('pending_voucher_code');
      } catch (_) {}

      // Success effects
      playNotificationChime();
      confetti({
        particleCount: 80,
        spread: 80,
        origin: { y: 0.6 }
      });

      setSuccessResult({
        planName: data.planName || preview?.planName || 'الاشتراك الدراسي المعتمد',
        expiresAt: data.expiresAt,
        points: data.awardedPoints || preview?.amount
      });
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء معالجة الكود');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6" dir="rtl">
      {/* Top Brand Nav */}
      <div className="w-full max-w-md flex items-center justify-between mb-6">
        <Link to="/" className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-xs font-bold">
          <ArrowRight className="w-4 h-4 rotate-180" />
          <span>العودة للرئيسية</span>
        </Link>
        <div className="flex items-center gap-2">
          <img src="/yemen-emblem.svg" alt="اليمن" className="h-6 w-auto object-contain" />
          <span className="text-xs font-black text-slate-300">منصة اليمن التعليمية</span>
        </div>
      </div>

      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {successResult ? (
          // Success State
          <div className="text-center space-y-6 py-4 animate-in zoom-in-95 duration-300">
            <div className="w-16 h-16 bg-emerald-500/20 border-2 border-emerald-500/50 rounded-2xl flex items-center justify-center mx-auto text-emerald-400">
              <Sparkles className="w-8 h-8 animate-bounce" />
            </div>

            <div>
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest block mb-1">تم التفعيل بنجاح!</span>
              <h2 className="text-2xl font-black text-white">مبروك يا بطل 🎓🌟</h2>
              <p className="text-sm text-slate-300 mt-2">
                {successResult.aiCredits ? (
                  <>
                    تم شحن <span className="font-bold text-amber-400">{successResult.aiCredits} نقطة ذكاء اصطناعي ⚡</span> بنجاح!
                    {typeof successResult.aiBalance === 'number' && (
                      <span className="block text-xs text-slate-400 mt-1">رصيدك الحالي: {successResult.aiBalance} نقطة</span>
                    )}
                  </>
                ) : successResult.points ? (
                  <>تم إضافة <span className="font-bold text-amber-400">{successResult.points} جوهرة</span> فوراً إلى رصيد حسابك!</>
                ) : (
                  <>تم تفعيل <span className="font-bold text-emerald-400">{successResult.planName}</span> بنجاح في حسابك المدرسي!</>
                )}
              </p>
              {successResult.expiresAt && (
                <div className="mt-4 p-3 bg-slate-800/60 rounded-xl border border-slate-700/60 inline-flex items-center gap-2 text-xs text-slate-300">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>صالح حتى: {new Date(successResult.expiresAt).toLocaleDateString('ar-YE', { dateStyle: 'long' })}</span>
                </div>
              )}
            </div>

            <div className="pt-4 flex flex-col gap-2.5">
              <Link
                to="/"
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 font-black rounded-xl text-sm transition-all text-center flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 cursor-pointer"
              >
                <span>الانتقال إلى لوحة التعلم</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                onClick={() => {
                  setSuccessResult(null);
                  setCode('');
                  setPreview(null);
                }}
                className="w-full py-2.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                شحن بطاقة أخرى
              </button>
            </div>
          </div>
        ) : (
          // Input & Confirmation State
          <div className="space-y-6">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 bg-slate-800 border border-slate-700 rounded-2xl flex items-center justify-center mx-auto text-emerald-400 mb-3 shadow-inner">
                <Ticket className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-black text-white">
                {isMobileApp() ? 'تفعيل رمز الوصول المدرسي أو النقاط' : 'شحن وتفعيل كروت المقصف'}
              </h1>
              <p className="text-xs text-slate-400">
                {isMobileApp()
                  ? 'أدخل الرمز المخصص من مدرستك أو مكافأة النقاط الممنوحة لك'
                  : 'أدخل الكود المطبوع على البطاقة أو امسح الباركود بكاميرا الهاتف'}
              </p>
            </div>

            <form onSubmit={handleRedeem} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center justify-between">
                  <span>كود الشحن والتفعيل (PIN):</span>
                  {loadingPreview && (
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                      <span>جاري فحص الكرت...</span>
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={code}
                    onChange={handleCodeChange}
                    placeholder="LMS-SCH-XXXX-YYYY"
                    dir="ltr"
                    className="w-full px-4 py-3 bg-slate-950 border-2 border-slate-800 focus:border-emerald-500 rounded-xl font-mono font-bold text-base tracking-widest text-white placeholder-slate-600 outline-none transition-all text-center"
                    autoFocus
                  />
                  <KeyRound className="w-5 h-5 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Dynamic Voucher Card Preview */}
              {preview && (
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-emerald-500/30 space-y-2.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>بطاقة رسمية معتمدة</span>
                    </span>
                    {preview.isRedeemed ? (
                      <span className="text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">
                        مستخدمة مسبقاً ⚠️
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        جاهزة للتفعيل فوراً ✓
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                      {preview.type === 'points' ? <Gift className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-white">
                        {preview.type === 'ai_credits'
                          ? `بطاقة رصيد الذكاء الاصطناعي: ${preview.amount} نقطة ⚡`
                          : preview.type === 'points'
                          ? `بطاقة مكافأة: ${preview.amount} جوهرة 💎`
                          : preview.planName}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        {preview.type === 'ai_credits'
                          ? 'إضافة فورية لرصيد استخدام المعلم الذكي وأدوات التحضير والاختبارات'
                          : preview.type === 'points'
                          ? 'إضافة فورية لرصيد الجواهر التراكمي'
                          : `صلاحية كاملة لمدة ${preview.durationDays} يوماً لجميع المقررات`}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center gap-2 text-rose-400 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || loadingPreview || (preview?.isRedeemed === true)}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-600 font-black rounded-xl text-sm transition-all text-white flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 cursor-pointer disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري التفعيل...</span>
                  </>
                ) : loadingPreview ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري التحقق من الكرت...</span>
                  </>
                ) : (!user || isGuest) ? (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>تسجيل الدخول وشحن الكرت</span>
                  </>
                ) : (
                  <>
                    <span>تفعيل الكرت والاشتراك فوراً 🚀</span>
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-800/80 text-center">
              <span className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
                <span>كروت رسمية صادرة بالتنسيق مع وزارة التربية والتعليم 🇾🇪</span>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RedeemVoucherPage;
