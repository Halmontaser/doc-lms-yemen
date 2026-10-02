import React from 'react';
import { createPortal } from 'react-dom';
import type { LessonPlan } from '../../services/teacherService';

interface PrintableLessonPlanProps {
  plan: LessonPlan | null;
}

export const PrintableLessonPlan: React.FC<PrintableLessonPlanProps> = ({ plan }) => {
  if (!plan) return null;
  if (typeof document === 'undefined') return null;

  const objectives = plan.learning_objectives || [];
  const teachingAids = plan.teaching_aids && plan.teaching_aids.length > 0 
    ? plan.teaching_aids.join('، ') 
    : 'الكتاب المدرسي، السبورة، شاشة العرض، محاكاة PhET الرقمية';
  const strategies = plan.teaching_strategies || [];

  return createPortal(
    <div
      id="moe-printable-lesson-plan"
      className="fixed inset-0 z-[999999] bg-white text-slate-950 p-0 overflow-y-auto hidden print:block font-serif text-right"
      dir="rtl"
    >
      <div className="w-full max-w-[210mm] mx-auto border-2 border-slate-950 p-3 sm:p-4 rounded-none space-y-2 bg-white text-slate-950 shadow-none moe-page-container">
        {/* MoE Official Header with Dual Logos */}
        <div className="border-b-2 border-slate-950 pb-2 break-inside-avoid">
          <div className="flex justify-between items-center gap-3">
            {/* Right: Yemen Emblem & Republic */}
            <div className="flex flex-col items-center w-24 shrink-0 text-center">
              <img
                src="/yemen-emblem.svg"
                alt="شعار الجمهورية اليمنية"
                className="h-9 w-auto max-w-[60px] object-contain mb-0.5 mx-auto"
                loading="eager"
              />
              <span className="text-[10px] font-black text-slate-950 leading-tight block">الجمهورية اليمنية</span>
            </div>

            {/* Center: Basmala and Document Title */}
            <div className="flex-1 text-center space-y-0.5">
              <span className="text-[11px] font-bold block text-slate-800 leading-tight">بسم الله الرحمن الرحيم</span>
              <h2 className="text-base font-black tracking-wide text-slate-950 leading-snug">
                دفتر التحضير والتدريس النموذجي اليومي للمعلم
              </h2>
              <div className="text-[10px] font-semibold text-slate-700 leading-tight">
                وفق معايير التوجيه التربوي والتقويم المعتمدة 🇾🇪
              </div>
            </div>

            {/* Left: Ministry of Education Logo & Ministry Name */}
            <div className="flex flex-col items-center w-24 shrink-0 text-center">
              <img
                src="/moe-yemen-logo.png"
                alt="شعار وزارة التربية والتعليم"
                className="h-9 w-9 object-contain mb-0.5 mx-auto"
                loading="eager"
              />
              <span className="text-[10px] font-black text-slate-950 leading-tight block">وزارة التربية والتعليم</span>
            </div>
          </div>
        </div>

        {/* Administrative Metadata Grid */}
        <table className="w-full border-collapse border border-slate-950 text-[11px] break-inside-avoid">
          <tbody>
            <tr>
              <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-20">المادة:</td>
              <td className="border border-slate-950 p-1.5">{plan.subject || 'المنهاج الوزاري'}</td>
              <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-24">الصف والشعبة:</td>
              <td className="border border-slate-950 p-1.5">الصف {plan.grade || '—'} / شعبة (أ)</td>
              <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-20">الحصة:</td>
              <td className="border border-slate-950 p-1.5">الحصة الثالثة</td>
            </tr>
            <tr>
              <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">عنوان الدرس:</td>
              <td className="border border-slate-950 p-1.5 font-bold" colSpan={3}>{plan.title}</td>
              <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">الزمن:</td>
              <td className="border border-slate-950 p-1.5">{plan.duration_minutes || 45} دقيقة</td>
            </tr>
            <tr>
              <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">اليوم والتاريخ:</td>
              <td className="border border-slate-950 p-1.5" colSpan={3}>____ / ____ / 1448هـ  الموافق  ____ / ____ / 2026م</td>
              <td className="border border-slate-950 p-1.5 font-bold bg-slate-100">الوسائل:</td>
              <td className="border border-slate-950 p-1.5">{teachingAids}</td>
            </tr>
          </tbody>
        </table>

        {/* Core Instructional Plan Flow */}
        <div className="space-y-2 text-[11px] leading-snug">
          <div className="border border-slate-950 p-2 break-inside-avoid">
            <span className="font-black block text-xs border-b border-slate-300 pb-0.5 mb-1 text-slate-900">
              الأهداف السلوكية الإجرائية (معرفي / مهاري / وجداني):
            </span>
            {objectives.length > 0 ? (
              <ol className="list-decimal list-inside space-y-0.5 pr-1.5">
                {objectives.map((obj, i) => (
                  <li key={i} className="font-medium">{obj}</li>
                ))}
              </ol>
            ) : (
              <p className="text-slate-500 italic pr-1.5">يتوقع من الطالب بعد نهاية الدرس أن يستوعب المفاهيم الأساسية ويطبقها بدقة.</p>
            )}
          </div>

          <div className="border border-slate-950 p-2 break-inside-avoid">
            <span className="font-black block text-xs border-b border-slate-300 pb-0.5 mb-1 text-slate-900">
              1. التهيئة الحافزة والربط بالتعلم السابق (5 - 7 د):
            </span>
            <p className="pr-1.5">{plan.lesson_flow?.intro || 'مراجعة المفهوم السابق، طرح سؤال تفكير ناقد لربط الموضوع بالواقع.'}</p>
          </div>

          <div className="border border-slate-950 p-2 break-inside-avoid">
            <span className="font-black block text-xs border-b border-slate-300 pb-0.5 mb-1 text-slate-900">
              2. العرض والأنشطة والتدريس التفاعلي (25 د):
            </span>
            <p className="pr-1.5">{plan.lesson_flow?.activities || 'استخدام المحاكاة الرقمية، شرح القوانين، تنفيذ أنشطة المجموعات الطلابية وعروض الفيديو.'}</p>
            {strategies.length > 0 && (
              <div className="mt-1 text-[10px] font-bold text-slate-700">
                استراتيجيات التدريس: {strategies.join(' • ')}
              </div>
            )}
          </div>

          <div className="border border-slate-950 p-2 break-inside-avoid">
            <span className="font-black block text-xs border-b border-slate-300 pb-0.5 mb-1 text-slate-900">
              3. التقويم التكويني والختامي والواجب المنزلي (10 د):
            </span>
            <p className="pr-1.5">{plan.lesson_flow?.summary || plan.homework || 'حل تمارين الكتاب المدرسي وتكليف الطلاب بحل نموذج الأتمتة الوزاري في المنصة.'}</p>
          </div>

          {/* Remedial & Self-Reflection Box for MoE Supervisors */}
          <div className="border border-slate-950 p-2 min-h-[45px] break-inside-avoid">
            <span className="font-black block text-[10px] border-b border-slate-300 pb-0.5 mb-1 text-slate-800">
              التأمل الذاتي والمعالجة التربوية (ملاحظات المعلم حول استيعاب الطلاب والأنشطة العلاجية):
            </span>
            <p className="text-slate-400 text-[10px] italic pt-0.5">
              ____________________________________________________________________________________________________
            </p>
          </div>
        </div>

        {/* Official Inspection Signatures */}
        <div className="grid grid-cols-3 gap-3 pt-2 border-t-2 border-slate-950 text-[11px] text-center font-bold break-inside-avoid">
          <div>
            <span>توقيع المعلم المعتمد</span>
            <div className="h-7 mt-0.5 border-b border-dashed border-slate-400"></div>
          </div>
          <div>
            <span>توقيع الموجه التربوي الزائر</span>
            <div className="h-7 mt-0.5 border-b border-dashed border-slate-400"></div>
          </div>
          <div>
            <span>ختم وتوقيع الإدارة المدرسية</span>
            <div className="h-7 mt-0.5 border-b border-dashed border-slate-400"></div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
