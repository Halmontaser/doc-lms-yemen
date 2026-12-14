import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { createPortal } from 'react-dom';
import { Printer, X, Download, QrCode } from 'lucide-react';
import type { ClassCourse, ClassStudent } from '../../services/teacherService';
import { toSafeAssetUrl } from '../../lib/apiConfig';
import { printMoeDocument } from '../../lib/printHelper';

interface PrintableStudentCardsProps {
  classCourse: ClassCourse | null;
  students: ClassStudent[];
  isOpen: boolean;
  onClose: () => void;
}

export const PrintableStudentCards: React.FC<PrintableStudentCardsProps> = ({
  classCourse,
  students,
  isOpen,
  onClose
}) => {
  const [qrCodeUrls, setQrCodeUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let isMounted = true;
    async function generateQrs() {
      const urls: Record<string, string> = {};
      for (const student of students) {
        const code = student.student_code || classCourse?.invite_code || '';
        const joinUrl = `https://lms-yemen.com/join-class/${code}`;
        try {
          urls[code] = await QRCode.toDataURL(joinUrl, { margin: 1, width: 140 });
        } catch (e) {
          urls[code] = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(joinUrl)}`;
        }
      }
      if (isMounted) setQrCodeUrls(urls);
    }
    if (isOpen && classCourse && students.length > 0) {
      generateQrs();
    }
    return () => { isMounted = false; };
  }, [isOpen, classCourse, students]);

  if (!isOpen || !classCourse) return null;
  if (typeof document === 'undefined') return null;

  const handlePrint = () => {
    void printMoeDocument({
      elementId: 'moe-printable-student-cards',
      title: `بطاقات دخول الطلاب: ${classCourse.title}`,
      bodyClass: 'printing-moe-cards',
    });
  };

  return (
    <>
      {/* On-screen Preview Modal */}
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto print:hidden cursor-pointer"
        dir="rtl"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div 
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col cursor-default"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                <span>بطاقات دخول الطلاب الرقمية (A4) 🪪</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {students.length} بطاقة
                </span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-medium">
                بطاقات جاهزة للطباعة والتوزيع في الفصل الدراسي ليتمكن الطلاب من مسح الباركود والدخول فوراً بكودهم الخاص.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-blue-600/20 cursor-pointer min-h-[40px] active:scale-95"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة البطاقات (A4)</span>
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

          {/* Cards Grid Preview */}
          <div className="p-4 sm:p-6 overflow-y-auto max-h-[70vh] bg-slate-100/60 dark:bg-slate-950/40">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {students.map((student, idx) => {
                const joinUrl = `https://lms-yemen.com/join-class/${student.student_code || classCourse.invite_code}`;
                const qrUrl = qrCodeUrls[student.student_code || classCourse.invite_code] || `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(joinUrl)}`;

                return (
                  <div 
                    key={student.id || idx}
                    className="p-4 bg-white dark:bg-slate-900 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl shadow-sm space-y-3 relative overflow-hidden"
                  >
                    {/* Top strip */}
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <div className="flex items-center gap-1.5">
                        <img 
                          src={toSafeAssetUrl('/yemen-emblem.svg')} 
                          alt="شعار الجمهورية اليمنية" 
                          className="h-6 w-auto object-contain"
                        />
                        <span className="text-[10px] font-black text-slate-800 dark:text-slate-200">
                          وزارة التربية والتعليم 🇾🇪
                        </span>
                      </div>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        بطاقة انضمام
                      </span>
                    </div>

                    {/* Content */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 space-y-1">
                        <h4 className="font-black text-slate-900 dark:text-white text-sm">
                          {student.student_name || 'طالب مجهول'}
                        </h4>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                          {classCourse.title} • الصف {classCourse.grade}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          المعلم: {classCourse.teacher_name || 'معلم المادة'}
                        </p>

                        <div className="pt-1">
                          <span className="text-[10px] text-slate-400 block font-bold">كود التسجيل الخاص:</span>
                          <span className="text-xs font-mono font-black px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 inline-block">
                            {student.student_code || 'STU-PENDING'}
                          </span>
                        </div>
                      </div>

                      {/* QR Code */}
                      <div className="p-1.5 bg-white rounded-xl border border-slate-200 shrink-0 flex flex-col items-center justify-center">
                        <img 
                          src={qrUrl}
                          alt="QR Code"
                          className="w-16 h-16 object-contain"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <span className="text-[8px] font-bold text-slate-700 mt-0.5">امسح للبدء</span>
                      </div>
                    </div>

                    <div className="text-[9px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between font-medium">
                      <span>منصة مدرستي اليمنية الذكية</span>
                      <span>lms-yemen.com/join-class</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* A4 Print Layout (Portal to Document Body) */}
      {createPortal(
        <div 
          id="moe-printable-student-cards"
          className="hidden print:block fixed inset-0 z-[999999] bg-white text-slate-950 p-4 font-sans text-right"
          dir="rtl"
        >
          <div className="w-full max-w-[210mm] mx-auto grid grid-cols-2 gap-4">
            {students.map((student, idx) => {
              const joinUrl = `https://lms-yemen.com/join-class/${student.student_code || classCourse.invite_code}`;
              const qrUrl = qrCodeUrls[student.student_code || classCourse.invite_code] || `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(joinUrl)}`;

              return (
                <div 
                  key={student.id || idx}
                  className="p-3 border-2 border-dashed border-slate-950 rounded-xl space-y-2 break-inside-avoid bg-white text-slate-950 flex flex-col justify-between min-h-[62mm]"
                >
                  <div className="flex items-center justify-between border-b border-slate-950 pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <img 
                        src={toSafeAssetUrl('/yemen-emblem.svg')} 
                        alt="شعار اليمن" 
                        className="h-5 w-auto object-contain"
                      />
                      <span className="text-[9px] font-black">الجمهورية اليمنية • وزارة التربية والتعليم</span>
                    </div>
                    <span className="text-[9px] font-bold">بطاقة تفعيل</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 space-y-1">
                      <h4 className="font-black text-sm text-slate-950 leading-tight">
                        {student.student_name || 'طالب مجهول'}
                      </h4>
                      <div className="text-[10px] font-bold text-slate-800">
                        {classCourse.title} (الصف {classCourse.grade})
                      </div>
                      <div className="text-[9px] text-slate-700">
                        معلم المادة: {classCourse.teacher_name || 'معلم المادة'}
                      </div>
                      <div className="pt-0.5">
                        <span className="text-[9px] block font-bold text-slate-800">كود الدخول الخاص بك:</span>
                        <span className="text-xs font-mono font-black px-2 py-0.5 border border-slate-950 inline-block bg-slate-50">
                          {student.student_code || 'STU-PENDING'}
                        </span>
                      </div>
                    </div>

                    <div className="p-1 border border-slate-950 rounded shrink-0 flex flex-col items-center">
                      <img 
                        src={qrUrl} 
                        alt="QR Code" 
                        className="w-16 h-16 object-contain" 
                      />
                      <span className="text-[7px] font-bold mt-0.5">امسح للبدء</span>
                    </div>
                  </div>

                  <div className="text-[7.5px] text-slate-700 border-t border-slate-400 pt-1 flex items-center justify-between font-bold">
                    <div className="flex items-center gap-1">
                      <img src={toSafeAssetUrl('/logo.png')} alt="" className="h-3 w-3 object-contain inline-block" />
                      <span>منصة مدرستي الذكية LMS Yemen</span>
                    </div>
                    <span>© وزارة التربية والتعليم 🇾🇪 • خط القص ✂️</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
