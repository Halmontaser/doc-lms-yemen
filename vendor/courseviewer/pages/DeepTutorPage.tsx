import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { DeepTutorPlugin } from '../components/DeepTutor';
import type { CourseLessonContext, SelectedUnitContext } from '../components/DeepTutor/deeptutor-types';
import { ArrowRight, Brain, Search, RefreshCw, Bookmark, Layers } from 'lucide-react';

interface DeepTutorPageProps {
  /** Pre-selected multi-unit context from CourseContextSelector */
  selectedContexts?: SelectedUnitContext[];
}

export function DeepTutorPage({ selectedContexts }: DeepTutorPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [courseData, setCourseData] = useState<CourseLessonContext | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [courseUrlInput, setCourseUrlInput] = useState('');

  const searchParams = new URLSearchParams(location.search);
  const courseUrl = searchParams.get('url');

  // When selectedContexts is provided, build courseData from the first unit
  useEffect(() => {
    if (selectedContexts && selectedContexts.length > 0) {
      const first = selectedContexts[0];
      setCourseData({
        subject_name: first.subject_name,
        subject_code: first.subject_code,
        unit_name: first.unit_name,
        unit_code: first.unit_code,
        lesson_name: first.lessons?.[0]?.lesson_name,
        lesson_code: first.lessons?.[0]?.lesson_code,
      });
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
      
      // If course JSON contains units/lessons, pick first lesson or current lesson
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

  const hasMultiContext = selectedContexts && selectedContexts.length > 0;
  const contextSummary = hasMultiContext
    ? selectedContexts.map(c => c.subject_name).filter((v, i, a) => a.indexOf(v) === i)
    : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans dir-rtl">
      {/* Top Header Navbar */}
      <header className="px-6 py-4 bg-slate-900/90 border-b border-slate-800/80 backdrop-blur-xl flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-4">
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
              <p className="text-[11px] text-slate-400">
                منصة الذكاء الاصطناعي المدمجة للمناهج الدراسية
              </p>
              {/* Multi-context badge */}
              {hasMultiContext && (
                <div className="flex items-center gap-1.5 mt-1">
                  <Bookmark className="w-3 h-3 text-cyan-400" />
                  <span className="text-[10px] text-cyan-400 font-bold">
                    {selectedContexts!.length} {selectedContexts!.length === 1 ? 'وحدة' : 'وحدات'} محددة
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {contextSummary.join('، ')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Load Course URL Bar — hidden when context is pre-selected */}
        {!hasMultiContext && (
          <div className="flex items-center gap-2 max-w-md w-full">
            <div className="relative flex-1">
              <input
                type="text"
                value={courseUrlInput}
                onChange={(e) => setCourseUrlInput(e.target.value)}
                placeholder="أدخل رابط المنهج JSON للتكامل..."
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/60"
              />
            </div>
            <button
              onClick={() => {
                if (courseUrlInput) fetchCourse(courseUrlInput);
              }}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all flex items-center gap-1 shadow-md"
            >
              {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              تحميل
            </button>
          </div>
        )}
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
    </div>
  );
}
