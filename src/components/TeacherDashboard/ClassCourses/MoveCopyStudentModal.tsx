import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowRightLeft,
  Copy,
  Users,
  AlertCircle,
  CheckCircle2,
  Loader2,
  GraduationCap
} from 'lucide-react';
import { teacherService, type ClassCourse, type ClassStudent } from '../../../services/teacherService';
import { cn } from '../../../lib/utils';

interface MoveCopyStudentModalProps {
  isOpen: boolean;
  managingClass: ClassCourse | null;
  movingStudent: ClassStudent | null;
  selectedStudentIds: string[];
  enrolledStudents: ClassStudent[];
  classes: ClassCourse[];
  onClose: () => void;
  onSuccess: (count: number, mode: 'move' | 'copy', targetClassTitle: string) => void;
}

export const MoveCopyStudentModal: React.FC<MoveCopyStudentModalProps> = ({
  isOpen,
  managingClass,
  movingStudent,
  selectedStudentIds,
  enrolledStudents,
  classes,
  onClose,
  onSuccess
}) => {
  const [targetClassId, setTargetClassId] = useState<string>('');
  const [mode, setMode] = useState<'move' | 'copy'>('move');
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Available target classes (exclude current managingClass)
  const availableTargetClasses = classes.filter(c => c.id !== managingClass?.id);

  useEffect(() => {
    if (availableTargetClasses.length > 0 && !targetClassId) {
      setTargetClassId(availableTargetClasses[0].id);
    }
  }, [availableTargetClasses, targetClassId]);

  if (!isOpen || !managingClass) return null;

  // Determine which students are being processed
  const studentsToTransfer: ClassStudent[] = movingStudent
    ? [movingStudent]
    : enrolledStudents.filter(s => selectedStudentIds.includes(s.id));

  const count = studentsToTransfer.length;
  const targetClass = classes.find(c => c.id === targetClassId);
  const targetMax = targetClass?.max_students || 60;
  const targetCurrent = targetClass?.students_count || 0;
  const targetAvailableSlots = Math.max(0, targetMax - targetCurrent);
  const isOverCapacity = targetClass ? count > targetAvailableSlots : false;

  const handleExecute = async () => {
    if (!targetClassId || count === 0) return;
    if (isOverCapacity) {
      setError(`السعة المتبقية في الفصل الهدف (${targetAvailableSlots}) أقل من عدد الطلاب المطلوب (${count}).`);
      return;
    }

    setExecuting(true);
    setError(null);
    try {
      const idsOrCodes = studentsToTransfer.map(s => s.id);
      const res = await teacherService.moveStudentsBulk({
        studentIdsOrCodes: idsOrCodes,
        fromClassId: managingClass.id,
        toClassId: targetClassId,
        copyOnly: mode === 'copy'
      });

      if (res.success) {
        onSuccess(res.movedCount, mode, targetClass?.title || 'الفصل المحدد');
        onClose();
      } else {
        setError(res.message);
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء نقل أو نسخ الطلاب.');
    } finally {
      setExecuting(false);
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
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right space-y-5 my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">نقل أو نسخ الطلاب بين الفصول 👥</h3>
              <p className="text-xs text-slate-400">
                الفصل المصدر الحالي: <span className="font-bold text-sky-400">{managingClass.title}</span>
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

        {/* Selected Students Summary Card */}
        <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-2 text-xs">
          <div className="flex items-center justify-between font-bold text-slate-300">
            <span>الطلاب المحددون للعملية:</span>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 font-mono font-black border border-sky-500/30">
              {count} {count === 1 ? 'طالب' : 'طلاب'}
            </span>
          </div>

          <div className="max-h-28 overflow-y-auto space-y-1 pt-1 pr-1">
            {studentsToTransfer.map((st, i) => (
              <div key={st.id || i} className="flex items-center justify-between text-[11px] text-slate-300 bg-slate-900/60 px-2.5 py-1.5 rounded-lg border border-slate-800">
                <span className="font-bold">{st.student_name || 'طالب بدون اسم'}</span>
                <span className="font-mono text-amber-300 text-[10px]">{st.student_code || '---'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Transfer Mode Selector */}
        <div className="space-y-1.5 text-xs font-bold">
          <label className="text-slate-300">نوع الإجراء المطلوب:</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('move')}
              className={cn(
                "p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1",
                mode === 'move'
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300 font-black shadow-lg shadow-amber-500/10"
                  : "bg-slate-800/50 border-slate-700/60 text-slate-400 font-normal hover:bg-slate-800"
              )}
            >
              <div className="flex items-center gap-1.5">
                <ArrowRightLeft className="w-4 h-4" />
                <span>نقل نهائي (Move)</span>
              </div>
              <span className="text-[10px] text-slate-400">إضافة للهدف وحذف من الفصل الحالي</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('copy')}
              className={cn(
                "p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1",
                mode === 'copy'
                  ? "bg-sky-500/15 border-sky-500/40 text-sky-300 font-black shadow-lg shadow-sky-500/10"
                  : "bg-slate-800/50 border-slate-700/60 text-slate-400 font-normal hover:bg-slate-800"
              )}
            >
              <div className="flex items-center gap-1.5">
                <Copy className="w-4 h-4" />
                <span>نسخ فقط (Copy)</span>
              </div>
              <span className="text-[10px] text-slate-400">إبقاء الطالب مسجلاً في كلا الفصلين</span>
            </button>
          </div>
        </div>

        {/* Target Class Dropdown */}
        <div className="space-y-1.5 text-xs font-bold">
          <label className="text-slate-300">اختر الفصل الهدف لنقل/نسخ الطلاب إليه:</label>
          {availableTargetClasses.length === 0 ? (
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded-xl text-xs">
              لا توجد فصول دراسية أخرى متاحة حالياً. يرجى إنشاء فصل دراسي آخر أولاً.
            </div>
          ) : (
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-xl p-3 text-white focus:outline-none focus:border-sky-500 font-bold"
            >
              {availableTargetClasses.map(c => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.subject} - الصف {c.grade}) • السعة: {c.students_count || 0}/{c.max_students || 60}
                </option>
              ))}
            </select>
          )}

          {targetClass && (
            <div className="flex items-center justify-between text-[11px] p-2 bg-slate-800/40 border border-slate-700/60 rounded-xl text-slate-300 mt-2">
              <span>السعة المتبقية في الفصل الهدف:</span>
              <span className={cn("font-bold font-mono", isOverCapacity ? "text-rose-400" : "text-emerald-400")}>
                {targetAvailableSlots} مقعد متاح من أصل {targetMax}
              </span>
            </div>
          )}
        </div>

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
            onClick={handleExecute}
            disabled={executing || count === 0 || availableTargetClasses.length === 0 || isOverCapacity}
            className="px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-slate-950 font-black rounded-xl text-xs transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-amber-600/20"
          >
            {executing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جارٍ تنفيذ العملية...</span>
              </>
            ) : (
              <>
                <span>تأكيد {mode === 'copy' ? 'النسخ' : 'النقل'} ({count} طالب)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
