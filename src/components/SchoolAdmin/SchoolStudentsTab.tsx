import React, { useState, useEffect } from 'react';
import { 
  GraduationCap, 
  UserPlus, 
  Search, 
  Printer, 
  Phone, 
  BookOpen, 
  CheckCircle2, 
  FileText, 
  Loader2, 
  Sparkles,
  Key,
  Shield,
  Filter,
  UserCheck,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { schoolAdminService, SchoolStudent } from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';
import { WhatsAppIcon } from '../ui';

interface SchoolStudentsTabProps {
  tenantId: string;
}

const GRADES = [
  { id: 'all', label: 'كافة الصفوف' },
  { id: '7', label: 'السابع الأساسي' },
  { id: '8', label: 'الثامن الأساسي' },
  { id: '9', label: 'التاسع الأساسي' },
  { id: '10', label: 'الأول الثانوي' },
  { id: '11', label: 'الثاني الثانوي' },
  { id: '12', label: 'الثالث الثانوي' }
];

export const SchoolStudentsTab: React.FC<SchoolStudentsTabProps> = ({ tenantId }) => {
  const [students, setStudents] = useState<SchoolStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState('all');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStudentForBadge, setSelectedStudentForBadge] = useState<SchoolStudent | null>(null);

  // Form State
  const [fullName, setFullName] = useState('');
  const [grade, setGrade] = useState('10');
  const [userNote, setUserNote] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentName, setParentName] = useState('');
  const [autoEnroll, setAutoEnroll] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [lastAdmittedResult, setLastAdmittedResult] = useState<any>(null);

  useEffect(() => {
    loadStudents();
  }, [tenantId]);

  const loadStudents = async () => {
    setLoading(true);
    try {
      const data = await schoolAdminService.getStudents(tenantId);
      setStudents(data);
    } finally {
      setLoading(false);
    }
  };

  const handleAdmitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !parentPhone.trim()) return;

    setSubmitting(true);
    try {
      const result = await schoolAdminService.admitStudent(tenantId, {
        fullName,
        grade,
        userNote,
        parentPhone,
        parentName,
        autoEnrollGrade: autoEnroll
      });

      setLastAdmittedResult(result);
      setFullName('');
      setUserNote('');
      setParentPhone('');
      setParentName('');
      loadStudents();
    } finally {
      setSubmitting(false);
    }
  };

  const filteredStudents = students.filter(s => {
    const matchGrade = selectedGrade === 'all' || s.grade === selectedGrade;
    const q = search.toLowerCase();
    const matchSearch = !search ||
      s.full_name.toLowerCase().includes(q) ||
      s.student_code.toLowerCase().includes(q) ||
      (s.parent_phone && s.parent_phone.includes(q)) ||
      (s.username && s.username.toLowerCase().includes(q)) ||
      (s.user_note && s.user_note.toLowerCase().includes(q));
    return matchGrade && matchSearch;
  });

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-amber-400" />
            <span>شؤون الطلاب وقيد الصفوف والملاحظات 📋</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            قيد الطلاب، توليد معرفات الدخول والملاحظات، والربط الفوري بهواتف أولياء الأمور (Phone ID)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => schoolAdminService.exportStudentsToCSV(filteredStudents, `students_${selectedGrade}_${tenantId}.csv`)}
            disabled={filteredStudents.length === 0}
            className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-50 text-slate-300 hover:text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
            title="تصدير بيانات الطلاب المعروضين إلى ملف CSV / Excel"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تصدير CSV ({filteredStudents.length})</span>
          </button>

          <button
            onClick={() => {
              setLastAdmittedResult(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all shadow-md shadow-amber-600/20"
          >
            <UserPlus className="w-4 h-4" />
            <span>قيد طالب جديد</span>
          </button>
        </div>
      </div>

      {/* Grade Filters & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Grade Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
          {GRADES.map(g => (
            <button
              key={g.id}
              onClick={() => setSelectedGrade(g.id)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all",
                selectedGrade === g.id
                  ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                  : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
              )}
            >
              {g.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[240px]">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث بالاسم، رقم الطالب، أو هاتف ولي الأمر..."
            className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-amber-500 pr-9"
          />
          <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-3" />
        </div>
      </div>

      {/* Students Table */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
          <span className="text-xs font-bold">جارٍ تحميل سجلات الطلاب...</span>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-3xl space-y-3">
          <GraduationCap className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-300">لا يوجد طلاب مطابقين للبحث</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            قم بقيد طالب جديد لإنشاء بيانات الدخول والربط برقم هاتف ولي الأمر تلقائياً
          </p>
        </div>
      ) : (
        <div className="bg-slate-900/70 border border-slate-800 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-800/60 text-slate-400 font-bold border-b border-slate-800">
                <tr>
                  <th className="p-4">الطالب ورقم القيد</th>
                  <th className="p-4">الصف الدراسي</th>
                  <th className="p-4">معرف ولي الأمر (الهاتف)</th>
                  <th className="p-4">ملاحظة القيد / السجل</th>
                  <th className="p-4 text-left">بطاقة الدخول</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium text-slate-300">
                {filteredStudents.map(student => (
                  <tr key={student.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4">
                      <div className="font-black text-white text-sm">{student.full_name}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                        <span className="text-sky-400">{student.student_code}</span>
                        <span>•</span>
                        <span className="text-slate-500">@{student.username}</span>
                      </div>
                    </td>

                    <td className="p-4">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-black border border-slate-700/60">
                        الصف {student.grade}
                      </span>
                    </td>

                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                          <Phone className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="font-mono text-emerald-400 font-bold dir-ltr text-right">
                            {student.parent_phone || 'غير مسجل'}
                          </div>
                          {student.parent_name && (
                            <div className="text-[10px] text-slate-400">{student.parent_name}</div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="p-4 max-w-xs">
                      {student.user_note ? (
                        <span className="text-[11px] text-slate-300 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/50 inline-block line-clamp-1">
                          {student.user_note}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-600 italic">لا توجد ملاحظات</span>
                      )}
                    </td>

                    <td className="p-4 text-left">
                      <button
                        onClick={() => setSelectedStudentForBadge(student)}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-sky-400 rounded-xl text-xs font-black border border-slate-700 transition-all flex items-center gap-1.5 ml-auto"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>معاينة البطاقة</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Admit New Student */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl text-right"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-amber-400" />
                  <span>قيد طالب جديد وربط ولي الأمر بالهاتف</span>
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white text-xs font-bold">إلغاء</button>
              </div>

              {lastAdmittedResult ? (
                <div className="space-y-4 p-5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-right">
                  <div className="flex items-center gap-2 text-emerald-400 font-black text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>تم قيد الطالب وحساب ولي الأمر بنجاح!</span>
                  </div>

                  <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-2 text-xs">
                    <div><strong>الطالب:</strong> {lastAdmittedResult.student?.full_name}</div>
                    <div><strong>معرف الدخول (Username):</strong> <span className="font-mono text-sky-400">{lastAdmittedResult.student?.username}</span></div>
                    <div><strong>كلمة المرور المؤقتة:</strong> <span className="font-mono text-amber-400">{lastAdmittedResult.student?.temporary_password}</span></div>
                    <div><strong>معرف ولي الأمر (الهاتف):</strong> <span className="font-mono text-emerald-400">{lastAdmittedResult.parent?.phone}</span></div>
                    <div><strong>كلمة مرور ولي الأمر:</strong> <span className="font-mono text-emerald-400">{lastAdmittedResult.parent?.temp_password}</span></div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <a
                      href={schoolAdminService.getWhatsAppChatUrl(
                        lastAdmittedResult.parent?.phone,
                        `أهلاً بكم في المدرسة! تم قيد ابنكم ${lastAdmittedResult.student?.full_name}. حساب ولي الأمر الخاص بكم هو رقم هاتفكم (${lastAdmittedResult.parent?.phone}) وكلمة المرور: ${lastAdmittedResult.parent?.temp_password}. رابط المنصة: https://lms-yemen.com/auth`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black text-center flex items-center justify-center gap-2"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>إرسال البيانات لولي الأمر عبر واتساب</span>
                    </a>
                    <button
                      onClick={() => {
                        setLastAdmittedResult(null);
                        setIsModalOpen(false);
                      }}
                      className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAdmitStudent} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">اسم الطالب الرباعي *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      placeholder="مثال: أحمد علي عبد الله السعدي"
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">الصف الدراسي *</label>
                      <select
                        value={grade}
                        onChange={e => setGrade(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-amber-500"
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
                      <label className="block text-xs font-bold text-slate-300 mb-1">اسم ولي الأمر (اختياري)</label>
                      <input
                        type="text"
                        value={parentName}
                        onChange={e => setParentName(e.target.value)}
                        placeholder="علي عبد الله السعدي"
                        className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      رقم هاتف ولي الأمر (معرف الحساب الأساسي) *
                    </label>
                    <input
                      type="text"
                      required
                      value={parentPhone}
                      onChange={e => setParentPhone(e.target.value)}
                      placeholder="771234567"
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-mono font-bold focus:outline-none focus:border-amber-500 dir-ltr text-right"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      يُستخدم رقم هاتف ولي الأمر كمعرف وحيد للدخول والمتابعة عبر المنصة وواتساب بدون بريد إلكتروني.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظة القيد / السجل الأكاديمي والصحي</label>
                    <textarea
                      rows={2}
                      value={userNote}
                      onChange={e => setUserNote(e.target.value)}
                      placeholder="أدخل أي ملاحظة خاصة بالطالب (سجل نقل، تفوق دراسي، شروط خاصة)..."
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <label className="flex items-center gap-2 p-2.5 bg-slate-800/50 rounded-xl border border-slate-700/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoEnroll}
                      onChange={e => setAutoEnroll(e.target.checked)}
                      className="rounded border-slate-700 text-amber-500 focus:ring-0"
                    />
                    <span className="text-xs text-slate-300 font-bold">
                      تسجيل الطالب تلقائياً في كافة مقررات المنهج الوطني للصف {grade}
                    </span>
                  </label>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black shadow-lg shadow-amber-600/25 flex items-center gap-2"
                    >
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                      <span>تثبيت القيد وتوليد الحسابات</span>
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Single Student Badge Preview */}
      <AnimatePresence>
        {selectedStudentForBadge && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-white text-slate-900 rounded-3xl p-6 space-y-4 shadow-2xl text-right border border-slate-200"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <span className="text-xs font-black text-sky-700 uppercase tracking-wider">بطاقة دخول الطالب</span>
                <button onClick={() => setSelectedStudentForBadge(null)} className="text-slate-400 hover:text-slate-900 text-xs font-bold">إغلاق</button>
              </div>

              <div className="text-center space-y-1">
                <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 font-black flex items-center justify-center mx-auto text-base">
                  {selectedStudentForBadge.full_name[0] || 'S'}
                </div>
                <h4 className="text-base font-black text-slate-900">{selectedStudentForBadge.full_name}</h4>
                <div className="text-xs font-bold text-slate-500">الصف {selectedStudentForBadge.grade} • LMS Yemen</div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5 text-xs">
                <div><strong>رقم القيد:</strong> <span className="font-mono text-sky-700 font-bold">{selectedStudentForBadge.student_code}</span></div>
                <div><strong>اسم المستخدم:</strong> <span className="font-mono">{selectedStudentForBadge.username}</span></div>
                <div><strong>معرف ولي الأمر:</strong> <span className="font-mono text-emerald-700">{selectedStudentForBadge.parent_phone}</span></div>
                {selectedStudentForBadge.user_note && (
                  <div className="text-[11px] text-slate-500 border-t border-slate-200 pt-1 mt-1">
                    <strong>ملاحظة:</strong> {selectedStudentForBadge.user_note}
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-between gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة البطاقة</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
