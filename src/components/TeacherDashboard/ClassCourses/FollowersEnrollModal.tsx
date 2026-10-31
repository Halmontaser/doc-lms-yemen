import React, { useState, useEffect } from 'react';
import {
  X,
  UserPlus,
  Search,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  GraduationCap,
  Building2,
  Phone
} from 'lucide-react';
import {
  teacherService,
  type ClassCourse,
  type ClassStudent,
  type TeacherStudentContact
} from '../../../services/teacherService';
import { cn } from '../../../lib/utils';

interface FollowersEnrollModalProps {
  isOpen: boolean;
  classCourse: ClassCourse | null;
  teacherId: string;
  enrolledStudents: ClassStudent[];
  onClose: () => void;
  onEnrollSuccess: (enrolledCount: number) => void;
}

export const FollowersEnrollModal: React.FC<FollowersEnrollModalProps> = ({
  isOpen,
  classCourse,
  teacherId,
  enrolledStudents,
  onClose,
  onEnrollSuccess
}) => {
  const [contacts, setContacts] = useState<TeacherStudentContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && teacherId) {
      loadContacts();
    }
  }, [isOpen, teacherId]);

  const loadContacts = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await teacherService.getTeacherFollowersAndStudents(teacherId);
      // Filter out contacts already enrolled in this class
      const alreadyEnrolledIds = new Set(
        enrolledStudents.map(s => s.student_id).filter(Boolean)
      );
      const available = data.filter(c => !alreadyEnrolledIds.has(c.id));
      setContacts(available);
      setSelectedIds([]);
    } catch (err: any) {
      setError('تعذر تحميل قائمة المتابعين وجهات الاتصال.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !classCourse) return null;

  const filteredContacts = contacts.filter(c => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.school || '').toLowerCase().includes(q) ||
      (c.grade || '').toLowerCase().includes(q)
    );
  });

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredContacts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredContacts.map(c => c.id));
    }
  };

  const handleEnrollSelected = async () => {
    if (selectedIds.length === 0) return;

    setEnrolling(true);
    setError(null);
    try {
      const res = await teacherService.autoEnrollStudentsInClass(
        classCourse.id,
        selectedIds,
        teacherId,
        undefined,
        'roster_select'
      );

      onEnrollSuccess(res.addedCount);
      onClose();
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء إضافة الطلاب المحددين.');
    } finally {
      setEnrolling(false);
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
            <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">إضافة طلاب من المتابعين وقائمة جهات الاتصال 👥</h3>
              <p className="text-xs text-slate-400">
                تسجيل فوري مباشر للطلاب المتابعين لك بحساباتهم الموثقة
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

        {/* Search & Select All Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-bold">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم، المدرسة، أو الصف..."
              className="w-full bg-slate-950/60 border border-slate-700 rounded-xl pr-10 pl-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 font-sans"
            />
          </div>

          {filteredContacts.length > 0 && (
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer shrink-0"
            >
              {selectedIds.length === filteredContacts.length ? 'إلغاء تحديد الكل' : 'تحديد جميع المعروضين'}
            </button>
          )}
        </div>

        {/* Contact List */}
        {loading ? (
          <div className="min-h-[200px] flex flex-col items-center justify-center text-slate-400 gap-2">
            <Loader2 className="w-7 h-7 text-sky-500 animate-spin" />
            <span className="text-xs font-bold">جارٍ جلب المتابعين وجهات الاتصال...</span>
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="p-8 text-center text-slate-400 border border-dashed border-slate-800 rounded-2xl space-y-2">
            <Users className="w-8 h-8 mx-auto text-slate-600" />
            <p className="text-xs font-bold">لا يوجد متابعون متاحون للإضافة حالياً.</p>
            <p className="text-[11px] text-slate-500">
              (قد يكون جميع المتابعين مسجلين بالفعل في هذا الفصل أو لم يتم العثور على نتائج للبحث)
            </p>
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto space-y-2 border border-slate-800 rounded-2xl p-2 bg-slate-950/40">
            {filteredContacts.map(c => {
              const isSelected = selectedIds.includes(c.id);
              return (
                <div
                  key={c.id}
                  onClick={() => handleToggleSelect(c.id)}
                  className={cn(
                    "p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all",
                    isSelected
                      ? "bg-sky-500/15 border-sky-500/40 text-white"
                      : "bg-slate-900/60 border-slate-800/80 text-slate-300 hover:bg-slate-800/50"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="w-4 h-4 rounded text-sky-500 bg-slate-800 border-slate-700 focus:ring-0 cursor-pointer pointer-events-none"
                    />
                    <div>
                      <h4 className="text-xs font-bold text-white">{c.name}</h4>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                        {c.grade && (
                          <span className="flex items-center gap-1">
                            <GraduationCap className="w-3 h-3 text-sky-400" />
                            الصف {c.grade}
                          </span>
                        )}
                        {c.school && (
                          <span className="flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-purple-400" />
                            {c.school}
                          </span>
                        )}
                        {c.phone && (
                          <span className="flex items-center gap-1 font-mono text-slate-400">
                            <Phone className="w-3 h-3 text-emerald-400" />
                            {c.phone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className={cn(
                    "text-[10px] px-2.5 py-1 rounded-full font-bold",
                    c.source === 'follower' ? "bg-purple-500/20 text-purple-300" : "bg-sky-500/20 text-sky-300"
                  )}>
                    {c.source === 'follower' ? 'متابع' : 'طالب سابق'}
                  </span>
                </div>
              );
            })}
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
        <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-xs">
          <span className="text-slate-400">
            تم تحديد: <span className="font-bold font-mono text-sky-400">{selectedIds.length}</span> طالب
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleEnrollSelected}
              disabled={enrolling || selectedIds.length === 0}
              className="px-6 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-black rounded-xl transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-sky-600/20"
            >
              {enrolling ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ تسجيل الطلاب في الفصل...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد إضافة ({selectedIds.length}) طالب إلى الفصل</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
