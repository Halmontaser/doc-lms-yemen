import React, { useState } from 'react';
import { CreditCard, Copy, Check, Send, ShieldCheck, HelpCircle, PhoneCall, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { WhatsAppIcon } from '../ui';
import { useSupportContact } from '../../lib/supportContact';
import { copyTextToClipboard } from '../../lib/clipboard';

export const YemenPaymentGuideCard: React.FC = () => {
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);
  const { getWhatsappUrl } = useSupportContact();

  const paymentAccounts = [
    {
      provider: 'بنك الكريمي للتمويل الأصغر',
      providerShort: 'الكريمي (Kuraimi)',
      accountNumber: '3001245892',
      accountName: 'منصة LMS Yemen التعليمية',
      color: 'from-amber-600 to-amber-700',
      badge: 'الأكثر استخداماً'
    },
    {
      provider: 'محفظة فلوسك (Floosak - بنك اليمن والكويت)',
      providerShort: 'فلوسك (Floosak)',
      accountNumber: '778901234',
      accountName: 'LMS Yemen Edu',
      color: 'from-blue-600 to-indigo-700',
      badge: 'تحويل فوري'
    },
    {
      provider: 'محفظة ون كاش (OneCash) / جوالي (Jawali)',
      providerShort: 'ون كاش & جوالي',
      accountNumber: '771234567',
      accountName: 'LMS Yemen Services',
      color: 'from-emerald-600 to-teal-700',
      badge: 'رسوم منخفضة'
    }
  ];

  const handleCopy = (text: string, id: string) => {
    copyTextToClipboard(text);
    setCopiedAccount(id);
    setTimeout(() => setCopiedAccount(null), 2000);
  };

  const handleWhatsAppConfirm = () => {
    const message =
      `مرحباً إدارة LMS Yemen 👋\nأرغب في تأكيد الحوالة الخاصة بالاشتراك في المنصة.\n\nنوع الباقة: [باقة الترم / الاشتراك السنوي]\nاسم الطالب: \nرقم الهاتف: \nطريقة التحويل: [الكريمي / فلوسك / ون كاش]\nرقم الحوالة أو إرفاق السند:`;
    window.open(getWhatsappUrl(message), '_blank');
  };

  return (
    <div className="bg-slate-900/90 rounded-3xl border border-white/10 p-5 sm:p-7 shadow-xl space-y-6 text-right" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-black mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>طرق الدفع والتفعيل المعتمدة في اليمن 🇾🇪</span>
          </div>
          <h3 className="text-lg sm:text-xl font-black text-white">
            تحويل بنكي ومحافظ إلكترونية مع تأكيد فوري عبر واتساب
          </h3>
        </div>
        <button
          onClick={handleWhatsAppConfirm}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
        >
          <WhatsAppIcon className="w-4 h-4 shrink-0" />
          <span>تأكيد الحوالة عبر واتساب</span>
        </button>
      </div>

      {/* Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {paymentAccounts.map((acc, idx) => (
          <div
            key={idx}
            className="relative bg-slate-950/80 rounded-2xl border border-white/5 p-4 flex flex-col justify-between hover:border-indigo-500/40 transition-all group"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/5 text-slate-300 border border-white/10">
                  {acc.badge}
                </span>
                <span className="text-xs font-bold text-slate-400">{acc.providerShort}</span>
              </div>
              <p className="text-xs font-medium text-slate-400 mb-3">{acc.provider}</p>
            </div>

            <div className="bg-slate-900 p-3 rounded-xl border border-white/5 flex items-center justify-between mt-2">
              <div className="text-left font-mono">
                <p className="text-[10px] text-slate-400">رقم الحساب / المحفظة:</p>
                <p className="text-sm font-black text-emerald-400 tracking-wider">{acc.accountNumber}</p>
              </div>
              <button
                onClick={() => handleCopy(acc.accountNumber, `acc-${idx}`)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 transition-colors"
                title="نسخ رقم الحساب"
              >
                {copiedAccount === `acc-${idx}` ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Step by step guide */}
      <div className="bg-slate-950/50 rounded-2xl p-4 border border-white/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-300">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            <strong>خطوات التفعيل في دقيقتين:</strong> 1. حوّل المبلغ إلى أحد الحسابات أعلاه ⬅️ 2. اضغط زر "تأكيد الحوالة عبر واتساب" وأرسل صورة السند ⬅️ 3. يتم تفعيل اشتراكك فورياً!
          </span>
        </div>
      </div>
    </div>
  );
};
