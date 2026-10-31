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
  Printer,
  PlusCircle,
  X,
  Send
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

  // Quota Expansion Request State
  const [showQuotaModal, setShowQuotaModal] = useState(false);
  const [requestedSeats, setRequestedSeats] = useState(250);
  const [quotaReason, setQuotaReason] = useState('زيادة إقبال الطلاب الجدد وبدء الفصل الدراسي الجديد');
  const [submittingQuota, setSubmittingQuota] = useState(false);
  const [quotaFeedback, setQuotaFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [quotaRequests, setQuotaRequests] = useState<any[]>([]);

  useEffect(() => {
    loadSubscription();
    loadQuotaRequests();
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

  const loadQuotaRequests = async () => {
    try {
      const reqs = await schoolAdminService.getQuotaExpansionRequests(tenantId);
      setQuotaRequests(reqs);
    } catch (_) {}
  };

  const handleRequestQuota = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingQuota(true);
    setQuotaFeedback(null);
    try {
      const res = await schoolAdminService.requestQuotaExpansion(tenantId, requestedSeats, quotaReason);
      if (res.success) {
        setQuotaFeedback({
          type: 'success',
          text: `تم إرسال طلب ترقية السعة (+${requestedSeats} مقعد) إلى قطاع المناهج والتوجيه بالوزارة بنجاح 🇾🇪`
        });
        loadQuotaRequests();
        setTimeout(() => setShowQuotaModal(false), 2000);
      } else {
        setQuotaFeedback({ type: 'error', text: res.error || 'فشل إرسال الطلب' });
      }
    } catch (err: any) {
      setQuotaFeedback({ type: 'error', text: err.message || 'فشل إرسال الطلب' });
    } finally {
      setSubmittingQuota(false);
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
        <div className="p-4 bg-amber-500/15 border border-amber-500/30 rounded-2xl text-amber-300 text-xs font-black flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <span>تنبيه كوتة الطلاب: تم استهلاك {usagePercent}% من المقاعد المتاحة ({activeSeats} من {maxSeats}).</span>
          </div>
          <button
            onClick={() => setShowQuotaModal(true)}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-md shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>طلب ترقية السعة من الوزارة</span>
          </button>
        </div>
      )}

      {/* Pending Quota Expansion Status */}
      {quotaRequests.length > 0 && (
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl space-y-2">
          <div className="text-xs font-bold text-slate-400 flex items-center justify-between">
            <span>طلبات ترقية السعة المرفوعة للوزارة</span>
            <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded-full font-mono">{quotaRequests.length} طلب</span>
          </div>
          <div className="space-y-1.5">
            {quotaRequests.map((req, idx) => (
              <div key={idx} className="p-2.5 bg-slate-950 rounded-xl border border-slate-850 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white font-mono">+{req.requested_seats} مقعد</span>
                  <span className="text-slate-400 text-[11px] truncate max-w-xs">{req.reason}</span>
                </div>
                <div>
                  {req.status === 'approved' ? (
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      معتمد ومضاف للسعة ✓
                    </span>
                  ) : req.status === 'rejected' ? (
                    <span className="text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">
                      مرفوض
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      قيد المراجعة بالوزارة
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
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

      {/* Quota Expansion Request Modal */}
      {showQuotaModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-sky-400" />
                <h3 className="text-sm font-black text-white">طلب ترقية سعة المقاعد المرخصة</h3>
              </div>
              <button
                onClick={() => setShowQuotaModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {quotaFeedback && (
              <div className={cn(
                "p-3 rounded-xl text-xs font-bold flex items-center gap-2",
                quotaFeedback.type === 'success' ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
              )}>
                {quotaFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                <span>{quotaFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleRequestQuota} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2">عدد المقاعد الإضافية المطلوبة:</label>
                <div className="grid grid-cols-3 gap-2">
                  {[100, 250, 500].map(cnt => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setRequestedSeats(cnt)}
                      className={cn(
                        "py-2.5 rounded-xl font-bold text-xs border transition-all cursor-pointer font-mono",
                        requestedSeats === cnt
                          ? "bg-sky-500 text-slate-950 border-sky-400 shadow-md font-black"
                          : "bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700"
                      )}
                    >
                      +{cnt} مقعد
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">مبررات زيادة السعة:</label>
                <textarea
                  value={quotaReason}
                  onChange={(e) => setQuotaReason(e.target.value)}
                  rows={3}
                  className="w-full p-3 bg-slate-950 border border-slate-800 focus:border-sky-500 rounded-xl text-xs text-white outline-none resize-none"
                  placeholder="اكتب أسباب الحاجة للمقاعد الإضافية..."
                  required
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="submit"
                  disabled={submittingQuota}
                  className="flex-1 py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-sky-500/20 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{submittingQuota ? 'جاري الإرسال...' : 'إرسال الطلب لقطاع الوزارة 🇾🇪'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuotaModal(false)}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
