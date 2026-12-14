import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, Sparkles, CheckCircle2 } from 'lucide-react';
import QRCode from 'qrcode';
import { toSafeAssetUrl } from '../../lib/apiConfig';
import { printMoeDocument } from '../../lib/printHelper';

export interface PrintableVoucherItem {
  code: string;
  planName?: string;
  durationDays?: number;
  schoolName?: string;
  serialNumber?: string;
  priceYer?: number;
}

export interface PrintableVouchersSheetProps {
  vouchers: PrintableVoucherItem[];
  schoolName?: string;
  batchId?: string;
  planName?: string;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Generate real scannable QR code SVG for offline printable cards
 */
const ScannableQrSvg: React.FC<{ value: string; size?: number }> = ({ value, size = 54 }) => {
  const [svgString, setSvgString] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    const url = `https://lms.yemen/redeem?code=${encodeURIComponent(value)}`;
    QRCode.toString(url, {
      type: 'svg',
      margin: 1,
      width: size,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    }, (err, svg) => {
      if (!err && svg && isMounted) {
        setSvgString(svg);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [value, size]);

  if (!svgString) {
    return (
      <div 
        style={{ width: size, height: size }} 
        className="shrink-0 bg-slate-100 border border-slate-300 rounded flex items-center justify-center text-[8px] text-slate-400 font-mono"
      >
        QR
      </div>
    );
  }

  return (
    <div 
      className="shrink-0 inline-block [&>svg]:w-full [&>svg]:h-full"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: svgString }} 
    />
  );
};

export const PrintableVouchersSheet: React.FC<PrintableVouchersSheetProps> = ({
  vouchers,
  schoolName = 'مدارس اليمن النموذجية',
  batchId,
  planName = 'باقة التفوق الفصلي والامتحانات',
  isOpen,
  onClose
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('printing-moe-vouchers');
    } else {
      document.body.classList.remove('printing-moe-vouchers');
    }
    return () => {
      document.body.classList.remove('printing-moe-vouchers');
    };
  }, [isOpen]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const handlePrint = () => {
    void printMoeDocument({
      elementId: 'moe-printable-vouchers-sheet',
      title: `كروت شحن واشتراكات: ${schoolName}`,
      bodyClass: 'printing-moe-vouchers',
    });
  };

  // Group vouchers into pages of 6 cards each (3 rows x 2 cols)
  const pageSize = 6;
  const pages: PrintableVoucherItem[][] = [];
  for (let i = 0; i < vouchers.length; i += pageSize) {
    pages.push(vouchers.slice(i, i + pageSize));
  }

  return (
    <>
      {/* ── ON-SCREEN MODAL PREVIEW ── */}
      <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
        <div className="bg-slate-900 border border-sky-500/30 rounded-3xl p-6 max-w-2xl w-full space-y-5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">معاينة طباعة كروت المقصف المعتمدة (A4)</h3>
                <p className="text-xs text-slate-400">
                  عدد الكروت: <span className="text-sky-400 font-bold">{vouchers.length} كرت</span> • مقسمة على {pages.length} صفحة A4 (6 كروت/صفحة)
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-xl hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 text-xs text-slate-300 space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>جاهزة للطباعة والتوزيع الفوري في المقصف المدرسي 🇾🇪</span>
            </div>
            <p className="text-slate-400 leading-relaxed text-[11px]">
              تتوافق الصفحة مع معيار الوزارة A4 بدقة متناهية، وتحتوي كل بطاقة على ترويسة الجمهورية، الشعار المزدوج، كود الشحن المميز بخط عريض، وكود QR لمسحه مباشرة عبر الهاتف الذكي للطالب.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              onClick={handlePrint}
              className="px-6 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-sky-500/20"
            >
              <Printer className="w-4 h-4" />
              <span>بدء أمر الطباعة الآن (Print A4)</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── OFFICIAL PRINT PORTAL (VISIBLE ONLY IN PRINT) ── */}
      {createPortal(
        <div
          id="moe-printable-vouchers-sheet"
          className="fixed inset-0 z-[999999] bg-white text-slate-950 p-0 overflow-y-auto hidden print:block font-serif text-right"
          dir="rtl"
        >
          <style>{`
            @page {
              size: A4 portrait;
              margin: 8mm 6mm !important;
            }
          `}</style>
          {pages.map((pageVouchers, pageIdx) => (
            <div
              key={pageIdx}
              className="w-full max-w-[210mm] min-h-[272mm] moe-page-container mx-auto p-3 sm:p-4 bg-white text-slate-950 shadow-none flex flex-col justify-between break-after-page"
              style={{ pageBreakAfter: pageIdx < pages.length - 1 ? 'always' : 'auto' }}
            >
              {/* PAGE HEADER */}
              <div className="border-b-2 border-slate-950 pb-2 mb-3">
                <div className="flex justify-between items-center gap-3">
                  <div className="flex flex-col items-center w-24 shrink-0 text-center">
                    <img
                      src={toSafeAssetUrl('/yemen-emblem.svg')}
                      alt="شعار الجمهورية اليمنية"
                      className="h-8 w-auto max-w-[50px] object-contain mb-0.5 mx-auto"
                      loading="eager"
                    />
                    <span className="text-[9px] font-black text-slate-950 leading-tight">الجمهورية اليمنية</span>
                  </div>

                  <div className="flex-1 text-center space-y-0.5">
                    <span className="text-[10px] font-bold block text-slate-800">بسم الله الرحمن الرحيم</span>
                    <h2 className="text-sm font-black tracking-wide text-slate-950">
                      وزارة التربية والتعليم • كروت اشتراك وشحن الرصيد المدرسي المعتمدة 🇾🇪
                    </h2>
                    <div className="text-[9px] text-slate-700">
                      مدرسة: <span className="font-bold text-slate-950">{schoolName}</span> • الدفعة: <span className="font-mono font-bold">{batchId || 'BATCH-2026'}</span> • صفحة {pageIdx + 1} من {pages.length}
                    </div>
                  </div>

                  <div className="flex flex-col items-center w-24 shrink-0 text-center">
                    <img
                      src={toSafeAssetUrl('/moe-yemen-logo.png')}
                      alt="شعار وزارة التربية والتعليم"
                      className="h-8 w-8 object-contain mb-0.5 mx-auto"
                      loading="eager"
                    />
                    <span className="text-[9px] font-black text-slate-950 leading-tight">وزارة التربية والتعليم</span>
                  </div>
                </div>
              </div>

              {/* 3 ROWS x 2 COLS VOUCHERS GRID */}
              <div className="grid grid-cols-2 gap-3 flex-1 content-start">
                {pageVouchers.map((voucher, idx) => {
                  const cardPlan = voucher.planName || planName;
                  const cardSchool = voucher.schoolName || schoolName;
                  const serialNum = voucher.serialNumber || `SN-${String((pageIdx * pageSize) + idx + 1).padStart(4, '0')}`;

                  return (
                    <div
                      key={voucher.code}
                      className="border-2 border-dashed border-slate-700 p-3 rounded-lg relative flex flex-col justify-between bg-white text-slate-950 break-inside-avoid"
                      style={{ minHeight: '80mm' }}
                    >
                      {/* CUT GUIDE ICON */}
                      <span className="absolute -top-2.5 right-4 bg-white px-1 text-[10px] text-slate-500 font-mono">
                        ✂️ قص على الخط
                      </span>

                      {/* CARD MINI HEADER */}
                      <div className="flex items-center justify-between border-b border-slate-300 pb-1.5">
                        <div className="flex items-center gap-1.5">
                          <img src={toSafeAssetUrl('/yemen-emblem.svg')} alt="شعار" className="h-5 w-auto object-contain" />
                          <div className="leading-tight">
                            <span className="text-[8px] font-bold text-slate-600 block">منصة اليمن التعليمية</span>
                            <span className="text-[9px] font-black text-slate-950 block">{cardSchool}</span>
                          </div>
                        </div>
                        <span className="text-[8px] font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded border border-slate-300">
                          {serialNum}
                        </span>
                      </div>

                      {/* CARD DETAILS */}
                      <div className="my-1.5 space-y-1">
                        <div className="text-[10px] font-black text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
                          ★ {cardPlan}
                        </div>

                        {/* PIN VOUCHER CODE BOX */}
                        <div className="bg-slate-50 border-2 border-slate-900 rounded p-2 text-center my-2">
                          <span className="text-[8px] text-slate-600 block mb-0.5 font-bold">كود الشحن والتفعيل الفوري (PIN):</span>
                          <span className="text-base font-mono font-black text-slate-950 tracking-widest select-all block" dir="ltr">
                            {voucher.code}
                          </span>
                        </div>
                      </div>

                      {/* CARD FOOTER WITH QR & INSTRUCTIONS */}
                      <div className="flex items-end justify-between pt-1 border-t border-slate-200 gap-2">
                        <div className="space-y-0.5 flex-1">
                          <span className="text-[8px] font-black text-slate-900 block">طريقة الشحن والتفعيل:</span>
                          <ol className="text-[7.5px] text-slate-700 leading-tight list-decimal pr-3 space-y-0.5">
                            <li>ادخل إلى حسابك في منصة اليمن التعليمية.</li>
                            <li>انقر على "شحن الرصيد / كروت المقصف".</li>
                            <li>أدخل الكود أعلاه أو امسح الباركود مباشرة.</li>
                          </ol>
                          <span className="text-[7px] text-slate-500 block mt-1">صالح للاستخدام لمرة واحدة فقط • احفظ الكرت بأمان</span>
                        </div>

                        <div className="text-center">
                          <ScannableQrSvg value={voucher.code} size={54} />
                          <span className="text-[6.5px] text-slate-600 block mt-0.5 font-mono">مسح مباشر</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* PAGE FOOTER DOCKED AT BOTTOM */}
              <div className="border-t border-slate-400 pt-1.5 mt-2 flex justify-between items-center text-[8px] text-slate-700 shrink-0 font-bold">
                <div className="flex items-center gap-1.5">
                  <span>🇾🇪</span>
                  <span>© وثيقة بطاقات شحن معتمدة من وزارة التربية والتعليم - قطاع المناهج والتوجيه والتقويم</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700">
                  <img src={toSafeAssetUrl('/logo.png')} alt="" className="h-3.5 w-3.5 object-contain" />
                  <span>أتمتة وتوليد رقمي عبر منصة مدرستي الذكية (LMS Yemen)</span>
                </div>
              </div>
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  );
};
