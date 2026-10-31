import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserPlus, 
  Search, 
  BookOpen, 
  Phone, 
  Plus, 
  Trash2, 
  Check, 
  ExternalLink, 
  Loader2,
  AlertCircle,
  Sparkles,
  School,
  GraduationCap
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { schoolAdminService, SchoolTeacher } from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';
import { WhatsAppIcon } from '../ui';

interface SchoolTeachersTabProps {
  tenantId: string;
}

const AVAILABLE_CURRICULUM_COURSES = [
  { id: 'math10p1', title: 'رياضيات 1ث (جزء 1)', grade: '10', subject: 'رياضيات' },
  { id: 'math10p2', title: 'رياضيات 1ث (جزء 2)', grade: '10', subject: 'رياضيات' },
  { id: 'math12p1', title: 'رياضيات 3ث علمي (تفاضل وتكامل)', grade: '12', subject: 'رياضيات' },
  { id: 'phy10p1', title: 'فيزياء 1ث (الميكانيكا والطاقة)', grade: '10', subject: 'فيزياء' },
  { id: 'phy11p1', title: 'فيزياء 2ث (الكهرباء والمغناطيسية)', grade: '11', subject: 'فيزياء' },
  { id: 'phy12p1', title: 'فيزياء 3ث علمي (الذرية والنووية)', grade: '12', subject: 'فيزياء' },
  { id: 'chm10p1', title: 'كيمياء 1ث (المادة وبنيتها)', grade: '10', subject: 'كيمياء' },
  { id: 'chm12p1', title: 'كيمياء 3ث علمي (العضوية والحركية)', grade: '12', subject: 'كيمياء' },
  { id: 'ar9p1', title: 'اللغة العربية للصف التاسع', grade: '9', subject: 'عربي' },
  { id: 'nhw12p1', title: 'النحو والصرف 3ث', grade: '12', subject: 'نحو' },
  { id: 'eng10p1', title: 'اللغة الإنجليزية 1ث (Crescent)', grade: '10', subject: 'إنجليزي' },
  { id: 'bio12p1', title: 'أحياء 3ث علمي (الوراثة والخلية)', grade: '12', subject: 'أحياء' }
];

export const SchoolTeachersTab: React.FC<SchoolTeachersTabProps> = ({ tenantId }) => {
  const [teachers, setTeachers] = useState<SchoolTeacher[]>([]);
  const [curriculumCourses, setCurriculumCourses] = useState<any[]>(AVAILABLE_CURRICULUM_COURSES);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeAssignTeacher, setActiveAssignTeacher] = useState<SchoolTeacher | null>(null);

  // Modal Form State
  const [fullName, setFullName] = useState('');
  const [specialization, setSpecialization] = useState('رياضيات');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadTeachers();
    loadCourses();
  }, [tenantId]);

  const loadCourses = async () => {
    try {
      const dynamicCourses = await schoolAdminService.getDynamicCurriculumCourses();
      if (dynamicCourses && dynamicCourses.length > 0) {
        setCurriculumCourses(dynamicCourses);
      }
    } catch (_) {}
  };

  const loadTeachers = async () => {
    setLoading(true);
    try {
      const data = await schoolAdminService.getTeachers(tenantId);
      setTeachers(data);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSubmitting(true);
    try {
      await schoolAdminService.addTeacher(tenantId, {
        full_name: fullName,
        specialization,
        phone: phone || whatsapp,
        whatsapp: whatsapp || phone,
        assigned_course_ids: selectedCourses,
        grades_taught: ['10', '11', '12']
      });
      setIsModalOpen(false);
      setFullName('');
      setPhone('');
      setWhatsapp('');
      setSelectedCourses([]);
      loadTeachers();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleCourse = async (teacherId: string, courseId: string) => {
    const teacher = teachers.find(t => t.id === teacherId);
    if (!teacher) return;
    const isAssigned = teacher.assigned_course_ids.includes(courseId);

    if (isAssigned) {
      await schoolAdminService.unassignCourseFromTeacher(tenantId, teacherId, courseId);
    } else {
      await schoolAdminService.assignCourseToTeacher(tenantId, teacherId, courseId);
    }
    loadTeachers();
  };

  const filteredTeachers = teachers.filter(t => 
    t.full_name.toLowerCase().includes(search.toLowerCase()) ||
    t.specialization.toLowerCase().includes(search.toLowerCase()) ||
    (t.phone && t.phone.includes(search))
  );

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-sky-400" />
            <span>إدارة الكادر التعليمي وتعيين المقررات 🎓</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            تعيين المعلمين التابعين للفرع وتخصيص المواد الدراسية وربطهم بالفصول الافتراضية
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-600/20"
        >
          <UserPlus className="w-4 h-4" />
          <span>إضافة معلم جديد</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="ابحث بالاسم، التخصص، أو رقم الهاتف..."
          className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-2xl text-xs font-bold text-white focus:outline-none focus:border-sky-500 pr-10"
        />
        <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
      </div>

      {/* Teachers Roster Grid */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
          <span className="text-xs font-bold">جارٍ تحميل كادر المدرسة...</span>
        </div>
      ) : filteredTeachers.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-3xl space-y-3">
          <Users className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-300">لا يوجد معلمين مسجلين بعد</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            أضف معلمين لمدرستك لتعيين المقررات الوطنية لهم وربطهم بطلبة الفصول
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTeachers.map(teacher => (
            <motion.div
              key={teacher.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/80 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 space-y-4 transition-all shadow-sm flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white font-black flex items-center justify-center text-base shadow-sm">
                      {teacher.full_name[0] || 'T'}
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-white">{teacher.full_name}</h3>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-black bg-sky-500/10 text-sky-400 border border-sky-500/20">
                        {teacher.specialization}
                      </span>
                    </div>
                  </div>

                  <a
                    href={`/t/${teacher.slug || teacher.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all"
                    title="معاينة الملف التعريفي العام للمعلم"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>

                {/* Assigned Courses Badges */}
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-slate-400 flex items-center justify-between">
                    <span>المقررات والمواد المسندة ({teacher.assigned_course_ids?.length || 0})</span>
                    <button
                      onClick={() => setActiveAssignTeacher(teacher)}
                      className="text-sky-400 hover:underline text-[10px] font-black"
                    >
                      تعديل المواد
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {teacher.assigned_course_ids && teacher.assigned_course_ids.length > 0 ? (
                      teacher.assigned_course_ids.map(cid => {
                        const course = curriculumCourses.find(c => c.id === cid);
                        return (
                          <span
                            key={cid}
                            className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold border border-slate-700/60"
                          >
                            {course?.title || cid}
                          </span>
                        );
                      })
                    ) : (
                      <span className="text-[10px] text-slate-500 italic">لم يتم إسناد مواد بعد</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Actions: WhatsApp Chat */}
              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <a
                  href={schoolAdminService.getWhatsAppChatUrl(teacher.whatsapp || teacher.phone || '', `مرحباً أستاذ ${teacher.full_name}، نتواصل معك من إدارة المدرسة.`)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>تواصل عبر واتساب</span>
                </a>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal: Add Teacher */}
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
                  <UserPlus className="w-5 h-5 text-sky-400" />
                  <span>إضافة معلم جديد للفرع</span>
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white text-sm font-bold">إلغاء</button>
              </div>

              <form onSubmit={handleAddTeacher} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم المعلم الكامل *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="مثال: أ. وضاح الشرجبي"
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">التخصص الأكاديمي *</label>
                    <input
                      type="text"
                      required
                      value={specialization}
                      onChange={e => setSpecialization(e.target.value)}
                      placeholder="رياضيات، فيزياء..."
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">رقم الواتساب *</label>
                    <input
                      type="text"
                      required
                      value={whatsapp}
                      onChange={e => setWhatsapp(e.target.value)}
                      placeholder="771234567"
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-mono font-bold focus:outline-none focus:border-sky-500 dir-ltr text-right"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-2">إسناد المواد والمقررات فورياً:</label>
                  <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-950/50 rounded-xl border border-slate-800">
                    {curriculumCourses.map(course => (
                      <label key={course.id} className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={selectedCourses.includes(course.id)}
                          onChange={e => {
                            if (e.target.checked) setSelectedCourses([...selectedCourses, course.id]);
                            else setSelectedCourses(selectedCourses.filter(c => c !== course.id));
                          }}
                          className="rounded border-slate-700 text-sky-500 focus:ring-0"
                        />
                        <span className="truncate">{course.title}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="pt-3 flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black shadow-lg shadow-sky-600/25 flex items-center gap-2"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    <span>إضافة وتعيين المعلم</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Edit Course Assignments */}
      <AnimatePresence>
        {activeAssignTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl text-right"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-sm font-black text-white">تعديل مقررات: {activeAssignTeacher.full_name}</h3>
                  <div className="text-[11px] text-slate-400 font-bold">{activeAssignTeacher.specialization}</div>
                </div>
                <button onClick={() => setActiveAssignTeacher(null)} className="text-slate-400 hover:text-white text-xs font-bold">إغلاق</button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto p-1">
                {curriculumCourses.map(course => {
                  const isAssigned = activeAssignTeacher.assigned_course_ids?.includes(course.id);
                  return (
                    <div
                      key={course.id}
                      onClick={() => handleToggleCourse(activeAssignTeacher.id, course.id)}
                      className={cn(
                        "p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all",
                        isAssigned
                          ? "bg-sky-500/10 border-sky-500 text-white"
                          : "bg-slate-800/40 border-slate-800 text-slate-400 hover:bg-slate-800"
                      )}
                    >
                      <div className="text-xs font-bold">{course.title}</div>
                      <div className={cn(
                        "w-5 h-5 rounded-md flex items-center justify-center text-xs",
                        isAssigned ? "bg-sky-500 text-slate-950 font-black" : "border border-slate-700"
                      )}>
                        {isAssigned && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
