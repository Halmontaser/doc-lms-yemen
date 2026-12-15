import React, { useState } from 'react';
import { Trash2, ArrowRight, ExternalLink, Mail, Lock, Globe } from 'lucide-react';
import { Link } from 'react-router-dom';
import { isMobileApp } from '../lib/mobileBridge';
import { resolvePublicLegalUrl } from '../lib/apiOrigin';
import { DPO_CONTACT_EMAIL, SUPPORT_CONTACT_EMAIL } from '../docs/privacyPolicyContent';
import { PlatformInfoStrip } from '../components/common/PlatformInfoHub';

export const PublicAccountDeletionPage: React.FC = () => {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const isEn = lang === 'en';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-12 px-4 sm:px-6 lg:px-8" dir={isEn ? 'ltr' : 'rtl'}>
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Language Toggle & Header */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setLang((p) => (p === 'ar' ? 'en' : 'ar'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-emerald-300 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isEn ? 'العربية' : 'English'}</span>
          </button>
        </div>

        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 mb-2">
            <Trash2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {isEn ? 'Account & Personal Data Deletion Request' : 'طلب حذف الحساب والبيانات الشخصية'}
          </h1>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            {isEn
              ? 'Smart Digital School (LMS Yemen) — Independent Educational Platform'
              : 'منصة المدرسة الرقمية الذكية (LMS Yemen) — منصة تعليمية مستقلة 🇾🇪'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="inline-block px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 text-xs font-semibold">
              {isEn
                ? 'Apple App Store 5.1.1(v) & Google Play Data Safety Compliant'
                : 'متوافق مع سياسات Apple App Store و Google Play'}
            </div>
            {!isMobileApp() && (
              <a
                href={resolvePublicLegalUrl('/account-deletion.html')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{isEn ? 'HTML Portal' : 'نسخة HTML'}</span>
              </a>
            )}
          </div>
        </div>

        {/* Overview Box */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-2">
              <Lock className="w-5 h-5 text-emerald-400" />
              <span>{isEn ? 'Right to Complete Account Erasure' : 'حق المستخدم في محو بياناته بالكامل'}</span>
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn
                ? 'All students, parents, and teachers have the absolute right to permanently delete their account and all associated personal data immediately or within 24 hours via email request.'
                : 'تضمن منصة LMS Yemen لكافة المستخدمين (الطلاب، أولياء الأمور، والمعلمين) الحق الكامل في حذف حساباتهم وإتلاف كافة بياناتهم الشخصية بصورة نهائية لا رجعة فيها.'}
            </p>
          </div>

          {/* Types of Data Erased */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isEn ? 'Data Permanently Deleted Upon Confirmation:' : 'البيانات التي يتم حذفها نهائياً فور تأكيد الطلب:'}
            </h3>
            <ul className="text-xs text-slate-300 space-y-2 list-disc list-inside">
              <li>{isEn ? 'Full name, username, registered phone/WhatsApp number, and email address.' : 'الاسم الكامل، اسم المستخدم، رقم الهاتف والواتساب، والبريد الإلكتروني المسجل.'}</li>
              <li>{isEn ? 'Profile avatar, school/address info, social posts, comments, and lesson notes.' : 'الصورة الشخصية ومعلومات الملف والمنشورات والتعليقات والملاحظات.'}</li>
              <li>{isEn ? 'All active authentication records, JWT sessions, and consent logs.' : 'كافة سجلات المصادقة في Supabase Auth وجلسات الدخول وموافقات الخصوصية.'}</li>
            </ul>
          </div>

          {/* Retention Exceptions */}
          <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-800/30 text-xs text-cyan-200 leading-relaxed">
            <strong>{isEn ? 'Retention Policy:' : 'سياسة الاستبقاء:'}</strong>{' '}
            {isEn
              ? 'Personal identifiers are purged immediately on self-service confirmation and within 24 hours for email requests. Only non-identifiable aggregate analytics counts may remain.'
              : 'يتم محو جميع معرفات الهوية فوراً عند الحذف الذاتي أو خلال 24 ساعة للطلبات البريدية. لا يُحتفظ إلا بإحصائيات عامة مجردة من أي هوية شخصية.'}
          </div>

          {/* Method 1 */}
          <div className="border-t border-slate-800 pt-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 text-xs flex items-center justify-center font-mono">1</span>
              <span>{isEn ? 'Instant In-App Self-Service Deletion' : 'الحذف الفوري المباشر من داخل التطبيق'}</span>
            </h3>
            <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside pr-2">
              <li>{isEn ? 'Open Settings (or tap the 🛡️ top shield icon in the mobile app).' : 'افتح صفحة الإعدادات (أو اضغط أيقونة الدرع 🛡️ أعلى التطبيق).'}</li>
              <li>{isEn ? 'Go to Privacy & Permissions.' : 'انتقل إلى تبويب الخصوصية والصلاحيات.'}</li>
              <li>{isEn ? 'Tap "Delete Account Permanently" and confirm via password or confirmation phrase.' : 'اضغط "طلب حذف الحساب والبيانات نهائياً" وأكد بكلمة المرور أو عبارة التأكيد.'}</li>
            </ol>

            <div className="pt-2">
              <Link
                to="/settings?tab=privacy"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs transition-colors shadow-lg shadow-cyan-600/20"
              >
                <span>{isEn ? 'Open In-App Privacy & Account Deletion' : 'الانتقال المباشر لصفحة الخصوصية وحذف الحساب'}</span>
                <ArrowRight className={`w-4 h-4 ${isEn ? 'rotate-180' : ''}`} />
              </Link>
            </div>
          </div>

          {/* Method 2 */}
          <div className="border-t border-slate-800 pt-6 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-rose-500/20 text-rose-400 text-xs flex items-center justify-center font-mono">2</span>
              <span>{isEn ? 'Public Unauthenticated Email Deletion Request (<= 24 Hours)' : 'طلب الحذف عبر البريد الإلكتروني (دون الحاجة لتسجيل الدخول)'}</span>
            </h3>
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-cyan-400 shrink-0" />
                <div>
                  <div className="text-xs text-slate-400">{isEn ? 'Data Protection & Support Contacts:' : 'البريد المعتمد لطلبات الحذف والدعم:'}</div>
                  <div className="flex flex-wrap gap-3 text-sm font-bold text-white font-mono">
                    <a href={`mailto:${DPO_CONTACT_EMAIL}`} className="hover:text-cyan-400">{DPO_CONTACT_EMAIL}</a>
                    <a href={`mailto:${SUPPORT_CONTACT_EMAIL || 'support@lms-yemen.com'}`} className="hover:text-cyan-400">{SUPPORT_CONTACT_EMAIL}</a>
                  </div>
                </div>
              </div>
              <span className="text-[11px] text-slate-400">{isEn ? 'Completed within 24 hours' : 'يتم التنفيذ خلال 24 ساعة'}</span>
            </div>
          </div>
        </div>

        {!isMobileApp() && <PlatformInfoStrip />}

        <div className="text-center pt-2">
          <Link to="/" className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold inline-flex items-center gap-1.5">
            <span>{isEn ? 'Return to Home' : 'العودة للصفحة الرئيسية للمنصة'}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
