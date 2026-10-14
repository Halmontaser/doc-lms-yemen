import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  FlaskConical, 
  BrainCircuit, 
  Award, 
  CheckCircle2, 
  AlertTriangle, 
  Layers, 
  ExternalLink,
  Loader2,
  Sparkles
} from 'lucide-react';
import { superAdminService, CurriculumHealthItem } from '../../services/superAdminService';

export const CurriculumOversightTab: React.FC = () => {
  const [curriculum, setCurriculum] = useState<CurriculumHealthItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCurriculum();
  }, []);

  const loadCurriculum = async () => {
    setLoading(true);
    try {
      const data = await superAdminService.getCurriculumHealth();
      setCurriculum(data);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
        <span className="text-xs font-bold">جارٍ فحص سلامة المناهج وبنوك الأسئلة...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-5 rounded-3xl">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-purple-400" />
            <span>رقابة وسلامة المنهاج الوطني المحوسب والمعامل الافتراضية</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            متابعة تغطية المقررات، جاهزية بنوك أسئلة الأتمتة الوزارية، ومحاكاة PhET للصفوف 7 - 12
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/lesson-simulations-manager.html"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2.5 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 rounded-2xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md"
          >
            <span>لوحة المحاكيات التفاعلية</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="/courses-v2"
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-2xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-purple-600/20"
          >
            <span>استعراض المقررات الحية</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Grade Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {curriculum.map((item) => (
          <div 
            key={item.grade}
            className="p-5 bg-slate-900/90 border border-slate-800 hover:border-purple-500/40 rounded-3xl transition-all space-y-4 shadow-sm"
          >
            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] text-purple-400 font-bold bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/20">
                  الصف {item.grade}
                </span>
                <h3 className="text-sm font-black text-white mt-1">{item.grade_label}</h3>
              </div>

              {item.status === 'healthy' ? (
                <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" />
                  سليم ومكتمل
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/20">
                  <AlertTriangle className="w-3 h-3" />
                  يحتاج تدقيق
                </span>
              )}
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80">
                <div className="text-slate-400 text-[10px]">المقررات والدروس</div>
                <div className="font-black text-white text-sm mt-0.5">
                  {item.total_courses} مقرر • {item.total_lessons} درس
                </div>
              </div>

              <div className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80">
                <div className="text-slate-400 text-[10px]">تغطية الأسئلة المؤتمتة</div>
                <div className="font-black text-emerald-400 text-sm mt-0.5">
                  {item.quizzes_coverage_percent}% مكتملة
                </div>
              </div>
            </div>

            {/* Labs & AI */}
            <div className="p-3 bg-slate-950/40 rounded-2xl border border-slate-800/60 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5 text-cyan-400" />
                  <span>معامل PhET الافتراضية:</span>
                </span>
                <strong className="text-cyan-300 font-bold">{item.phet_simulations_count} تجربة</strong>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1.5">
                  <BrainCircuit className="w-3.5 h-3.5 text-indigo-400" />
                  <span>استفسارات DeepTutor:</span>
                </span>
                <strong className="text-indigo-300 font-bold">{item.deeptutor_active_queries.toLocaleString('ar-EG')}</strong>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>جاهزية المنهاج الرقمي</span>
                <span>{item.quizzes_coverage_percent}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div 
                  className="bg-gradient-to-l from-purple-500 to-indigo-500 h-1.5 rounded-full"
                  style={{ width: `${item.quizzes_coverage_percent}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
