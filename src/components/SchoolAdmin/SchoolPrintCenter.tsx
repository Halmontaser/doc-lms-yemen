import React, { useState } from 'react';
import { 
  Printer, 
  FileText, 
  QrCode, 
  GraduationCap, 
  Building2, 
  Users, 
  CheckCircle2, 
  Download,
  Phone,
  Sparkles,
  Award
} from 'lucide-react';
import { SchoolProfile, SchoolStudent } from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';

interface SchoolPrintCenterProps {
  profile: SchoolProfile;
  students: SchoolStudent[];
}

export const SchoolPrintCenter: React.FC<SchoolPrintCenterProps> = ({ profile, students }) => {
  const [printMode, setPrintMode] = useState<'certificate' | 'badges' | 'poster' | 'excellence'>('certificate');
  const [selectedStudentForExcellence, setSelectedStudentForExcellence] = useState<string>(students[0]?.id || 'all');

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Header & Mode Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Printer className="w-6 h-6 text-sky-400" />
            <span>مركز الطباعة والوثائق المعتمدة والبطاقات 🖨️</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            طباعة الشهادة الرسمية لاعتماد المدرسة، وبطاقات تسجيل دخول الطلاب، وبوستر الترويج والتسجيل بنظام A4
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex p-1 bg-slate-900 border border-slate-800 rounded-2xl">
            <button
              onClick={() => setPrintMode('certificate')}
              className={cn(
                "px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5",
                printMode === 'certificate'
                  ? "bg-sky-600 text-white shadow-md shadow-sky-600/30"
                  : "text-slate-400 hover:text-white"
              )}
            >
              <Award className="w-4 h-4" />
              <span>شهادة الاعتماد</span>
            </button>
            <button
              onClick={() => setPrintMode('badges')}
              className={cn(
                "px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5",
                printMode === 'badges'
                  ? "bg-sky-600 text-white shadow-md shadow-sky-600/30"
                  : "text-slate-400 hover:text-white"
              )}
            >
              <Users className="w-4 h-4" />
              <span>بطاقات الطلاب (A4)</span>
            </button>
            <button
              onClick={() => setPrintMode('poster')}
              className={cn(
                "px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5",
                printMode === 'poster'
                  ? "bg-sky-600 text-white shadow-md shadow-sky-600/30"
                  : "text-slate-400 hover:text-white"
              )}
            >
              <Sparkles className="w-4 h-4" />
              <span>بوستر الترويج (A4)</span>
            </button>
            <button
              onClick={() => setPrintMode('excellence')}
              className={cn(
                "px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5",
                printMode === 'excellence'
                  ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30"
                  : "text-slate-400 hover:text-white"
              )}
            >
              <Award className="w-4 h-4 text-amber-400" />
              <span>شهادات التفوق (A4)</span>
            </button>
          </div>

          <button
            onClick={handlePrint}
            className="px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black rounded-2xl text-xs flex items-center gap-2 shadow-lg shadow-sky-500/20"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الآن (A4 PDF)</span>
          </button>
        </div>
      </div>

      {/* PRINT VIEW CONTAINER */}
      <div className="p-4 sm:p-8 bg-slate-900/40 border border-slate-800 rounded-3xl overflow-hidden print:p-0 print:border-none print:bg-white">
        {printMode === 'certificate' ? (
          /* Official Accreditation Certificate Sheet */
          <div className="max-w-3xl mx-auto bg-white text-slate-900 p-8 sm:p-12 rounded-3xl shadow-2xl border-4 border-slate-900 space-y-8 print:shadow-none print:border-2 print:p-8" id="print-certificate-area">
            {/* National & Ministry Header */}
            <div className="flex items-center justify-between pb-6 border-b-2 border-slate-900">
              <div className="text-right">
                <div className="text-sm font-black text-slate-900">الجمهورية اليمنية</div>
                <div className="text-xs font-bold text-slate-700">وزارة التربية والتعليم</div>
                <div className="text-[11px] text-slate-500">قطاع المناهج والتوجيه - التعليم الذكي</div>
              </div>

              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-sky-50 border-2 border-sky-400 p-1 flex items-center justify-center font-black text-sky-800 text-xl mx-auto shadow-sm">
                  {profile.logo_url ? (
                    <img src={profile.logo_url} alt="Logo" className="w-full h-full object-cover rounded-xl" />
                  ) : (
                    'LMS'
                  )}
                </div>
                <div className="text-[9px] font-black text-sky-800 mt-1 uppercase tracking-widest">
                  SMART SCHOOL
                </div>
              </div>

              <div className="text-left font-mono text-xs">
                <div>رقم القيد: <span className="font-bold">{profile.license_number || 'MOE-YE-2024'}</span></div>
                <div>تاريخ الاعتماد: <span className="font-bold">{new Date().toLocaleDateString('ar-YE')}</span></div>
                <div>الحالة: <span className="text-emerald-700 font-black">معتمد ومفعل</span></div>
              </div>
            </div>

            {/* Document Title */}
            <div className="text-center space-y-2 py-4">
              <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-black border border-sky-200 uppercase tracking-widest inline-block">
                وثيقة تدشين واعتماد مؤسسي
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-950">
                {profile.name || 'مدرسة الرواد النموذجية الأهلية'}
              </h1>
              <p className="text-xs font-bold text-slate-600 max-w-lg mx-auto leading-relaxed">
                تشهد المنصة الوطنية للتعليم التفاعلي الذكي (LMS Yemen) بأن هذه المدرسة معتمدة رسمياً ومربوطة بالمعامل الافتراضية والمنهج الوطني المحوسب.
              </p>
            </div>

            {/* Core School Attributes Grid */}
            <div className="grid grid-cols-2 gap-4 p-5 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
              <div><strong>المدير العام المسؤول:</strong> {profile.manager_name || 'أ.د. عبد الرحمن الحميري'}</div>
              <div><strong>المسمى الإداري:</strong> {profile.manager_title || 'المدير العام للمدارس'}</div>
              <div><strong>البريد الإلكتروني المعتمد:</strong> <span className="font-mono text-slate-700">{profile.manager_email || 'principal@rowad.ye'}</span></div>
              <div><strong>رقم الواتساب الإداري:</strong> <span className="font-mono text-slate-700">{profile.manager_whatsapp || '+967771234567'}</span></div>
              <div><strong>الموقع الجغرافي:</strong> {profile.governorate} - {profile.city} {profile.address ? `(${profile.address})` : ''}</div>
              <div><strong>رابط الصفحة العامة للمدرسة:</strong> <span className="font-mono text-sky-700 font-bold">lms-yemen.com/s/{profile.slug}</span></div>
            </div>

            {/* QR Code and Social Proof */}
            <div className="flex items-center justify-between p-4 bg-sky-50/60 rounded-2xl border border-sky-100">
              <div className="space-y-1">
                <div className="text-xs font-black text-sky-950">رمز الاستجابة السريع للتحقق (QR Code)</div>
                <div className="text-[11px] text-sky-800 max-w-sm">
                  امسح الرمز لزيارة الواجهة العامة للمدرسة، تصفح الكادر التعليمي، أو تقديم طلبات التسجيل الإلكترونية.
                </div>
              </div>
              <div className="w-20 h-20 bg-white p-2 rounded-xl border border-sky-200 flex items-center justify-center font-mono text-[9px] text-center shadow-xs">
                <QrCode className="w-14 h-14 text-sky-800" />
              </div>
            </div>

            {/* Stamp & Signature Section */}
            <div className="pt-8 flex items-center justify-between border-t-2 border-slate-900 text-xs">
              <div className="text-center w-1/3">
                <div className="font-black text-slate-800">توقيع إدارة المدرسة</div>
                <div className="h-12 flex items-center justify-center text-slate-400 italic">
                  {profile.manager_name}
                </div>
                <div className="text-[10px] text-slate-400">....................................</div>
              </div>

              <div className="text-center w-1/3">
                <div className="font-black text-slate-800">ختم الاعتماد الرسمي</div>
                <div className="w-16 h-16 rounded-full border-2 border-dashed border-sky-500 mx-auto my-1 flex items-center justify-center text-[9px] font-black text-sky-700 shadow-inner">
                  ختم المدرسة
                </div>
              </div>

              <div className="text-center w-1/3">
                <div className="font-black text-slate-800">اعتماد المنصة الوطنية LMS</div>
                <div className="h-12 flex items-center justify-center text-emerald-700 font-black text-xs">
                  ✓ تم التحقق والتدشين
                </div>
                <div className="text-[10px] text-slate-400">....................................</div>
              </div>
            </div>
          </div>
        ) : printMode === 'badges' ? (
          /* Printable Student & Parent Cards Grid (6 per page) */
          <div className="space-y-6" id="print-badges-area">
            <div className="text-center print:hidden pb-2">
              <h3 className="text-sm font-bold text-slate-300">
                معاينة بطاقات تسجيل دخول الطلاب وأولياء الأمور (مقطعة A4)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:grid-cols-2 print:gap-4">
              {students.map((student, idx) => (
                <div
                  key={student.id || idx}
                  className="bg-white text-slate-900 p-5 rounded-2xl border-2 border-slate-300 shadow-md space-y-3 text-right flex flex-col justify-between print:border-slate-800 print:shadow-none print:break-inside-avoid"
                >
                  <div className="space-y-2.5">
                    {/* Badge Top Header */}
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                      <div className="text-[11px] font-black text-slate-900 truncate max-w-[160px]">
                        {profile.name || 'مدرسة الرواد'}
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[10px] font-black">
                        الصف {student.grade}
                      </span>
                    </div>

                    {/* Student Info */}
                    <div>
                      <div className="text-sm font-black text-slate-950">{student.full_name}</div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        رقم القيد: <strong className="text-sky-700">{student.student_code}</strong>
                      </div>
                    </div>

                    {/* Credentials Box */}
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-[11px]">
                      <div><strong>اسم المستخدم:</strong> <span className="font-mono text-slate-800">{student.username}</span></div>
                      <div><strong>كلمة المرور المؤقتة:</strong> <span className="font-mono text-amber-700 font-bold">{student.temporary_password || 'Yem#2026'}</span></div>
                      <div className="pt-1 border-t border-slate-200 mt-1">
                        <strong>معرف ولي الأمر (الهاتف):</strong>
                        <div className="font-mono text-emerald-700 font-black text-xs dir-ltr text-right">
                          {student.parent_phone || 'غير مسجل'}
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              ))}
            </div>
          </div>
        ) : printMode === 'poster' ? (
          /* Official Promotional Marketing A4 Poster */
          <div className="max-w-3xl mx-auto bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 text-white p-8 sm:p-14 rounded-3xl shadow-2xl border-4 border-amber-500/40 space-y-8 relative overflow-hidden print:bg-white print:text-slate-950 print:border-4 print:border-slate-900 print:shadow-none print:p-8" id="print-poster-area">
            {/* Background Decorative Rings (hidden in print) */}
            <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none print:hidden" />
            <div className="absolute bottom-0 left-0 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none print:hidden" />

            {/* Poster Header */}
            <div className="relative z-10 flex items-center justify-between border-b-2 border-amber-500/30 pb-6 print:border-slate-900">
              <div className="flex items-center gap-4">
                {profile.logo_url ? (
                  <img src={profile.logo_url} alt="Logo" className="w-20 h-20 rounded-2xl object-cover border-2 border-amber-400/50 shadow-lg" />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 font-black text-3xl shadow-lg">
                    {profile.name.slice(0, 1)}
                  </div>
                )}
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-amber-300 print:text-slate-950">{profile.name}</h1>
                  {profile.name_en && (
                    <div className="text-xs sm:text-sm font-bold text-slate-300 font-mono print:text-slate-600">{profile.name_en}</div>
                  )}
                  <div className="text-[11px] text-amber-400 font-bold flex items-center gap-1.5 mt-1 print:text-amber-800">
                    <Award className="w-3.5 h-3.5" />
                    <span>صرح تعليمي مرخص ومعتمد رقمياً #{profile.accreditation_number || profile.license_number || '2026-YE'}</span>
                  </div>
                </div>
              </div>

              <div className="text-left hidden sm:block">
                <div className="text-xs font-bold text-slate-400 print:text-slate-700">العام الدراسي</div>
                <div className="text-xl font-black text-white font-mono print:text-slate-950">2026 - 2027</div>
                <div className="text-[10px] text-emerald-400 font-bold print:text-emerald-700">التسجيل متاح إلكترونياً</div>
              </div>
            </div>

            {/* Headline Callout */}
            <div className="relative z-10 text-center py-4 bg-white/5 border border-white/10 rounded-2xl print:bg-slate-50 print:border-slate-200">
              <span className="text-xs sm:text-sm font-black text-amber-400 print:text-amber-900 uppercase tracking-widest block mb-1">
                الريادة في التعليم الرقمي والمنهج الذكي
              </span>
              <p className="text-sm sm:text-base font-bold text-slate-200 print:text-slate-800 max-w-xl mx-auto px-4">
                {profile.description || 'بيئة تعليمية متكاملة تجمع بين أصالة المنهج الوطني اليمني وأحدث تقنيات الفصول والمعامل الذكية.'}
              </p>
            </div>

            {/* 4 Pillars Grid */}
            <div className="relative z-10 grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 print:bg-slate-50 print:border-slate-200 space-y-1">
                <div className="flex items-center gap-2 text-sky-400 print:text-sky-800 font-black text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>معامل ومحاكاة علمية</span>
                </div>
                <p className="text-[11px] text-slate-300 print:text-slate-600 leading-relaxed">
                  تجارب افتراضية تفاعلية (PhET) للفيزياء والكيمياء والأحياء بدون عجز بالأدوات.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 print:bg-slate-50 print:border-slate-200 space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 print:text-emerald-800 font-black text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>أستاذ ذكي مرافق (DeepTutor)</span>
                </div>
                <p className="text-[11px] text-slate-300 print:text-slate-600 leading-relaxed">
                  شرح تفاعلي بالذكاء الاصطناعي لجميع أجزاء المنهج والإجابة عن استفسارات الطلاب 24/7.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 print:bg-slate-50 print:border-slate-200 space-y-1">
                <div className="flex items-center gap-2 text-amber-400 print:text-amber-800 font-black text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>التدريب على الأتمتة الوزارية</span>
                </div>
                <p className="text-[11px] text-slate-300 print:text-slate-600 leading-relaxed">
                  نماذج اختبارات وزارية مؤتمتة ومصححة فورياً لتأهيل أوائل الجمهورية.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 print:bg-slate-50 print:border-slate-200 space-y-1">
                <div className="flex items-center gap-2 text-purple-400 print:text-purple-800 font-black text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>متابعة فورية لولي الأمر</span>
                </div>
                <p className="text-[11px] text-slate-300 print:text-slate-600 leading-relaxed">
                  دخول فوري لولي الأمر برقم هاتفه وتقارير أداء دورية مباشرة عبر تطبيق واتساب.
                </p>
              </div>
            </div>

            {/* QR Code Call to Action Area */}
            <div className="relative z-10 p-6 bg-gradient-to-r from-amber-500/20 via-sky-500/20 to-indigo-500/20 rounded-2xl border-2 border-amber-400/40 flex flex-col sm:flex-row items-center justify-between gap-6 print:bg-slate-100 print:border-slate-400">
              <div className="space-y-2 text-center sm:text-right">
                <div className="inline-block px-3 py-1 bg-amber-400 text-slate-950 font-black text-xs rounded-full">
                  امسح الرمز للتسجيل الفوري 📲
                </div>
                <h3 className="text-lg font-black text-white print:text-slate-950">انضم إلى مجتمع التميز المدرسي</h3>
                <p className="text-xs text-slate-300 print:text-slate-700">
                  وجّه كاميرا هاتفك نحو رمز الاستجابة السريعة (QR) لمعاينة صفحة المدرسة والتقديم الإلكتروني.
                </p>
                <div className="text-[11px] text-amber-300 print:text-amber-800 font-mono">
                  lms-yemen.com/s/{profile.slug}
                </div>
              </div>

              <div className="p-3 bg-white rounded-2xl shadow-xl border-2 border-slate-900 shrink-0">
                <QrCode className="w-28 h-28 text-slate-950" />
              </div>
            </div>

            {/* Poster Footer Contacts */}
            <div className="relative z-10 pt-4 border-t border-white/10 print:border-slate-300 flex items-center justify-between text-xs text-slate-300 print:text-slate-700">
              <div>
                <strong>الإدارة والتواصل:</strong> {profile.manager_name || 'إدارة المدرسة'} · واتساب: <strong className="font-mono text-emerald-400 print:text-emerald-700">{profile.whatsapp || profile.manager_whatsapp || '+967771234567'}</strong>
              </div>
              <div className="text-left font-mono text-[10px] text-slate-400 print:text-slate-500">
                الموقع: {profile.city || profile.governorate || 'اليمن'} · منصة المدرسة الرقمية الذكية
              </div>
            </div>
          </div>
        ) : (
          /* Official Student Academic Excellence Certificate (A4 Print Layout) */
          <div className="space-y-6" id="print-excellence-wrapper">
            {/* Student Selector Bar (Hidden in Print) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-900 border border-slate-800 rounded-2xl print:hidden">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <span className="text-xs font-bold text-white">اختر الطالب لطباعة شهادة التقدير والتفوق:</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedStudentForExcellence}
                  onChange={e => setSelectedStudentForExcellence(e.target.value)}
                  className="px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="all">طباعة كشوفات التكريم لجميع الطلاب ({students.length})</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.grade ? `الصف ${s.grade}` : 'الصف 10'}) - {s.student_code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Render Certificate(s) */}
            {(selectedStudentForExcellence === 'all'
              ? students
              : students.filter(s => s.id === selectedStudentForExcellence)
            ).map((targetStudent, idx) => (
              <div
                key={targetStudent.id || idx}
                className="max-w-3xl mx-auto bg-gradient-to-b from-amber-50/40 via-white to-amber-50/20 text-slate-900 p-8 sm:p-12 rounded-3xl shadow-2xl border-8 border-double border-amber-600/60 space-y-6 relative overflow-hidden print:shadow-none print:border-4 print:border-amber-600 print:p-8 print:break-after-page my-4"
                id={`print-excellence-area-${idx}`}
              >
                {/* National Header */}
                <div className="flex items-center justify-between pb-4 border-b-2 border-amber-600/40">
                  <div className="text-right">
                    <div className="text-sm font-black text-slate-900">الجمهورية اليمنية</div>
                    <div className="text-xs font-bold text-slate-700">وزارة التربية والتعليم</div>
                    <div className="text-[11px] text-slate-500">قطاع التعليم الأهلي والذكي</div>
                  </div>

                  <div className="text-center">
                    <div className="w-16 h-16 rounded-2xl bg-amber-50 border-2 border-amber-400 p-1 flex items-center justify-center font-black text-amber-800 text-xl mx-auto shadow-sm">
                      {profile.logo_url ? (
                        <img src={profile.logo_url} alt="Logo" className="w-full h-full object-cover rounded-xl" />
                      ) : (
                        'LMS'
                      )}
                    </div>
                    <div className="text-[9px] font-black text-amber-800 mt-1 uppercase tracking-widest">
                      EXCELLENCE & HONOR
                    </div>
                  </div>

                  <div className="text-left font-mono text-xs">
                    <div>رقم الوثيقة: <span className="font-bold text-amber-800">HONOR-{targetStudent.student_code || '2026'}</span></div>
                    <div>تاريخ المنح: <span className="font-bold">{new Date().toLocaleDateString('ar-YE')}</span></div>
                    <div>الاعتماد: <span className="text-emerald-700 font-black">معتمد وموثق</span></div>
                  </div>
                </div>

                {/* Certificate Title */}
                <div className="text-center space-y-1.5 py-2">
                  <div className="inline-block px-4 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-black border border-amber-300">
                    لوحة الشرف والتفوق الدراسي
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-black text-amber-900 tracking-tight font-serif pt-1">
                    شهـادة تقـدير وتـفوق
                  </h1>
                  <div className="text-xs font-bold text-slate-500 font-mono tracking-widest uppercase">
                    Certificate of Academic Excellence
                  </div>
                </div>

                {/* Honorary Content */}
                <div className="text-center space-y-3 py-2">
                  <p className="text-xs sm:text-sm font-medium text-slate-700 max-w-lg mx-auto leading-relaxed">
                    تتقدم إدارة مدرسة <strong className="font-black text-slate-900 text-sm sm:text-base">{profile.name}</strong> بالتعاون مع المنصة الوطنية للتعليم التفاعلي الذكي (LMS Yemen) بمنح هذه الشهادة للطالب المتميز:
                  </p>

                  <div className="text-2xl sm:text-3xl font-black text-amber-800 font-serif border-y-2 border-dashed border-amber-400/60 py-3 bg-amber-500/5">
                    {targetStudent.full_name}
                  </div>

                  <p className="text-xs sm:text-sm font-medium text-slate-700 max-w-lg mx-auto leading-relaxed">
                    المقيد بالصف: <strong className="font-black text-slate-900">{targetStudent.grade ? `الصف ${targetStudent.grade}` : 'العاشر الثانوي'}</strong> • العام الدراسي 2026/2025م
                    <br />
                    تقديراً لاجتهاده وتفوقه الأكاديمي الملموس، وتميزه المستمر في إنجاز الأنشطة التفاعلية، وحل الاختبارات المؤتمتة، واستثمار تقنيات الذكاء الاصطناعي والمعامل الافتراضية.
                  </p>
                </div>

                {/* Signatures & Accreditation Footer */}
                <div className="flex items-center justify-between pt-6 border-t-2 border-amber-600/40 text-xs text-slate-800">
                  <div className="text-center w-1/3">
                    <div className="font-black">رائد الفصل / المشرف الأكاديمي</div>
                    <div className="h-10 flex items-center justify-center font-serif text-slate-500 text-xs">
                      أ. الكادر التعليمي
                    </div>
                    <div className="text-[10px] text-slate-400">....................................</div>
                  </div>

                  <div className="text-center w-1/3">
                    <div className="font-black">ختم المدرسة الرسمي</div>
                    <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-500 mx-auto my-1 flex items-center justify-center text-[9px] font-black text-amber-800 shadow-inner bg-amber-500/5">
                      ختم التفوق
                    </div>
                  </div>

                  <div className="text-center w-1/3">
                    <div className="font-black">المدير العام للمدارس</div>
                    <div className="h-10 flex items-center justify-center font-bold text-slate-900 text-xs">
                      {profile.manager_name || 'إدارة المدرسة'}
                    </div>
                    <div className="text-[10px] text-slate-400">....................................</div>
                  </div>
                </div>

                {/* Bottom Verification Ribbon */}
                <div className="pt-2 flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-200">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>وثيقة رسمية معتمدة ومسجلة في السجل الأكاديمي الوطني LMS Yemen</span>
                  </div>
                  <div className="font-mono">
                    VERIFIED • LMS-YE-HONOR
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
