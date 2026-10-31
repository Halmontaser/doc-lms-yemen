import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Users,
  KeyRound,
  FileText
} from 'lucide-react';
import { teacherService, type ClassCourse, type ClassStudent, type StudentBatch } from '../../../services/teacherService';
import { cn } from '../../../lib/utils';

interface CsvImportModalProps {
  isOpen: boolean;
  classCourse: ClassCourse | null;
  teacherId: string;
  batches?: StudentBatch[];
  onClose: () => void;
  onImportSuccess: (count: number, importedStudents: ClassStudent[]) => void;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  isOpen,
  classCourse,
  teacherId,
  batches = [],
  onClose,
  onImportSuccess
}) => {
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [directText, setDirectText] = useState('');
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [targetBatchId, setTargetBatchId] = useState<string>('');
  const [parsedStudents, setParsedStudents] = useState<Array<{ name: string; phone?: string; school?: string }>>([]);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !classCourse) return null;

  const parseCsvLines = (text: string) => {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parsed: Array<{ name: string; phone?: string; school?: string }> = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Skip possible header
      if (i === 0 && (line.includes('اسم') || line.includes('Name') || line.includes('الهاتف') || line.includes('Phone'))) {
        continue;
      }

      // Support comma, semicolon, tab, or pipe delimiters
      const parts = line.split(/[,;\t|]/).map(p => p.trim().replace(/^["']|["']$/g, ''));
      if (parts.length > 0 && parts[0]) {
        parsed.push({
          name: parts[0],
          phone: parts[1] || undefined,
          school: parts[2] || undefined
        });
      }
    }
    return parsed;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);
    setError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const students = parseCsvLines(content);
        if (students.length === 0) {
          setError('لم يتم العثور على أي أسماء طلاب صالحة في الملف المرفوع.');
        } else {
          setParsedStudents(students);
        }
      }
    };
    reader.onerror = () => {
      setError('تعذر قراءة محتوى الملف. يرجى التأكد من ترميز الملف بصيغة UTF-8.');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handlePasteChange = (val: string) => {
    setDirectText(val);
    setError(null);
    if (!val.trim()) {
      setParsedStudents([]);
      return;
    }
    const students = parseCsvLines(val);
    setParsedStudents(students);
  };

  const handleDownloadSampleCsv = () => {
    const BOM = '\uFEFF';
    const sampleHeaders = 'اسم الطالب الرباعي,رقم هاتف ولي الأمر,المدرسة السابقة أو الملاحظات';
    const sampleRows = [
      'أحمد محمد علي السقاف,777123456,ثانوية الكويت النموذجية',
      'سارة خالد قاسم المنصوري,733987654,مدارس الرواد الأهلية',
      'عمر نبيل عبد الله الحميري,711554433,مجمع الثورة التعليمي',
      'فاطمة عبد الرحمن الأهدل,770112233,ثانوية بلقيس للبنات'
    ];
    const csvContent = BOM + [sampleHeaders, ...sampleRows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `نموذج_كشف_طلاب_مقرر_${classCourse.subject}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = async () => {
    if (parsedStudents.length === 0) return;

    setImporting(true);
    setError(null);
    try {
      const res = await teacherService.importStudentsFromCsv(
        classCourse.id,
        parsedStudents,
        teacherId,
        targetBatchId || undefined
      );

      onImportSuccess(res.addedCount, res.importedStudents);
      onClose();
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء استيراد كشف الطلاب.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right space-y-5 my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">استيراد كشف طلاب وتوليد أكواد الانضمام 📊</h3>
              <p className="text-xs text-slate-400">
                إضافة طلاب عبر ملف Excel/CSV وتوليد كود <span className="font-mono text-amber-300 font-bold">STU-xxxxxx</span> لكل طالب غير مسجل
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Input Mode Selector & Sample CSV Download */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-bold">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInputMode('upload')}
              className={cn(
                "px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5",
                inputMode === 'upload'
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-slate-800 text-slate-400 hover:text-white"
              )}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>رفع ملف CSV / Excel</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={cn(
                "px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5",
                inputMode === 'paste'
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-slate-800 text-slate-400 hover:text-white"
              )}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>لصق نص مباشر</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="px-3 py-2 bg-slate-800/80 hover:bg-slate-800 text-sky-300 border border-sky-500/30 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تحميل نموذج CSV تجريبي</span>
          </button>
        </div>

        {/* Input Areas */}
        {inputMode === 'upload' ? (
          <div className="border-2 border-dashed border-slate-700 hover:border-emerald-500/50 rounded-2xl p-6 text-center space-y-3 bg-slate-950/40 transition-colors">
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              id="csv-file-input"
              className="hidden"
              onChange={handleFileUpload}
            />
            <label
              htmlFor="csv-file-input"
              className="cursor-pointer inline-flex flex-col items-center gap-2 text-slate-300 hover:text-white"
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                <Upload className="w-6 h-6" />
              </div>
              <span className="text-xs font-bold">
                {csvFile ? `تم اختيار: ${csvFile.name}` : 'اضغط لاختيار ملف .csv أو اسحب الملف هنا'}
              </span>
              <span className="text-[11px] text-slate-500">
                (يدعم كشوفات Excel المحفوظة بصيغة CSV UTF-8)
              </span>
            </label>
          </div>
        ) : (
          <div className="space-y-1.5">
            <textarea
              rows={4}
              value={directText}
              onChange={(e) => handlePasteChange(e.target.value)}
              className="w-full bg-slate-950/60 border border-slate-700 rounded-2xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
              placeholder={`أحمد علي السقاف, 777123456\nسارة خالد المنصوري, 733987654`}
            />
          </div>
        )}

        {/* Optional Batch Target */}
        {batches.length > 0 && (
          <div className="space-y-1.5 text-xs font-bold">
            <label className="text-slate-300">إسناد الطلاب إلى شُعبة/دفعة معينة (اختياري):</label>
            <select
              value={targetBatchId}
              onChange={(e) => setTargetBatchId(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-xl p-2.5 text-white focus:outline-none focus:border-emerald-500 font-bold"
            >
              <option value="">بدون تحديد شُعبة (إضافة لقائمة الفصل العامة)</option>
              {batches.map(b => (
                <option key={b.id} value={b.id}>{b.name} (الصف {b.grade})</option>
              ))}
            </select>
          </div>
        )}

        {/* Live Parsed Preview Table */}
        {parsedStudents.length > 0 && (
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-300 font-bold">
              <span>معاينة الطلاب المكتشفين:</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono font-black border border-emerald-500/30">
                {parsedStudents.length} طالب
              </span>
            </div>

            <div className="max-h-48 overflow-y-auto border border-slate-800 rounded-xl bg-slate-950/40">
              <table className="w-full text-right text-[11px]">
                <thead className="bg-slate-800/60 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-2">#</th>
                    <th className="p-2">اسم الطالب</th>
                    <th className="p-2">الهاتف</th>
                    <th className="p-2">المدرسة / ملاحظات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {parsedStudents.map((st, i) => (
                    <tr key={i} className="hover:bg-slate-800/30">
                      <td className="p-2 text-slate-500 font-mono">{i + 1}</td>
                      <td className="p-2 text-white font-bold">{st.name}</td>
                      <td className="p-2 text-amber-300 font-mono">{st.phone || '---'}</td>
                      <td className="p-2 text-slate-400">{st.school || '---'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-300 rounded-xl flex items-center gap-2 text-xs animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={importing || parsedStudents.length === 0}
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-emerald-600/20"
          >
            {importing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جارٍ استيراد وتوليد الأكواد...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>تأكيد استيراد ({parsedStudents.length}) طالب وتوليد الأكواد</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
