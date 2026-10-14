import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Plus, 
  Trash2, 
  Search, 
  Users, 
  CheckCircle2, 
  Loader2, 
  AlertCircle,
  GraduationCap,
  Layers,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { schoolAdminService, SchoolEnrollment } from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';

interface SchoolEnrollmentsTabProps {
  tenantId: string;
}

const COURSES_CATALOG = [
  { id: 'math10p1', title: 'رياضيات 1ث (جزء 1)', grade: '10', subject: 'رياضيات' },
  { id: 'math10p2', title: 'رياضيات 1ث (جزء 2)', grade: '10', subject: 'رياضيات' },
  { id: 'math12p1', title: 'رياضيات 3ث علمي (تفاضل وتكامل)', grade: '12', subject: 'رياضيات' },
  { id: 'phy10p1', title: 'فيزياء 1ث (الميكانيكا والطاقة)', grade: '10', subject: 'فيزياء' },
  { id: 'phy11p1', title: 'فيزياء 2ث (الكهرباء والمغناطيسية)', grade: '11', subject: 'فيزياء' },
  { id: 'phy12p1', title: 'فيزياء 3ث علمي (الذرية والنووية)', grade: '12', subject: 'فيزياء' },
  { id: 'chm10p1', title: 'كيمياء 1ث (المادة وبنيتها)', grade: '10', subject: 'كيمياء' },
  { id: 'chm12p1', title: 'كيمياء 3ث علمي (العضوية والحركية)', grade: '12', subject: 'كيمياء' },
  { id: 'ar9p1', title: 'اللغة العربية للصف التاسع', grade: '9', subject: 'عربي' },
  { id: 'nhw12p1', title: 'النحو والصرف 3ث', grade: '12', subject: 'نحو' }
];

export const SchoolEnrollmentsTab: React.FC<SchoolEnrollmentsTabProps> = ({ tenantId }) => {
  const [enrollments, setEnrollments] = useState<SchoolEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form State
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('math10p1');
  const [batchGrade, setBatchGrade] = useState('10');
  const [batchCourseId, setBatchCourseId] = useState('math10p1');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadEnrollments();
  }, [tenantId]);

  const loadEnrollments = async () => {
    setLoading(true);
    try {
      const data = await schoolAdminService.getEnrollments(tenantId);
      setEnrollments(data);
    } finally {
      setLoading(false);
    }
  };

  const handleAddEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSubmitting(true);
    try {
      await schoolAdminService.addEnrollment(tenantId, selectedStudentId || `stu_${Date.now()}`, selectedCourseId);
      setIsModalOpen(false);
      loadEnrollments();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBatchEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await schoolAdminService.batchEnrollGrade(tenantId, batchGrade, batchCourseId);
      setIsBatchModalOpen(false);
      loadEnrollments();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEnrollment = async (id: string) => {
    setDeletingId(id);
    try {
      await schoolAdminService.deleteEnrollment(tenantId, id);
      setEnrollments(prev => prev.filter(e => e.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  const filteredEnrollments = enrollments.filter(e => {
    const q = search.toLowerCase();
    const studentName = e.profiles?.full_name?.toLowerCase() || '';
    const courseTitle = e.courses?.title?.toLowerCase() || '';
    return !search || studentName.includes(q) || courseTitle.includes(q);
  });

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-400" />
            <span>إدارة التسجيل وحذف وإضافة المقررات 📚</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            تسجيل الطلاب في المواد الدراسية، التسجيل المجمع لدفعة صف، وحذف القيود بنقرة واحدة
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsBatchModalOpen(true)}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-sky-300 rounded-xl text-xs font-black flex items-center gap-2 border border-slate-700 transition-all"
          >
            <Layers className="w-4 h-4" />
            <span>تسجيل دفعة صف كامل</span>
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-md shadow-indigo-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل طالب في مقرر</span>
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="ابحث باسم الطالب أو اسم المادة المقيدة..."
          className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-2xl text-xs font-bold text-white focus:outline-none focus:border-indigo-500 pr-10"
        />
        <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
      </div>

      {/* Enrollments Table */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          <span className="text-xs font-bold">جارٍ تحميل قيود المواد...</span>
        </div>
      ) : filteredEnrollments.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-3xl space-y-3">
          <BookOpen className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-300">لا توجد تسجيلات مطابقة</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            سجّل الطلاب في مقررات المنهج أو استخدم ميزة التسجيل المجمع للصف كاملاً
          </p>
        </div>
      ) : (
        <div className="bg-slate-900/70 border border-slate-800 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-800/60 text-slate-400 font-bold border-b border-slate-800">
                <tr>
                  <th className="p-4">اسم الطالب</th>
                  <th className="p-4">المادة والمقرر الدراسي</th>
                  <th className="p-4">الصف</th>
                  <th className="p-4">نسبة التقدم الأكاديمي</th>
                  <th className="p-4 text-left">إجراءات الحذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium text-slate-300">
                {filteredEnrollments.map(enr => (
                  <tr key={enr.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4">
                      <div className="font-black text-white text-sm">
                        {enr.profiles?.full_name || 'طالب المدرسة'}
                      </div>
                    </td>

                    <td className="p-4">
                      <div className="font-bold text-slate-200">
                        {enr.courses?.title || enr.course_id}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {enr.courses?.subject || 'مادة منهجية'}
                      </div>
                    </td>

                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[10px] font-bold border border-slate-700">
                        الصف {enr.courses?.grade || enr.profiles?.grade || '10'}
                      </span>
                    </td>

                    <td className="p-4">
                      <div className="flex items-center gap-2 max-w-[140px]">
                        <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 rounded-full"
                            style={{ width: `${enr.progress_percent || 0}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-black text-sky-400">
                          {enr.progress_percent || 0}%
                        </span>
                      </div>
                    </td>

                    <td className="p-4 text-left">
                      <button
                        onClick={() => handleDeleteEnrollment(enr.id)}
                        disabled={deletingId === enr.id}
                        className="p-2 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-all ml-auto block"
                        title="إلغاء قيد وتسجيل الطالب من هذه المادة"
                      >
                        {deletingId === enr.id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Single Enrollment */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl text-right"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Plus className="w-5 h-5 text-indigo-400" />
                  <span>تسجيل طالب في مقرر دراسي</span>
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white text-xs font-bold">إلغاء</button>
              </div>

              <form onSubmit={handleAddEnrollment} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم الطالب أو معرفه *</label>
                  <input
                    type="text"
                    required
                    value={selectedStudentId}
                    onChange={e => setSelectedStudentId(e.target.value)}
                    placeholder="مثال: أحمد علي السعدي"
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المقرر الدراسي *</label>
                  <select
                    value={selectedCourseId}
                    onChange={e => setSelectedCourseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-indigo-500"
                  >
                    {COURSES_CATALOG.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.title} (الصف {c.grade})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black shadow-lg shadow-indigo-600/25 flex items-center gap-2"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>تأكيد التسجيل</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Batch Grade Enrollment */}
      <AnimatePresence>
        {isBatchModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl text-right"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Layers className="w-5 h-5 text-sky-400" />
                  <span>تسجيل دفعة صف دراسي كامل</span>
                </h3>
                <button onClick={() => setIsBatchModalOpen(false)} className="text-slate-400 hover:text-white text-xs font-bold">إلغاء</button>
              </div>

              <form onSubmit={handleBatchEnroll} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الصف الدراسي المستهدف *</label>
                  <select
                    value={batchGrade}
                    onChange={e => setBatchGrade(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
                  >
                    <option value="7">السابع الأساسي</option>
                    <option value="8">الثامن الأساسي</option>
                    <option value="9">التاسع الأساسي</option>
                    <option value="10">الأول الثانوي</option>
                    <option value="11">الثاني الثانوي</option>
                    <option value="12">الثالث الثانوي</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المادة المراد إسنادها للدفعة *</label>
                  <select
                    value={batchCourseId}
                    onChange={e => setBatchCourseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
                  >
                    {COURSES_CATALOG.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="text-[11px] text-slate-400 bg-slate-800/60 p-3 rounded-xl border border-slate-800">
                  سيتم تسجيل جميع الطلاب المسجلين بالصف {batchGrade} في هذا المقرر فورياً.
                </p>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black shadow-lg shadow-sky-600/25 flex items-center gap-2"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                    <span>تسجيل الدفعة فورياً</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
