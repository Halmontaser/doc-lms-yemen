import { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Layers, BookOpen, Lock, Star, Settings, Sparkles, Users, Monitor, FileText, CheckCircle2 } from 'lucide-react';
import { generateImageUrl } from '../lib/utils';
import { getSubjectMeta, formatGrade, formatTerm } from '../lib/subjectIcons';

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
}

// ─── Component ────────────────────────────────────────────────────
export function CourseCard({ course, userRole, onSelect, onOpenSettings }: CourseCardProps) {
  const [imgError, setImgError] = useState(false);
  const subjectMeta = getSubjectMeta(course.subject, course.title);
  const termInfo = formatTerm(course.part);
  const gradeText = formatGrade(course.grade);
  const SubjectIcon = subjectMeta.icon;

  const baseImageUrl = import.meta.env.VITE_R2_IMAGE_PAGES_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';

  return (
    <motion.div
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelect(`/api/courses/${course.filename}`)}
      className="group cursor-pointer active:scale-[0.97] transition-transform"
    >
      <div className="glass-surface rounded-2xl sm:rounded-3xl overflow-hidden h-full flex flex-col relative hover:border-emerald-500/30 transition-all duration-300 shadow-lg hover:shadow-xl">

        {/* Cover — compact on mobile, taller on desktop */}
        <div className="h-32 sm:h-40 lg:h-44 bg-slate-900 relative overflow-hidden flex items-center justify-center border-b border-white/5">
          <img
            src={course.cover_image_url ? generateImageUrl(course.cover_image_url, baseImageUrl, { ...course, ...(course.cover_image_context || {}) }) : `/thumbnails/${course.subject_code}.webp`}
            alt={course.title}
            onError={(e: any) => {
              if (!e.target.dataset.stage && course.subject_code) {
                // Stage 1: Try R2 public bucket thumbnails directory
                e.target.dataset.stage = '1';
                e.target.src = `${baseImageUrl}/thumbnails/${course.subject_code}.webp`;
              } else if (e.target.dataset.stage === '1' && course.subject_code) {
                // Stage 2: Try local /api/thumbnails endpoint
                e.target.dataset.stage = '2';
                e.target.src = `/api/thumbnails/${course.subject_code}`;
              } else {
                setImgError(true);
              }
            }}
            style={{ display: imgError ? 'none' : 'block' }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-80 group-hover:opacity-100"
            loading="lazy"
          />

          {/* Fallback gradient + icon */}
          <div
            style={{ display: (course.cover_image_url && !imgError) ? 'none' : 'flex' }}
            className={`absolute inset-0 bg-gradient-to-br ${subjectMeta.gradient} opacity-80 group-hover:opacity-95 transition-opacity duration-500 items-center justify-center p-4`}
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-xl group-hover:scale-110 transition-all duration-300">
              <SubjectIcon className="w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]" />
            </div>
          </div>
        </div>

        {/* Body — optimized layout */}
        <div className="p-3 sm:p-4 lg:p-5 flex-1 flex flex-col bg-gradient-to-b from-slate-900/40 to-slate-950/60">

          {/* Subject badge + Grade badge + master tag */}
          <div className="flex items-center justify-between mb-2 gap-1.5 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className={`text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${subjectMeta.badgeBg}`}>
                <SubjectIcon className="w-3 h-3" />
                {subjectMeta.name}
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-900/80 border border-white/20 text-slate-300">
                {gradeText}
              </span>
            </div>

            {course.parent_subject_code ? (
              <span className="text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 text-purple-300 flex items-center gap-1">
                <Layers className="w-2.5 h-2.5 text-purple-400" /> فرع
              </span>
            ) : null}
          </div>

          {/* Title */}
          <h3 className="text-sm sm:text-base font-black text-slate-100 group-hover:text-[var(--color-ksa-green-light)] transition-colors line-clamp-2 leading-snug mb-2.5">
            {course.title}
          </h3>

          {/* Stats */}
          <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs text-slate-400 mb-2 sm:mb-3 bg-slate-900/50 p-1.5 sm:p-2 rounded-xl border border-white/5">
            <span className="flex items-center gap-1 font-bold text-slate-300">
              <Layers className="w-3 h-3 text-sky-400" />
              {course.units_count || 0} وحدات
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 font-bold text-slate-300">
              <BookOpen className="w-3 h-3 text-emerald-400" />
              {course.lessons_count || 0} درساً
            </span>
          </div>

          {/* Feature tags — horizontal scroll on mobile */}
          <div className="flex flex-wrap gap-1 mb-2 sm:mb-3 mt-auto">
            {course.features?.has_html && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 flex items-center gap-0.5">
                <Monitor className="w-2.5 h-2.5" /> HTML
              </span>
            )}
            {course.features?.has_classroom && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex items-center gap-0.5">
                <Users className="w-2.5 h-2.5" /> افتراضي
              </span>
            )}
            {course.features?.has_printed && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 flex items-center gap-0.5">
                <FileText className="w-2.5 h-2.5" /> مطبوع
              </span>
            )}
            {course.features?.has_questions && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-300 flex items-center gap-0.5">
                <CheckCircle2 className="w-2.5 h-2.5" /> تمارين
              </span>
            )}
          </div>

          {/* Footer — large tap targets */}
          <div className="flex items-center justify-between pt-2 sm:pt-3 border-t border-white/5 mt-auto">
            <span className="text-[10px] sm:text-xs font-bold text-slate-400 group-hover:text-slate-200 transition-colors">
              استعراض المنهج
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2">
              {userRole === 'teacher' && onOpenSettings && (
                <button
                  onClick={(e) => { e.stopPropagation(); onOpenSettings(course); }}
                  className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-[var(--color-ksa-gold)] border border-slate-700/50 flex items-center justify-center transition-colors"
                  title="إعدادات المقرر"
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}
              <div className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-[var(--color-ksa-green)]/10 border border-[var(--color-ksa-green)]/30 text-[var(--color-ksa-green-light)] flex items-center justify-center group-hover:bg-gradient-to-br group-hover:from-[var(--color-ksa-green-light)] group-hover:to-[var(--color-ksa-green)] group-hover:text-white group-hover:shadow-[0_0_15px_rgba(0,143,69,0.5)] transition-all">
                <ChevronLeft className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
