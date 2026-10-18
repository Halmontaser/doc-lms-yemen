import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Send, 
  School, 
  MapPin, 
  FileText, 
  AlertCircle, 
  CheckCircle2, 
  Sparkles 
} from 'lucide-react';
import { Modal, Button } from '../ui';
import { TeacherProfile, teacherService } from '../../services/teacherService';

export interface TeacherVerificationApplyModalProps {
  teacher: TeacherProfile;
  isOpen: boolean;
  onClose: () => void;
  onApplied?: (updated: TeacherProfile) => void;
}

export const TeacherVerificationApplyModal: React.FC<TeacherVerificationApplyModalProps> = ({
  teacher,
  isOpen,
  onClose,
  onApplied
}) => {
  const [fullName, setFullName] = useState(teacher.full_name || '');
  const [nationalIdOrLicense, setNationalIdOrLicense] = useState('');
  const [schoolName, setSchoolName] = useState(teacher.school_name || '');
  const [governorate, setGovernorate] = useState(teacher.governorate || 'صنعاء');
  const [specialization, setSpecialization] = useState(teacher.specialization || 'الفيزياء');
  const [qualificationNote, setQualificationNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nationalIdOrLicense.trim() || !fullName.trim()) return;

    setSubmitting(true);
    try {
      await teacherService.requestVerification(teacher.id, {
        fullName: fullName.trim(),
        nationalIdOrLicense: nationalIdOrLicense.trim(),
        schoolName: schoolName.trim(),
        governorate: governorate.trim(),
        specialization: specialization.trim(),
        qualificationNote: qualificationNote.trim()
      });

      const updated: TeacherProfile = {
        ...teacher,
        full_name: fullName.trim(),
        school_name: schoolName.trim(),
        governorate: governorate.trim(),
        specialization: specialization.trim(),
        verification_status: 'pending'
      };

      setSuccess(true);
      if (onApplied) onApplied(updated);

      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 3000);
    } catch (err) {
      console.warn('Verification request error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="طلب توثيق واعتماد الحساب التربوي"
      maxWidth="md"
    >
      <div className="space-y-4 text-right" dir="rtl">
        {/* Banner */}
        <div className="bg-gradient-to-r from-sky-600/10 via-indigo-600/10 to-purple-600/10 border border-sky-500/20 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-500 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              شارة التوثيق والاعتماد الوزاري للمعلمين 🇾🇪
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
              تمنحك شارة التوثيق علامة الاعتماد الرسمية، وتزيد من ثقة الطلاب وأولياء الأمور في محتواك واختباراتك المؤتمتة.
            </p>
          </div>
        </div>

        {success ? (
          <div className="py-8 text-center space-y-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-6">
            <div className="w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto shadow-md">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="text-base font-black text-emerald-800 dark:text-emerald-300">
              تم استلام طلب التوثيق بنجاح!
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
              طلبك الآن قيد التدقيق لدى الإدارة التعليمية بوزارة التربية والتعليم. سيتم تفعيل الشارة فور مطابقة البيانات.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  الاسم الرباعي الرسمي (كما في البطاقة):
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="الاسم الرباعي المعتمد"
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  الرقم الوطني أو الرقم الوظيفي التربوي:
                </label>
                <input
                  type="text"
                  required
                  value={nationalIdOrLicense}
                  onChange={(e) => setNationalIdOrLicense(e.target.value)}
                  placeholder="مثال: 01010048291 أو الرقم التربوي"
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  المدرسة المعتمدة:
                </label>
                <input
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="اسم المدرسة الحالية"
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  المحافظة:
                </label>
                <select
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-sky-500"
                >
                  {['صنعاء', 'أمانة العاصمة', 'عدن', 'تعز', 'إب', 'الحديدة', 'ذمار', 'حضرموت', 'عمران', 'حجة', 'صعدة'].map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-bold text-slate-700 dark:text-slate-300 block">
                مادة التخصص والمرحلة:
              </label>
              <input
                type="text"
                required
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="مثال: الفيزياء - المرحلة الثانوية"
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-sky-500"
              />
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-bold text-slate-700 dark:text-slate-300 block">
                ملاحظات المؤهل أو سنوات الخبرة (اختياري):
              </label>
              <textarea
                rows={2}
                value={qualificationNote}
                onChange={(e) => setQualificationNote(e.target.value)}
                placeholder="مثال: بكالوريوس فيزياء تربية جامعة صنعاء 2016، خبرة 8 سنوات في بنوك الأسئلة الوزارية."
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-sky-500"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={onClose}
                disabled={submitting}
              >
                إلغاء
              </Button>
              <Button
                variant="primary"
                size="sm"
                type="submit"
                isLoading={submitting}
                leftIcon={<Send className="w-3.5 h-3.5" />}
                className="font-bold"
              >
                إرسال طلب التوثيق
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
