import { useState, useMemo } from 'react';
import { ChevronLeft, Layers, Settings, FlaskConical, Sparkles, GraduationCap, Video, FileText, MoreVertical, Eye } from 'lucide-react';
import { generateImageUrl } from '../lib/utils';
import { getSubjectMeta, formatTerm } from '../lib/subjectIcons';
import { useAuth } from '../context/AuthContext';
import { preloadCourseStructure } from '../services/courseApi';

// ─── Types ────────────────────────────────────────────────────────
export interface CourseFeatures {
  has_content?: boolean;
  has_html?: boolean;
  has_printed?: boolean;
  has_questions?: boolean;
  has_flashcards?: boolean;
  has_videos?: boolean;
  has_classroom?: boolean;
}

export interface CourseData {
  id?: string;
  slug?: string;
  filename: string;
  title: string;
  cover_image_url: string | null;
  cover_image_context?: any;
  subject_code?: string;
  parent_subject_code?: string | null;
  is_master?: boolean;
  grade?: number | null;
  part?: number | null;
  subject?: string;
  units_count?: number;
  lessons_count?: number;
  features?: CourseFeatures;
}

interface CourseCardProps {
  course: CourseData;
  userRole: 'student' | 'teacher';
  onSelect: (courseUrl: string) => void;
  onOpenSettings?: (course: CourseData) => void;
  onOpenDetails?: (course: CourseData) => void;
  teacherActions?: {
    onPlan?: (course: CourseData) => void;
    onQuiz?: (course: CourseData) => void;
    onSession?: (course: CourseData) => void;
  };
}

/**
 * Strips technical boilerplate, repeated subject names, raw codes, and noisy database artifacts.
 */
export function cleanCourseTitle(title: string, subjectMetaName: string = '', subjectCode?: string): string {
  if (!title) return '';
  let clean = title.trim();

  // Normalize raw database codes into proper human titles only when title is a code
  const isRawCodeTitle = /^[a-z]+\d+(?:p\d+)?(?:_final)?$/i.test(clean);
  if (isRawCodeTitle) {
    const raw = clean.toLowerCase();
    if (/^eng/i.test(raw)) return 'اللغة الإنجليزية (English Language)';
    if (/^sci/i.test(raw)) return 'العلوم والحياة';
    if (/^math/i.test(raw)) return 'الرياضيات';
    if (/^qrn/i.test(raw)) return 'القرآن الكريم وعلومه';
    if (/^islm/i.test(raw)) return 'التربية الإسلامية';
    if (/^hst/i.test(raw)) return 'التاريخ';
    if (/^geo/i.test(raw)) return 'الجغرافيا';
    if (/^ar/i.test(raw)) return 'اللغة العربية';
  }

  // Remove technical suffixes like + NE7P1, + NE8P1, etc.
  clean = clean.replace(/\s*\+\s*[A-Z0-9_]+$/i, '');

  // Extract after colon if preceded by subject or boilerplate
  // e.g. "اللغة العربية (منهج كامل شامل): الأدب والنصوص والبلاغة + النحو والصرف"
  const colonIdx = clean.indexOf(':');
  if (colonIdx !== -1) {
    const afterColon = clean.substring(colonIdx + 1).trim();
    if (afterColon.length > 2) {
      clean = afterColon;
    }
  }

  // Remove '(منهج كامل شامل)' if still anywhere in string
  clean = clean.replace(/\(منهج كامل شامل\)/g, '').trim();

  // If clean begins with the subject name and has sub-disciplines, strip the redundant subject name
  if (subjectMetaName && clean.startsWith(subjectMetaName) && clean.length > subjectMetaName.length + 3) {
    clean = clean.substring(subjectMetaName.length).trim();
  }

  // Replace '+' with a clean separator bullet
  clean = clean.replace(/\s*\+\s*/g, ' • ');

  return clean.trim() || title;
}

// ─── Component ────────────────────────────────────────────────────
export function CourseCard({ course, userRole, onSelect, onOpenSettings, onOpenDetails, teacherActions }: CourseCardProps) {
  const { isGuest } = useAuth();
  const [imgError, setImgError] = useState(false);
  
  const subjectMeta = getSubjectMeta(course.subject, course.title);
  const termInfo = formatTerm(course.part);
  const SubjectIcon = subjectMeta.icon;

  const displayTitle = useMemo(() => {
    return cleanCourseTitle(course.title, subjectMeta.name, course.subject_code);
  }, [course.title, subjectMeta.name, course.subject_code]);

  const isSubjectRedundant = useMemo(() => {
    const cleanSub = subjectMeta.name.trim().toLowerCase();
    const cleanTitle = displayTitle.trim().toLowerCase();
    return cleanTitle === cleanSub || cleanTitle.includes(cleanSub) || cleanSub.includes(cleanTitle);
  }, [subjectMeta.name, displayTitle]);

  // Contextual high-value badges (only shown when relevant!)
  const isSTEM = ['phy', 'chem', 'bio', 'science'].includes(subjectMeta.id) ||
    /فيزياء|كيمياء|أحياء|علوم/i.test((course.title || '') + ' ' + (course.subject || ''));
  
  const isMinisterialExamGrade = course.grade === 9 || course.grade === 12;

  const baseImageUrl = import.meta.env.VITE_R2_IMAGE_PAGES_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';

  const prefetchKey = course.subject_code || course.filename;

  return (
    <div
      onMouseEnter={() => preloadCourseStructure(prefetchKey)}
      onTouchStart={() => preloadCourseStructure(prefetchKey)}
      onClick={() => onSelect(`/api/courses/${course.filename}`)}
      className="group cursor-pointer active:scale-[0.98] transition-transform h-full"
    >
      {/* ── Mobile Compact Chip (< sm) ── */}
      <div
        onClick={(e) => {
          if (onOpenDetails) {
            e.stopPropagation();
            onOpenDetails(course);
          }
        }}
        className="sm:hidden w-full min-h-[58px] px-3.5 py-2.5 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 hover:border-emerald-500/40 active:bg-sky-50 dark:active:bg-slate-800 active:border-emerald-500 flex items-center justify-between gap-2.5 shadow-xs transition-colors duration-150"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${subjectMeta.gradient} flex items-center justify-center shrink-0 shadow-xs`}>
            <SubjectIcon className="w-[18px] h-[18px] text-white" strokeWidth={2.2} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="text-[13px] font-black text-slate-900 dark:text-slate-100 truncate leading-tight" title={course.title}>
                {displayTitle}
              </h3>
              {course.parent_subject_code && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/30 shrink-0">
                  فرع
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {course.grade && <span>الصف {course.grade}</span>}
              {course.grade && <span>•</span>}
              <span>{termInfo.label}</span>
              {isSTEM && (
                <>
                  <span>•</span>
                  <FlaskConical className="w-2.5 h-2.5 text-cyan-500 shrink-0" />
                </>
              )}
              {isMinisterialExamGrade && (
                <GraduationCap className="w-2.5 h-2.5 text-amber-500 shrink-0" />
              )}
              {isGuest && (
                <span className="text-[9px] font-black text-emerald-600 dark:text-emerald-400 mr-1">• مجاني</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 -ml-1">
          {onOpenDetails ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetails(course);
              }}
              aria-label="خيارات المقرر"
              title="خيارات المقرر"
              className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          ) : !teacherActions && userRole === 'teacher' && onOpenSettings ? (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onOpenSettings(course); }}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 flex items-center justify-center"
              title="إعدادات المقرر"
              aria-label="إعدادات المقرر"
            >
              <Settings className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-7 h-7 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ChevronLeft className="w-3.5 h-3.5" />
            </div>
          )}
        </div>
      </div>

      {/* ── Desktop / Tablet Full Card (sm+) ── */}
      <div className="hidden sm:flex group glass-surface rounded-2xl sm:rounded-3xl overflow-hidden h-full flex-col relative border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 dark:hover:border-emerald-400/50 transition-all duration-300 shadow-sm hover:shadow-xl hover:shadow-emerald-950/15 dark:hover:shadow-emerald-950/30 bg-white dark:bg-slate-900/70 backdrop-blur-md">

        {/* Cover Section with Badges */}
        <div className="h-32 sm:h-36 lg:h-40 bg-slate-100 dark:bg-slate-950 relative overflow-hidden flex items-center justify-center border-b border-slate-200 dark:border-white/5">
          <img
            src={course.cover_image_url ? generateImageUrl(course.cover_image_url, baseImageUrl, { ...course, ...(course.cover_image_context || {}) }) : `/thumbnails/${course.subject_code}.webp`}
            alt={displayTitle}
            onError={(e: any) => {
              if (!e.target.dataset.stage && course.subject_code) {
                e.target.dataset.stage = '1';
                e.target.src = `${baseImageUrl}/thumbnails/${course.subject_code}.webp`;
              } else if (e.target.dataset.stage === '1' && course.subject_code) {
                e.target.dataset.stage = '2';
                e.target.src = `/api/thumbnails/${course.subject_code}`;
              } else {
                setImgError(true);
              }
            }}
            style={{ display: imgError ? 'none' : 'block' }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90 group-hover:opacity-100"
            loading="lazy"
          />

          {/* Fallback gradient + icon */}
          <div
            style={{ display: (course.cover_image_url && !imgError) ? 'none' : 'flex' }}
            className={`absolute inset-0 bg-gradient-to-br ${subjectMeta.gradient} opacity-85 group-hover:opacity-95 transition-opacity duration-300 items-center justify-center p-4`}
          >
            <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform duration-300">
              <SubjectIcon className="w-6 h-6 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]" />
            </div>
          </div>

          {/* Floating Term Badge (Top Right) */}
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg border backdrop-blur-md shadow-xs ${termInfo.badgeBg}`}>
              {termInfo.label}
            </span>
          </div>

          {/* Floating Grade & Subcourse/Branch tag (Top Left) */}
          <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
            {course.grade && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-slate-900/85 text-white border border-white/20 backdrop-blur-md shadow-xs">
                الصف {course.grade}
              </span>
            )}
            {course.parent_subject_code && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-lg bg-purple-950/90 border border-purple-500/40 text-purple-200 backdrop-blur-md flex items-center gap-1 shadow-xs">
                <Layers className="w-3 h-3 text-purple-300" /> فرع
              </span>
            )}
          </div>
        </div>

        {/* Body Section */}
        <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between">
          
          <div>
            {/* Top Identity Row: Subject Name + Desktop Modality Icons (hidden on mobile for clean cards) */}
            <div className="flex items-center justify-between mb-1.5 sm:mb-2 gap-2">
              {!isSubjectRedundant ? (
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1.5 ${subjectMeta.badgeBg}`}>
                  <SubjectIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{subjectMeta.name}</span>
                </span>
              ) : (
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-white/10 flex items-center justify-center">
                    <SubjectIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
              )}

              {/* Feature Modality Micro-Icons (Desktop/tablet only for calm mobile cards) */}
              <div className="hidden sm:flex items-center gap-1 bg-slate-100 dark:bg-slate-950/70 px-1.5 py-0.5 rounded-lg border border-slate-200 dark:border-white/10">
                {isSTEM && (
                  <div className="w-5 h-5 rounded-md bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400" title="معمل تجارب ومحاكاة PhET">
                    <FlaskConical className="w-3 h-3" />
                  </div>
                )}
                {isMinisterialExamGrade && (
                  <div className="w-5 h-5 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400" title="أتمتة واختبارات وزارية">
                    <GraduationCap className="w-3 h-3" />
                  </div>
                )}
                <div className="w-5 h-5 rounded-md bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-400" title="شروحات وفيديوهات مرئية">
                  <Video className="w-3 h-3" />
                </div>
                <div className="w-5 h-5 rounded-md bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400" title="مقرر رقمي تفاعلي">
                  <Sparkles className="w-3 h-3" />
                </div>
              </div>
            </div>

            {/* Clean Course Title (Focused on actual topics) */}
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug mb-2" title={course.title}>
              {displayTitle}
            </h3>

            {/* Contextual Value Badges */}
            {isGuest && (
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center gap-1 shadow-2xs">
                  <Sparkles className="w-2.5 h-2.5 text-emerald-500" />
                  الدرس 1 مجاناً
                </span>
              </div>
            )}
          </div>

          {/* Footer Action Row */}
          {teacherActions ? (
            <div className="pt-2.5 border-t border-slate-100 dark:border-white/5 mt-auto flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
                {teacherActions.onPlan && (
                  <button
                    type="button"
                    onClick={() => teacherActions.onPlan!(course)}
                    className="w-9 h-9 rounded-xl bg-violet-500/10 hover:bg-violet-600 text-violet-700 dark:text-violet-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-violet-500/20"
                    title="تحضير درس"
                    aria-label="تحضير درس"
                  >
                    <FileText className="w-4 h-4" />
                  </button>
                )}
                {teacherActions.onQuiz && (
                  <button
                    type="button"
                    onClick={() => teacherActions.onQuiz!(course)}
                    className="w-9 h-9 rounded-xl bg-sky-500/10 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-sky-500/20"
                    title="إنشاء اختبار"
                    aria-label="إنشاء اختبار"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                )}
                {teacherActions.onSession && (
                  <button
                    type="button"
                    onClick={() => teacherActions.onSession!(course)}
                    className="w-9 h-9 rounded-xl bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-emerald-500/20"
                    title="بدء حصة"
                    aria-label="بدء حصة"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelect(`/api/courses/${course.filename}`)}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-emerald-600 dark:bg-slate-800 dark:hover:bg-emerald-600 text-slate-700 dark:text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                  title="تصفح المقرر"
                  aria-label="تصفح المقرر"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1 mr-auto">
                {onOpenDetails ? (
                  <button
                    type="button"
                    onClick={() => onOpenDetails(course)}
                    className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center transition-colors cursor-pointer"
                    title="المزيد من الخيارات"
                    aria-label="المزيد من الخيارات"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelect(`/api/courses/${course.filename}`)}
                    className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white dark:group-hover:text-slate-950 transition-all shadow-xs cursor-pointer"
                    title="تصفح المقرر"
                    aria-label="تصفح المقرر"
                  >
                    <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-100 dark:border-white/5 mt-auto flex items-center justify-between">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {/* Clean spacious footer */}
              </div>

              <div className="flex items-center gap-1.5 mr-auto">
                {userRole === 'teacher' && onOpenSettings && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onOpenSettings(course); }}
                    className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-amber-600 dark:text-slate-300 dark:hover:text-amber-300 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center transition-colors cursor-pointer"
                    title="إعدادات المقرر"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                )}
                
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white dark:group-hover:text-slate-950 transition-all shadow-xs">
                  <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
