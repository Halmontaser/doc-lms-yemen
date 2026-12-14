import React from 'react';
import { createPortal } from 'react-dom';
import type { LessonPlan } from '../../services/teacherService';
import { toSafeAssetUrl } from '../../lib/apiConfig';

interface PrintableLessonPlanProps {
  plan: LessonPlan | null;
}

export const PrintableLessonPlan: React.FC<PrintableLessonPlanProps> = ({ plan }) => {
  if (!plan) return null;
  if (typeof document === 'undefined') return null;

  const isTraditional = plan.teaching_mode === 'traditional';
  const schoolName = plan.school_name?.trim() || 'المدرسة الرقمية الذكية';
  const objectives = plan.learning_objectives || [];
  const defaultTeachingAids = isTraditional
    ? 'الكتاب المدرسي، السبورة، الطباشير / أقلام السبورة، الوسائل التعليمية الصفية'
    : 'الكتاب المدرسي، السبورة، شاشة العرض، محاكاة PhET الرقمية';
  const teachingAids = plan.teaching_aids && plan.teaching_aids.length > 0
    ? plan.teaching_aids.join('، ')
    : defaultTeachingAids;
  const defaultActivities = isTraditional
    ? 'شرح الدرس على السبورة، المناقشة الصفية التفاعلية، وتنفيذ أنشطة المجموعات والتمارين الصفية.'
    : 'استخدام المحاكاة الرقمية، شرح القوانين، تنفيذ أنشطة المجموعات الطلابية وعروض الفيديو.';
  const defaultSummary = isTraditional
    ? 'حل تمارين الكتاب المدرسي ومراجعة المفاهيم الأساسية مع تكليف الطلاب بواجب منزلي في الدفتر.'
    : 'حل تمارين الكتاب المدرسي وتكليف الطلاب بحل نموذج الأتمتة الوزاري في المنصة.';
  const strategies = plan.teaching_strategies || [];

  return createPortal(
    <div
      id="moe-printable-lesson-plan"
      className="fixed inset-0 z-[999999] bg-white text-slate-950 p-0 overflow-y-auto hidden print:block font-serif text-right"
      dir="rtl"
    >
      <div className="w-full max-w-[210mm] min-h-[272mm] mx-auto border-2 border-slate-950 p-3 sm:p-4 rounded-none bg-white text-slate-950 shadow-none moe-page-container flex flex-col justify-between relative overflow-hidden">
        {/* Subtle Platform Logo Watermark */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-[0.035] select-none -rotate-12 z-0">
          <img src={toSafeAssetUrl('/logo.png')} alt="" className="w-80 h-80 object-contain grayscale" />
        </div>

        {/* TOP TIER: Official Header & Metadata */}
        <div className="shrink-0 space-y-2">
          {/* MoE Official Header with Dual Logos */}
          <div className="border-b-2 border-slate-950 pb-2 break-inside-avoid">
            <div className="flex justify-between items-center gap-3">
              {/* Right: Yemen Emblem & Republic */}
              <div className="flex flex-col items-center w-24 shrink-0 text-center">
                <img
                  src={toSafeAssetUrl('/yemen-emblem.svg')}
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
                  src={toSafeAssetUrl('/moe-yemen-logo.png')}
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
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-24">المدرسة / المجمع التربوي:</td>
                <td className="border border-slate-950 p-1.5 font-bold" colSpan={3}>{schoolName}</td>
                <td className="border border-slate-950 p-1.5 font-bold bg-slate-100 w-20">نمط التحضير:</td>
                <td className="border border-slate-950 p-1.5 font-bold">{isTraditional ? 'التحضير الصفي التقليدي' : 'التعليم التفاعلي الذكي'}</td>
              </tr>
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
        </div>

        {/* MIDDLE TIER: Core Instructional Plan Flow (Expands vertically) */}
        <div className="flex-1 space-y-2 my-1.5 text-[11px] leading-snug">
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
              {isTraditional
                ? '2. العرض والأنشطة والتدريس الصفي (25 د):'
                : '2. العرض والأنشطة والتدريس التفاعلي (25 د):'}
            </span>
            <p className="pr-1.5">{plan.lesson_flow?.activities || defaultActivities}</p>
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
            <p className="pr-1.5">{plan.lesson_flow?.summary || plan.homework || defaultSummary}</p>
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

        {/* BOTTOM TIER: Fixed Position Official Approval, Signatures & Accreditation */}
        <div className="shrink-0 mt-auto pt-2 space-y-1 moe-printable-footer break-inside-avoid">
          {/* Official Inspection Signatures & Approval Stamp */}
          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t-2 border-slate-950 text-[10px] text-center font-bold break-inside-avoid">
            {/* Column 1: Teacher Preparation & Signature */}
            <div className="flex flex-col justify-between border border-slate-950 p-2 rounded bg-slate-50/60">
              <div>
                <span className="block text-[11px] font-black text-slate-900 border-b border-slate-300 pb-0.5 mb-1">
                  إعداد المعلم المعتمد
                </span>
                <p className="text-[10px] text-slate-700 font-semibold text-right pr-1">
                  المادة: {plan.subject || 'المنهاج الوزاري'}
                </p>
              </div>
              <div className="mt-2 pt-1 border-t border-dashed border-slate-400 text-[10px] text-slate-800">
                <div className="flex justify-between items-center text-[9px] px-0.5">
                  <span>التوقيع: ....................</span>
                  <span>التاريخ: ___ / ___ / 2026م</span>
                </div>
              </div>
            </div>

            {/* Column 2: Educational Supervisor Review */}
            <div className="flex flex-col justify-between border border-slate-950 p-2 rounded bg-slate-50/60">
              <div>
                <span className="block text-[11px] font-black text-slate-900 border-b border-slate-300 pb-0.5 mb-1">
                  التوجيه والرقابة التربوية
                </span>
                <div className="flex items-center justify-center gap-1.5 text-[9px] font-bold text-slate-800 my-0.5">
                  <span>التقويم:</span>
                  <span>[  ] ممتاز</span>
                  <span>[  ] جيد جداً</span>
                  <span>[  ] معتمد</span>
                </div>
              </div>
              <div className="mt-2 pt-1 border-t border-dashed border-slate-400 text-[10px] text-slate-800">
                <div className="flex justify-between items-center text-[9px] px-0.5">
                  <span>توقيع الموجه: ....................</span>
                  <span>التاريخ: ___ / ___ / 2026م</span>
                </div>
              </div>
            </div>

            {/* Column 3: Official Approval Seal & Endorsement */}
            <div className="flex flex-col justify-between border-2 border-emerald-950 p-2 rounded bg-emerald-50/40 relative">
              <div>
                <span className="block text-[11px] font-black text-emerald-950 border-b border-emerald-900/30 pb-0.5 mb-1">
                  المصادقة والاعتماد الرسمي
                </span>
                
                {/* Authentic Official Approval Stamp Badge */}
                <div className="my-0.5 border border-dashed border-emerald-800/80 rounded px-1.5 py-0.5 bg-white text-center shadow-xs">
                  <div className="text-[8.5px] font-bold text-emerald-900 leading-tight">الجمهورية اليمنية • وزارة التربية والتعليم</div>
                  <div className="flex items-center justify-center gap-1 my-0.5">
                    <span className="text-emerald-700 text-[10px]">★</span>
                    <span className="text-[11px] font-black tracking-wider text-emerald-950 border-y border-emerald-900/40 px-1.5 py-0.2">
                      مــُعــتــَمــَد رسميــاً
                    </span>
                    <span className="text-emerald-700 text-[10px]">★</span>
                  </div>
                  <div className="text-[8.5px] font-black text-emerald-800 leading-tight">
                    [✓] مصادق ومستوفٍ للمعايير التوجيهية
                  </div>
                </div>
              </div>

              <div className="mt-1 pt-1 border-t border-dashed border-emerald-900/40 text-[9px] text-emerald-950 font-bold">
                <div className="flex justify-between items-center px-0.5">
                  <span>ختم وتوقيع الإدارة: ...............</span>
                  <span>___ / ___ / 2026م</span>
                </div>
              </div>
            </div>
          </div>

          {/* Accreditation Footer Strip & Symmetrical Platform Side Note */}
          <div className="pt-1.5 border-t border-slate-300 flex justify-between items-center text-[8.5px] font-bold text-slate-800 break-inside-avoid">
            <div className="flex items-center gap-1.5">
              <span>🇾🇪</span>
              <span>© جميع حقوق المناهج والوثائق التعليمية محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700">
              <img src={toSafeAssetUrl('/logo.png')} alt="LMS Yemen" className="h-3.5 w-3.5 object-contain" />
              <span>
                {isTraditional
                  ? 'وثيقة تحضير صفي معتمدة • رمز الاعتماد: MOE-YE-2026-CR'
                  : 'مؤتمت عبر منصة مدرستي الذكية (LMS Yemen) • رمز الاعتماد: MOE-YE-2026-CR'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
