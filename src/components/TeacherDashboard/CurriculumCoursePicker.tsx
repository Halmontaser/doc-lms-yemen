import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles, Globe, BookOpen } from 'lucide-react';
import { CourseData } from '../CourseCard';
import { TeacherProfile } from '../../services/teacherService';
import { filterCoursesByStageAndSpecialization, detectStageFromGrades } from '../../utils/curriculumTaxonomy';
import { SearchableDropdown, DropdownOption } from '../common/SearchableDropdown';

export interface CurriculumCoursePickerProps {
  courses: CourseData[];
  selectedCourseSlug: string;
  onSelectCourse: (courseSlug: string, course?: CourseData) => void;
  teacherProfile?: TeacherProfile | null;
  label?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  showQuickFilters?: boolean;
}

export const CurriculumCoursePicker: React.FC<CurriculumCoursePickerProps> = ({
  courses,
  selectedCourseSlug,
  onSelectCourse,
  teacherProfile,
  label = 'المقرر الدراسي *',
  helperText,
  required = false,
  disabled = false,
  size = 'sm',
  className = '',
  showQuickFilters = true
}) => {
  // Deduplicate incoming courses by subject_code or filename
  const uniqueCourses = useMemo(() => {
    const seen = new Set<string>();
    return courses.filter(c => {
      const key = (c.subject_code || c.filename || '').toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [courses]);

  // Teacher's Assigned Courses filtered by specialization & stage setting
  const teacherAssignedCourses = useMemo(() => {
    if (!teacherProfile?.specialization) return uniqueCourses;
    const stage = teacherProfile.stage_tier || (teacherProfile.grades_taught?.length ? detectStageFromGrades(teacherProfile.grades_taught) : 'secondary');
    return filterCoursesByStageAndSpecialization(
      uniqueCourses,
      teacherProfile.specialization,
      stage
    );
  }, [uniqueCourses, teacherProfile]);

  const hasTeacherSpecialization = Boolean(teacherProfile?.specialization?.trim());
  const hasSpecialization = hasTeacherSpecialization && (teacherAssignedCourses.length > 0 || uniqueCourses.length === 0);

  // Filter mode: 'assigned' (teacher settings) vs 'all' (all curriculum)
  // Defaults strictly to 'assigned' whenever the teacher has a specialization
  const [userScopeSelection, setUserScopeSelection] = useState<'assigned' | 'all' | null>(null);
  const scopeMode: 'assigned' | 'all' = userScopeSelection ?? (hasTeacherSpecialization ? 'assigned' : 'all');

  // Final filtered list for the dropdown
  const filteredCourses = useMemo(() => {
    const list = (scopeMode === 'assigned' && teacherAssignedCourses.length > 0)
      ? teacherAssignedCourses 
      : uniqueCourses;

    // Ensure currently selected course is always included if present
    if (selectedCourseSlug) {
      const isAlreadyInList = list.some(
        c => (c.subject_code || c.filename || '').toLowerCase() === selectedCourseSlug.toLowerCase()
      );
      if (!isAlreadyInList) {
        const activeCourse = uniqueCourses.find(
          c => (c.subject_code || c.filename || '').toLowerCase() === selectedCourseSlug.toLowerCase()
        );
        if (activeCourse) {
          return [activeCourse, ...list];
        }
      }
    }

    return list;
  }, [scopeMode, teacherAssignedCourses, uniqueCourses, selectedCourseSlug]);

  // Auto-select first course if none is selected
  useEffect(() => {
    if (!selectedCourseSlug && filteredCourses.length > 0) {
      const firstSlug = filteredCourses[0].subject_code || filteredCourses[0].filename;
      if (firstSlug) {
        onSelectCourse(firstSlug, filteredCourses[0]);
      }
    }
  }, [selectedCourseSlug, filteredCourses, onSelectCourse]);

  const handleScopeChange = (newMode: 'assigned' | 'all') => {
    if (disabled) return;
    setUserScopeSelection(newMode);
    if (newMode === 'assigned' && teacherAssignedCourses.length > 0) {
      const isInAssigned = teacherAssignedCourses.some(
        c => (c.subject_code || c.filename || '').toLowerCase() === (selectedCourseSlug || '').toLowerCase()
      );
      if (!isInAssigned) {
        const firstSlug = teacherAssignedCourses[0].subject_code || teacherAssignedCourses[0].filename;
        if (firstSlug) {
          onSelectCourse(firstSlug, teacherAssignedCourses[0]);
        }
      }
    }
  };

  // Convert to SearchableDropdown DropdownOption format with groups & badges
  const dropdownOptions: DropdownOption[] = useMemo(() => {
    return filteredCourses.map(c => {
      const gradeNum = c.grade ? Number(c.grade) : null;
      const stageName = gradeNum && gradeNum >= 10 
        ? 'المرحلة الثانوية' 
        : gradeNum && gradeNum >= 7 
        ? 'المرحلة الأساسية' 
        : 'المناهج العامة';
      const gradeLabel = c.grade ? `الصف ${c.grade}` : '';
      const group = `${stageName}${gradeLabel ? ` • ${gradeLabel}` : ''}`;

      return {
        value: c.subject_code || c.filename,
        label: c.title,
        badge: c.grade ? `الصف ${c.grade}` : c.subject,
        badgeColor: gradeNum && gradeNum >= 10 ? ('purple' as const) : ('blue' as const),
        description: c.subject ? `${c.subject} ${c.units_count ? `• ${c.units_count} وحدات` : ''}` : undefined,
        group
      };
    });
  }, [filteredCourses]);

  const handleChange = (slug: string) => {
    const matched = uniqueCourses.find(
      c => (c.subject_code || c.filename || '').toLowerCase() === slug.toLowerCase()
    );
    onSelectCourse(slug, matched);
  };

  return (
    <div className={`space-y-1.5 text-right ${className}`} dir="rtl">
      {/* Clean Single Label Row with Compact Scope Switch */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>{label}</span>
        </label>

        {showQuickFilters && hasSpecialization && (
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              disabled={disabled}
              aria-pressed={scopeMode === 'assigned'}
              onClick={() => handleScopeChange('assigned')}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                scopeMode === 'assigned'
                  ? 'bg-sky-600 text-white shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title={`مقررات تخصصك المسجلة في الإعدادات (${teacherProfile?.specialization})`}
            >
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${scopeMode === 'assigned' ? 'text-sky-200' : 'text-sky-600 dark:text-sky-400'}`} />
              <span>مقرراتي ({teacherAssignedCourses.length})</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              aria-pressed={scopeMode === 'all'}
              onClick={() => handleScopeChange('all')}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                scopeMode === 'all'
                  ? 'bg-slate-800 dark:bg-slate-700 text-white shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="عرض كافة مناهج اليمن"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>كافة المناهج</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Searchable Dropdown with built-in live fuzzy search */}
      <SearchableDropdown
        options={dropdownOptions}
        value={selectedCourseSlug}
        onChange={handleChange}
        placeholder={
          scopeMode === 'assigned' && hasSpecialization
            ? `اختر من مقررات تخصصك (${teacherProfile?.specialization})...`
            : "ابحث أو اختر المقرر الدراسي..."
        }
        searchPlaceholder="ابحث باسم المادة أو الصف أو الكود..."
        size={size}
        disabled={disabled}
        allowClear={false}
        helperText={helperText}
      />
    </div>
  );
};
