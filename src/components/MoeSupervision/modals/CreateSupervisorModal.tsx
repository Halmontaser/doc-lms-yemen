import React, { useState } from 'react';
import { 
  ShieldCheck, 
  UserPlus, 
  X, 
  Sparkles, 
  Check, 
  Copy, 
  Lock, 
  Mail, 
  Phone, 
  Building2, 
  GraduationCap, 
  Award,
  AlertCircle
} from 'lucide-react';
import { Button } from '../../ui';
import { 
  SpecializationCode, 
  EducationalStage, 
  SupervisorUser, 
  CreateSupervisorDto 
} from '../../../types/moeSupervision';
import { moeSupervisionService } from '../../../services/moeSupervisionService';
import { copyTextToClipboard } from '../../../lib/clipboard';

export interface CreateSupervisorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (supervisor: SupervisorUser) => void;
}

export const CreateSupervisorModal: React.FC<CreateSupervisorModalProps> = ({
  isOpen,
  onClose,
  onCreated
}) => {
  const [fullName, setFullName] = useState('');
  const [specialization, setSpecialization] = useState<SpecializationCode>('phy');
  const [stage, setStage] = useState<EducationalStage>('secondary');
  const [governorate, setGovernorate] = useState('أمانة العاصمة / صنعاء');
  const [directorate, setDirectorate] = useState('');
  const [phone, setPhone] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [customPassword, setCustomPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Permissions
  const [canVerifyTeachers, setCanVerifyTeachers] = useState(true);
  const [canCertifyResources, setCanCertifyResources] = useState(true);
  const [canAccreditSchools, setCanAccreditSchools] = useState(false);
  const [canApproveAmendments, setCanApproveAmendments] = useState(true);

  // Generated Credentials Card state
  const [createdSupervisor, setCreatedSupervisor] = useState<SupervisorUser | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopyCredentials = () => {
    if (!createdSupervisor) return;
    const text = `🇾🇪 بطاقة اعتماد موجه وزارة التربية والتعليم - المنصة الوطنية
━━━━━━━━━━━━━━━━━━━━
الاسم: ${createdSupervisor.full_name}
الرقم الوظيفي: ${createdSupervisor.employee_id}
التخصص المعتمد: ${createdSupervisor.specialization_code.toUpperCase()}
المرحلة التعليمية: ${createdSupervisor.assigned_stage === 'secondary' ? 'المرحلة الثانوية (10 - 12)' : createdSupervisor.assigned_stage === 'middle' ? 'المرحلة الإعدادية (7 - 9)' : createdSupervisor.assigned_stage === 'primary' ? 'المرحلة الابتدائية (1 - 6)' : 'جميع المراحل (1 - 12)'}
المحافظة: ${createdSupervisor.governorate}
━━━━━━━━━━━━━━━━━━━━
معرف الدخول: ${createdSupervisor.email}
كلمة المرور المؤقتة: ${createdSupervisor.temporary_password}
رابط البوابة الوزارية: ${typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com'}/moe-inspection
━━━━━━━━━━━━━━━━━━━━
⚠️ الحساب صادر حصرياً من المشرف العام ومقيد بنطاق تخصص الموجه.`;

    copyTextToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('يرجى إدخال اسم الموجه الرباعي.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const dto: CreateSupervisorDto = {
        full_name: fullName.trim(),
        specialization_code: specialization,
        assigned_stage: stage,
        governorate,
        directorate: directorate.trim() || undefined,
        phone: phone.trim() || undefined,
        email: customEmail.trim() || undefined,
        password: customPassword.trim() || undefined,
        permissions: {
          can_verify_teachers: canVerifyTeachers,
          can_certify_resources: canCertifyResources,
          can_accredit_schools: canAccreditSchools,
          can_approve_amendments: canApproveAmendments
        }
      };

      const result = await moeSupervisionService.createSupervisor(dto);
      setCreatedSupervisor(result);
      onCreated(result);
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء توليد حساب الموجه.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setCreatedSupervisor(null);
    setFullName('');
    setCustomEmail('');
    setCustomPassword('');
    setDirectorate('');
    setPhone('');
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md" dir="rtl">
      <div className="relative w-full max-w-xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {createdSupervisor ? 'بطاقة اعتماد وبيانات دخول الموجه الوزاري 🇾🇪' : 'توليد حساب موجه وزاري جديد (حصر المشرف العام)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {createdSupervisor ? 'تم إصدار الحساب رسمياً وتحديد نطاق الرقابة' : 'لا يمكن للموجهين التسجيل الذاتي - الإنشاء والتوليد حصري للإدارة العليا'}
              </p>
            </div>
          </div>
          <button
            onClick={handleResetAndClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        {createdSupervisor ? (
          /* SUCCESS VIEW: Generated Credentials Card */
          <div className="p-6 space-y-5 overflow-y-auto">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-slate-900/40 to-purple-500/10 border-2 border-emerald-500/30 space-y-4">
              <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🇾🇪</span>
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      وزارة التربية والتعليم - قطاع التوجيه والمناهج
                    </h4>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                      بطاقة الاعتماد الوزاري الرسمية
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-mono font-bold border border-emerald-500/40">
                  {createdSupervisor.employee_id}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">اسم الموجه:</span>
                  <strong className="text-slate-900 dark:text-white font-bold">{createdSupervisor.full_name}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">التخصص المعتمد:</span>
                  <span className="inline-block px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 font-bold">
                    {createdSupervisor.specialization_code.toUpperCase()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">المرحلة التعليمية المسندة:</span>
                  <span className="inline-block px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 font-bold">
                    {createdSupervisor.assigned_stage === 'secondary' ? 'الثانوية (10 - 12)' : createdSupervisor.assigned_stage === 'middle' ? 'الإعدادية (7 - 9)' : createdSupervisor.assigned_stage === 'primary' ? 'الابتدائية (1 - 6)' : 'جميع المراحل'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">المحافظة:</span>
                  <strong className="text-slate-900 dark:text-white">{createdSupervisor.governorate}</strong>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-700/50 space-y-2">
                <div className="flex items-center justify-between bg-slate-950/80 p-3 rounded-xl border border-white/10 font-mono text-xs">
                  <span className="text-slate-400">معرف الدخول:</span>
                  <span className="text-emerald-400 font-bold">{createdSupervisor.email}</span>
                </div>
                <div className="flex items-center justify-between bg-slate-950/80 p-3 rounded-xl border border-white/10 font-mono text-xs">
                  <span className="text-slate-400">كلمة المرور المؤقتة:</span>
                  <span className="text-amber-400 font-bold">{createdSupervisor.temporary_password}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <Button
                type="button"
                variant="primary"
                onClick={handleCopyCredentials}
                className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black py-3 rounded-2xl flex items-center justify-center gap-2"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'تم نسخ البطاقة بنجاح!' : 'نسخ بيانات الدخول والاعتماد كاملة'}</span>
              </Button>
              <Button
                type="button"
                variant="subtle"
                onClick={handleResetAndClose}
                className="w-full sm:w-auto py-3 px-5 rounded-2xl"
              >
                إغلاق
              </Button>
            </div>
          </div>
        ) : (
          /* FORM VIEW: Generate Supervisor */
          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
            {error && (
              <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                اسم الموجه الرباعي <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: أ. د. عبد الرقيب محمد الشامي"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  التخصص الأكاديمي <span className="text-red-500">*</span>
                </label>
                <select
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value as SpecializationCode)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white"
                >
                  <option value="phy">الفيزياء 🔬</option>
                  <option value="chem">الكيمياء ⚗️</option>
                  <option value="bio">الأحياء والجيولوجيا 🧬</option>
                  <option value="math">الرياضيات 📐</option>
                  <option value="qrn">القرآن الكريم والإسلامية 📖</option>
                  <option value="ar">اللغة العربية ✒️</option>
                  <option value="eng">اللغة الإنجليزية 🌍</option>
                  <option value="sci">العلوم العامة 🧪</option>
                  <option value="soc">الدراسات الاجتماعية 🗺️</option>
                  <option value="all">كافة التخصصات (موجه عام)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  المرحلة الدراسية المسندة <span className="text-red-500">*</span>
                </label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as EducationalStage)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white"
                >
                  <option value="secondary">المرحلة الثانوية (الصفوف 10 - 12)</option>
                  <option value="middle">المرحلة الإعدادية / الأساسية (الصفوف 7 - 9)</option>
                  <option value="primary">المرحلة الابتدائية (الصفوف 1 - 6)</option>
                  <option value="all">جميع المراحل الدراسية (الصفوف 1 - 12)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  المحافظة
                </label>
                <select
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white"
                >
                  <option value="أمانة العاصمة / صنعاء">أمانة العاصمة / صنعاء</option>
                  <option value="محافظة صنعاء">محافظة صنعاء</option>
                  <option value="عدن">عدن</option>
                  <option value="تعز">تعز</option>
                  <option value="إب">إب</option>
                  <option value="الحديدة">الحديدة</option>
                  <option value="حضرموت">حضرموت</option>
                  <option value="ذمار">ذمار</option>
                  <option value="عمران">عمران</option>
                  <option value="صعدة">صعدة</option>
                  <option value="حجة">حجة</option>
                  <option value="لحج">لحج</option>
                  <option value="أبين">أبين</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  المديرية (اختياري)
                </label>
                <input
                  type="text"
                  value={directorate}
                  onChange={(e) => setDirectorate(e.target.value)}
                  placeholder="مثال: التحرير أو معين"
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  رقم الهاتف / الواتساب
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="77XXXXXXX"
                  dir="ltr"
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white text-right"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  كلمة مرور مخصصة (اتركها للتوليد التلقائي)
                </label>
                <input
                  type="text"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="تلقائي: Moe@2026#SPEC"
                  dir="ltr"
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white text-right"
                />
              </div>
            </div>

            {/* Permissions Checkboxes */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-black text-slate-800 dark:text-slate-200 block mb-1">
                صلاحيات الاعتماد الرقابي الممنوحة:
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={canVerifyTeachers}
                    onChange={(e) => setCanVerifyTeachers(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>اعتماد المعلمين والشارات</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={canCertifyResources}
                    onChange={(e) => setCanCertifyResources(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>نشر الموارد الوزارية المعتمدة</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={canApproveAmendments}
                    onChange={(e) => setCanApproveAmendments(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>المصادقة على تعديلات المناهج</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={canAccreditSchools}
                    onChange={(e) => setCanAccreditSchools(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>اعتماد تراخيص المدارس</span>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <Button
                type="button"
                variant="subtle"
                onClick={handleResetAndClose}
                disabled={submitting}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black"
                disabled={submitting}
              >
                <UserPlus className="w-4 h-4 mr-1.5" />
                <span>{submitting ? 'جارٍ التوليد...' : 'توليد الحساب وإصدار البطاقة'}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
