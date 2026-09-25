import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Search, 
  Filter, 
  Sparkles, 
  Plus, 
  ExternalLink, 
  Layers, 
  Eye, 
  FileText, 
  CheckCircle2, 
  Video, 
  Zap, 
  ChevronRight,
  GraduationCap
} from 'lucide-react';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import { CourseData } from '../CourseCard';
import { getSubjectMeta } from '../../lib/subjectIcons';
import { useNavigate } from 'react-router-dom';

interface CoursesCurriculumTabProps {
  specialization: string;
  gradesTaught: string[];
  onSelectCourseForPlan?: (course: CourseData) => void;
  onSelectCourseForQuiz?: (course: CourseData) => void;
  onSelectCourseForSession?: (course: CourseData) => void;
}

export const CoursesCurriculumTab: React.FC<CoursesCurriculumTabProps> = ({
  specialization,
  gradesTaught,
  onSelectCourseForPlan,
  onSelectCourseForQuiz,
  onSelectCourseForSession
}) => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');

  useEffect(() => {
    async function fetchCurriculum() {
      setLoading(true);
      try {
        const cached = getCsvCacheSync();
        if (cached && cached.length > 0) {
          setCourses(cached);
          setLoading(false);
          return;
        }
        const data = await loadCsvCache();
        setCourses(data || []);
      } catch (e) {
        console.warn('Error loading curriculum cache:', e);
      } finally {
        setLoading(false);
      }
    }
    fetchCurriculum();
  }, []);

  const filteredCourses = courses.filter(c => {
    // Only master / primary courses
    if (c.parent_subject_code && c.parent_subject_code !== c.subject_code && !c.is_master) {
      return false;
    }

    // Filter by grade
    if (selectedGrade !== 'all' && String(c.grade) !== selectedGrade) {
      return false;
    }

    // Filter by search
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = c.title?.toLowerCase().includes(q);
      const matchSubject = c.subject?.toLowerCase().includes(q);
      if (!matchName && !matchSubject) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header and Filter Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-400" />
              المناهج والمقررات الدراسية الرسمية 🇾🇪
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              استكشف الكتب المدرسية، معامل المحاكاة، ونماذج الأتمتة الوزارية، واربطها بتحاضير دروسك واختباراتك.
            </p>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن مادة أو درس..."
              className="w-full pr-10 pl-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-right"
            />
          </div>
        </div>

        {/* Grade Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="text-slate-400 text-xs font-bold shrink-0">الصف:</span>
          {['all', '10', '11', '12', '9', '8', '7'].map(grade => (
            <button
              key={grade}
              onClick={() => setSelectedGrade(grade)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                selectedGrade === grade
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              {grade === 'all' ? 'جميع الصفوف' : `الصف ${grade}`}
            </button>
          ))}
        </div>
      </div>

      {/* Courses Grid */}
      {loading ? (
        <div className="text-center py-20 text-slate-400 text-xs flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span>جاري تحميل المناهج والمقررات الوزارية...</span>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 text-xs">
          لم يتم العثور على مقررات مطابقة لخيارات البحث.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCourses.slice(0, 18).map(course => {
            const meta = getSubjectMeta(course.subject || course.subject_code || '', course.title || '');
            const Icon = meta.icon;

            return (
              <div
                key={course.id || course.subject_code}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-sm transition-all hover:shadow-lg flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${meta.gradient} ${meta.textColor}`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-blue-400">
                          الصف {course.grade || '10'} {course.part ? `• الجزء ${course.part}` : ''}
                        </span>
                        <h3 className="font-bold text-white text-sm group-hover:text-blue-300 transition-colors">
                          {course.title}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-2 mt-1 mb-4">
                    المنهج الدراسي المعتمد من وزارة التربية والتعليم للجمهورية اليمنية، معزز بالتجارب والأنشطة.
                  </p>
                </div>

                <div className="space-y-2 border-t border-slate-800/80 pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => navigate(`/courses-v2/${course.subject_code || course.id}`)}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-blue-400" />
                      تصفح المنهج
                    </button>

                    <button
                      onClick={() => onSelectCourseForPlan && onSelectCourseForPlan(course)}
                      className="px-3 py-2 bg-blue-600/10 hover:bg-blue-600 text-blue-300 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border border-blue-500/20"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      تحضير درس
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onSelectCourseForQuiz && onSelectCourseForQuiz(course)}
                      className="px-3 py-1.5 bg-purple-600/10 hover:bg-purple-600 text-purple-300 hover:text-white rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border border-purple-500/20"
                    >
                      <Sparkles className="w-3 h-3" />
                      إنشاء اختبار
                    </button>

                    <button
                      onClick={() => onSelectCourseForSession && onSelectCourseForSession(course)}
                      className="px-3 py-1.5 bg-emerald-600/10 hover:bg-emerald-600 text-emerald-300 hover:text-white rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border border-emerald-500/20"
                    >
                      <Video className="w-3 h-3" />
                      جلسة مباشرة
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
