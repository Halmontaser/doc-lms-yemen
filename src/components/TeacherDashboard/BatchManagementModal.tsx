import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Plus, 
  Trash2, 
  X, 
  GraduationCap, 
  School, 
  CheckCircle2, 
  Calendar,
  Search,
  UserPlus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { StudentBatch, BatchStudentItem, teacherService } from '../../services/teacherService';

interface BatchManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  teacherId: string;
  onBatchCreated?: (batch: StudentBatch) => void;
}

export const BatchManagementModal: React.FC<BatchManagementModalProps> = ({
  isOpen,
  onClose,
  teacherId,
  onBatchCreated
}) => {
  const [batches, setBatches] = useState<StudentBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState<StudentBatch | null>(null);
  const [batchStudents, setBatchStudents] = useState<BatchStudentItem[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // New batch form state
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('10');
  const [schoolName, setSchoolName] = useState('');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // New student in batch form state
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentPhone, setNewStudentPhone] = useState('');

  const loadBatches = async () => {
    setLoading(true);
    const data = await teacherService.getTeacherBatches(teacherId);
    setBatches(data);
    setLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      loadBatches();
    }
  }, [isOpen, teacherId]);

  const loadBatchStudents = async (batch: StudentBatch) => {
    setSelectedBatch(batch);
    setLoadingStudents(true);
    const students = await teacherService.getBatchStudents(batch.id);
    setBatchStudents(students);
    setLoadingStudents(false);
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      const created = await teacherService.createStudentBatch(teacherId, {
        name,
        grade,
        school_name: schoolName,
        academic_year: academicYear,
        description
      });
      await loadBatches();
      setIsCreating(false);
      setName('');
      setDescription('');
      if (onBatchCreated) {
        onBatchCreated(created);
      }
    } catch (err) {
      console.error('Failed to create batch:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBatch = async (batchId: string) => {
    if (!window.confirm('هل أنت متأكد من رغبتك في حذف هذه الشعبة؟')) return;
    await teacherService.deleteStudentBatch(teacherId, batchId);
    if (selectedBatch?.id === batchId) setSelectedBatch(null);
    await loadBatches();
  };

  const handleAddStudentToBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch || !newStudentName.trim()) return;

    const sId = crypto.randomUUID();
    await teacherService.addStudentsToBatch(selectedBatch.id, [sId], [{
      id: sId,
      name: newStudentName.trim(),
      phone: newStudentPhone.trim(),
      school: selectedBatch.school_name
    }]);

    setNewStudentName('');
    setNewStudentPhone('');
    await loadBatchStudents(selectedBatch);
    await loadBatches();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto" dir="rtl">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8 space-y-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">إدارة شُعب ومجموعات الطلاب (Student Batches)</h3>
              <p className="text-xs text-slate-400">
                أنشئ شُعب طلابك مرة واحدة واستخدمها لجميع فصولك ومقرراتك بنقرة زر واحدة.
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

        {/* Content grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Left / List column */}
          <div className="md:col-span-1 space-y-3 border-l border-slate-800/80 pl-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300">الشُعب المحفوظة</span>
              <button
                onClick={() => { setIsCreating(true); setSelectedBatch(null); }}
                className="px-2.5 py-1 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border border-blue-500/30"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>شعبة جديدة</span>
              </button>
            </div>

            {loading ? (
              <div className="text-xs text-slate-500 py-6 text-center">جاري التحميل...</div>
            ) : batches.length === 0 ? (
              <div className="p-4 bg-slate-800/40 rounded-xl text-center text-xs text-slate-400">
                لا توجد شُعب محفوظة بعد. أنشئ شعبتك الأولى لتسهيل إضافة الطلاب تلقائياً.
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {batches.map(b => (
                  <div
                    key={b.id}
                    onClick={() => { setSelectedBatch(b); setIsCreating(false); loadBatchStudents(b); }}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                      selectedBatch?.id === b.id
                        ? 'bg-blue-600/15 border-blue-500 text-white shadow-sm'
                        : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between">
                      <span className="truncate">{b.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-400 font-mono shrink-0">
                        {b.students_count || 0} طالب
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                      <span>الصف {b.grade}</span>
                      {b.school_name && <span>• {b.school_name}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right / Detail or Form column */}
          <div className="md:col-span-2">
            {isCreating ? (
              <form onSubmit={handleCreateBatch} className="space-y-4 bg-slate-800/40 p-4 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-blue-400" />
                    إنشاء شُعبة أو دفعة طلاب جديدة
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    إلغاء
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم الشعبة أو الدفعة</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: شعبة 10/أ - ثانوية جمال عبد الناصر"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">الصف الدراسي</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="12">الصف الثاني عشر</option>
                      <option value="11">الصف الحادي عشر</option>
                      <option value="10">الصف العاشر</option>
                      <option value="9">الصف التاسع</option>
                      <option value="8">الصف الثامن</option>
                      <option value="7">الصف السابع</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">العام الدراسي</label>
                    <input
                      type="text"
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      placeholder="2026-2027"
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم المدرسة أو المركز (اختياري)</label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="مثال: ثانوية الكويت للمتفوقين"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات عن الشعبة</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="شعبة المتفوقين أو التقوية المسائية..."
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'جاري الحفظ...' : 'حفظ الشعبة'}
                  </button>
                </div>
              </form>
            ) : selectedBatch ? (
              <div className="space-y-4">
                {/* Batch details header */}
                <div className="flex items-start justify-between bg-slate-800/40 p-4 rounded-2xl border border-slate-800">
                  <div>
                    <h4 className="font-bold text-white text-sm">{selectedBatch.name}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      الصف {selectedBatch.grade} {selectedBatch.school_name ? `• ${selectedBatch.school_name}` : ''} • {selectedBatch.academic_year}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteBatch(selectedBatch.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                    title="حذف الشعبة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Add student inline */}
                <form onSubmit={handleAddStudentToBatch} className="flex items-center gap-2 bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/60">
                  <input
                    type="text"
                    required
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    placeholder="اسم الطالب..."
                    className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs outline-none focus:border-blue-500"
                  />
                  <input
                    type="text"
                    value={newStudentPhone}
                    onChange={(e) => setNewStudentPhone(e.target.value)}
                    placeholder="رقم الهاتف (اختياري)..."
                    className="w-36 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs outline-none focus:border-blue-500 font-mono"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                  </button>
                </form>

                {/* Batch students table */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="p-2.5 bg-slate-800/80 font-bold text-xs text-slate-300 flex items-center justify-between">
                    <span>طلاب هذه الشعبة ({batchStudents.length})</span>
                    <span className="text-[10px] text-slate-400">جاهزون للإضافة التلقائية لأي فصل دراسي</span>
                  </div>

                  {loadingStudents ? (
                    <div className="text-center py-6 text-xs text-slate-500">جاري تحميل الطلاب...</div>
                  ) : batchStudents.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500">
                      لا يوجد طلاب مضافون لهذه الشعبة بعد. استخدم النموذج أعلاه لإضافة أول طالب.
                    </div>
                  ) : (
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-800">
                      {batchStudents.map(s => (
                        <div key={s.id} className="p-2.5 text-xs flex items-center justify-between hover:bg-slate-800/40">
                          <div>
                            <span className="font-bold text-white block">{s.student_name}</span>
                            {s.student_phone && (
                              <span className="text-[10px] text-slate-400 font-mono">{s.student_phone}</span>
                            )}
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
                            مسجل
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-slate-500 bg-slate-800/20 rounded-2xl border border-dashed border-slate-800 space-y-2">
                <Users className="w-8 h-8 text-slate-600" />
                <p className="text-xs font-bold text-slate-400">اختر شُعبة من القائمة الجانبية أو أنشئ شُعبة جديدة</p>
                <p className="text-[11px] text-slate-500 max-w-sm">
                  يمكنك إضافة كامل طلاب الشعبة إلى أي فصل لمقرراتك المسندة بنقرة زر واحدة دون الحاجة لمطالبتهم بالانضمام يدوياً.
                </p>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
