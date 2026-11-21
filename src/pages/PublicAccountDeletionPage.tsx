import React from 'react';
import { ShieldAlert, Trash2, ArrowRight, ExternalLink, Mail, CheckCircle2, Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';

export const PublicAccountDeletionPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-12 px-4 sm:px-6 lg:px-8" dir="rtl">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 mb-2">
            <Trash2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            طلب حذف الحساب والبيانات الشخصية
          </h1>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            منصة المدرسة الرقمية الذكية (LMS Yemen) - وزارة التربية والتعليم 🇾🇪
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="inline-block px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 text-xs font-semibold">
              متوافق مع سياسات أمان البيانات لمتجر Google Play
            </div>
            <a
              href="/account-deletion.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              <span>نسخة HTML (Web)</span>
            </a>
          </div>
        </div>

        {/* Overview Box */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-2">
              <Lock className="w-5 h-5 text-emerald-400" />
              حق المستخدم في محو بياناته بالكامل
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              تضمن منصة المدرسة الرقمية الذكية لكافة المستخدمين (الطلاب، أولياء الأمور، والمعلمين) الحق الكامل في حذف حساباتهم وإتلاف كافة بياناتهم الشخصية بصورة نهائية لا رجعة فيها، دون الحاجة للانتظار.
            </p>
          </div>

          {/* Types of Data Erased */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              البيانات التي يتم حذفها نهائياً فور تأكيد الطلب:
            </h3>
            <ul className="text-xs text-slate-300 space-y-2 list-disc list-inside">
              <li>الاسم الكامل، رقم الهاتف، والبريد الإلكتروني المسجل.</li>
              <li>رقم الواتساب والعناوين ومعلومات التواصل الشخصية.</li>
              <li>الصورة الشخصية والملف التعريفي.</li>
              <li>كافة جلسات تسجيل الدخول والرموز الأمنية النشطة.</li>
              <li>سجل موافقات الخصوصية والبيانات المخزنة مؤقتاً.</li>
            </ul>
          </div>

          {/* Retention Exceptions */}
          <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-800/30 text-xs text-cyan-200 leading-relaxed">
            <strong>ملاحظة توثيقية:</strong> قد يتم الاحتفاظ فقط ببيانات إحصائية مجردة من أي هوية شخصية (مثل إجمالي عدد حلول الواجبات في النظام دون ربطها باسم الطالب) لأغراض الجودة التربوية المعتمدة لوزارة التربية والتعليم.
          </div>

          {/* Method 1: In-App Self-Service */}
          <div className="border-t border-slate-800 pt-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 text-xs flex items-center justify-center font-mono">1</span>
              طريقة الحذف الفوري المباشر (من داخل التطبيق أو الموقع)
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              إذا كان بإمكانك تسجيل الدخول إلى حسابك، يمكنك حذف حسابك وبياناتك فوراً باتباع الخطوات التالية:
            </p>
            <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside pr-2">
              <li>افتح صفحة <strong>الإعدادات</strong> في التطبيق أو الموقع.</li>
              <li>انتقل إلى تبويب <strong>الخصوصية والصلاحيات</strong>.</li>
              <li>اضغط على زر <strong>"طلب حذف الحساب والبيانات نهائياً"</strong>.</li>
              <li>أكد هويتك عبر إدخال كلمة المرور أو كتابة عبارة <em>"تأكيد الحذف"</em>.</li>
              <li>سيتم محو الحساب فوراً وإنهاء جلستك.</li>
            </ol>

            <div className="pt-2">
              <Link
                to="/settings?tab=privacy"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs transition-colors shadow-lg shadow-cyan-600/20"
              >
                <span>الانتقال المباشر لصفحة الخصوصية وحذف الحساب</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Method 2: Contact Form for Lost Accounts */}
          <div className="border-t border-slate-800 pt-6 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-rose-500/20 text-rose-400 text-xs flex items-center justify-center font-mono">2</span>
              طريقة تقديم طلب الحذف عبر الدعم الفني (في حال فقدان بيانات الدخول)
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              في حال تعذر الوصول إلى حسابك أو نسيان كلمة المرور، يمكنك مراسلة فريق حماية البيانات مباشرة:
            </p>
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-cyan-400" />
                <div>
                  <div className="text-xs text-slate-400">البريد الإلكتروني المعتمد لطلبات حذف البيانات:</div>
                  <a href="mailto:support@lms-yemen.com" className="text-sm font-bold text-white hover:text-cyan-400 font-mono">
                    support@lms-yemen.com
                  </a>
                </div>
              </div>
              <span className="text-[11px] text-slate-400">يتم الرد والمعالجة خلال 48 ساعة</span>
            </div>
          </div>
        </div>

        {/* Back Link */}
        <div className="text-center pt-2">
          <Link to="/" className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold inline-flex items-center gap-1.5">
            <span>العودة للصفحة الرئيسية للمنصة</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
