import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, Award, CheckCircle, Share2, Printer, Download, 
  Sparkles, ExternalLink, ShieldCheck, Gem, GraduationCap 
} from 'lucide-react';

export interface MinisterialCertificateData {
  studentName: string;
  subjectTitle: string;
  gradeLevel: string;
  score: number;
  totalQuestions?: number;
  correctAnswers?: number;
  certNumber: string;
  issueDate?: string;
  pointsEarned?: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  certificate: MinisterialCertificateData;
}

export const MinisterialCertificateModal: React.FC<Props> = ({
  isOpen,
  onClose,
  certificate
}) => {
  const certRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const score = Math.round(certificate.score);
  const getRating = (s: number) => {
    if (s >= 90) return { text: 'ممتاز مع مرتبة الشرف', color: 'text-amber-500 dark:text-amber-400', badge: 'bg-amber-100 text-amber-900 border-amber-300' };
    if (s >= 80) return { text: 'جيد جداً مرتفع', color: 'text-emerald-500 dark:text-emerald-400', badge: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
    if (s >= 70) return { text: 'جيد جداً', color: 'text-teal-500 dark:text-teal-400', badge: 'bg-teal-100 text-teal-900 border-teal-300' };
    if (s >= 60) return { text: 'جيد', color: 'text-blue-500 dark:text-blue-400', badge: 'bg-blue-100 text-blue-900 border-blue-300' };
    return { text: 'ناجح', color: 'text-slate-500 dark:text-slate-400', badge: 'bg-slate-100 text-slate-900 border-slate-300' };
  };

  const rating = getRating(score);
  const issueDate = certificate.issueDate || new Date().toLocaleDateString('ar-YE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = () => {
    const message = 
`🇾🇪 *شهادة تفوق واجتياز الاختبار الوزاري المؤتمت* 🎖️\n` +
`ألف مبروك للبطل: *${certificate.studentName}*\n` +
`المادة: *${certificate.subjectTitle}*\n` +
`المرحلة: *${certificate.gradeLevel}*\n` +
`-----------------------------------------\n` +
`🏆 النتيجة المحققة: *${score}%* (${rating.text})\n` +
`💎 رصيد نقاط الإنجاز المكتسب: *+${certificate.pointsEarned || 50} نقطة*\n` +
`📜 رقم الاعتماد الأكاديمي: *${certificate.certNumber}*\n` +
`-----------------------------------------\n` +
`تم الاختبار عبر منصة *المتأهب* ونظام *LMS Yemen* للامتحانات الوزارية المحاكية.\n` +
`🔗 للتحقق والتفاصيل: https://lms-yemen.com`;

    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/?text=${encoded}`, '_blank');
  };

  return (
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-[999] flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto print:p-0 print:bg-white print:fixed print:inset-0"
        dir="rtl"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-slate-900 text-white rounded-3xl border border-amber-500/30 shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col relative print:border-none print:shadow-none print:bg-white print:text-black print:max-w-none print:rounded-none"
        >
          {/* Action Header Bar (Hidden on Print) */}
          <div className="p-4 bg-slate-950/80 border-b border-white/10 flex items-center justify-between print:hidden">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
                <Award className="w-5 h-5" />
              </div>
              <span className="font-black text-sm text-white">شهادة التفوق الوزارية المؤتمتة</span>
              {certificate.pointsEarned && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                  <span>+{certificate.pointsEarned} نقطة</span>
                  <Gem className="w-3 h-3" />
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleShareWhatsApp}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-emerald-600/20"
                title="مشاركة على واتساب"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>واتساب 📲</span>
              </button>

              <button
                onClick={handlePrint}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all flex items-center gap-1.5 border border-white/10"
                title="طباعة الشهادة"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة / PDF 🖨️</span>
              </button>

              <button
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Printable Certificate Body */}
          <div className="p-6 sm:p-10 flex flex-col items-center text-center bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 print:bg-white print:text-black">
            <div 
              ref={certRef}
              className="w-full border-4 border-double border-amber-500/40 rounded-2xl p-6 sm:p-10 relative bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/5 via-transparent to-transparent print:border-amber-700"
            >
              {/* Corner Ornaments */}
              <div className="absolute top-2 right-2 text-amber-500/40 text-xl select-none">❖</div>
              <div className="absolute top-2 left-2 text-amber-500/40 text-xl select-none">❖</div>
              <div className="absolute bottom-2 right-2 text-amber-500/40 text-xl select-none">❖</div>
              <div className="absolute bottom-2 left-2 text-amber-500/40 text-xl select-none">❖</div>

              {/* Official Header */}
              <div className="space-y-1 mb-6">
                <div className="flex items-center justify-center gap-3 mb-2">
                  <span className="text-2xl">🇾🇪</span>
                  <div className="h-4 w-px bg-amber-500/40"></div>
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-widest print:text-amber-800">
                    الجمهورية اليمنية • وزارة التربية والتعليم
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white print:text-black">
                  شهادة اجتياز وتفوق في الاختبار الوزاري المؤتمت
                </h1>
                <p className="text-xs text-slate-400 print:text-slate-600">
                  منصة المتأهب للامتحانات الوزارية • نظام LMS Yemen للتعليم الذكي
                </p>
              </div>

              {/* Certificate Text Body */}
              <div className="space-y-4 my-8 text-sm sm:text-base leading-relaxed text-slate-300 print:text-black">
                <p>تشهد إدارة منصة المنهج اليمني بأن الطالب / الطالبة:</p>
                <div className="py-2">
                  <span className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 border-b-2 border-amber-500/40 pb-1 px-4 inline-block print:text-black print:bg-none">
                    {certificate.studentName}
                  </span>
                </div>
                <p>
                  قد خاض بنجاح الامتحان الوزاري التجريبي المحاكي لمادة:
                  <br />
                  <strong className="text-white text-lg font-bold print:text-black">
                    {certificate.subjectTitle}
                  </strong>
                  {' '}({certificate.gradeLevel})
                </p>

                {/* Score & Rating Pill */}
                <div className="my-6 inline-flex flex-col sm:flex-row items-center justify-center gap-4 bg-slate-950/60 print:bg-slate-50 border border-amber-500/30 rounded-2xl p-4 sm:px-8">
                  <div className="text-center sm:text-right">
                    <span className="text-xs text-slate-400 block mb-0.5">الدرجة المكتسبة:</span>
                    <span className="text-3xl sm:text-4xl font-black text-amber-400 print:text-amber-800">
                      {score}%
                    </span>
                  </div>
                  <div className="h-8 w-px bg-white/10 hidden sm:block"></div>
                  <div className="text-center sm:text-right">
                    <span className="text-xs text-slate-400 block mb-0.5">التقدير العام:</span>
                    <span className="text-base font-extrabold text-white print:text-black">
                      {rating.text}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-400 max-w-lg mx-auto print:text-slate-600">
                  تم التصحيح والتحقق آلياً وفق معايير ونماذج بنك الأسئلة الوزارية المؤتمتة، وأثبت الطالب كفاءة واستعداداً عالياً لخوض الامتحانات النهائية.
                </p>
              </div>

              {/* Bottom Official Seals & Verification */}
              <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs print:border-slate-300">
                <div className="text-right text-slate-400 print:text-black space-y-1">
                  <div>تاريخ الإصدار: <span className="text-slate-200 font-bold">{issueDate}</span></div>
                  <div>رقم الشهادة: <code className="text-amber-400 font-mono font-bold">{certificate.certNumber}</code></div>
                </div>

                {/* Official Gold Stamp */}
                <div className="flex items-center gap-2 border-2 border-amber-500/50 rounded-2xl px-4 py-2 bg-amber-500/10 text-amber-300 print:border-amber-800 print:text-amber-800">
                  <ShieldCheck className="w-6 h-6 shrink-0" />
                  <div className="text-right">
                    <div className="font-bold text-[11px]">معتمد رسمياً</div>
                    <div className="text-[9px] text-amber-400/80">بنك الاختبارات المؤتمتة</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
