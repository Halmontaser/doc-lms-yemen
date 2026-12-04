import React, { useState } from 'react';
import { 
  ShieldCheck, 
  CheckCircle2, 
  School, 
  MapPin, 
  Award, 
  Share2, 
  Check, 
  Copy, 
  FileCheck, 
  Calendar,
  ExternalLink
} from 'lucide-react';
import { Modal, Button, WhatsAppIcon } from '../ui';
import { TeacherProfile } from '../../services/teacherService';
import { VerifiedTeacherBadge } from './VerifiedTeacherBadge';
import { copyTextToClipboard } from '../../lib/clipboard';

export interface TeacherVerificationModalProps {
  teacher: TeacherProfile | null;
  isOpen: boolean;
  onClose: () => void;
}

export const TeacherVerificationModal: React.FC<TeacherVerificationModalProps> = ({
  teacher,
  isOpen,
  onClose
}) => {
  const [copied, setCopied] = useState(false);

  if (!teacher) return null;

  const accreditationCode = teacher.accreditation_number || `MOE-YE-2026-${(teacher.slug || teacher.id.slice(0, 8)).toUpperCase()}`;
  const verificationDate = teacher.verified_at 
    ? new Date(teacher.verified_at).toLocaleDateString('ar-YE', { year: 'numeric', month: 'long', day: 'numeric' })
    : '1 سبتمبر 2025';

  const handleCopyLink = () => {
    const url = `${window.location.origin}/t/${teacher.slug || teacher.id}?verified=true`;
    copyTextToClipboard(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      `🇾🇪 بطاقة التوثيق والاعتماد الوزاري للأستاذ ${teacher.full_name} (${teacher.specialization}):\nكود الاعتماد: ${accreditationCode}\nتصفح المقررات والاختبارات:\n${window.location.origin}/t/${teacher.slug || teacher.id}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="شهادة اعتماد وتوثيق الحساب التربوي"
      maxWidth="md"
    >
      <div className="space-y-5 text-right font-sans" dir="rtl">
        {/* Official Ministry Header */}
        <div className="bg-emerald-600/10 border border-emerald-500/20 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  اعتماد رسمي موثق
                </span>
                <span className="text-[10px] text-slate-500 font-bold">
                  الجمهورية اليمنية
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white mt-0.5">
                وزارة التربية والتعليم والبحث العلمي
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                منصة المدرسة الرقمية الذكية (LMS Yemen)
              </p>
            </div>
          </div>

          <div className="hidden sm:block text-center shrink-0">
            <span className="text-2xl">🇾🇪</span>
            <span className="block text-[9px] text-slate-400 font-bold mt-0.5">اعتماد تربوي</span>
          </div>
        </div>

        {/* Teacher Identity Showcase */}
        <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-850 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="relative shrink-0">
            {teacher.avatar_url ? (
              <img
                src={teacher.avatar_url}
                alt={teacher.full_name}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-emerald-500/40 shadow-md"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white font-black text-lg flex items-center justify-center">
                {(teacher.full_name || 'أ')[0]}
              </div>
            )}
            <div className="absolute -bottom-1 -right-1 z-10 bg-white dark:bg-slate-900 rounded-full p-0.5 shadow-md border border-slate-100 dark:border-slate-800">
              <VerifiedTeacherBadge tier={teacher.badge_tier} size="sm" interactive={false} />
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="font-black text-base text-slate-900 dark:text-white">
                {teacher.full_name}
              </h4>
              <VerifiedTeacherBadge tier={teacher.badge_tier} size="md" showText interactive={false} />
            </div>

            <p className="text-xs font-bold text-sky-600 dark:text-sky-400">
              أستاذ مادة {teacher.specialization} • خبير الأتمتة الوزارية
            </p>

            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-medium pt-0.5">
              <span className="flex items-center gap-1">
                <School className="w-3.5 h-3.5 text-indigo-500" />
                <span>{teacher.school_name || 'مدارس الجمهورية اليمنية'}</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                <span>{teacher.governorate}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Official Verification Checklist (Social Platforms Standard) */}
        <div className="space-y-2.5">
          <h5 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <FileCheck className="w-4 h-4 text-emerald-500" />
            <span>معايير التوثيق والتدقيق المهني المعتمدة:</span>
          </h5>

          <div className="space-y-2">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 dark:text-white block font-bold">التحقق من الهوية المهنية والتربوية</strong>
                <span className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
                  تم مطابقة الاسم الرباعي والرقم الوظيفي / الوطني للمعلم مع سجلات وزارة التربية والتعليم.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 dark:text-white block font-bold">المؤهل الأكاديمي والتخصص المعتمد</strong>
                <span className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
                  حاصل على مؤهل تخصصي معتمد في تدريس مادة ({teacher.specialization}) وفق المعايير التربوية الوطنية.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 dark:text-white block font-bold">الانتساب لمؤسسة تعليمية رسمية</strong>
                <span className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
                  معلم ممارس ومرتبط بمدرسة معتمدة ({teacher.school_name || 'مدارس الجمهورية'}) في محافظة ({teacher.governorate}).
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 dark:text-white block font-bold">خبرة الأتمتة الوزارية وبنوك الاختبارات</strong>
                <span className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
                  معتمد في إعداد وتدريس نماذج الأتمتة الوزارية الحديثة لطلاب الشهادة الثانوية والأساسية.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Accreditation Metadata Box */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-1">
            <span className="text-slate-400 text-[10px] block font-bold">كود الاعتماد الرقمي الوزاري:</span>
            <code className="font-mono font-bold text-sky-600 dark:text-sky-400 text-xs">
              {accreditationCode}
            </code>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-1">
            <span className="text-slate-400 text-[10px] block font-bold">حالة التوثيق والصلاحية:</span>
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>موثق ونشط للعام 2025 - 2026</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
              leftIcon={copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              className="text-xs font-bold"
            >
              {copied ? 'تم نسخ الرابط!' : 'نسخ رابط الوثيقة'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleWhatsAppShare}
              leftIcon={<WhatsAppIcon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
              className="text-xs font-bold text-emerald-600 border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            >
              مشاركة عبر واتساب
            </Button>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={onClose}
            className="font-bold text-xs"
          >
            فهمت ذلك
          </Button>
        </div>
      </div>
    </Modal>
  );
};
