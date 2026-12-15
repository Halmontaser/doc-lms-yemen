import React, { useState } from 'react';
import { 
  Building2, 
  Save, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Phone, 
  Mail, 
  ShieldCheck, 
  Sparkles,
  RefreshCw,
  QrCode
} from 'lucide-react';
import { SchoolProfile, schoolAdminService } from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';
import { WhatsAppIcon } from '../ui';
import { PlatformInfoStrip } from '../common/PlatformInfoHub';

interface SchoolSettingsTabProps {
  tenantId: string;
  profile: SchoolProfile;
  onUpdate: (updated: SchoolProfile) => void;
  onLaunchWizard: () => void;
}

export const SchoolSettingsTab: React.FC<SchoolSettingsTabProps> = ({
  tenantId,
  profile,
  onUpdate,
  onLaunchWizard
}) => {
  const [name, setName] = useState(profile.name || '');
  const [nameEn, setNameEn] = useState(profile.name_en || '');
  const [slug, setSlug] = useState(profile.slug || '');
  const [logoUrl, setLogoUrl] = useState(profile.logo_url || '');
  const [governorate, setGovernorate] = useState(profile.governorate || 'صنعاء');
  const [city, setCity] = useState(profile.city || 'الأمانة');
  const [address, setAddress] = useState(profile.address || '');
  const [managerName, setManagerName] = useState(profile.manager_name || '');
  const [managerTitle, setManagerTitle] = useState(profile.manager_title || 'المدير العام');
  const [managerEmail, setManagerEmail] = useState(profile.manager_email || '');
  const [managerWhatsapp, setManagerWhatsapp] = useState(profile.manager_whatsapp || '');
  const [licenseNumber, setLicenseNumber] = useState(profile.license_number || '');
  const [description, setDescription] = useState(profile.description || '');
  const [mission, setMission] = useState(profile.mission || '');

  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const emailValidation = schoolAdminService.validateEmail(managerEmail);
  const whatsappValidation = schoolAdminService.validateWhatsApp(managerWhatsapp);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setStatus({ type: 'error', message: 'اسم المدرسة مطلوب' });
      return;
    }

    setSaving(true);
    setStatus(null);
    try {
      const updated = await schoolAdminService.updateSchoolProfile(tenantId, {
        name,
        name_en: nameEn,
        slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        logo_url: logoUrl,
        governorate,
        city,
        address,
        manager_name: managerName,
        manager_title: managerTitle,
        manager_email: managerEmail,
        manager_whatsapp: whatsappValidation.normalized || managerWhatsapp,
        license_number: licenseNumber,
        description,
        mission
      });

      onUpdate(updated);
      setStatus({ type: 'success', message: 'تم حفظ وتحديث بيانات وإعدادات المدرسة بنجاح!' });
      setTimeout(() => setStatus(null), 4000);
    } catch (err: any) {
      setStatus({ type: 'error', message: err.message || 'حدث خطأ أثناء الحفظ' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-sky-400" />
            <span>إعدادات وهوية الفرع المدرسي ⚙️</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            تخصيص الشعار، قنوات الاتصال المعتمدة للمدير، والرابط العام للمدرسة
          </p>
        </div>

        <button
          type="button"
          onClick={onLaunchWizard}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-sky-400 rounded-xl text-xs font-black flex items-center gap-2 border border-slate-700 transition-all self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          <span>إعادة تشغيل معالج التهيئة (5 خطوات)</span>
        </button>
      </div>

      {status && (
        <div className={cn(
          "p-4 rounded-2xl text-xs font-bold flex items-center gap-2",
          status.type === 'success' 
            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
            : "bg-rose-500/10 text-rose-400 border border-rose-500/30"
        )}>
          {status.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{status.message}</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: School Identity */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
          <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-slate-800 pb-3">
            <Building2 className="w-4 h-4 text-sky-400" />
            <span>الهوية المدرسية والبيانات العامة</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">اسم المدرسة الرسمي *</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">الاسم بالإنجليزية</label>
              <input
                type="text"
                value={nameEn}
                onChange={e => setNameEn(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500 dir-ltr text-right"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">معرف الرابط العام (Slug) *</label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-mono dir-ltr">lms-yemen.com/s/</span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  className="flex-1 px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sky-400 text-xs font-mono font-bold focus:outline-none focus:border-sky-500 dir-ltr"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">رابط الشعار المكتبي أو الصورة</label>
              <input
                type="text"
                value={logoUrl}
                onChange={e => setLogoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">المحافظة</label>
              <select
                value={governorate}
                onChange={e => setGovernorate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
              >
                <option value="صنعاء">صنعاء (العاصمة)</option>
                <option value="عدن">عدن</option>
                <option value="تعز">تعز</option>
                <option value="حضرموت">حضرموت</option>
                <option value="إب">إب</option>
                <option value="الحديدة">الحديدة</option>
                <option value="ذمار">ذمار</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">المدينة أو الحي والشارع</label>
              <input
                type="text"
                value={city}
                onChange={e => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">النبذة والرسالة التعليمية (للصفحة الترويجية العامة)</label>
            <textarea
              rows={2}
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Section 2: Manager & Verified Channels */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
          <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-slate-800 pb-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>بيانات المدير وقنوات الاتصال الموثقة</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">اسم مدير المدرسة المسؤول *</label>
              <input
                type="text"
                required
                value={managerName}
                onChange={e => setManagerName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">المسمى الإداري</label>
              <input
                type="text"
                value={managerTitle}
                onChange={e => setManagerTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-300">البريد الإلكتروني المعتمد للمدير *</label>
                {emailValidation.isValid && (
                  <span className="text-[10px] font-black text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> موثق
                  </span>
                )}
              </div>
              <input
                type="email"
                required
                value={managerEmail}
                onChange={e => setManagerEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500 dir-ltr text-right"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-300">رقم الواتساب المعتمد *</label>
                {whatsappValidation.isValid && (
                  <span className="text-[10px] font-black text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> نظامي (+967)
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={managerWhatsapp}
                  onChange={e => setManagerWhatsapp(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-mono font-bold focus:outline-none focus:border-sky-500 dir-ltr text-right"
                />
                <a
                  href={schoolAdminService.getWhatsAppChatUrl(whatsappValidation.normalized || managerWhatsapp, 'اختبار اتصال واتساب إدارة المدرسة')}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>اختبار</span>
                </a>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">رقم الترخيص الوزاري / السجل</label>
              <input
                type="text"
                value={licenseNumber}
                onChange={e => setLicenseNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-mono font-bold focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-8 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-2xl text-xs font-black shadow-lg shadow-sky-600/25 flex items-center gap-2 transition-all"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>حفظ وتحديث إعدادات المدرسة</span>
          </button>
        </div>
      </form>

      <div className="dark pt-2">
        <PlatformInfoStrip className="bg-slate-900/80 border-slate-800" />
      </div>
    </div>
  );
};
