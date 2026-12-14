import React from 'react';
import { createPortal } from 'react-dom';
import type { TeacherQuiz, TeacherQuizQuestion } from '../../services/teacherService';
import { toSafeAssetUrl } from '../../lib/apiConfig';

export interface PrintableQuizPaperProps {
  quiz: TeacherQuiz | null;
  questions?: TeacherQuizQuestion[];
}

function formatExamTypeLabel(examType?: string): string {
  const normalized = (examType || '').trim().toLowerCase();
  const map: Record<string, string> = {
    monthly: 'اختبار شهري',
    midterm: 'اختبار نصفي',
    semester_final: 'نهائي فصل دراسي',
    final_semester: 'نهائي فصل دراسي',
    annual_final: 'نهائي عام دراسي',
    final_year: 'نهائي عام دراسي',
    short: 'اختبار قصير / تشخيصي',
    diagnostic: 'اختبار قصير / تشخيصي',
    quiz: 'اختبار قصير / تشخيصي',
  };
  if (map[normalized]) return map[normalized];
  if (examType && examType.trim()) return examType.trim();
  return 'اختبار قصير / تشخيصي';
}

export const PrintableQuizPaper: React.FC<PrintableQuizPaperProps> = ({ quiz, questions }) => {
  if (!quiz) return null;
  const quizQuestions = questions && questions.length > 0 ? questions : (quiz.questions || []);
  const totalScore = quizQuestions.reduce((acc, q) => acc + (q.points || 1), 0);
  const arabicLetters = ['أ', 'ب', 'ج', 'د'];
  const schoolName = quiz.school_name?.trim() || 'المدرسة الرقمية الذكية';
  const examTypeLabel = formatExamTypeLabel(quiz.exam_type);
  const passingScore = typeof quiz.passing_score === 'number' ? quiz.passing_score : 50;

  const paperContent = (
    <div
      id="moe-printable-quiz-paper"
      className="fixed inset-0 z-[999999] bg-white text-slate-950 p-0 overflow-y-auto hidden print:block font-serif text-right"
      dir="rtl"
    >
      <div className="w-full max-w-[210mm] min-h-[272mm] mx-auto border-2 border-slate-950 p-3 sm:p-4 rounded-none bg-white text-slate-950 shadow-none moe-page-container flex flex-col justify-between relative overflow-hidden">
        {/* Subtle Platform Logo Watermark */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-[0.035] select-none -rotate-12 z-0">
          <img src={toSafeAssetUrl('/logo.png')} alt="" className="w-80 h-80 object-contain grayscale" />
        </div>

        {/* TOP TIER: MoE Dual-Logo Header */}
        <div className="shrink-0 space-y-2">
          <div className="border-b-2 border-slate-950 pb-2 break-inside-avoid">
            <div className="flex justify-between items-center gap-3">
              {/* Right: Yemen Coat of Arms */}
              <div className="flex flex-col items-center w-24 shrink-0 text-center">
                <img
                  src={toSafeAssetUrl('/yemen-emblem.svg')}
                  alt="شعار الجمهورية اليمنية"
                  className="h-9 w-auto max-w-[60px] object-contain mb-0.5 mx-auto"
                  loading="eager"
                />
                <span className="text-[10px] font-black text-slate-950 leading-tight block">الجمهورية اليمنية</span>
              </div>

              {/* Center: Title & Basmala */}
              <div className="flex-1 text-center space-y-0.5">
                <span className="text-[11px] font-bold block text-slate-800 leading-tight">بسم الله الرحمن الرحيم</span>
                <h2 className="text-base font-black tracking-wide text-slate-950 leading-snug">
                  ورقة أسئلة الاختبار التفاعلي المؤتمت
                </h2>
                <div className="text-[10px] font-semibold text-slate-700 leading-tight">
                  وفق معايير وضوابط الأتمتة الوزارية 🇾🇪
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 text-[9.5px] font-black text-slate-900">
                  <span className="px-2 py-0.5 border border-slate-900 rounded bg-slate-100">
                    {examTypeLabel}
                  </span>
                  <span className="px-2 py-0.5 border border-slate-400 rounded bg-white">
                    الزمن: {quiz.time_limit_minutes || 20} دقيقة
                  </span>
                  <span className="px-2 py-0.5 border border-slate-400 rounded bg-white">
                    درجة النجاح: {passingScore}%
                  </span>
                </div>
              </div>

              {/* Left: Ministry of Education Logo */}
              <div className="flex flex-col items-center w-24 shrink-0 text-center">
                <img
                  src={toSafeAssetUrl('/moe-yemen-logo.png')}
                  alt="شعار وزارة التربية والتعليم"
                  className="h-9 w-9 object-contain mb-0.5 mx-auto"
                  loading="eager"
                />
                <span className="text-[10px] font-black text-slate-950 leading-tight block">وزارة التربية والتعليم</span>
              </div>
            </div>
          </div>

          {/* Metadata Table */}
          <table className="w-full border-collapse border border-slate-950 text-[11px] break-inside-avoid">
            <tbody>
              <tr>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-24">المدرسة / المجمع التربوي:</td>
                <td className="border border-slate-950 p-1.5 font-bold" colSpan={3}>{schoolName}</td>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-20">نوع الاختبار:</td>
                <td className="border border-slate-950 p-1.5 font-bold text-center">{examTypeLabel}</td>
              </tr>
              <tr>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-20">المادة:</td>
                <td className="border border-slate-950 p-1.5">{quiz.subject || 'المنهاج الوزاري'}</td>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-24">الصف:</td>
                <td className="border border-slate-950 p-1.5">الصف {quiz.grade || '—'}</td>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-20">الزمن / النجاح:</td>
                <td className="border border-slate-950 p-1.5">{quiz.time_limit_minutes || 20} د • {passingScore}%</td>
              </tr>
              <tr>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">عنوان الاختبار:</td>
                <td className="border border-slate-950 p-1.5 font-bold" colSpan={3}>{quiz.title}</td>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">مجموع الدرجات:</td>
                <td className="border border-slate-950 p-1.5 font-bold text-center">{totalScore} درجات</td>
              </tr>
              {(quiz.scope_summary || quiz.unit_name || quiz.lesson_name) && (
                <tr>
                  <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">نطاق المنهاج:</td>
                  <td className="border border-slate-950 p-1.5 font-medium" colSpan={5}>
                    {quiz.scope_summary || (quiz.lesson_name ? `الدرس: ${quiz.lesson_name} (${quiz.unit_name || 'الوحدة'})` : `الوحدة: ${quiz.unit_name}`)}
                  </td>
                </tr>
              )}
              <tr>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">اسم الطالب:</td>
                <td className="border border-slate-950 p-1.5" colSpan={3}>________________________________________________</td>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">رقم الجلوس:</td>
                <td className="border border-slate-950 p-1.5">___________</td>
              </tr>
            </tbody>
          </table>

          {quiz.description && (
            <div className="p-1.5 bg-slate-50 border border-slate-300 text-[10px] text-slate-700 font-semibold rounded">
              تعليمات: {quiz.description}
            </div>
          )}
        </div>

        {/* MIDDLE TIER: Questions */}
        <div className="flex-1 space-y-3 my-2 text-[11px] leading-relaxed">
          {quizQuestions.map((q, qIdx) => {
            const hasLongOption = (q.options || []).some(o => o.length > 32);
            return (
              <div key={qIdx} className="border border-slate-950 p-2.5 break-inside-avoid moe-question-block">
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <span className="font-black text-xs text-slate-950">
                    السؤال ({qIdx + 1}): {q.question_text}
                  </span>
                  <span className="text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-400 px-1.5 py-0.5 rounded shrink-0">
                    [{q.points || 1} {q.points === 2 ? 'درجتان' : (q.points || 1) > 2 ? 'درجات' : 'درجة'}]
                  </span>
                </div>

                {q.question_type === 'true_false' ? (
                  <div className="flex items-center gap-6 pr-4 pt-1">
                    <span className="inline-flex items-center gap-1.5 cursor-pointer">
                      <span className="inline-block w-4 h-4 border border-slate-950 rounded-full text-center leading-3 font-bold text-[10px]"></span>
                      <span>( أ ) صح</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 cursor-pointer">
                      <span className="inline-block w-4 h-4 border border-slate-950 rounded-full text-center leading-3 font-bold text-[10px]"></span>
                      <span>( ب ) خطأ</span>
                    </span>
                  </div>
                ) : (
                  <div className={`grid ${hasLongOption ? 'grid-cols-1' : 'grid-cols-2'} gap-2 pr-2 pt-1`}>
                    {(q.options || []).map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-1.5 text-[11px]">
                        <span className="inline-block w-4 h-4 border border-slate-950 rounded-full text-center leading-3 font-bold text-[10px] shrink-0"></span>
                        <span>( {arabicLetters[optIdx] || optIdx + 1} ) {opt}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* BOTTOM TIER: Evaluation & Signatures */}
        <div className="shrink-0 mt-auto pt-2 space-y-1 moe-printable-footer break-inside-avoid">
          <table className="w-full border-collapse border border-slate-950 text-center text-[10px]">
            <thead>
              <tr className="bg-slate-100 font-bold">
                <th className="border border-slate-950 p-1 w-1/4">معلم المادة</th>
                <th className="border border-slate-950 p-1 w-1/4">لجنة الكنترول والتصحيح</th>
                <th className="border border-slate-950 p-1 w-1/4">مدير المدرسة</th>
                <th className="border border-slate-950 p-1 w-1/4">الدرجة النهائية</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-950 p-2.5">
                  <div className="font-semibold text-slate-800">الأستاذ المعتمد</div>
                  <div className="text-[9px] text-slate-500 mt-1">التوقيع: _____________</div>
                </td>
                <td className="border border-slate-950 p-2.5">
                  <div className="text-slate-800">لجنة المراجعة والتدقيق</div>
                  <div className="text-[9px] text-slate-500 mt-1">التوقيع: _____________</div>
                </td>
                <td className="border border-slate-950 p-2.5">
                  <div className="text-slate-800">ختم وتوقيع الإدارة</div>
                  <div className="text-[9px] text-slate-500 mt-1">التوقيع: _____________</div>
                </td>
                <td className="border border-slate-950 p-2.5 bg-slate-50">
                  <div className="text-base font-black text-slate-950">
                    ______ / {totalScore}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div className="text-[8.5px] text-slate-800 font-bold flex justify-between items-center pt-1.5 border-t border-slate-300 break-inside-avoid">
            <div className="flex items-center gap-1.5">
              <span>🇾🇪</span>
              <span>© أسئلة وتقويم المناهج معتمدة وزارياً • وزارة التربية والتعليم - الجمهورية اليمنية</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700">
              <img src={toSafeAssetUrl('/logo.png')} alt="LMS Yemen" className="h-3.5 w-3.5 object-contain" />
              <span>أتمتة وتنسيق الاختبار عبر منصة مدرستي الذكية (LMS Yemen)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined' || !document?.body) {
    return paperContent;
  }

  return createPortal(paperContent, document.body);
};
