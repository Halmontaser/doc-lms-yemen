import React, { useState, useEffect } from 'react';
import {
  X,
  Edit3,
  Calendar,
  Users,
  Eye,
  EyeOff,
  Power,
  Sparkles,
  AlertCircle,
  Save,
  BookOpen
} from 'lucide-react';
import type { ClassCourse } from '../../../services/teacherService';
import { cn } from '../../../lib/utils';

interface EditClassModalProps {
  isOpen: boolean;
  classCourse: ClassCourse | null;
  onClose: () => void;
  onSave: (updated: Partial<ClassCourse>) => Promise<void>;
}

export const EditClassModal: React.FC<EditClassModalProps> = ({
  isOpen,
  classCourse,
  onClose,
  onSave
}) => {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('10');
  const [term, setTerm] = useState('1');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [maxStudents, setMaxStudents] = useState(60);
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    if (classCourse) {
      setTitle(classCourse.title || '');
      setSubject(classCourse.subject || '');
      setGrade(classCourse.grade || '10');
      setTerm(classCourse.term || '1');
      setStartDate(classCourse.start_date || new Date().toISOString().split('T')[0]);
      setEndDate(classCourse.end_date || '');
      setMaxStudents(classCourse.max_students || 60);
      setDescription(classCourse.description || '');
      setIsActive(classCourse.is_active !== false);
      setIsPublished(classCourse.is_published !== false);
      setDateError(null);
    }
  }, [classCourse]);

  // Validate dates whenever startDate or endDate changes
  useEffect(() => {
    if (startDate && endDate) {
      const s = new Date(startDate).getTime();
      const e = new Date(endDate).getTime();
      if (e <= s) {
        setDateError('تاريخ نهاية الفصل يجب أن يكون بعد تاريخ البداية.');
      } else {
        setDateError(null);
      }
    } else {
      setDateError(null);
    }
  }, [startDate, endDate]);

  if (!isOpen || !classCourse) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject.trim()) return;

    if (startDate && endDate && new Date(endDate).getTime() <= new Date(startDate).getTime()) {
      setDateError('تاريخ نهاية الفصل يجب أن يكون بعد تاريخ البداية.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        subject: subject.trim(),
        grade,
        term,
        start_date: startDate,
        end_date: endDate,
        max_students: Number(maxStudents) || 60,
        description: description.trim(),
        is_active: isActive,
        is_published: isPublished
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  // Remaining days calculation
  const calculatedDaysRemaining = endDate
    ? Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl text-right space-y-5 my-8 text-slate-900 dark:text-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">تعديل بيانات الفصل الدراسي ✏️</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">تحديث المواعيد والسعة وحالة النشر والنشاط</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-bold">
          {/* Title */}
          <div className="space-y-1.5">
            <label className="text-slate-700 dark:text-slate-300">عنوان الفصل / الشعبة:</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 font-bold"
              placeholder="مثال: فيزياء 12 - شعبة أوائل الجمهورية"
            />
          </div>

          {/* Subject & Grade */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-slate-700 dark:text-slate-300">المادة الدراسية:</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-700 dark:text-slate-300">الصف الدراسي:</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 font-bold"
              >
                <option value="7">الصف السابع</option>
                <option value="8">الصف الثامن</option>
                <option value="9">الصف التاسع (أساسي)</option>
                <option value="10">الأول الثانوي</option>
                <option value="11">الثاني الثانوي</option>
                <option value="12">الثالث الثانوي (وزاري)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-700 dark:text-slate-300">الفصل الدراسي:</label>
              <select
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 font-bold"
              >
                <option value="1">الفصل الأول</option>
                <option value="2">الفصل الثاني</option>
                <option value="annual">سنة كاملة</option>
              </select>
            </div>
          </div>

          {/* Start Date & End Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                تاريخ بدء الفصل (Start Date):
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 font-sans font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                تاريخ نهاية الفصل (End Date):
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 font-sans font-bold"
              />
            </div>
          </div>

          {/* Date Validation Alert */}
          {dateError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl flex items-center gap-2 text-xs animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 dark:text-rose-400" />
              <span>{dateError}</span>
            </div>
          )}

          {calculatedDaysRemaining !== null && !dateError && (
            <div className="p-2.5 bg-slate-100 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-xl flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-300">
              <span>المدة المتبقية حتى نهاية الفصل:</span>
              <span className="font-mono font-black text-sky-600 dark:text-sky-300">
                ⏳ {calculatedDaysRemaining} يوماً متبقياً
              </span>
            </div>
          )}

          {/* Max Capacity */}
          <div className="space-y-1.5">
            <label className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-purple-500 dark:text-purple-400" />
              السعة الاستيعابية القصوى (الطلاب):
            </label>
            <input
              type="number"
              min="10"
              max="500"
              value={maxStudents}
              onChange={(e) => setMaxStudents(Number(e.target.value))}
              className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 font-bold"
            />
          </div>

          {/* Active & Published Controls */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsActive(!isActive)}
              className={cn(
                "p-3 rounded-2xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2",
                isActive
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-black"
                  : "bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-normal"
              )}
            >
              <Power className="w-4 h-4" />
              <span>{isActive ? '🟢 الفصل نشط' : '⏸️ الفصل متوقف مؤقتاً'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPublished(!isPublished)}
              className={cn(
                "p-3 rounded-2xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2",
                isPublished
                  ? "bg-sky-500/15 border-sky-500/40 text-sky-800 dark:text-sky-300 font-black"
                  : "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300 font-normal"
              )}
            >
              {isPublished ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span>{isPublished ? '🌐 منشور ومتاح' : '🔒 مسودة خاصة للمعلم'}</span>
            </button>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-slate-700 dark:text-slate-300">ملاحظات وتعليمات الفصل للطلاب:</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 font-sans"
              placeholder="تعليمات الانضمام، مواعيد الاختبارات، ورابط المحاضرات..."
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(dateError)}
              className="px-6 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-black rounded-xl transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-sky-600/20"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
