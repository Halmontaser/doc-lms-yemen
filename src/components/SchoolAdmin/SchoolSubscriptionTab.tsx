import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Building2,
  Users,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  Gift,
  Key,
  ExternalLink,
  ChevronLeft,
  Loader2,
  Printer
} from 'lucide-react';
import { motion } from 'motion/react';
import { schoolAdminService } from '../../services/schoolAdminService';
import { subscriptionService } from '../../services/subscriptionService';
import { PrintableVouchersSheet } from '../Subscription/PrintableVouchersSheet';
import { cn } from '../../lib/utils';
import confetti from 'canvas-confetti';

interface SchoolSubscriptionTabProps {
  tenantId: string;
}

export const SchoolSubscriptionTab: React.FC<SchoolSubscriptionTabProps> = ({ tenantId }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [renewalCode, setRenewalCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showPrintSheet, setShowPrintSheet] = useState(false);

  useEffect(() => {
    loadSubscription();
  }, [tenantId]);

  const loadSubscription = async () => {
    setLoading(true);
    try {
      const res = await schoolAdminService.getSchoolSubscriptionAndQuota(tenantId);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  const handleRedeemRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewalCode.trim()) return;

    setRedeeming(true);
    setFeedback(null);
    try {
      const res = await subscriptionService.redeemSubscriptionVoucher(renewalCode.trim(), tenantId);
      if (res.success) {
        setFeedback({ type: 'success', text: `🎉 تم تجديد وترقية ترخيص المدرسة بنجاح! الخطة: ${res.planName || 'الترخيص المعتمد'}` });
        setRenewalCode('');
        confetti({ particleCount: 60, spread: 70 });
        loadSubscription();
      } else {
        setFeedback({ type: 'error', text: res.error || 'كود التفعيل غير صالح أو تم استخدامه مسبقاً.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'حدث خطأ أثناء تفعيل الكود.' });
    } finally {
      setRedeeming(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="min-h-[350px] flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 text-sky-500 animate-spin" />
        <span className="text-xs font-bold">جارٍ استعلام كوتة وترخيص المدرسة...</span>
      </div>
    );
  }

  const sub = data.subscription || {};
  const metrics = data.metrics || {};
  const maxSeats = sub.max_seats && sub.max_seats > 0 ? sub.max_seats : 500;
  const activeSeats = sub.active_seats || 0;
  const usagePercent = metrics.usagePercent !== undefined
    ? metrics.usagePercent
    : Math.min(100, Math.round((activeSeats / maxSeats) * 100));
  const remainingDays = metrics.remainingDays || 300;
  const schoolDisplayName = data?.profile?.name || sub?.tenant_name || `مدرسة ${tenantId}`;

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 p-6 rounded-3xl border border-sky-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 text-xs font-black mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>ترخيص المدرسة المعتمد • Ministry Licensed</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">ترخيص المدرسة وحصة المقاعد المرخصة</h2>
          <p className="text-xs text-slate-300 mt-1 max-w-xl">
            متابعة حالة اشتراك المدرسة، نسبة استهلاك مقاعد الطلاب، وتجديد الترخيص أو شحن كروت المقصف.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-950/80 px-4 py-2.5 rounded-2xl border border-slate-800 shrink-0">
          <Clock className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-bold text-slate-300">
            متبقي على التجديد: <span className="text-white font-black font-mono">{remainingDays}</span> يوماً
          </span>
        </div>
      </div>

      {/* Quota Alerts */}
      {metrics.isQuotaNearLimit && (
        <div className="p-4 bg-amber-500/15 border border-amber-500/30 rounded-2xl text-amber-300 text-xs font-black flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <span>تنبيه كوتة الطلاب: تم استهلاك {usagePercent}% من المقاعد المتاحة. تواصل مع المشرف العام لزيادة السعة.</span>
        </div>
      )}

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: License Plan */}
        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-3xl space-y-2">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold">باقة الترخيص الحالية</span>
            <Building2 className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-lg font-black text-white font-mono">{sub.plan_id || 'school_license'}</div>
          <div className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>نشط ومعتمد لدى الوزارة</span>
          </div>
        </div>

        {/* Card 2: Student Seats Quota */}
        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-3xl space-y-2">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold">مقاعد الطلاب المستخدمة</span>
            <Users className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-lg font-black text-white font-mono">
            {activeSeats} <span className="text-xs font-normal text-slate-400">/ {maxSeats} مقعد</span>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                usagePercent >= 90 ? "bg-rose-500" : (usagePercent >= 75 ? "bg-amber-500" : "bg-sky-500")
              )}
              style={{ width: `${Math.min(usagePercent, 100)}%` }}
            />
          </div>
        </div>

        {/* Card 3: Expiry & Renewal */}
        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-3xl space-y-2">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold">تاريخ نهاية الصلاحية</span>
            <Clock className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-black text-white font-mono">
            {sub.end_date ? sub.end_date.slice(0, 10) : '2027-02-28'}
          </div>
          <div className="text-[11px] text-slate-400">
            يشمل كافة المعامل الافتراضية والذكاء الاصطناعي
          </div>
        </div>
      </div>

      {/* Redeem Renewal Section */}
      <div className="bg-slate-900/80 border border-slate-800 p-6 rounded-3xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
            <Key className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white">تفعيل كود شحن أو تجديد ترخيص مدرسي</h3>
            <p className="text-[11px] text-slate-400">
              إذا استلمت بطاقة ترخيص أو كود شحن سنوي من إدارة المنصة أو الوزارة، يمكنك إدخاله هنا للتفعيل الفوري.
            </p>
          </div>
        </div>

        {feedback && (
          <div className={cn(
            "p-3 rounded-2xl text-xs font-black flex items-center gap-2",
            feedback.type === 'success' ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
          )}>
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleRedeemRenewal} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={renewalCode}
            onChange={(e) => setRenewalCode(e.target.value.toUpperCase())}
            placeholder="أدخل كود الشحن (مثال: LMS-SCH-ROWAD-2026-X9A2)..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-white uppercase placeholder-slate-500 focus:outline-none focus:border-sky-500 font-mono"
          />
          <button
            type="submit"
            disabled={redeeming || !renewalCode.trim()}
            className="px-6 py-2.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-black rounded-2xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-sky-500/20"
          >
            <Sparkles className="w-4 h-4" />
            <span>{redeeming ? 'جارٍ التحقق...' : 'تفعيل الكود فوراً 🚀'}</span>
          </button>
        </form>
      </div>

      {/* Canteen Vouchers Printing Section */}
      <div className="bg-slate-900/80 border border-slate-800 p-6 rounded-3xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">كروت اشتراك مقصف المدرسة الرسمية (A4)</h3>
              <p className="text-[11px] text-slate-400">
                طباعة كروت شحن الطلاب الورقية المعتمدة مع كود QR وشعار الوزارة جاهزة للقص والتوزيع في المقصف المدرسي 🇾🇪.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowPrintSheet(true)}
            className="px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black rounded-2xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-sky-500/20 self-start sm:self-center"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة شبكة الكروت (A4)</span>
          </button>
        </div>
      </div>

      {/* Printable Vouchers Modal / Portal */}
      <PrintableVouchersSheet
        isOpen={showPrintSheet}
        onClose={() => setShowPrintSheet(false)}
        vouchers={[
          { code: `SCH-${tenantId.toUpperCase()}-2026-A101`, planName: 'باقة التفوق الفصلي والامتحانات', schoolName: schoolDisplayName },
          { code: `SCH-${tenantId.toUpperCase()}-2026-A102`, planName: 'باقة التفوق الفصلي والامتحانات', schoolName: schoolDisplayName },
          { code: `SCH-${tenantId.toUpperCase()}-2026-A103`, planName: 'باقة التفوق الفصلي والامتحانات', schoolName: schoolDisplayName },
          { code: `SCH-${tenantId.toUpperCase()}-2026-A104`, planName: 'باقة التفوق الفصلي والامتحانات', schoolName: schoolDisplayName },
          { code: `SCH-${tenantId.toUpperCase()}-2026-A105`, planName: 'باقة التفوق الفصلي والامتحانات', schoolName: schoolDisplayName },
          { code: `SCH-${tenantId.toUpperCase()}-2026-A106`, planName: 'باقة التفوق الفصلي والامتحانات', schoolName: schoolDisplayName }
        ]}
        schoolName={schoolDisplayName}
        planName="باقة التفوق الفصلي والامتحانات"
        batchId={`CANTEEN-${tenantId.toUpperCase()}-2026`}
      />
    </div>
  );
};
