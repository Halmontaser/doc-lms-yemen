import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, Download, X, FileSpreadsheet, Users } from 'lucide-react';
import type { ClassCourse, ClassStudent } from '../../services/teacherService';
import { toSafeAssetUrl } from '../../lib/apiConfig';
import { printMoeDocument } from '../../lib/printHelper';

interface PrintableClassRosterProps {
  classCourse: ClassCourse | null;
  students: ClassStudent[];
  isOpen: boolean;
  onClose: () => void;
}

export const PrintableClassRoster: React.FC<PrintableClassRosterProps> = ({
  classCourse,
  students,
  isOpen,
  onClose
}) => {
  if (!isOpen || !classCourse) return null;
  if (typeof document === 'undefined') return null;

  const handlePrint = () => {
    void printMoeDocument({
      elementId: 'moe-printable-class-roster',
      title: `كشف حضور وتقويم الطلاب: ${classCourse.title}`,
      bodyClass: 'printing-moe-roster',
    });
  };

  const handleExportCSV = () => {
    // Generate CSV content with UTF-8 BOM for proper Arabic rendering in Excel
    const BOM = '\uFEFF';
    const headers = ['م', 'كود الطالب', 'اسم الطالب الرباعي', 'الشعبة', 'حالة القيد', 'الهاتف', 'تاريخ الانضمام', 'ملاحظات'];
    const rows = students.map((s, index) => [
      index + 1,
      s.student_code || '---',
      `"${(s.student_name || '').replace(/"/g, '""')}"`,
      s.batch_name || '---',
      s.is_registered ? 'مسجل بالمنصة' : 'بانتظار التفعيل',
      s.student_phone || '---',
      s.enrolled_at ? new Date(s.enrolled_at).toLocaleDateString('ar-YE') : '---',
      ''
    ]);

    const csvContent = BOM + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `كشف_طلاب_${classCourse.title.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <>
      {/* On-screen Preview Dialog */}
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto print:hidden cursor-pointer"
        dir="rtl"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div 
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-5xl max-h-[92vh] overflow-hidden shadow-2xl flex flex-col cursor-default"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                <span>كشف حضور وتقويم الطلاب الفصلي الوزاري 📋</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  {students.length} طالب
                </span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-medium">
                وثيقة رسمية مطابقة لمعايير وزارة التربية والتعليم اليمنية جاهزة للطباعة الورقية وتصدير إكسل.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCSV}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer min-h-[40px] active:scale-95"
                title="تصدير ملف إكسل متوافق مع اللغة العربية"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>تصدير Excel</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-blue-600/20 cursor-pointer min-h-[40px] active:scale-95"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة الكشف (A4)</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* On-screen Document View */}
          <div className="p-4 sm:p-6 overflow-y-auto max-h-[75vh] bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-white font-sans">
            <div className="max-w-[210mm] mx-auto bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 p-6 rounded-2xl shadow-lg space-y-4">
              {/* Document Header */}
              <div className="flex items-center justify-between border-b-2 border-slate-900 dark:border-slate-700 pb-3">
                <div className="text-right space-y-0.5">
                  <div className="text-xs font-black">الجمهورية اليمنية</div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">وزارة التربية والتعليم</div>
                  <div className="text-[10px] text-slate-500">{classCourse.school_name || 'مدارس الجمهورية اليمنية'}</div>
                </div>

                <div className="text-center space-y-1">
                  <img src={toSafeAssetUrl('/yemen-emblem.svg')} alt="شعار اليمن" className="h-9 w-auto mx-auto object-contain" />
                  <h2 className="text-base font-black tracking-wide">كشف حضور وتقويم الطلاب الفصلي</h2>
                  <div className="text-[10px] font-bold text-slate-500">العام الدراسي: 2026-2027 م</div>
                </div>

                <div className="text-left space-y-0.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <div>منصة مدرستي الذكية</div>
                  <div className="text-[10px] text-slate-500">LMS-YEMEN 🇾🇪</div>
                  <div className="text-[9px] font-mono text-slate-400">{new Date().toLocaleDateString('ar-YE')}</div>
                </div>
              </div>

              {/* Class Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-bold">
                <div><span className="text-slate-500">المقرر:</span> {classCourse.subject}</div>
                <div><span className="text-slate-500">الصف:</span> {classCourse.grade}</div>
                <div><span className="text-slate-500">الفصل:</span> {classCourse.title}</div>
                <div><span className="text-slate-500">المعلم:</span> {classCourse.teacher_name || 'معلم المادة'}</div>
              </div>

              {/* Students Table */}
              <div className="border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden text-xs">
                <table className="w-full text-right border-collapse">
                  <thead className="bg-slate-100 dark:bg-slate-800 font-bold border-b border-slate-300 dark:border-slate-700">
                    <tr>
                      <th className="p-2 border-l border-slate-300 dark:border-slate-700 text-center w-10">م</th>
                      <th className="p-2 border-l border-slate-300 dark:border-slate-700 w-28">كود الطالب</th>
                      <th className="p-2 border-l border-slate-300 dark:border-slate-700">اسم الطالب الرباعي</th>
                      <th className="p-2 border-l border-slate-300 dark:border-slate-700 w-20 text-center">الشعبة</th>
                      <th className="p-2 border-l border-slate-300 dark:border-slate-700 w-24 text-center">حالة القيد</th>
                      <th className="p-2 text-center w-28">ملاحظات المعلم</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                    {students.map((s, index) => (
                      <tr key={s.id || index} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-2 text-center border-l border-slate-200 dark:border-slate-800 font-bold">{index + 1}</td>
                        <td className="p-2 font-mono font-bold text-blue-600 dark:text-blue-400 border-l border-slate-200 dark:border-slate-800">
                          {s.student_code || '---'}
                        </td>
                        <td className="p-2 font-bold border-l border-slate-200 dark:border-slate-800">{s.student_name}</td>
                        <td className="p-2 text-center border-l border-slate-200 dark:border-slate-800">{s.batch_name || '---'}</td>
                        <td className="p-2 text-center border-l border-slate-200 dark:border-slate-800">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            s.is_registered 
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' 
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          }`}>
                            {s.is_registered ? 'مسجل' : 'غير مسجل'}
                          </span>
                        </td>
                        <td className="p-2 text-center text-slate-400">---</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Signatures */}
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 text-center text-xs font-bold text-slate-700 dark:text-slate-300">
                <div>توقيع معلم المادة: ______________</div>
                <div>توقيع المشرف التربوي: ______________</div>
                <div>مدير المدرسة والختم: ______________</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* A4 Print Layout Portal */}
      {createPortal(
        <div 
          id="moe-printable-class-roster"
          className="hidden print:block fixed inset-0 z-[999999] bg-white text-slate-950 p-6 font-serif text-right"
          dir="rtl"
        >
          <div className="w-full max-w-[210mm] mx-auto border-2 border-slate-950 p-4 space-y-3 relative overflow-hidden">
            {/* Subtle Platform Watermark */}
            <img 
              src={toSafeAssetUrl('/logo.png')} 
              alt="" 
              className="absolute inset-0 m-auto w-64 h-64 object-contain opacity-[0.035] pointer-events-none select-none -rotate-12 print:opacity-[0.035]" 
            />

            {/* MoE Official Header */}
            <div className="flex items-center justify-between border-b-2 border-slate-950 pb-2">
              <div className="text-right space-y-0.5">
                <div className="text-xs font-black">الجمهورية اليمنية</div>
                <div className="text-[11px] font-bold">وزارة التربية والتعليم</div>
                <div className="text-[10px]">{classCourse.school_name || 'مكتب التربية والتعليم'}</div>
              </div>

              <div className="text-center space-y-0.5">
                <img src={toSafeAssetUrl('/yemen-emblem.svg')} alt="شعار اليمن" className="h-10 w-auto mx-auto object-contain" />
                <h2 className="text-base font-black">كشف حضور وتقويم الطلاب الفصلي</h2>
                <div className="text-[10px] font-bold">العام الدراسي 2026-2027 م</div>
              </div>

              <div className="text-left space-y-0.5 flex flex-col items-end">
                <img src={toSafeAssetUrl('/moe-yemen-logo.png')} alt="شعار وزارة التربية والتعليم" className="h-8 w-auto object-contain" onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
                <div className="text-[10px] font-bold">منصة مدرستي الذكية 🇾🇪</div>
                <div className="text-[9px] font-mono">{new Date().toLocaleDateString('ar-YE')}</div>
              </div>
            </div>

            {/* Class Details Bar */}
            <div className="grid grid-cols-4 gap-2 text-xs border border-slate-950 p-2 font-bold bg-slate-50">
              <div>المادة: {classCourse.subject}</div>
              <div>الصف: {classCourse.grade}</div>
              <div>الفصل: {classCourse.title}</div>
              <div>المعلم: {classCourse.teacher_name || 'معلم المادة'}</div>
            </div>

            {/* Official Grid */}
            <table className="w-full text-right border-collapse border border-slate-950 text-[10px]">
              <thead className="bg-slate-100 font-black border-b border-slate-950">
                <tr>
                  <th className="p-1.5 border border-slate-950 text-center w-8">م</th>
                  <th className="p-1.5 border border-slate-950 w-24">كود الطالب</th>
                  <th className="p-1.5 border border-slate-950">اسم الطالب الرباعي</th>
                  <th className="p-1.5 border border-slate-950 text-center w-16">الشعبة</th>
                  <th className="p-1.5 border border-slate-950 text-center w-8">1</th>
                  <th className="p-1.5 border border-slate-950 text-center w-8">2</th>
                  <th className="p-1.5 border border-slate-950 text-center w-8">3</th>
                  <th className="p-1.5 border border-slate-950 text-center w-8">4</th>
                  <th className="p-1.5 border border-slate-950 text-center w-8">5</th>
                  <th className="p-1.5 border border-slate-950 text-center w-8">6</th>
                  <th className="p-1.5 border border-slate-950 text-center w-8">7</th>
                  <th className="p-1.5 border border-slate-950 text-center w-8">8</th>
                  <th className="p-1.5 border border-slate-950 text-center w-12">المجموع</th>
                  <th className="p-1.5 border border-slate-950 text-center w-24">ملاحظات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-950 font-bold">
                {students.map((s, index) => (
                  <tr key={s.id || index} className="break-inside-avoid">
                    <td className="p-1 border border-slate-950 text-center">{index + 1}</td>
                    <td className="p-1 border border-slate-950 font-mono text-[9px]">{s.student_code || '---'}</td>
                    <td className="p-1 border border-slate-950">{s.student_name}</td>
                    <td className="p-1 border border-slate-950 text-center">{s.batch_name || '---'}</td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                    <td className="p-1 border border-slate-950 text-center"></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Official Footer Approval */}
            <div className="pt-8 grid grid-cols-3 gap-4 text-center text-xs font-black">
              <div>توقيع معلم المادة: ______________</div>
              <div>توقيع المشرف التربوي: ______________</div>
              <div>اعتماد مدير المدرسة والختم: ______________</div>
            </div>

            {/* MoE & Platform Bottom Strip */}
            <div className="pt-3 mt-4 border-t border-slate-400 flex justify-between items-center text-[8.5px] font-bold text-slate-700">
              <div className="flex items-center gap-1.5">
                <span>🇾🇪</span>
                <span>© سجل رسمي معتمد • جميع الحقوق محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700">
                <img src={toSafeAssetUrl('/logo.png')} alt="LMS Yemen" className="h-3.5 w-3.5 object-contain" />
                <span>أتمتة ورصد رقمي عبر منصة مدرستي الذكية LMS Yemen • رمز الاعتماد: MOE-YE-2026-CR</span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
