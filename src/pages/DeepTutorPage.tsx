import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { DeepTutorPlugin } from '../components/DeepTutor';
import type { CourseLessonContext, SelectedUnitContext } from '../components/DeepTutor/deeptutor-types';
import { ArrowRight, Brain, Search, RefreshCw, Bookmark, Layers, Filter, Sparkles, X } from 'lucide-react';
import { CourseContextSelector } from '../components/CourseContextSelector';
import { useAppContext } from '../context/AppContext';
import { formatGrade } from '../lib/subjectIcons';

interface DeepTutorPageProps {
  /** Pre-selected multi-unit context from CourseContextSelector */
  selectedContexts?: SelectedUnitContext[];
}

export function DeepTutorPage({ selectedContexts: initialSelectedContexts }: DeepTutorPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedGrade, setSelectedGrade } = useAppContext();

  const [selectedContexts, setSelectedContexts] = useState<SelectedUnitContext[]>(() => {
    if (initialSelectedContexts && initialSelectedContexts.length > 0) return initialSelectedContexts;
    try {
      const saved = sessionStorage.getItem('deeptutor_selected_contexts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [courseData, setCourseData] = useState<CourseLessonContext | undefined>(undefined);
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [courseUrlInput, setCourseUrlInput] = useState('');

  const searchParams = new URLSearchParams(location.search);
  const courseUrl = searchParams.get('url');

  // Sync initialSelectedContexts if passed as prop
  useEffect(() => {
    if (initialSelectedContexts && initialSelectedContexts.length > 0) {
      setSelectedContexts(initialSelectedContexts);
      sessionStorage.setItem('deeptutor_selected_contexts', JSON.stringify(initialSelectedContexts));
    }
  }, [initialSelectedContexts]);

  // When selectedContexts changes, persist and build courseData from the first unit
  useEffect(() => {
    if (selectedContexts && selectedContexts.length > 0) {
      sessionStorage.setItem('deeptutor_selected_contexts', JSON.stringify(selectedContexts));
      const first = selectedContexts[0];
      setCourseData({
        subject_name: first.subject_name,
        subject_code: first.subject_code,
        unit_name: first.unit_name,
        unit_code: first.unit_code,
        lesson_name: first.lessons?.[0]?.lesson_name,
        lesson_code: first.lessons?.[0]?.lesson_code,
      });
    } else {
      sessionStorage.removeItem('deeptutor_selected_contexts');
    }
  }, [selectedContexts]);

  useEffect(() => {
    if (courseUrl) {
      setCourseUrlInput(courseUrl);
      fetchCourse(courseUrl);
    }
  }, [courseUrl]);

  const fetchCourse = async (url: string) => {
    setLoading(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('فشل جلب ملف المنهج');
      const json = await res.json();
      
      let firstLesson = json;
      if (json.units && json.units[0]?.lessons && json.units[0].lessons[0]) {
        firstLesson = {
          subject_name: json.subject_name || json.title,
          unit_name: json.units[0].unit_name,
          ...json.units[0].lessons[0]
        };
      }

      setCourseData(firstLesson);
    } catch (err) {
      console.warn("Could not load course data from URL:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectionChange = (newContexts: SelectedUnitContext[]) => {
    setSelectedContexts(newContexts);
  };

  const hasMultiContext = selectedContexts && selectedContexts.length > 0;
  const contextSummary = hasMultiContext
    ? selectedContexts.map(c => c.subject_name).filter((v, i, a) => a.indexOf(v) === i)
    : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans dir-rtl">
      {/* Top Header Navbar */}
      <header className="px-4 sm:px-6 py-3.5 bg-slate-900/90 border-b border-slate-800/80 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1.5 text-xs font-semibold"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للمناهج</span>
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Brain className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-white flex items-center gap-2">
                DeepTutor Space - بيئة التعلم التفاعلية الذكية
              </h1>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-slate-400">
                  {selectedGrade === 'all' ? 'جميع الصفوف' : formatGrade(parseInt(selectedGrade, 10))}
                </span>
                {hasMultiContext && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-bold">
                    <Bookmark className="w-2.5 h-2.5" />
                    {selectedContexts.length} {selectedContexts.length === 1 ? 'وحدة مختارة' : 'وحدات مختارة'} ({contextSummary.join('، ')})
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Context & Course Selection Action Bar */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsSelectorOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs transition-all flex items-center gap-1.5 shadow-md shadow-cyan-600/20 cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>تحديد المنهج والوحدات</span>
            {hasMultiContext && (
              <span className="px-1.5 py-0.2 bg-white/20 rounded-full text-[10px]">
                {selectedContexts.length}
              </span>
            )}
          </button>

          {hasMultiContext && (
            <button
              onClick={() => {
                setSelectedContexts([]);
                setCourseData(undefined);
              }}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors text-xs font-semibold"
              title="إلغاء التحديد وتعيين عام"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Full-Screen DeepTutor Workspace */}
      <main className="flex-1 p-4 sm:p-6 relative">
        <DeepTutorPlugin
          courseData={courseData}
          selectedContexts={selectedContexts}
          mode="fullscreen"
          isOpen={true}
        />
      </main>

      {/* Dynamic Course Context Selector Modal */}
      <CourseContextSelector
        isOpen={isSelectorOpen}
        onClose={() => setIsSelectorOpen(false)}
        selected={selectedContexts}
        onSelectionChange={handleSelectionChange}
        maxSelection={5}
      />
    </div>
  );
}
