import React, { useState } from 'react';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Printer, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  X, 
  Eye, 
  BookOpen, 
  Layers, 
  Check, 
  Download,
  Share2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LessonPlan, teacherService } from '../../services/teacherService';

interface LessonPlannerTabProps {
  teacherId: string;
  plans: LessonPlan[];
  onRefresh: () => void;
  isCreateOpenInitial?: boolean;
}

export const LessonPlannerTab: React.FC<LessonPlannerTabProps> = ({
  teacherId,
  plans,
  onRefresh,
  isCreateOpenInitial = false
}) => {
  const [isCreating, setIsCreating] = useState(isCreateOpenInitial);
  const [selectedPlanForPrint, setSelectedPlanForPrint] = useState<LessonPlan | null>(null);
  const [saving, setSaving] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('الفيزياء');
  const [grade, setGrade] = useState('10');
  const [term, setTerm] = useState('1');
  const [duration, setDuration] = useState(45);
  const [objectives, setObjectives] = useState<string[]>([
    'أن يستنتج الطالب نص القانون وتطبيقاته.',
    'أن يستخدم المحاكاة التفاعلية لحساب المتغيرات.',
    'أن يحل الطالب المسائل الوزارية بدقة.'
  ]);
  const [strategies, setStrategies] = useState<string[]>([
    'التعلم بالاكتشاف',
    'العصف الذهني',
    'المحاكاة الرقمية'
  ]);
  const [aids, setAids] = useState<string[]>([
    'منصة مدرستي الذكية',
    'شاشة العرض التفاعلية',
    'محاكاة PhET'
  ]);
  const [intro, setIntro] = useState('');
  const [activities, setActivities] = useState('');
  const [summary, setSummary] = useState('');
  const [evaluation, setEvaluation] = useState('');
  const [homework, setHomework] = useState('');

  const handleAddObjective = () => {
    setObjectives(prev => [...prev, '']);
  };

  const handleSmartPrefill = () => {
    setTitle('قانون الجاذبية الكونية وتطبيقات الأقمار الصناعية');
    setSubject('الفيزياء');
    setGrade('10');
    setObjectives([
      'أن يعرف الطالب مفهوم قوة التجاذب المادي بين الأجرام.',
      'أن يستنتج رياضياً العوامل المؤثرة على قوة الجذب (الكتلة والمسافة).',
      'أن يقدر عظمة الخالق في انتظام حركة الكواكب والمدارات الفلكية.'
    ]);
    setStrategies(['الاستقصاء الموجه', 'المحاكاة الحاسوبية ثلاثية الأبعاد', 'التعلم التعاوني']);
    setAids(['معمل محاكاة الجاذبية والمدارات', 'الشاشة الذكية', 'الكتاب المدرسي الإلكتروني']);
    setIntro('عرض محاكاة تفاعلية لدوران القمر حول الأرض وسؤال تحفيزي: لماذا لا يسقط القمر على الأرض؟');
    setActivities('مجموعات عمل طلابية لتغيير كتل الأجرام وملاحظة تغير متجهات القوة وسرعة المدار.');
    setSummary('استخلاص قانون الجذب العام F = G*(m1*m2)/r^2 وتوضيح معنى ثابت الجذب الكوني G.');
    setEvaluation('حل مسألة حسابية نموذجية وتوجيه سؤال سريع عبر المنصة.');
    setHomework('حل أسئلة نهاية الوحدة ص 45 في كراسة الأنشطة والتطبيقات.');
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('يرجى إدخال عنوان الدرس.');
      return;
    }

    setSaving(true);
    try {
      await teacherService.saveLessonPlan({
        teacher_id: teacherId,
        title,
        subject,
        grade,
        term,
        duration_minutes: duration,
        learning_objectives: objectives.filter(o => o.trim()),
        teaching_strategies: strategies.filter(s => s.trim()),
        teaching_aids: aids.filter(a => a.trim()),
        lesson_flow: {
          intro,
          activities,
          summary
        },
        evaluation,
        homework,
        is_public: true
      });

      alert('تم حفظ خطة الدرس في دفتر التحضير بنجاح!');
      setIsCreating(false);
      onRefresh();
    } catch (err) {
      console.error('Save lesson plan error:', err);
      alert('حدث خطأ أثناء حفظ الخطة.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlan = async (id: string) => {
    if (confirm('هل أنت متأكد من رغبتك في حذف خطة هذا الدرس؟')) {
      await teacherService.deleteLessonPlan(teacherId, id);
      onRefresh();
    }
  };

  const handlePrint = (plan: LessonPlan) => {
    setSelectedPlanForPrint(plan);
    setTimeout(() => {
      window.print();
    }, 400);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" />
            دفتر التحضير وخطة الدرس الإلكترونية 📋
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            صمم خطط دروس نموذجية متوافقة مع معايير وزارة التربية والتعليم، مع أهداف سلوكية واستراتيجيات تفاعلية وإمكانية الطباعة المباشرة.
          </p>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          تحضير درس جديد
        </button>
      </div>

      {/* Plans Grid */}
      {plans.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-3">
          <FileText className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-white">دفتر التحضير فارغ حالياً</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            ابدأ بتحضير درسك القادم، واستفد من اقتراحات الذكاء الاصطناعي للأهداف والوسائل.
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-500 transition-colors"
          >
            تحضير أول درس
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {plans.map(plan => (
            <div
              key={plan.id}
              className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-sm transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/20">
                    {plan.subject} • الصف {plan.grade} • {plan.duration_minutes} دقيقة
                  </span>

                  <button
                    onClick={() => handleDeletePlan(plan.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                    title="حذف الخطة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="font-bold text-white text-sm mb-2">{plan.title}</h3>

                <div className="space-y-1.5 text-xs text-slate-300 my-3">
                  <div className="text-[11px] font-bold text-slate-400">الأهداف السلوكية:</div>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-300 pr-1">
                    {plan.learning_objectives.slice(0, 2).map((obj, i) => (
                      <li key={i} className="line-clamp-1">{obj}</li>
                    ))}
                    {plan.learning_objectives.length > 2 && (
                      <li className="text-slate-500">+{plan.learning_objectives.length - 2} أهداف أخرى</li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-slate-800/80 pt-3">
                <button
                  onClick={() => handlePrint(plan)}
                  className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-400" />
                  معاينة وطباعة A4
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE LESSON PLAN MODAL */}
      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
                <button
                  onClick={() => setIsCreating(false)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSmartPrefill}
                    className="px-3 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border border-blue-500/30"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                    اقتراح ذكي بالذكاء الاصطناعي ✨
                  </button>
                  <h3 className="text-base font-black text-white">تحضير درس جديد</h3>
                </div>
              </div>

              <form onSubmit={handleSavePlan} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-slate-300 mb-1">عنوان الدرس</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثال: قوانين نيوتن للحركة والجاذبية"
                      className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:ring-2 focus:ring-blue-500/30 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المادة</label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="الفيزياء">الفيزياء</option>
                      <option value="الرياضيات">الرياضيات</option>
                      <option value="الكيمياء">الكيمياء</option>
                      <option value="الأحياء">الأحياء</option>
                      <option value="اللغة العربية">اللغة العربية</option>
                      <option value="اللغة الإنجليزية">اللغة الإنجليزية</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">الصف</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="12">الصف الثاني عشر</option>
                      <option value="11">الصف الحادي عشر</option>
                      <option value="10">الصف العاشر</option>
                      <option value="9">الصف التاسع</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">زمن الحصة</label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="45">45 دقيقة</option>
                      <option value="90">90 دقيقة (حصتان)</option>
                    </select>
                  </div>
                </div>

                {/* Objectives */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleAddObjective}
                      className="text-xs text-blue-400 hover:text-blue-300 font-bold"
                    >
                      + إضافة هدف سلوكي
                    </button>
                    <label className="text-xs font-bold text-slate-300">الأهداف السلوكية (أن يكون الطالب قادراً على...)</label>
                  </div>

                  {objectives.map((obj, i) => (
                    <input
                      key={i}
                      type="text"
                      value={obj}
                      onChange={(e) => {
                        const copy = [...objectives];
                        copy[i] = e.target.value;
                        setObjectives(copy);
                      }}
                      placeholder={`الهدف السلوكي ${i + 1}`}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  ))}
                </div>

                {/* Lesson Flow */}
                <div className="space-y-3 border-t border-slate-800 pt-4">
                  <h4 className="text-xs font-black text-white">سير الحصة وإجراءات التدريس</h4>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">1. التمهيد والتهيئة الحافزة (5 - 7 دقائق)</label>
                    <textarea
                      rows={2}
                      value={intro}
                      onChange={(e) => setIntro(e.target.value)}
                      placeholder="كيف ستبدأ الحصة وتجذب انتباه الطلاب؟..."
                      className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">2. العرض والأنشطة التعليمية التفاعلية (25 دقيقة)</label>
                    <textarea
                      rows={3}
                      value={activities}
                      onChange={(e) => setActivities(e.target.value)}
                      placeholder="خطوات الشرح، تجارب المحاكاة، ونشاط المجموعات..."
                      className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">3. التقويم الصفي والخلاصة والواجب المنزلي (10 دقائق)</label>
                    <textarea
                      rows={2}
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="التلخيص والأسئلة التقويمية والواجب..."
                      className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري الحفظ...' : 'حفظ الخطة في الدفتر'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PRINT PREVIEW MODAL (MoE Supervisory Standards & Ink-Saver Layout) */}
      {selectedPlanForPrint && (
        <div className="fixed inset-0 z-[100] bg-white text-slate-950 p-6 md:p-10 overflow-y-auto hidden print:block font-serif text-right" dir="rtl">
          <div className="max-w-4xl mx-auto border-2 border-slate-950 p-6 rounded-none space-y-4">
            {/* MoE Official Header */}
            <div className="text-center border-b-2 border-slate-950 pb-3">
              <div className="flex justify-between items-center text-xs font-bold mb-2">
                <span>الجمهورية اليمنية</span>
                <span>بسم الله الرحمن الرحيم</span>
                <span>وزارة التربية والتعليم</span>
              </div>
              <h2 className="text-lg font-black tracking-wide">دفتر التحضير والتدريس النموذجي اليومي للمعلم</h2>
              <div className="text-xs font-semibold text-slate-700 mt-1">وفق معايير التوجيه التربوي والتقويم المعتمدة 🇾🇪</div>
            </div>

            {/* Administrative Metadata Grid */}
            <table className="w-full border-collapse border border-slate-950 text-xs">
              <tbody>
                <tr>
                  <td className="border border-slate-950 p-2 font-bold bg-slate-50 w-24">المادة:</td>
                  <td className="border border-slate-950 p-2">{selectedPlanForPrint.subject}</td>
                  <td className="border border-slate-950 p-2 font-bold bg-slate-50 w-24">الصف والشعبة:</td>
                  <td className="border border-slate-950 p-2">الصف {selectedPlanForPrint.grade} / شعبة (أ)</td>
                  <td className="border border-slate-950 p-2 font-bold bg-slate-50 w-24">الحصة:</td>
                  <td className="border border-slate-950 p-2">الحصة الثالثة</td>
                </tr>
                <tr>
                  <td className="border border-slate-950 p-2 font-bold bg-slate-50">عنوان الدرس:</td>
                  <td className="border border-slate-950 p-2 font-bold" colSpan={3}>{selectedPlanForPrint.title}</td>
                  <td className="border border-slate-950 p-2 font-bold bg-slate-50">الزمن:</td>
                  <td className="border border-slate-950 p-2">{selectedPlanForPrint.duration_minutes} دقيقة</td>
                </tr>
                <tr>
                  <td className="border border-slate-950 p-2 font-bold bg-slate-50">اليوم والتاريخ:</td>
                  <td className="border border-slate-950 p-2" colSpan={3}>____ / ____ / 1448هـ  الموافق  ____ / ____ / 2026م</td>
                  <td className="border border-slate-950 p-2 font-bold bg-slate-50">الوسائل:</td>
                  <td className="border border-slate-950 p-2">{selectedPlanForPrint.teaching_aids.join('، ') || 'الكتاب، شاشة العرض، محاكاة PhET'}</td>
                </tr>
              </tbody>
            </table>

            {/* Core Instructional Plan Flow */}
            <div className="space-y-3 text-xs leading-relaxed">
              <div className="border border-slate-950 p-3">
                <span className="font-black block text-sm border-b border-slate-400 pb-1 mb-2">الأهداف السلوكية الإجرائية (معرفي / مهاري / وجداني):</span>
                <ol className="list-decimal list-inside space-y-1.5 pr-2">
                  {selectedPlanForPrint.learning_objectives.map((obj, i) => (
                    <li key={i} className="font-medium">{obj}</li>
                  ))}
                </ol>
              </div>

              <div className="border border-slate-950 p-3">
                <span className="font-black block text-sm border-b border-slate-400 pb-1 mb-2">1. التهيئة الحافزة والربط بالتعلم السابق (5 - 7 د):</span>
                <p className="pr-2">{selectedPlanForPrint.lesson_flow?.intro || 'مراجعة المفهوم السابق، طرح سؤال تفكير ناقد لربط الموضوع بالواقع.'}</p>
              </div>

              <div className="border border-slate-950 p-3">
                <span className="font-black block text-sm border-b border-slate-400 pb-1 mb-2">2. العرض والأنشطة والتدريس التفاعلي (25 د):</span>
                <p className="pr-2">{selectedPlanForPrint.lesson_flow?.activities || 'استخدام المحاكاة الرقمية، شرح القوانين، تنفيذ أنشطة المجموعات الطلابية.'}</p>
                {selectedPlanForPrint.teaching_strategies.length > 0 && (
                  <div className="mt-2 text-[11px] font-bold text-slate-700">
                    استراتيجيات التدريس: {selectedPlanForPrint.teaching_strategies.join(' • ')}
                  </div>
                )}
              </div>

              <div className="border border-slate-950 p-3">
                <span className="font-black block text-sm border-b border-slate-400 pb-1 mb-2">3. التقويم التكويني والختامي والواجب المنزلي (10 د):</span>
                <p className="pr-2">{selectedPlanForPrint.lesson_flow?.summary || selectedPlanForPrint.homework || 'حل تمارين الكتاب المدرسي وتكليف الطلاب بحل نموذج الأتمتة الوزاري في المنصة.'}</p>
              </div>

              {/* Remedial & Self-Reflection Box for MoE Supervisors */}
              <div className="border border-slate-950 p-3 min-h-[70px]">
                <span className="font-black block text-xs border-b border-slate-400 pb-1 mb-1">التأمل الذاتي والمعالجة التربوية (ملاحظات المعلم حول استيعاب الطلاب والأنشطة العلاجية):</span>
                <p className="text-slate-400 text-[11px] italic pt-1">
                  ____________________________________________________________________________________________________
                </p>
              </div>
            </div>

            {/* Official Inspection Signatures */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t-2 border-slate-950 text-xs text-center font-bold">
              <div>
                <span>توقيع المعلم المعتمد</span>
                <div className="h-10 mt-1 border-b border-dashed border-slate-400"></div>
              </div>
              <div>
                <span>توقيع الموجه التربوي الزائر</span>
                <div className="h-10 mt-1 border-b border-dashed border-slate-400"></div>
              </div>
              <div>
                <span>ختم وتوقيع الإدارة المدرسية</span>
                <div className="h-10 mt-1 border-b border-dashed border-slate-400"></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
