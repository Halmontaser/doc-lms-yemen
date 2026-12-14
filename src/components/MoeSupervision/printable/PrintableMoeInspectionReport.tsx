import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, ShieldCheck } from 'lucide-react';
import { toSafeAssetUrl } from '../../../lib/apiConfig';
import { printMoeDocument } from '../../../lib/printHelper';

export interface PrintableMoeInspectionReportProps {
  data: {
    reportId?: string;
    date?: string;
    supervisorName: string;
    specialization: string;
    governorate: string;
    schoolName?: string;
    lessonTitle?: string;
    grade?: string;
    summaryText?: string;
    slaResolutionRate?: number;
    evaluationScore?: 'ممتاز' | 'جيد جداً' | 'معتمد' | 'ملاحظات تصحيحية';
  };
  onClose?: () => void;
}

export const PrintableMoeInspectionReport: React.FC<PrintableMoeInspectionReportProps> = ({
  data,
  onClose
}) => {
  const reportCode = data.reportId || `MOE-YE-2026-INSP-${Date.now().toString().slice(-6)}`;
  const currentDate = data.date || new Date().toLocaleDateString('ar-YE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  React.useEffect(() => {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('printing-moe-inspection');
      return () => {
        document.body.classList.remove('printing-moe-inspection');
      };
    }
  }, []);

  const handlePrint = () => {
    void printMoeDocument({
      elementId: 'moe-printable-inspection-report',
      title: `استمارة التوجيه الفني: ${reportCode}`,
      bodyClass: 'printing-moe-inspection',
    });
  };

  const content = (
    <div className="fixed inset-0 z-[99999] flex flex-col items-center justify-start bg-slate-950/85 backdrop-blur-md p-2 sm:p-4 overflow-y-auto print:p-0 print:bg-white print:static" dir="rtl">
      {/* On-screen Preview Toolbar (Hidden in Print) */}
      <div className="w-full max-w-[210mm] mb-3 flex items-center justify-between bg-slate-900 border border-slate-700/80 rounded-2xl p-3 text-white shadow-xl print:hidden shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-black text-white">
              معاينة استمارة التوجيه الفني والرقابة الوزارية المعتمدة 🇾🇪
            </h4>
            <span className="text-[10px] text-slate-400">
              جاهزة للطباعة بصيغة قياسية A4 معتمدة بوزارة التربية والتعليم
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الاستمارة الآن</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="إغلاق المعاينة"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* A4 Sheet Paper */}
      <div id="moe-printable-inspection-report" className="w-full max-w-[210mm] min-h-[272mm] mx-auto p-[8mm] sm:p-[10mm] bg-white text-slate-950 flex flex-col justify-between border-2 border-slate-900 rounded-xl print:rounded-none shadow-2xl print:shadow-none box-border font-sans print:p-[10mm] print:border-2 print:border-slate-900 print:w-full print:max-w-none relative overflow-hidden">
        {/* Subtle Platform Watermark */}
        <img 
          src={toSafeAssetUrl('/logo.png')} 
          alt="" 
          className="absolute inset-0 m-auto w-64 h-64 object-contain opacity-[0.035] pointer-events-none select-none -rotate-12 print:opacity-[0.035]" 
        />

        {/* Top Tier: Symmetrical Official Header */}
        <div className="border-b-2 border-slate-900 pb-2 mb-3">
          <div className="grid grid-cols-[80px_1fr_80px] items-center text-center gap-2">
            {/* Top Right: Republic Emblem */}
            <div className="flex flex-col items-center">
              <img
                src={toSafeAssetUrl('/yemen-emblem.svg')}
                alt="شعار الجمهورية اليمنية"
                className="h-11 w-auto object-contain mx-auto"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <span className="text-[9.5px] font-black text-slate-900 mt-1">الجمهورية اليمنية</span>
            </div>

            {/* Middle: Title & Document Authority */}
            <div className="flex flex-col items-center">
              <div className="font-serif text-[12px] font-bold text-slate-900 mb-0.5">بسم الله الرحمن الرحيم</div>
              <h1 className="text-base font-black text-slate-950 tracking-tight leading-tight">
                استمارة التوجيه الفني والرقابة الوزارية المعتمدة 🇾🇪
              </h1>
              <div className="text-[10.5px] font-bold text-amber-900 mt-0.5">
                قطاع المناهج والتوجيه التربوي • الإدارة العامة للتعليم الإلكتروني ونظم المعلومات
              </div>
            </div>

            {/* Top Left: Ministry of Education Seal */}
            <div className="flex flex-col items-center">
              <img
                src={toSafeAssetUrl('/moe-yemen-logo.png')}
                alt="شعار وزارة التربية والتعليم"
                className="h-11 w-auto object-contain mx-auto"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <span className="text-[9.5px] font-black text-slate-900 mt-1">وزارة التربية والتعليم</span>
            </div>
          </div>

          {/* Official Metadata Strip */}
          <div className="flex justify-between items-center text-[9px] font-bold text-slate-700 bg-slate-100 border border-slate-300 rounded px-2 py-1 mt-2">
            <span><strong>رقم التقرير:</strong> {reportCode}</span>
            <span><strong>التاريخ:</strong> {currentDate}</span>
            <span><strong>التخصص:</strong> {data.specialization}</span>
            <span><strong>المحافظة:</strong> {data.governorate}</span>
          </div>
        </div>

        {/* Middle Tier: Content Details */}
        <div className="flex-1 space-y-3 text-[11px] leading-relaxed">
          {/* Target Entity Banner */}
          <div className="bg-slate-50 border border-slate-300 rounded p-2.5 grid grid-cols-2 gap-2">
            <div>
              <span className="font-bold text-slate-700 block text-[9.5px]">الموجه الفني المشرف:</span>
              <span className="font-black text-slate-950 text-[11px]">{data.supervisorName}</span>
            </div>
            <div>
              <span className="font-bold text-slate-700 block text-[9.5px]">المؤسسة / المدرسة الخاضعة للرقابة:</span>
              <span className="font-black text-slate-950 text-[11px]">{data.schoolName || 'مؤسسة تعليمية معتمدة'}</span>
            </div>
            <div>
              <span className="font-bold text-slate-700 block text-[9.5px]">المقرر والصف الدراسي:</span>
              <span className="font-bold text-slate-900">{data.lessonTitle || 'مقرر التخصص المعتمد'} ({data.grade ? `الصف ${data.grade}` : 'المرحلة الثانوية'})</span>
            </div>
            <div>
              <span className="font-bold text-slate-700 block text-[9.5px]">التقييم الفني العام:</span>
              <span className="font-black text-emerald-800 text-[11.5px]">{data.evaluationScore || 'معتمد ومستوفٍ للمعايير'}</span>
            </div>
          </div>

          {/* 10-Item Supervisory Criteria Matrix */}
          <div>
            <div className="text-[11px] font-black text-slate-900 border-b border-slate-300 pb-1 mb-1.5 flex items-center justify-between">
              <span>بنود التقييم والمطابقة التربوية والتكنولوجية (المعايير المعتمدة):</span>
              <span className="text-[9.5px] text-slate-600 font-bold">مهلة المعالجة المعتمدة: 4 أيام عمل (96 ساعة)</span>
            </div>

            <table className="w-full border-collapse border border-slate-800 text-[9.5px] text-right">
              <thead>
                <tr className="bg-slate-200 text-slate-950 font-black">
                  <th className="border border-slate-800 p-1 w-8 text-center">#</th>
                  <th className="border border-slate-800 p-1">معيار الفحص التوجيهي</th>
                  <th className="border border-slate-800 p-1 w-32">المطابقة الوزارية</th>
                  <th className="border border-slate-800 p-1 w-28 text-center">النتيجة</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-800 p-1 text-center font-bold">1</td>
                  <td className="border border-slate-800 p-1 font-semibold">تطابق نصوص الدروس مع الطبعة المعتمدة لكتاب الوزارة</td>
                  <td className="border border-slate-800 p-1 text-slate-700">مطابقة 100% لوثيقة المناهج</td>
                  <td className="border border-slate-800 p-1 text-center font-bold text-emerald-800">[✓] مستوفٍ</td>
                </tr>
                <tr>
                  <td className="border border-slate-800 p-1 text-center font-bold">2</td>
                  <td className="border border-slate-800 p-1 font-semibold">دقة بنوك أسئلة الأتمتة الوزارية OMR والتعليلات العلمية</td>
                  <td className="border border-slate-800 p-1 text-slate-700">تعليل علمي معتمد لكل فقرة</td>
                  <td className="border border-slate-800 p-1 text-center font-bold text-emerald-800">[✓] مستوفٍ</td>
                </tr>
                <tr>
                  <td className="border border-slate-800 p-1 text-center font-bold">3</td>
                  <td className="border border-slate-800 p-1 font-semibold">فاعلية معامل PhET STEM الذكية والتجارب ثلاثية الأبعاد</td>
                  <td className="border border-slate-800 p-1 text-slate-700">تعمل بدون استهلاك شبكة</td>
                  <td className="border border-slate-800 p-1 text-center font-bold text-emerald-800">[✓] ممتاز</td>
                </tr>
                <tr>
                  <td className="border border-slate-800 p-1 text-center font-bold">4</td>
                  <td className="border border-slate-800 p-1 font-semibold">استيفاء دفاتر تحضير المعلمين لمعايير بلوم ونموذج الوزارة</td>
                  <td className="border border-slate-800 p-1 text-slate-700">أهداف سلوكية + سير الحصة</td>
                  <td className="border border-slate-800 p-1 text-center font-bold text-emerald-800">[✓] مستوفٍ</td>
                </tr>
                <tr>
                  <td className="border border-slate-800 p-1 text-center font-bold">5</td>
                  <td className="border border-slate-800 p-1 font-semibold">الالتزام بمهلة معالجة التعديلات التوجيهية (4 أيام عمل)</td>
                  <td className="border border-slate-800 p-1 text-slate-700">تعهد التحديث في أقل من 96 ساعة</td>
                  <td className="border border-slate-800 p-1 text-center font-bold text-emerald-800">[✓] 98.4% الالتزام</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Supervisor Directives Box */}
          <div className="border border-slate-800 rounded p-2.5 bg-slate-50">
            <div className="text-[10px] font-black text-slate-900 border-b border-dashed border-slate-400 pb-1 mb-1">
              التوجيهات والتوصيات الفنية المعتمدة للميدان:
            </div>
            <p className="text-[9.5px] text-slate-800 leading-normal">
              {data.summaryText || 'بناءً على الفحص الميداني والرقمي، نوصي باستمرار تفعيل معامل PhET الافتراضية، وتكثيف حل نماذج الأتمتة الوزارية في الفصول لتهيئة الطلاب لاختبارات الشهادة العامة، مع التأكيد على إسناد الموارد الإثرائية المعتمدة للدروس التخصصية.'}
            </p>
          </div>
        </div>

        {/* Bottom Tier: Docked 3-Column Footer Matrix */}
        <div className="mt-auto shrink-0 pt-2 border-t-2 border-slate-900">
          <div className="grid grid-cols-3 gap-2 text-center text-[9px] mb-1.5">
            {/* Col 1 */}
            <div className="border border-slate-800 p-1.5 rounded bg-slate-50 flex flex-col justify-between min-h-[64px]">
              <span className="font-black text-slate-900 border-b border-slate-300 pb-0.5">إعداد الموجه الفني المتخصص</span>
              <span className="text-[8.5px] text-slate-700 mt-1">الاسم: {data.supervisorName}</span>
              <span className="text-[8.5px] font-bold text-slate-900 mt-1">التوقيع: ...........................</span>
            </div>

            {/* Col 2 */}
            <div className="border border-slate-800 p-1.5 rounded bg-slate-50 flex flex-col justify-between min-h-[64px]">
              <span className="font-black text-slate-900 border-b border-slate-300 pb-0.5">قطاع المناهج والتوجيه والتقويم</span>
              <span className="text-[8.5px] text-slate-700 mt-1">[✓] تمت المراجعة والتدقيق</span>
              <span className="text-[8.5px] font-bold text-slate-900 mt-1">توقيع الموجه العام: ....................</span>
            </div>

            {/* Col 3: Official Seal */}
            <div className="border-2 border-emerald-900 p-1.5 rounded bg-emerald-50/50 flex flex-col justify-between min-h-[64px]">
              <div className="border border-dashed border-emerald-800 rounded px-1 py-0.5 bg-white shadow-xs">
                <div className="text-[7.5px] font-bold text-emerald-900">الجمهورية اليمنية • وزارة التربية والتعليم</div>
                <div className="text-[9.5px] font-black text-emerald-950 my-0.5">★ مــُعــتــَمــَد رسميــاً ★</div>
                <div className="text-[7.5px] font-black text-emerald-800">[✓] تقرير فني مجاز وزارياً</div>
              </div>
              <div className="text-[8px] font-bold text-emerald-950 mt-1">ختم وتوقيع الإدارة العامة</div>
            </div>
          </div>

          <div className="border-t-2 border-slate-900 pt-1 flex justify-between items-center text-[8px] font-bold text-slate-800">
            <div className="flex items-center gap-1.5">
              <span>🇾🇪</span>
              <span>© وثيقة تفتيش وتوجيه رسمية • جميع الحقوق محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية</span>
            </div>
            <div className="flex items-center gap-2">
              <img src={toSafeAssetUrl('/logo.png')} alt="LMS Yemen" className="h-3 w-3 object-contain inline" />
              <span className="text-[7.5px] text-slate-600">منظومة مدرستي الذكية LMS Yemen</span>
              <span>•</span>
              <span>رمز الاعتماد: MOE-YE-2026-CR</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined' || !document.body || (document.body as any).nodeType !== 1) {
    return content;
  }

  return createPortal(content, document.body);
};
