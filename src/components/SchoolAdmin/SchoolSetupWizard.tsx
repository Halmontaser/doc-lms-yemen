import React, { useState } from 'react';
import { 
  Building2, 
  ShieldCheck, 
  Users, 
  GraduationCap, 
  Printer, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  ArrowLeft, 
  Sparkles, 
  Phone, 
  Mail, 
  ExternalLink, 
  Upload, 
  Save, 
  UserPlus, 
  BookOpen, 
  QrCode, 
  FileText,
  BadgeCheck,
  MapPin,
  Clock,
  Sparkle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { schoolAdminService, SchoolProfile } from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';
import { WhatsAppIcon } from '../ui';

interface SchoolSetupWizardProps {
  tenantId: string;
  initialProfile: SchoolProfile;
  onComplete: () => void;
}

export const SchoolSetupWizard: React.FC<SchoolSetupWizardProps> = ({
  tenantId,
  initialProfile,
  onComplete
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [saving, setSaving] = useState(false);

  // Step 1: Identity & Branding
  const [name, setName] = useState(initialProfile.name || '');
  const [nameEn, setNameEn] = useState(initialProfile.name_en || '');
  const [slug, setSlug] = useState(initialProfile.slug || '');
  const [logoUrl, setLogoUrl] = useState(initialProfile.logo_url || '');
  const [governorate, setGovernorate] = useState(initialProfile.governorate || 'صنعاء');
  const [city, setCity] = useState(initialProfile.city || 'الأمانة');
  const [address, setAddress] = useState(initialProfile.address || '');
  const [description, setDescription] = useState(initialProfile.description || '');
  const [mission, setMission] = useState(initialProfile.mission || '');

  // Step 2: Manager & Validated Channels
  const [managerName, setManagerName] = useState(initialProfile.manager_name || '');
  const [managerTitle, setManagerTitle] = useState(initialProfile.manager_title || 'المدير العام');
  const [managerEmail, setManagerEmail] = useState(initialProfile.manager_email || '');
  const [managerWhatsapp, setManagerWhatsapp] = useState(initialProfile.manager_whatsapp || '');
  const [licenseNumber, setLicenseNumber] = useState(initialProfile.license_number || '');

  // Step 3: Fast Teacher Onboarding
  const [teachers, setTeachers] = useState<any[]>([
    { full_name: 'أ. طه الحكيمي', specialization: 'رياضيات', whatsapp: '771122334', courses: ['math10p1', 'math12p1'] },
    { full_name: 'أ. سامي الشرجبي', specialization: 'فيزياء', whatsapp: '773344556', courses: ['phy10p1', 'phy12p1'] }
  ]);
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherSpec, setNewTeacherSpec] = useState('');
  const [newTeacherPhone, setNewTeacherPhone] = useState('');

  // Step 4: Fast Student & Parent Admissions
  const [students, setStudents] = useState<any[]>([
    { full_name: 'أحمد علي السعدي', grade: '10', student_code: 'STU-10-101', parent_phone: '771234567', user_note: 'طالب متفوق' }
  ]);
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentGrade, setNewStudentGrade] = useState('10');
  const [newParentPhone, setNewParentPhone] = useState('');
  const [newUserNote, setNewUserNote] = useState('');

  // Validations
  const emailValidation = schoolAdminService.validateEmail(managerEmail);
  const whatsappValidation = schoolAdminService.validateWhatsApp(managerWhatsapp);

  const steps = [
    { num: 1, title: 'هوية المدرسة', desc: 'الاسم والشعار والبيانات', icon: Building2 },
    { num: 2, title: 'المدير والتحقق', desc: 'البريد والواتساب المعتمد', icon: ShieldCheck },
    { num: 3, title: 'الكادر والمقررات', desc: 'إضافة المعلمين وتعيين المواد', icon: Users },
    { num: 4, title: 'الطلاب وأولياء الأمور', desc: 'قيد الصفوف وهواتف الآباء', icon: GraduationCap },
    { num: 5, title: 'الاعتماد والطباعة', desc: 'المستند الرسمي والتدشين', icon: Printer }
  ];

  const handleSaveAndNext = async () => {
    setSaving(true);
    try {
      await schoolAdminService.updateSchoolProfile(tenantId, {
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
        mission,
        accreditation_status: 'certified'
      });
      if (currentStep < 5) {
        setCurrentStep(prev => prev + 1);
      } else {
        onComplete();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddTeacher = () => {
    if (!newTeacherName.trim()) return;
    setTeachers([
      ...teachers,
      {
        full_name: newTeacherName,
        specialization: newTeacherSpec || 'مادة تخصصية',
        whatsapp: newTeacherPhone,
        courses: ['math10p1']
      }
    ]);
    setNewTeacherName('');
    setNewTeacherSpec('');
    setNewTeacherPhone('');
  };

  const handleAddStudent = () => {
    if (!newStudentName.trim()) return;
    const creds = schoolAdminService.generateStudentCredentials(newStudentName, newStudentGrade);
    setStudents([
      ...students,
      {
        full_name: newStudentName,
        grade: newStudentGrade,
        student_code: creds.studentCode,
        parent_phone: newParentPhone,
        user_note: newUserNote || 'قيد نظامي جديد'
      }
    ]);
    setNewStudentName('');
    setNewParentPhone('');
    setNewUserNote('');
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 md:p-8 space-y-8 text-right font-sans" dir="rtl">
      {/* Stepper Progress Bar */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-black mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>معالج تهيئة وتدشين المدرسة الذكية 🏛️</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              خطوات تدشين الفرع المدرسي والاعتماد المؤسسي
            </h2>
          </div>
          <div className="text-xs text-slate-400 font-bold">
            الخطوة {currentStep} من 5: <span className="text-sky-400 font-black">{steps[currentStep - 1].title}</span>
          </div>
        </div>

        {/* Stepper Dots */}
        <div className="grid grid-cols-5 gap-2 sm:gap-3">
          {steps.map(s => {
            const Icon = s.icon;
            const isDone = s.num < currentStep;
            const isCurrent = s.num === currentStep;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setCurrentStep(s.num)}
                className={cn(
                  "p-2.5 sm:p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5",
                  isCurrent 
                    ? "bg-sky-500/20 border-sky-500 text-sky-300 ring-2 ring-sky-500/30 shadow-lg shadow-sky-500/10" 
                    : isDone
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : "bg-slate-800/40 border-slate-800 text-slate-500 hover:bg-slate-800/80"
                )}
              >
                <div className={cn(
                  "w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-xs font-black",
                  isCurrent ? "bg-sky-500 text-slate-950 font-black" : isDone ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-800 text-slate-400"
                )}>
                  {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                </div>
                <span className="text-[11px] sm:text-xs font-black truncate max-w-full hidden sm:inline">{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div className="min-h-[360px]">
        {/* STEP 1: School Identity & Logo */}
        {currentStep === 1 && (
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="bg-slate-800/40 border border-slate-700/50 p-6 rounded-2xl space-y-4">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-sky-400" />
                <span>الهوية المدرسية والعلامة المؤسسية</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                ستظهر هذه البيانات في الواجهة العامة للمدرسة، والشهادات المعتمدة، وبطاقات تسجيل دخول الطلاب.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم المدرسة الرسمي (بالعربية) *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="مثال: مدرسة الرواد النموذجية الأهلية"
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm font-bold focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الاسم بالإنجليزية (اختياري)</label>
                  <input
                    type="text"
                    value={nameEn}
                    onChange={e => setNameEn(e.target.value)}
                    placeholder="e.g. Al-Rowad Model Private School"
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm font-bold focus:border-sky-500 focus:outline-none dir-ltr text-right"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رابط الصفحة العامة للمدرسة (Slug) *</label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500 font-mono dir-ltr">lms-yemen.com/s/</span>
                    <input
                      type="text"
                      value={slug}
                      onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                      placeholder="al-rowad"
                      className="flex-1 px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sky-400 text-sm font-mono font-bold focus:border-sky-500 focus:outline-none dir-ltr"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رابط أو صورة شعار المدرسة (اختياري)</label>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                      {logoUrl ? (
                        <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" />
                      ) : (
                        <Building2 className="w-5 h-5 text-slate-500" />
                      )}
                    </div>
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={e => setLogoUrl(e.target.value)}
                      placeholder="رابط الشعار أو رمز الشعار"
                      className="flex-1 px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs font-bold focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المحافظة</label>
                  <select
                    value={governorate}
                    onChange={e => setGovernorate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm font-bold focus:border-sky-500 focus:outline-none"
                  >
                    <option value="صنعاء">صنعاء (العاصمة)</option>
                    <option value="عدن">عدن</option>
                    <option value="تعز">تعز</option>
                    <option value="حضرموت">حضرموت (المكلا / سيئون)</option>
                    <option value="إب">إب</option>
                    <option value="الحديدة">الحديدة</option>
                    <option value="ذمار">ذمار</option>
                    <option value="لحج">لحج</option>
                    <option value="مأرب">مأرب</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المدينة أو المديرية / الحي</label>
                  <input
                    type="text"
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    placeholder="مثال: الأمانة - حدة"
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm font-bold focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">رسالة ونبذة المدرسة (للصفحة الترويجية العامة)</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="اكتب نبذة تعريفية تعكس تميز كادركم التعليمي، برامجكم الإثرائية، ومعاملكم الذكية..."
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs font-medium focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 2: Manager & Verified Channels */}
        {currentStep === 2 && (
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="bg-slate-800/40 border border-slate-700/50 p-6 rounded-2xl space-y-4">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span>بيانات المدير وقنوات الاتصال الموثقة للفرع</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                تعتمد المنصة التحقق الصارم من البريد ورقم الواتساب لمنع انتحال الشخصيات وضمان سلامة التواصل مع الإدارة.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم مدير المدرسة / الوكيل *</label>
                  <input
                    type="text"
                    value={managerName}
                    onChange={e => setManagerName(e.target.value)}
                    placeholder="أ.د. عبد الرحمن الحميري"
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm font-bold focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المسمى الوظيفي</label>
                  <input
                    type="text"
                    value={managerTitle}
                    onChange={e => setManagerTitle(e.target.value)}
                    placeholder="المدير العام / وكيل الشؤون التعليمية"
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm font-bold focus:border-sky-500 focus:outline-none"
                  />
                </div>

                {/* Validated Email Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-300">البريد الإلكتروني المعتمد للمدير *</label>
                    {emailValidation.isValid && (
                      <span className="text-[10px] font-black text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> بريد صالح وموثق
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="email"
                      value={managerEmail}
                      onChange={e => setManagerEmail(e.target.value)}
                      placeholder="principal@rowad-school.ye"
                      className={cn(
                        "w-full px-3.5 py-2.5 bg-slate-900 border rounded-xl text-white text-sm font-bold focus:outline-none dir-ltr text-right",
                        emailValidation.isValid 
                          ? "border-emerald-500/50 focus:border-emerald-500" 
                          : managerEmail 
                            ? "border-rose-500/50 focus:border-rose-500" 
                            : "border-slate-700 focus:border-sky-500"
                      )}
                    />
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  </div>
                  {!emailValidation.isValid && managerEmail && (
                    <p className="text-[11px] text-rose-400 mt-1 font-bold flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {emailValidation.message}
                    </p>
                  )}
                </div>

                {/* Valid WhatsApp Field with Test Button */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-300">رقم الواتساب الإداري المعتمد *</label>
                    {whatsappValidation.isValid && (
                      <span className="text-[10px] font-black text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> رقم واتساب يمني نظامي
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={managerWhatsapp}
                        onChange={e => setManagerWhatsapp(e.target.value)}
                        placeholder="771234567 أو 967771234567+"
                        className={cn(
                          "w-full px-3.5 py-2.5 bg-slate-900 border rounded-xl text-white text-sm font-mono font-bold focus:outline-none dir-ltr text-right",
                          whatsappValidation.isValid 
                            ? "border-emerald-500/50 focus:border-emerald-500" 
                            : managerWhatsapp 
                              ? "border-rose-500/50 focus:border-rose-500" 
                              : "border-slate-700 focus:border-sky-500"
                        )}
                      />
                      <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    </div>

                    <a
                      href={schoolAdminService.getWhatsAppChatUrl(
                        whatsappValidation.normalized || managerWhatsapp, 
                        `مرحباً، رسالة اختبار وتأكيد رقم الواتساب لإدارة مدرسة ${name || 'المدرسة'}`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20 shrink-0"
                      title="فتح محادثة واتساب تجريبية للتأكد من الرقم"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>اختبار واتساب</span>
                    </a>
                  </div>
                  {!whatsappValidation.isValid && managerWhatsapp && (
                    <p className="text-[11px] text-rose-400 mt-1 font-bold flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {whatsappValidation.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رقم الترخيص الوزاري / السجل المدرسي</label>
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={e => setLicenseNumber(e.target.value)}
                    placeholder="MOE-YE-2024-8841"
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm font-mono font-bold focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 3: Teachers & Course Assignment */}
        {currentStep === 3 && (
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="bg-slate-800/40 border border-slate-700/50 p-6 rounded-2xl space-y-4">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-400" />
                <span>الكادر التعليمي وتعيين المقررات التخصصية</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                عيّن المعلمين التابعين لمدرستك وحدد المواد والمراحل التي يدرّسونها لتظهر في جداول الطلاب والحصص الافتراضية.
              </p>

              {/* Quick Add Bar */}
              <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-700/70 grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={newTeacherName}
                  onChange={e => setNewTeacherName(e.target.value)}
                  placeholder="اسم المعلم الرباعي..."
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-none"
                />
                <input
                  type="text"
                  value={newTeacherSpec}
                  onChange={e => setNewTeacherSpec(e.target.value)}
                  placeholder="التخصص (مثال: رياضيات، فيزياء)"
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-none"
                />
                <input
                  type="text"
                  value={newTeacherPhone}
                  onChange={e => setNewTeacherPhone(e.target.value)}
                  placeholder="رقم الواتساب..."
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-mono font-bold text-white focus:outline-none dir-ltr text-right"
                />
                <button
                  type="button"
                  onClick={handleAddTeacher}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>إضافة معلم</span>
                </button>
              </div>

              {/* Teachers List */}
              <div className="space-y-2 pt-2">
                {teachers.map((t, idx) => (
                  <div key={idx} className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 font-black flex items-center justify-center text-xs">
                        {t.full_name[0] || 'T'}
                      </div>
                      <div>
                        <div className="text-sm font-black text-white">{t.full_name}</div>
                        <div className="text-[11px] text-slate-400 font-bold">{t.specialization} • واتساب: {t.whatsapp}</div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-black">
                      معتمد بالمدرسة
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 4: Students & Parent Phone IDs */}
        {currentStep === 4 && (
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="bg-slate-800/40 border border-slate-700/50 p-6 rounded-2xl space-y-4">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-amber-400" />
                <span>قيد الطلاب والصفوف وأرقام هواتف أولياء الأمور (Phone as ID)</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                يستخدم ولي الأمر <strong className="text-amber-400">رقم هاتفه كمعرف أساسي لحسابه</strong> لمتابعة نتائج وحصص ابنه. كما يُنشأ للطالب معرف فريد وحساب للدخول تلقائياً.
              </p>

              {/* Quick Student Add Bar */}
              <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-700/70 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={newStudentName}
                    onChange={e => setNewStudentName(e.target.value)}
                    placeholder="اسم الطالب الثلاثي أو الرباعي..."
                    className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-none"
                  />
                  <select
                    value={newStudentGrade}
                    onChange={e => setNewStudentGrade(e.target.value)}
                    className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-none"
                  >
                    <option value="7">الصف السابع الأساسي</option>
                    <option value="8">الصف الثامن الأساسي</option>
                    <option value="9">الصف التاسع الأساسي</option>
                    <option value="10">الصف الأول الثانوي</option>
                    <option value="11">الصف الثاني الثانوي</option>
                    <option value="12">الصف الثالث الثانوي</option>
                  </select>
                  <input
                    type="text"
                    value={newParentPhone}
                    onChange={e => setNewParentPhone(e.target.value)}
                    placeholder="هاتف ولي الأمر (معرف الدخول)..."
                    className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-mono font-bold text-white focus:outline-none dir-ltr text-right"
                  />
                  <button
                    type="button"
                    onClick={handleAddStudent}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-sm"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>قيد الطالب</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={newUserNote}
                  onChange={e => setNewUserNote(e.target.value)}
                  placeholder="ملاحظة القيد / السجل الأكاديمي (مثال: منقول من مدرسة أخرى، متفوق، ملاحظات صحية)..."
                  className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-xs font-medium text-slate-300 focus:outline-none"
                />
              </div>

              {/* Students List */}
              <div className="space-y-2 pt-2">
                {students.map((s, idx) => (
                  <div key={idx} className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-black text-white flex items-center gap-2">
                        <span>{s.full_name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-400 text-[10px] font-mono font-bold">
                          {s.student_code}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-bold mt-0.5">
                        الصف: {s.grade} • معرف ولي الأمر: <span className="text-amber-400 font-mono">{s.parent_phone}</span> • ملاحظة: {s.user_note}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-black">
                      مسجل ومربوط
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 5: Printable PDF & Public Showcase Activation */}
        {currentStep === 5 && (
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="bg-slate-800/40 border border-slate-700/50 p-6 rounded-2xl space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    <Printer className="w-5 h-5 text-sky-400" />
                    <span>المستند الرسمي للاعتماد والبطاقات القابلة للطباعة (A4)</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    يمكنك طباعة هذا المستند المعتمد والاحتفاظ به أو توزيعه، كما تم تجهيز الصفحة العامة لمدرستك.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-lg shadow-sky-600/25"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة المستند (A4 PDF)</span>
                </button>
              </div>

              {/* Printable Official School Sheet Preview */}
              <div className="p-8 bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 space-y-6 text-right print:p-0 print:border-none print:shadow-none" id="school-official-sheet">
                {/* Header */}
                <div className="flex items-center justify-between pb-6 border-b-2 border-slate-900">
                  <div className="text-right">
                    <div className="text-xs font-black text-slate-700">الجمهورية اليمنية</div>
                    <div className="text-xs font-black text-slate-700">وزارة التربية والتعليم</div>
                    <div className="text-[11px] text-slate-500">إدارة التعليم الرقمي والذكي</div>
                  </div>
                  <div className="text-center">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center font-black text-sky-700 text-lg">
                      {logoUrl ? <img src={logoUrl} alt="Logo" className="w-full h-full object-cover rounded-2xl" /> : 'LMS'}
                    </div>
                    <div className="text-[10px] font-black text-sky-700 mt-1 uppercase tracking-widest">SMART ACCREDITED</div>
                  </div>
                  <div className="text-left font-mono text-xs">
                    <div>رقم الترخيص: {licenseNumber || 'MOE-YE-2024'}</div>
                    <div>التاريخ: {new Date().toLocaleDateString('ar-YE')}</div>
                    <div>الحالة: <span className="text-emerald-700 font-black">معتمد رسمياً</span></div>
                  </div>
                </div>

                {/* Title */}
                <div className="text-center space-y-1">
                  <h1 className="text-xl font-black text-slate-950">{name || 'مدرسة الرواد النموذجية الأهلية'}</h1>
                  <p className="text-xs font-bold text-slate-600">شهادة اعتماد وتدشين الفرع المدرسي في المنصة الوطنية للتعليم التفاعلي الذكي</p>
                </div>

                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <div><strong>المدير المسؤول:</strong> {managerName || 'أ.د. عبد الرحمن الحميري'}</div>
                  <div><strong>المسمى الوظيفي:</strong> {managerTitle || 'المدير العام'}</div>
                  <div><strong>البريد المعتمد:</strong> <span className="font-mono">{managerEmail || 'principal@rowad.ye'}</span></div>
                  <div><strong>الواتساب الإداري:</strong> <span className="font-mono">{whatsappValidation.normalized || managerWhatsapp || '+967771234567'}</span></div>
                  <div><strong>الموقع الجغرافي:</strong> {governorate} - {city} {address ? `(${address})` : ''}</div>
                  <div><strong>الرابط العام للمدرسة:</strong> <span className="font-mono text-sky-700">lms-yemen.com/s/{slug || 'al-rowad'}</span></div>
                </div>

                {/* Statistics Summary */}
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 bg-slate-100 rounded-xl border border-slate-200">
                    <div className="text-lg font-black text-slate-900">{teachers.length}</div>
                    <div className="text-[11px] font-bold text-slate-600">معلمين معتمدين</div>
                  </div>
                  <div className="p-3 bg-slate-100 rounded-xl border border-slate-200">
                    <div className="text-lg font-black text-slate-900">{students.length}</div>
                    <div className="text-[11px] font-bold text-slate-600">طلاب مقيدين</div>
                  </div>
                  <div className="p-3 bg-slate-100 rounded-xl border border-slate-200">
                    <div className="text-lg font-black text-emerald-700">مفعلة 100%</div>
                    <div className="text-[11px] font-bold text-slate-600">حالة الواجهة العامة</div>
                  </div>
                </div>

                {/* Signature Block */}
                <div className="pt-8 flex items-center justify-between border-t border-slate-200 text-xs">
                  <div className="text-center">
                    <div className="font-bold">توقيع إدارة المدرسة</div>
                    <div className="h-10"></div>
                    <div className="text-[10px] text-slate-400">............................</div>
                  </div>
                  <div className="text-center">
                    <div className="font-bold">ختم الاعتماد المؤسسي</div>
                    <div className="w-16 h-16 rounded-full border-2 border-dashed border-sky-400 mx-auto mt-1 flex items-center justify-center text-[9px] font-black text-sky-600">
                      ختم المدرسة
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="font-bold">اعتماد المنصة الوطنية LMS</div>
                    <div className="h-10"></div>
                    <div className="text-[10px] text-slate-400">............................</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between pt-6 border-t border-slate-800">
        {currentStep > 1 ? (
          <button
            type="button"
            onClick={() => setCurrentStep(prev => prev - 1)}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all"
          >
            <ArrowRight className="w-4 h-4" />
            <span>الخطوة السابقة</span>
          </button>
        ) : <div />}

        <button
          type="button"
          disabled={saving || (currentStep === 2 && (!emailValidation.isValid || !whatsappValidation.isValid))}
          onClick={handleSaveAndNext}
          className="px-7 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-lg shadow-sky-600/25 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span>{currentStep === 5 ? 'إكمال التدشين والذهاب للوحة التحكم' : 'حفظ ومتابعة'}</span>
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
