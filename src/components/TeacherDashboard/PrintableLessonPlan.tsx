import React from 'react';
import type { LessonPlan } from '../../services/teacherService';

interface PrintableLessonPlanProps {
  plan: LessonPlan | null;
}

export const PrintableLessonPlan: React.FC<PrintableLessonPlanProps> = ({ plan }) => {
  if (!plan) return null;

  const objectives = plan.learning_objectives || [];
  const teachingAids = plan.teaching_aids && plan.teaching_aids.length > 0 
    ? plan.teaching_aids.join('، ') 
    : 'الكتاب المدرسي، السبورة، شاشة العرض، محاكاة PhET الرقمية';
  const strategies = plan.teaching_strategies || [];

  return (
    <div
      id="moe-printable-lesson-plan"
      className="fixed inset-0 z-[999999] bg-white text-slate-950 p-6 md:p-10 overflow-y-auto hidden print:block font-serif text-right"
      dir="rtl"
    >
      <div className="max-w-4xl mx-auto border-2 border-slate-950 p-6 rounded-none space-y-4 bg-white text-slate-950 shadow-none">
        {/* MoE Official Header with Dual Logos */}
        <div className="border-b-2 border-slate-950 pb-3">
          <div className="flex justify-between items-center gap-4">
            {/* Right: Yemen Emblem & Republic */}
            <div className="flex flex-col items-center w-28 shrink-0 text-center">
              <img
                src="/yemen-emblem.svg"
                alt="شعار الجمهورية اليمنية"
                className="w-16 h-10 object-contain mb-1"
                loading="eager"
              />
              <span className="text-[11px] font-black text-slate-950 leading-tight">الجمهورية اليمنية</span>
            </div>

            {/* Center: Basmala and Document Title */}
            <div className="flex-1 text-center space-y-0.5">
              <span className="text-xs font-bold block text-slate-800">بسم الله الرحمن الرحيم</span>
              <h2 className="text-lg font-black tracking-wide text-slate-950">
                دفتر التحضير والتدريس النموذجي اليومي للمعلم
              </h2>
              <div className="text-[11px] font-semibold text-slate-700">
                وفق معايير التوجيه التربوي والتقويم المعتمدة 🇾🇪
              </div>
            </div>

            {/* Left: Ministry of Education Logo & Ministry Name */}
            <div className="flex flex-col items-center w-28 shrink-0 text-center">
              <img
                src="/moe-yemen-logo.png"
                alt="شعار وزارة التربية والتعليم"
                className="w-12 h-12 object-contain mb-1"
                loading="eager"
              />
              <span className="text-[11px] font-black text-slate-950 leading-tight">وزارة التربية والتعليم</span>
            </div>
          </div>
        </div>

        {/* Administrative Metadata Grid */}
        <table className="w-full border-collapse border border-slate-950 text-xs">
          <tbody>
            <tr>
              <td className="border border-slate-950 p-2 font-bold bg-slate-50 w-24">المادة:</td>
              <td className="border border-slate-950 p-2">{plan.subject || 'المنهاج الوزاري'}</td>
              <td className="border border-slate-950 p-2 font-bold bg-slate-50 w-24">الصف والشعبة:</td>
              <td className="border border-slate-950 p-2">الصف {plan.grade || '—'} / شعبة (أ)</td>
              <td className="border border-slate-950 p-2 font-bold bg-slate-50 w-24">الحصة:</td>
              <td className="border border-slate-950 p-2">الحصة الثالثة</td>
            </tr>
            <tr>
              <td className="border border-slate-950 p-2 font-bold bg-slate-50">عنوان الدرس:</td>
              <td className="border border-slate-950 p-2 font-bold" colSpan={3}>{plan.title}</td>
              <td className="border border-slate-950 p-2 font-bold bg-slate-50">الزمن:</td>
              <td className="border border-slate-950 p-2">{plan.duration_minutes || 45} دقيقة</td>
            </tr>
            <tr>
              <td className="border border-slate-950 p-2 font-bold bg-slate-50">اليوم والتاريخ:</td>
              <td className="border border-slate-950 p-2" colSpan={3}>____ / ____ / 1448هـ  الموافق  ____ / ____ / 2026م</td>
              <td className="border border-slate-950 p-2 font-bold bg-slate-50">الوسائل:</td>
              <td className="border border-slate-950 p-2">{teachingAids}</td>
            </tr>
          </tbody>
        </table>

        {/* Core Instructional Plan Flow */}
        <div className="space-y-3 text-xs leading-relaxed">
          <div className="border border-slate-950 p-3">
            <span className="font-black block text-sm border-b border-slate-400 pb-1 mb-2">الأهداف السلوكية الإجرائية (معرفي / مهاري / وجداني):</span>
            {objectives.length > 0 ? (
              <ol className="list-decimal list-inside space-y-1.5 pr-2">
                {objectives.map((obj, i) => (
                  <li key={i} className="font-medium">{obj}</li>
                ))}
              </ol>
            ) : (
              <p className="text-slate-500 italic pr-2">يتوقع من الطالب بعد نهاية الدرس أن يستوعب المفاهيم الأساسية ويطبقها بدقة.</p>
            )}
          </div>

          <div className="border border-slate-950 p-3">
            <span className="font-black block text-sm border-b border-slate-400 pb-1 mb-2">1. التهيئة الحافزة والربط بالتعلم السابق (5 - 7 د):</span>
            <p className="pr-2">{plan.lesson_flow?.intro || 'مراجعة المفهوم السابق، طرح سؤال تفكير ناقد لربط الموضوع بالواقع.'}</p>
          </div>

          <div className="border border-slate-950 p-3">
            <span className="font-black block text-sm border-b border-slate-400 pb-1 mb-2">2. العرض والأنشطة والتدريس التفاعلي (25 د):</span>
            <p className="pr-2">{plan.lesson_flow?.activities || 'استخدام المحاكاة الرقمية، شرح القوانين، تنفيذ أنشطة المجموعات الطلابية وعروض الفيديو.'}</p>
            {strategies.length > 0 && (
              <div className="mt-2 text-[11px] font-bold text-slate-700">
                استراتيجيات التدريس: {strategies.join(' • ')}
              </div>
            )}
          </div>

          <div className="border border-slate-950 p-3">
            <span className="font-black block text-sm border-b border-slate-400 pb-1 mb-2">3. التقويم التكويني والختامي والواجب المنزلي (10 د):</span>
            <p className="pr-2">{plan.lesson_flow?.summary || plan.homework || 'حل تمارين الكتاب المدرسي وتكليف الطلاب بحل نموذج الأتمتة الوزاري في المنصة.'}</p>
          </div>

          {/* Remedial & Self-Reflection Box for MoE Supervisors */}
          <div className="border border-slate-950 p-3 min-h-[70px]">
            <span className="font-black block text-xs border-b border-slate-400 pb-1 mb-1">التأمل الذاتي والمعالجة التربوية (ملاحظات المعلم حول استيعاب الطلاب والأنشطة العلاجية):</span>
            <p className="text-slate-400 text-[11px] italic pt-1">
              ____________________________________________________________________________________________________
            </p>
          </div>
        </div>

        {/* Official Inspection Signatures */}
        <div className="grid grid-cols-3 gap-4 pt-4 border-t-2 border-slate-950 text-xs text-center font-bold">
          <div>
            <span>توقيع المعلم المعتمد</span>
            <div className="h-10 mt-1 border-b border-dashed border-slate-400"></div>
          </div>
          <div>
            <span>توقيع الموجه التربوي الزائر</span>
            <div className="h-10 mt-1 border-b border-dashed border-slate-400"></div>
          </div>
          <div>
            <span>ختم وتوقيع الإدارة المدرسية</span>
            <div className="h-10 mt-1 border-b border-dashed border-slate-400"></div>
          </div>
        </div>
      </div>
    </div>
  );
};
