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
  UserPlus,
  ArrowRightLeft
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

  // Moving student state
  const [movingStudent, setMovingStudent] = useState<BatchStudentItem | null>(null);
  const [targetBatchId, setTargetBatchId] = useState<string>('');
  const [isMoving, setIsMoving] = useState(false);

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

  const handleRemoveStudentFromBatch = async (studentId: string, studentName?: string) => {
    if (!selectedBatch) return;
    if (!window.confirm(`هل أنت متأكد من إزالة الطالب (${studentName || 'المحدد'}) من هذه الشعبة؟`)) return;

    await teacherService.removeStudentFromBatch(selectedBatch.id, studentId);
    await loadBatchStudents(selectedBatch);
    await loadBatches();
  };

  const handleMoveStudentToBatch = async () => {
    if (!movingStudent || !targetBatchId || !selectedBatch) return;
    setIsMoving(true);
    try {
      await teacherService.moveStudentBetweenBatches({
        studentId: movingStudent.student_id || movingStudent.id,
        fromBatchId: selectedBatch.id,
        toBatchId: targetBatchId
      });
      setMovingStudent(null);
      setTargetBatchId('');
      await loadBatchStudents(selectedBatch);
      await loadBatches();
    } catch (err) {
      console.error('Failed to move student:', err);
    } finally {
      setIsMoving(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto cursor-pointer" 
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                إدارة الشُعب والصفوف المدرسية 🏫
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                تنظيم الطلاب في شُعب (أ، ب، ج) لتسهيل إضافتهم التلقائية لجميع الفصول الدراسية بنقرة واحدة.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-100 dark:divide-slate-800 overflow-y-auto flex-1">
          {/* Batches Sidebar List */}
          <div className="p-4 space-y-3 bg-slate-50/30 dark:bg-slate-850/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">الشُعب المسجلة ({batches.length})</span>
              <button
                type="button"
                onClick={() => {
                  setSelectedBatch(null);
                  setIsCreating(true);
                }}
                className="px-2.5 py-1 min-h-[36px] bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-black transition-colors flex items-center gap-1 cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>شعبة جديدة</span>
              </button>
            </div>

            {loading ? (
              <div className="text-center py-8 text-xs text-slate-600 dark:text-slate-300 font-bold">جاري تحميل الشُعب...</div>
            ) : batches.length === 0 ? (
              <div className="text-center py-8 px-4 bg-slate-100 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                <Users className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-600 dark:text-slate-300 font-bold">لا توجد شُعب بعد</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">أنشئ أول شعبة مثل (الصف التاسع - شعبة أ) لإضافة الطلاب إليها.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
                {batches.map(b => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setIsCreating(false);
                      loadBatchStudents(b);
                    }}
                    className={`w-full text-right p-3 rounded-2xl border transition-all cursor-pointer min-h-[50px] ${
                      selectedBatch?.id === b.id
                        ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-500/50 shadow-sm'
                        : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white text-xs">{b.name}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        {b.students_count || 0} طالب
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 flex items-center gap-2 font-medium">
                      <span>الصف {b.grade}</span>
                      {b.school_name && <span>• {b.school_name}</span>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Main Area: Details / Create Form / Student Roster */}
          <div className="md:col-span-2 p-4 sm:p-6 space-y-4">
            {isCreating ? (
              <form onSubmit={handleCreateBatch} className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">إنشاء شُعبة جديدة ➕</h4>
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-white font-bold"
                  >
                    إلغاء
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">اسم الشعبة *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثال: الصف التاسع (شعبة أ)"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-sky-500 min-h-[40px] font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">المرحلة الدراسية *</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-sky-500 min-h-[40px] font-bold"
                    >
                      <option value="7">الصف السابع الأساسي</option>
                      <option value="8">الصف الثامن الأساسي</option>
                      <option value="9">الصف التاسع الأساسي (الشهادة الأساسية)</option>
                      <option value="10">الصف الأول الثانوي</option>
                      <option value="11">الصف الثاني الثانوي (علمي/أدبي)</option>
                      <option value="12">الصف الثالث الثانوي (الشهادة الثانوية العامة)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">اسم المدرسة / المركز</label>
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="مثال: ثانوية جمال عبد الناصر للمتفوقين"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-sky-500 min-h-[40px]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">العام الدراسي</label>
                    <input
                      type="text"
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      placeholder="2026-2027"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-sky-500 min-h-[40px] font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 text-xs">ملاحظات / وصف الشعبة</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="ملاحظات حول مستوى الطلاب، القاعة الدراسية، أوقات الحصص..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 min-h-[40px] bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-sky-600/20 cursor-pointer disabled:opacity-50 active:scale-95"
                  >
                    {saving ? 'جاري الحفظ...' : 'حفظ الشعبة'}
                  </button>
                </div>
              </form>
            ) : selectedBatch ? (
              <div className="space-y-4">
                {/* Batch details header */}
                <div className="flex items-start justify-between bg-slate-50/80 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">{selectedBatch.name}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-medium">
                      الصف {selectedBatch.grade} {selectedBatch.school_name ? `• ${selectedBatch.school_name}` : ''} • {selectedBatch.academic_year}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteBatch(selectedBatch.id)}
                    className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                    title="حذف الشعبة بالكامل"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Add student inline */}
                <form onSubmit={handleAddStudentToBatch} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/60">
                  <input
                    type="text"
                    required
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    placeholder="اسم الطالب الرباعي..."
                    className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none focus:border-sky-500 min-h-[40px] font-bold"
                  />
                  <input
                    type="text"
                    value={newStudentPhone}
                    onChange={(e) => setNewStudentPhone(e.target.value)}
                    placeholder="رقم الهاتف (اختياري)..."
                    className="w-36 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none focus:border-sky-500 font-mono min-h-[40px]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-black transition-colors flex items-center gap-1 cursor-pointer shrink-0 active:scale-95"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                  </button>
                </form>

                {/* Move student sub-modal / dropdown */}
                {movingStudent && (
                  <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-200 flex items-center gap-1.5">
                        <ArrowRightLeft className="w-3.5 h-3.5 text-blue-400" />
                        <span>نقل الطالب ({movingStudent.student_name}) إلى شُعبة أخرى:</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setMovingStudent(null);
                          setTargetBatchId('');
                        }}
                        className="text-slate-400 hover:text-white text-xs font-bold"
                      >
                        إلغاء
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={targetBatchId}
                        onChange={(e) => setTargetBatchId(e.target.value)}
                        className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none focus:border-blue-500 min-h-[38px]"
                      >
                        <option value="">-- اختر الشُعبة المستهدفة --</option>
                        {batches.filter(b => b.id !== selectedBatch.id).map(b => (
                          <option key={b.id} value={b.id}>
                            {b.name} (الصف {b.grade})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={handleMoveStudentToBatch}
                        disabled={!targetBatchId || isMoving}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all cursor-pointer min-h-[38px]"
                      >
                        {isMoving ? 'جاري النقل...' : 'تأكيد النقل'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Batch students table */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                  <div className="p-2.5 bg-slate-100 dark:bg-slate-800/80 font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
                    <span>طلاب هذه الشعبة ({batchStudents.length})</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">جاهزون للإضافة التلقائية لأي فصل دراسي</span>
                  </div>

                  {loadingStudents ? (
                    <div className="text-center py-6 text-xs text-slate-600 dark:text-slate-300 font-bold">جاري تحميل الطلاب...</div>
                  ) : batchStudents.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-600 dark:text-slate-300 font-medium">
                      لا يوجد طلاب مضافون لهذه الشعبة بعد. استخدم النموذج أعلاه لإضافة أول طالب.
                    </div>
                  ) : (
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {batchStudents.map(s => (
                        <div key={s.id} className="p-2.5 text-xs flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white block">{s.student_name}</span>
                            {s.student_phone && (
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono font-medium">{s.student_phone}</span>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-1.5">
                            {/* Move to another batch */}
                            {batches.filter(b => b.id !== selectedBatch.id).length > 0 && (
                              <button
                                type="button"
                                onClick={() => setMovingStudent(s)}
                                className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-blue-500/20 text-slate-600 dark:text-slate-300 hover:text-blue-400 rounded-lg text-[10px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                title="نقل الطالب إلى شعبة أخرى"
                              >
                                <ArrowRightLeft className="w-3 h-3 text-blue-400" />
                                <span>نقل لشعبة</span>
                              </button>
                            )}

                            {/* Remove from batch */}
                            <button
                              type="button"
                              onClick={() => handleRemoveStudentFromBatch(s.student_id || s.id, s.student_name)}
                              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                              title="إزالة الطالب من الشعبة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-slate-600 dark:text-slate-300 bg-slate-50/60 dark:bg-slate-800/20 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
                <Users className="w-8 h-8 text-slate-400" />
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">اختر شُعبة من القائمة الجانبية أو أنشئ شُعبة جديدة</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 max-w-sm font-medium">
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
