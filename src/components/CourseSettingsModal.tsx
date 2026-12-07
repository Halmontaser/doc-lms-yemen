import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Settings, X, Lock, Save, Cloud, Sparkles, BookOpen, Check
} from 'lucide-react';
import { getIconComponent, resolveUnitIcon, resolveLessonIcon } from '../lib/subjectIcons';
import { supabase } from '../lib/supabase';
import { GifLoader } from './GifLoader';

interface CourseSettingsModalProps {
  course: any;
  isOpen: boolean;
  onClose: () => void;
}

const availableIcons = [
  'Book', 'BookOpen', 'Calculator', 'Globe', 'Compass', 'Atom', 'FlaskConical', 'Brain', 'Dna',
  'Gamepad2', 'Award', 'Flame', 'Layers', 'HelpCircle', 'Video', 'ClipboardCheck', 'Sparkles',
  'Trophy', 'Lightbulb', 'Users', 'Target', 'Circle'
];

export function CourseSettingsModal({ course, isOpen, onClose }: CourseSettingsModalProps) {
  const [courseDetails, setCourseDetails] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [activeTab, setActiveTab] = useState<'modules' | 'buckets' | 'locking' | 'icons'>('modules');
  const [enabledModules, setEnabledModules] = useState<Record<string, boolean>>({});
  const [customBuckets, setCustomBuckets] = useState({ html: '', images: '', classrooms: '' });
  const [lockedUnits, setLockedUnits] = useState<Record<string, boolean>>({});
  const [lockedLessons, setLockedLessons] = useState<Record<string, boolean>>({});
  const [selectedIcons, setSelectedIcons] = useState<Record<string, string>>({});
  const [activeIconSelector, setActiveIconSelector] = useState<{ type: 'unit' | 'lesson'; name: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !course) return;
    setLoadingDetails(true);
    setActiveTab('modules');
    setSelectedIcons({});
    setActiveIconSelector(null);

    fetch(`/api/courses/${course.filename}`)
      .then(res => res.json())
      .then(async (data) => {
        setCourseDetails(data);
        const settingsKey = `course_settings_${course.filename}`;
        const saved = localStorage.getItem(settingsKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          setEnabledModules(parsed.enabled_modules || {});
          setCustomBuckets(parsed.buckets || { html: '', images: '', classrooms: '' });
          setLockedUnits(parsed.locked_units || {});
          setLockedLessons(parsed.locked_lessons || {});
        } else {
          setEnabledModules({
            printed: true, html_file: true, html_view: true, content: true, videos: true,
            generated_video: true, slides: true, flashcards: true, edu_games: true,
            simulations: true, practices: true, questions: true, classrooms: true
          });
          setCustomBuckets({ html: '', images: '', classrooms: '' });
          setLockedUnits({});
          setLockedLessons({});
        }

        try {
          const { data: mappingsData } = await supabase
            .from('icon_mappings').select('id, icon_name').like('id', `${course.filename}_%`);
          const mapped: Record<string, string> = {};
          if (mappingsData) {
            mappingsData.forEach((row: any) => {
              mapped[row.id.substring(course.filename.length + 1)] = row.icon_name;
            });
          }
          setSelectedIcons(mapped);
        } catch (e) { console.warn("icon_mappings fetch error:", e); }

        setLoadingDetails(false);
      })
      .catch(err => { console.error("Settings load error:", err); setLoadingDetails(false); });
  }, [isOpen, course]);

  const saveSettings = async () => {
    if (!course) return;
    const settingsKey = `course_settings_${course.filename}`;
    localStorage.setItem(settingsKey, JSON.stringify({
      enabled_modules: enabledModules, buckets: customBuckets,
      locked_units: lockedUnits, locked_lessons: lockedLessons
    }));

    try {
      const upsertData = Object.entries(selectedIcons).map(([itemId, iconName]) => ({
        id: `${course.filename}_${itemId}`, icon_name: iconName
      }));
      if (upsertData.length > 0) {
        await supabase.from('icon_mappings').upsert(upsertData);
      }
    } catch (e) { console.warn("icon_mappings save error:", e); }

    onClose();
  };

  if (!isOpen || !course) return null;

  const tabs = [
    { id: 'modules' as const, label: 'الأنشطة' },
    { id: 'buckets' as const, label: 'المخازن' },
    { id: 'locking' as const, label: 'القفل' },
    { id: 'icons' as const, label: 'الأيقونات' }
  ];

  const modulesList = [
    { id: 'printed', label: 'كتاب الطالب (المطبوع)' },
    { id: 'html_file', label: 'الملف التفاعلي (HTML File)' },
    { id: 'html_view', label: 'العرض التفاعلي (HTML View)' },
    { id: 'content', label: 'صفحات الدرس التفاعلية' },
    { id: 'videos', label: 'فيديوهات YouTube المساعدة' },
    { id: 'generated_video', label: 'فيديو المنصة الذكي' },
    { id: 'slides', label: 'الشرائح التقديمية' },
    { id: 'flashcards', label: 'بطاقات الذاكرة (أتدرب)' },
    { id: 'edu_games', label: 'الألعاب التعليمية' },
    { id: 'simulations', label: 'تجارب المحاكاة المخبرية' },
    { id: 'practices', label: 'التمارين التفاعلية' },
    { id: 'questions', label: 'الأسئلة والتقييم' },
    { id: 'classrooms', label: 'أنشطة الفصل (Classroom)' }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4" dir="rtl">
      <motion.div
        initial={{ opacity: 0, y: 100 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 100 }}
        className="bg-slate-900 border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[85vh]"
      >
        {/* Mobile drag handle */}
        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-2.5 sm:hidden shrink-0" />

        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-white/5 flex justify-between items-center bg-slate-950/50 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base sm:text-xl font-bold text-white flex items-center gap-2 truncate">
              <Settings className="w-5 h-5 text-[var(--color-ksa-gold)] shrink-0" />
              <span className="truncate">إعدادات: {course.title}</span>
            </h3>
            <p className="text-slate-400 text-[10px] sm:text-xs mt-1">تخصيص الأنشطة، المخازن، وقفل المحتوى</p>
          </div>
          <button onClick={onClose} className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-slate-400 hover:text-white shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs — horizontal scroll on mobile */}
        <div className="flex border-b border-white/5 bg-slate-950/20 px-3 sm:px-6 overflow-x-auto no-scrollbar shrink-0">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] py-3 px-4 sm:px-6 font-bold text-xs sm:text-sm border-b-2 transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-[var(--color-ksa-gold)] text-[var(--color-ksa-gold)]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar">
          {loadingDetails ? (
            <GifLoader
              size="lg"
              dark
              label="جاري تحميل التفاصيل..."
              className="py-16"
            />
          ) : (
            <>
              {/* Modules Tab */}
              {activeTab === 'modules' && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 mb-3 border-r-4 border-[var(--color-ksa-green-light)] pr-2">تنشيط أو تعطيل أنشطة المنهج:</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {modulesList.map(mod => (
                      <label key={mod.id} className="flex items-center justify-between min-h-[44px] p-3 bg-slate-900/50 hover:bg-slate-800/40 border border-white/5 rounded-2xl cursor-pointer transition-colors">
                        <span className="text-xs sm:text-sm font-bold text-slate-200">{mod.label}</span>
                        <input
                          type="checkbox"
                          checked={enabledModules[mod.id] !== false}
                          onChange={(e) => setEnabledModules({ ...enabledModules, [mod.id]: e.target.checked })}
                          className="w-5 h-5 accent-[var(--color-ksa-green-light)] rounded border-slate-700"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Buckets Tab */}
              {activeTab === 'buckets' && (
                <div className="space-y-5">
                  <div className="bg-slate-900/80 border border-white/5 p-4 rounded-2xl">
                    <h4 className="text-sm font-bold text-amber-500 flex items-center gap-2 mb-1">
                      <Cloud className="w-4 h-4" /> تخصيص مسارات التخزين
                    </h4>
                    <p className="text-slate-400 text-[10px] sm:text-xs">اترك الحقل فارغاً للروابط الافتراضية.</p>
                  </div>
                  {[
                    { key: 'html', label: 'رابط مخزن HTML', placeholder: 'https://pub-a7d6ac39...r2.dev' },
                    { key: 'images', label: 'رابط صفحات الكتاب (Images)', placeholder: 'https://pub-82c5ce36...r2.dev' },
                    { key: 'classrooms', label: 'رابط ملفات الفصل (Classrooms)', placeholder: 'https://pub-cbd581fe...r2.dev' }
                  ].map(input => (
                    <div key={input.key} className="space-y-1.5">
                      <label className="text-xs sm:text-sm font-bold text-slate-300 block">{input.label}</label>
                      <input
                        type="text"
                        value={customBuckets[input.key as keyof typeof customBuckets] || ''}
                        onChange={(e) => setCustomBuckets({ ...customBuckets, [input.key]: e.target.value })}
                        placeholder={input.placeholder}
                        className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-xl px-3 py-2.5 text-xs sm:text-sm focus:ring-2 focus:ring-[var(--color-ksa-gold)] focus:border-transparent transition-all outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Locking Tab */}
              {activeTab === 'locking' && (
                <div className="space-y-4">
                  <div className="bg-slate-900/80 border border-white/5 p-4 rounded-2xl mb-3">
                    <h4 className="text-sm font-bold text-red-400 flex items-center gap-2 mb-1"><Lock className="w-4 h-4" /> التحكم بالوصول وقفل المحتوى</h4>
                    <p className="text-slate-400 text-[10px] sm:text-xs">المحتوى المقفل يظهر رمادياً للطلاب.</p>
                  </div>
                  {courseDetails?.units?.map((unit: any, uIdx: number) => {
                    const unitKey = unit.unit_name;
                    const isUnitLocked = !!lockedUnits[unitKey];
                    return (
                      <div key={uIdx} className="border border-white/5 rounded-2xl overflow-hidden bg-slate-955/20">
                        <div className="min-h-[44px] p-3 bg-slate-900/50 border-b border-white/5 flex justify-between items-center">
                          <span className="text-xs sm:text-sm font-black text-slate-200 flex items-center gap-2"><BookOpen className="w-4 h-4 text-[var(--color-ksa-green-light)]" /> {unit.unit_name}</span>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <span className="text-[10px] text-slate-400 font-bold">{isUnitLocked ? 'مغلقة' : 'مفتوحة'}</span>
                            <input type="checkbox" checked={isUnitLocked} onChange={(e) => setLockedUnits({ ...lockedUnits, [unitKey]: e.target.checked })} className="w-4 h-4 accent-red-500" />
                          </label>
                        </div>
                        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {unit.lessons?.map((lesson: any, lIdx: number) => {
                            const lessonKey = lesson.lesson_name;
                            const isLessonLocked = !!lockedLessons[lessonKey];
                            return (
                              <label key={lIdx} className={`flex items-center justify-between min-h-[40px] p-2.5 rounded-xl border border-white/5 bg-slate-900/20 hover:bg-slate-900/40 cursor-pointer transition-all ${isUnitLocked ? 'opacity-40 pointer-events-none' : ''}`}>
                                <span className="text-[10px] sm:text-xs font-bold text-slate-300">{lesson.lesson_name}</span>
                                <input type="checkbox" disabled={isUnitLocked} checked={isUnitLocked || isLessonLocked} onChange={(e) => setLockedLessons({ ...lockedLessons, [lessonKey]: e.target.checked })} className="w-4 h-4 accent-red-500" />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Icons Tab */}
              {activeTab === 'icons' && (
                <div className="space-y-4">
                  <div className="bg-slate-900/80 border border-white/5 p-4 rounded-2xl mb-3">
                    <h4 className="text-sm font-bold text-[var(--color-ksa-gold)] flex items-center gap-2 mb-1"><Sparkles className="w-4 h-4" /> تخصيص أيقونات القائمة الجانبية</h4>
                    <p className="text-slate-400 text-[10px] sm:text-xs">اضغط على "تغيير" لتخصيص أيقونة أي وحدة أو درس.</p>
                  </div>
                  {courseDetails?.units?.map((unit: any, uIdx: number) => {
                    const unitKey = unit.unit_code || unit.unit_name;
                    const currentUnitIconName = selectedIcons[unitKey];
                    const UnitIcon = resolveUnitIcon(unit, currentUnitIconName, courseDetails.subject || courseDetails.subject_name);
                    return (
                      <div key={uIdx} className="border border-white/5 rounded-2xl overflow-hidden bg-slate-955/20 p-3 space-y-3">
                        <div className="flex justify-between items-center bg-slate-900/40 p-3 rounded-xl">
                          <span className="text-xs sm:text-sm font-black text-slate-200 flex items-center gap-2"><UnitIcon className="w-5 h-5 text-[var(--color-ksa-gold)]" /> {unit.unit_name}</span>
                          <div className="relative">
                            <button onClick={() => setActiveIconSelector(activeIconSelector?.name === unitKey ? null : { type: 'unit', name: unitKey })} className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] sm:text-xs font-bold text-slate-300 border border-slate-700 flex items-center gap-1">
                              تغيير <Settings className="w-3 h-3" />
                            </button>
                            {activeIconSelector?.name === unitKey && (
                              <div className="absolute left-0 mt-2 z-50 bg-slate-950 border border-white/10 p-2.5 rounded-2xl shadow-2xl w-56 grid grid-cols-5 gap-1.5">
                                {availableIcons.map(icName => {
                                  const TempIcon = getIconComponent(icName);
                                  return (
                                    <button key={icName} onClick={() => { setSelectedIcons({ ...selectedIcons, [unitKey]: icName }); setActiveIconSelector(null); }} className={`p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors ${currentUnitIconName === icName ? 'bg-slate-800 text-[var(--color-ksa-gold)]' : ''}`}>
                                      <TempIcon className="w-4 h-4 mx-auto" />
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pr-2 sm:pr-4">
                          {unit.lessons?.map((lesson: any, lIdx: number) => {
                            const lessonKey = lesson.lesson_code || lesson.lesson_name;
                            const currentLessonIconName = selectedIcons[lessonKey];
                            const LessonIcon = resolveLessonIcon(lesson, currentLessonIconName, lIdx);
                            return (
                              <div key={lIdx} className="flex justify-between items-center min-h-[40px] p-2.5 rounded-xl border border-white/5 bg-slate-900/20">
                                <span className="text-[10px] sm:text-xs font-bold text-slate-300 flex items-center gap-2"><LessonIcon className="w-3.5 h-3.5 text-[var(--color-ksa-green-light)]" /> <span className="truncate">{lesson.lesson_name}</span></span>
                                <div className="relative shrink-0">
                                  <button onClick={() => setActiveIconSelector(activeIconSelector?.name === lessonKey ? null : { type: 'lesson', name: lessonKey })} className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[9px] font-bold text-slate-400 border border-slate-700">
                                    <Settings className="w-3 h-3" />
                                  </button>
                                  {activeIconSelector?.name === lessonKey && (
                                    <div className="absolute left-0 mt-1 z-50 bg-slate-950 border border-white/10 p-2 rounded-xl shadow-2xl w-48 grid grid-cols-5 gap-1">
                                      {availableIcons.map(icName => {
                                        const TempIcon = getIconComponent(icName);
                                        return (
                                          <button key={icName} onClick={() => { setSelectedIcons({ ...selectedIcons, [lessonKey]: icName }); setActiveIconSelector(null); }} className={`p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition-colors ${currentLessonIconName === icName ? 'bg-slate-800 text-[var(--color-ksa-gold)]' : ''}`}>
                                            <TempIcon className="w-3.5 h-3.5 mx-auto" />
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky save footer */}
        <div className="sticky bottom-0 p-3 sm:p-4 border-t border-white/10 flex items-center justify-between gap-3 bg-slate-950/95 backdrop-blur-md shrink-0">
          <button onClick={onClose} className="min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors border border-slate-700/50">
            إلغاء
          </button>
          <button onClick={saveSettings} className="flex-1 min-h-[44px] py-2.5 px-4 rounded-2xl text-xs sm:text-sm font-bold bg-gradient-to-r from-[var(--color-ksa-green)] to-[var(--color-ksa-green-light)] text-white flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all">
            <Save className="w-4 h-4" /> حفظ الإعدادات
          </button>
        </div>
      </motion.div>
    </div>
  );
}
