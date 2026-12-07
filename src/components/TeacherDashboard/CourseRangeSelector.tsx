import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Check, 
  Minus, 
  Search, 
  Layers, 
  BookOpen, 
  ChevronDown, 
  ChevronRight, 
  Sparkles, 
  CheckCircle2, 
  GraduationCap, 
  FolderTree,
  RotateCcw,
  CheckSquare,
  Square,
  AlertCircle,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CourseData } from '../CourseCard';
import { GifLoader } from '../GifLoader';
import { 
  fetchCourseStructure, 
  CourseStructureData, 
  UnitStructureSummary, 
  LessonStructureSummary 
} from '../../services/courseApi';
import { SearchableDropdown, DropdownOption } from '../common/SearchableDropdown';
import { TeacherProfile } from '../../services/teacherService';
import { CurriculumCoursePicker } from './CurriculumCoursePicker';
import { filterCoursesByStageAndSpecialization, detectStageFromGrades } from '../../utils/curriculumTaxonomy';

export interface SelectedLessonDetail {
  unit_code: string;
  unit_name: string;
  lesson_code: string;
  lesson_name: string;
  start_page?: number;
  end_page?: number;
}

export interface CourseRangeSelection {
  courseSlug: string;
  courseTitle: string;
  selectedUnitCodes: string[];
  selectedLessonCodes: string[];
  scopeSummary: string;
  totalLessonsCount: number;
  selectedLessonsDetails: SelectedLessonDetail[];
}

export interface CourseRangeSelectorProps {
  isOpen?: boolean;
  onClose: () => void;
  courses: CourseData[];
  initialCourseSlug?: string;
  initialSelectedUnitCodes?: string[];
  initialSelectedLessonCodes?: string[];
  onApplyRange: (selection: CourseRangeSelection) => void;
  embedded?: boolean; // When true, renders seamlessly as an embedded view without outer fixed modal
  teacherProfile?: TeacherProfile | null;
}

export const CourseRangeSelector: React.FC<CourseRangeSelectorProps> = ({
  isOpen = false,
  onClose,
  courses,
  initialCourseSlug = '',
  initialSelectedUnitCodes = [],
  initialSelectedLessonCodes = [],
  onApplyRange,
  embedded = false,
  teacherProfile
}) => {
  // Determine best default course matching teacher's specialization
  const resolveDefaultCourseSlug = () => {
    if (initialCourseSlug) return initialCourseSlug;
    if (teacherProfile?.specialization && courses.length > 0) {
      const stage = teacherProfile.stage_tier || (teacherProfile.grades_taught?.length ? detectStageFromGrades(teacherProfile.grades_taught) : 'secondary');
      const assigned = filterCoursesByStageAndSpecialization(
        courses,
        teacherProfile.specialization,
        stage
      );
      if (assigned.length > 0 && (assigned[0].subject_code || assigned[0].filename)) {
        return assigned[0].subject_code || assigned[0].filename || '';
      }
    }
    return courses[0]?.subject_code || courses[0]?.filename || '';
  };

  const [courseSlug, setCourseSlug] = useState<string>(() => resolveDefaultCourseSlug());
  const [courseStructure, setCourseStructure] = useState<CourseStructureData | null>(null);
  const [loadingStructure, setLoadingStructure] = useState(false);

  const [selectedUnitCodes, setSelectedUnitCodes] = useState<string[]>(initialSelectedUnitCodes);
  const [selectedLessonCodes, setSelectedLessonCodes] = useState<string[]>(initialSelectedLessonCodes);
  const [expandedUnitCodes, setExpandedUnitCodes] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const prevIsOpenRef = useRef(false);

  // Sync initial selections only when modal transitions from closed to open or when mounted embedded
  useEffect(() => {
    const isCurrentlyActive = embedded || isOpen;
    if (isCurrentlyActive && !prevIsOpenRef.current) {
      const activeSlug = resolveDefaultCourseSlug();
      setCourseSlug(activeSlug);
      setSelectedUnitCodes(initialSelectedUnitCodes || []);
      setSelectedLessonCodes(initialSelectedLessonCodes || []);
      setSearchQuery('');
      setValidationError(null);
    }
    prevIsOpenRef.current = isCurrentlyActive;
  }, [isOpen, embedded, initialCourseSlug, initialSelectedUnitCodes, initialSelectedLessonCodes, courses, teacherProfile]);

  // Keep course selection aligned with teacher's specialization when not overridden by initialCourseSlug
  useEffect(() => {
    if (!initialCourseSlug && teacherProfile?.specialization && courses.length > 0) {
      const stage = teacherProfile.stage_tier || (teacherProfile.grades_taught?.length ? detectStageFromGrades(teacherProfile.grades_taught) : 'secondary');
      const assigned = filterCoursesByStageAndSpecialization(
        courses,
        teacherProfile.specialization,
        stage
      );
      if (assigned.length > 0) {
        const isCurrentInAssigned = assigned.some(
          c => (c.subject_code || c.filename || '').toLowerCase() === courseSlug.toLowerCase()
        );
        if (!courseSlug || !isCurrentInAssigned) {
          const firstAssigned = assigned[0].subject_code || assigned[0].filename;
          if (firstAssigned) setCourseSlug(firstAssigned);
        }
      }
    }
  }, [teacherProfile, courses, initialCourseSlug]);

  // Keyboard Escape Handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen || embedded) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, embedded, onClose]);

  // Load Course Structure when courseSlug changes
  useEffect(() => {
    if (!courseSlug) return;
    let isMounted = true;
    async function load() {
      setLoadingStructure(true);
      try {
        const structure = await fetchCourseStructure(courseSlug);
        if (isMounted) {
          setCourseStructure(structure);
          // Auto expand all units initially for easy viewing
          const expandMap: Record<string, boolean> = {};
          structure.units?.forEach(u => {
            expandMap[u.unit_code] = true;
          });
          setExpandedUnitCodes(expandMap);
        }
      } catch (err) {
        console.warn('Failed to load course structure in CourseRangeSelector:', err);
      } finally {
        if (isMounted) setLoadingStructure(false);
      }
    }
    load();
    return () => { isMounted = false; };
  }, [courseSlug]);

  const units: UnitStructureSummary[] = useMemo(() => {
    return courseStructure?.units || [];
  }, [courseStructure]);

  const allLessons: LessonStructureSummary[] = useMemo(() => {
    return units.flatMap(u => u.lessons || []);
  }, [units]);

  // Deduplicated unique courses list
  const uniqueCourses = useMemo(() => {
    const seen = new Set<string>();
    return courses.filter(c => {
      const key = (c.subject_code || c.filename || '').toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [courses]);

  const courseDropdownOptions: DropdownOption[] = useMemo(() => {
    return uniqueCourses.map(c => ({
      value: c.subject_code || c.filename || '',
      label: c.title,
      badge: c.grade ? `الصف ${c.grade}` : c.subject,
      badgeColor: 'purple' as const,
      description: c.subject ? `${c.subject} • ${c.units_count ? `${c.units_count} وحدات` : ''}` : undefined
    }));
  }, [uniqueCourses]);

  const selectedCourse = useMemo(() => {
    return uniqueCourses.find(c => 
      c.subject_code?.toLowerCase() === courseSlug.toLowerCase() ||
      c.filename?.toLowerCase() === courseSlug.toLowerCase()
    );
  }, [uniqueCourses, courseSlug]);

  // Filtered units based on searchQuery
  const filteredUnits = useMemo(() => {
    if (!searchQuery.trim()) return units;
    const q = searchQuery.trim().toLowerCase();
    return units
      .map(unit => {
        const unitMatches = unit.unit_name.toLowerCase().includes(q) || unit.unit_code.toLowerCase().includes(q);
        const matchingLessons = (unit.lessons || []).filter(l => 
          l.lesson_name.toLowerCase().includes(q) || l.lesson_code.toLowerCase().includes(q)
        );
        if (unitMatches) return unit; // Keep all lessons if unit matched
        if (matchingLessons.length > 0) {
          return {
            ...unit,
            lessons: matchingLessons
          };
        }
        return null;
      })
      .filter((u): u is UnitStructureSummary => u !== null);
  }, [units, searchQuery]);

  // Matching lessons in active search
  const matchingLessonCodes = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return filteredUnits.flatMap(u => (u.lessons || []).map(l => l.lesson_code));
  }, [filteredUnits, searchQuery]);

  // Expand / Collapse unit
  const toggleUnitExpand = (unitCode: string) => {
    setExpandedUnitCodes(prev => ({
      ...prev,
      [unitCode]: !prev[unitCode]
    }));
  };

  const handleExpandAll = () => {
    const expandMap: Record<string, boolean> = {};
    units.forEach(u => {
      expandMap[u.unit_code] = true;
    });
    setExpandedUnitCodes(expandMap);
  };

  const handleCollapseAll = () => {
    setExpandedUnitCodes({});
  };

  // Unit State Helpers (Evaluating against the FULL curriculum unit)
  const getUnitSelectionState = (unit: UnitStructureSummary): 'all' | 'some' | 'none' => {
    const fullUnit = units.find(u => u.unit_code === unit.unit_code) || unit;
    const lessonCodes = (fullUnit.lessons || []).map(l => l.lesson_code);
    if (lessonCodes.length === 0) {
      return selectedUnitCodes.includes(unit.unit_code) ? 'all' : 'none';
    }
    const selectedCount = lessonCodes.filter(code => selectedLessonCodes.includes(code)).length;
    if (selectedCount === lessonCodes.length) return 'all';
    if (selectedCount > 0) return 'some';
    return 'none';
  };

  // Toggle Parent Unit (selects or deselects all child lessons in the full unit)
  const handleToggleUnit = (unit: UnitStructureSummary) => {
    setValidationError(null);
    const fullUnit = units.find(u => u.unit_code === unit.unit_code) || unit;
    const currentState = getUnitSelectionState(fullUnit);
    const lessonCodes = (fullUnit.lessons || []).map(l => l.lesson_code);

    if (currentState === 'all') {
      // Deselect Unit and all its child lessons
      setSelectedUnitCodes(prev => prev.filter(c => c !== unit.unit_code));
      setSelectedLessonCodes(prev => prev.filter(c => !lessonCodes.includes(c)));
    } else {
      // Select Unit and all its child lessons
      setSelectedUnitCodes(prev => Array.from(new Set([...prev, unit.unit_code])));
      setSelectedLessonCodes(prev => Array.from(new Set([...prev, ...lessonCodes])));
    }
  };

  // Toggle Child Lesson (Rechecking against full unit to prevent false unit completion)
  const handleToggleLesson = (unit: UnitStructureSummary, lessonCode: string) => {
    setValidationError(null);
    const isCurrentlySelected = selectedLessonCodes.includes(lessonCode);
    let nextLessonCodes: string[];

    if (isCurrentlySelected) {
      nextLessonCodes = selectedLessonCodes.filter(c => c !== lessonCode);
    } else {
      nextLessonCodes = [...selectedLessonCodes, lessonCode];
    }
    setSelectedLessonCodes(nextLessonCodes);

    // Recheck parent unit against the full unit
    const fullUnit = units.find(u => u.unit_code === unit.unit_code) || unit;
    const unitLessonCodes = (fullUnit.lessons || []).map(l => l.lesson_code);
    const allUnitSelected = unitLessonCodes.length > 0 && unitLessonCodes.every(c => nextLessonCodes.includes(c));

    if (allUnitSelected) {
      setSelectedUnitCodes(prev => Array.from(new Set([...prev, unit.unit_code])));
    } else {
      setSelectedUnitCodes(prev => prev.filter(c => c !== unit.unit_code));
    }
  };

  // Select Entire Course
  const handleSelectAll = () => {
    setValidationError(null);
    const allUnitCodes = units.map(u => u.unit_code);
    const allLessonCodes = allLessons.map(l => l.lesson_code);
    setSelectedUnitCodes(allUnitCodes);
    setSelectedLessonCodes(allLessonCodes);
  };

  // Select Only Search Results
  const handleSelectSearchResults = () => {
    if (matchingLessonCodes.length === 0) return;
    setValidationError(null);
    const nextLessonCodes = Array.from(new Set([...selectedLessonCodes, ...matchingLessonCodes]));
    setSelectedLessonCodes(nextLessonCodes);

    // Update units where all lessons are now selected
    const nextUnitCodes = [...selectedUnitCodes];
    units.forEach(u => {
      const uLessonCodes = (u.lessons || []).map(l => l.lesson_code);
      if (uLessonCodes.length > 0 && uLessonCodes.every(c => nextLessonCodes.includes(c))) {
        if (!nextUnitCodes.includes(u.unit_code)) nextUnitCodes.push(u.unit_code);
      }
    });
    setSelectedUnitCodes(nextUnitCodes);
  };

  // Clear Selection
  const handleDeselectAll = () => {
    setValidationError(null);
    setSelectedUnitCodes([]);
    setSelectedLessonCodes([]);
  };

  // Compile detailed selection list
  const selectedLessonsDetails = useMemo<SelectedLessonDetail[]>(() => {
    const details: SelectedLessonDetail[] = [];
    units.forEach(u => {
      (u.lessons || []).forEach(l => {
        if (selectedLessonCodes.includes(l.lesson_code)) {
          details.push({
            unit_code: u.unit_code,
            unit_name: u.unit_name,
            lesson_code: l.lesson_code,
            lesson_name: l.lesson_name,
            start_page: l.start_page,
            end_page: l.end_page
          });
        }
      });
    });
    return details;
  }, [units, selectedLessonCodes]);

  // Compute Human-readable Scope Summary
  const scopeSummary = useMemo(() => {
    if (selectedLessonCodes.length === 0) return '';
    if (allLessons.length > 0 && selectedLessonCodes.length === allLessons.length) {
      return `كامل المقرر المنهاجي (${allLessons.length} درساً)`;
    }

    // Check if entire units are selected
    const completelySelectedUnits: string[] = [];
    const partialUnitDescriptions: string[] = [];

    units.forEach(u => {
      const uLessons = u.lessons || [];
      const selectedInUnit = uLessons.filter(l => selectedLessonCodes.includes(l.lesson_code));
      if (selectedInUnit.length === 0) return;

      if (uLessons.length > 0 && selectedInUnit.length === uLessons.length) {
        completelySelectedUnits.push(u.unit_name);
      } else {
        const lessonCountLabel = selectedInUnit.length === 1 ? 'درس واحد' : selectedInUnit.length === 2 ? 'درسان' : `${selectedInUnit.length} دروس`;
        partialUnitDescriptions.push(`${u.unit_name} (${lessonCountLabel})`);
      }
    });

    const parts: string[] = [];
    if (completelySelectedUnits.length > 0) {
      parts.push(`وحدات كاملة: [${completelySelectedUnits.join('، ')}]`);
    }
    if (partialUnitDescriptions.length > 0) {
      parts.push(partialUnitDescriptions.join('، '));
    }

    return parts.join(' • ') || `${selectedLessonCodes.length} دروس مختارة`;
  }, [units, allLessons, selectedLessonCodes]);

  const handleApply = () => {
    if (selectedLessonCodes.length === 0) {
      setValidationError('يرجى تحديد درس واحد على الأقل لنطاق الاختبار.');
      return;
    }

    onApplyRange({
      courseSlug,
      courseTitle: selectedCourse?.title || courseStructure?.title || 'المقرر الدراسي',
      selectedUnitCodes,
      selectedLessonCodes,
      scopeSummary,
      totalLessonsCount: selectedLessonCodes.length,
      selectedLessonsDetails
    });
    onClose();
  };

  if (!embedded && !isOpen) return null;

  // The Inner Main Content of Course Range Selector
  const content = (
    <div className="w-full space-y-4 flex flex-col justify-between text-right" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="p-2 sm:px-3 sm:py-1.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 min-h-[38px]"
          title="إغلاق والعودة"
        >
          {embedded ? (
            <>
              <ArrowRight className="w-4 h-4" />
              <span className="text-xs font-bold hidden sm:inline">العودة لإعداد الاختبار</span>
            </>
          ) : (
            <X className="w-5 h-5" />
          )}
        </button>

        <div className="flex items-center gap-2.5">
          <div className="text-right">
            <div className="flex items-center gap-2 justify-end">
              <span className="text-[10px] bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/20 dark:border-purple-500/30 px-2 py-0.5 rounded-full font-bold">
                نطاق متعدد هرمي 🌳
              </span>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                محدد نطاق المقرر والدروس (Course Range Selector)
              </h3>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              حدد الوحدات والدروس المشمولة في نموذج الاختبار بأتمتة هرمية ذكية وشاملة.
            </p>
          </div>
          <div className="w-9 h-9 rounded-2xl bg-purple-600/15 dark:bg-purple-600/20 border border-purple-500/20 dark:border-purple-500/30 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <FolderTree className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Controls Bar: Course Switcher & Search */}
      <div className="space-y-3 shrink-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Course Dropdown with Live Search */}
          <div>
            <CurriculumCoursePicker
              courses={courses}
              selectedCourseSlug={courseSlug}
              onSelectCourse={(val) => {
                setCourseSlug(val);
                setSelectedUnitCodes([]);
                setSelectedLessonCodes([]);
                setSearchQuery('');
                setValidationError(null);
              }}
              teacherProfile={teacherProfile}
              label="المقرر الدراسي المنهاجي:"
              showQuickFilters={true}
              size="sm"
            />
          </div>

          {/* Search Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">بحث وتصفية في الوحدات والدروس:</label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو رمز الدرس..."
                className="w-full pr-9 pl-8 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none focus:border-purple-500 transition-colors"
              />
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800/60">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleSelectAll}
              className="px-2.5 py-1.5 min-h-[36px] bg-purple-500/10 dark:bg-purple-600/15 hover:bg-purple-500/20 dark:hover:bg-purple-600/25 text-purple-700 dark:text-purple-300 rounded-lg text-[11px] font-bold transition-all border border-purple-500/20 dark:border-purple-500/30 flex items-center gap-1 cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>تحديد كامل المقرر</span>
            </button>

            {searchQuery.trim() && matchingLessonCodes.length > 0 && (
              <button
                type="button"
                onClick={handleSelectSearchResults}
                className="px-2.5 py-1.5 min-h-[36px] bg-amber-500/10 dark:bg-amber-500/20 hover:bg-amber-500/20 dark:hover:bg-amber-500/30 text-amber-800 dark:text-amber-300 rounded-lg text-[11px] font-bold transition-all border border-amber-500/20 dark:border-amber-500/30 flex items-center gap-1 cursor-pointer shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تحديد نتائج البحث ({matchingLessonCodes.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDeselectAll}
              className="px-2.5 py-1.5 min-h-[36px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer border border-slate-200 dark:border-slate-700/60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إلغاء التحديد</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-bold">
            <button
              type="button"
              onClick={handleExpandAll}
              className="hover:text-purple-700 dark:hover:text-purple-300 transition-colors cursor-pointer"
            >
              توسيع الكل
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={handleCollapseAll}
              className="hover:text-purple-700 dark:hover:text-purple-300 transition-colors cursor-pointer"
            >
              طي الكل
            </button>
          </div>
        </div>
      </div>

      {/* Tree View Body (Scrollable) */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1 min-h-[240px] max-h-[50vh] sm:max-h-[55vh]">
        {loadingStructure ? (
          <GifLoader size="md" label="جاري تحميل هيكل المنهاج والوحدات والدروس..." className="py-12" />
        ) : filteredUnits.length === 0 ? (
          <div className="py-12 text-center space-y-2 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-200 dark:border-slate-800">
            <BookOpen className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">لا توجد دروس أو وحدات مطابقة</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {searchQuery ? 'جرّب البحث بكلمة أخرى أو امسح شريط البحث.' : 'لم يتم العثور على وحدات لهذا المقرر.'}
            </p>
          </div>
        ) : (
          filteredUnits.map((unit, uIdx) => {
            const unitState = getUnitSelectionState(unit);
            const isExpanded = !!expandedUnitCodes[unit.unit_code];
            const unitLessons = unit.lessons || [];
            const selectedInThisUnit = unitLessons.filter(l => selectedLessonCodes.includes(l.lesson_code)).length;

            return (
              <div 
                key={unit.unit_code || unit.id || uIdx}
                className="bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-all shadow-sm"
              >
                {/* Unit Level Row */}
                <div className="p-3 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between gap-2.5 border-b border-slate-200 dark:border-slate-800/60">
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    {/* Parent Tri-State Checkbox */}
                    <button
                      type="button"
                      onClick={() => handleToggleUnit(unit)}
                      className={`w-5 h-5 rounded-lg flex items-center justify-center transition-all cursor-pointer shrink-0 border ${
                        unitState === 'all'
                          ? 'bg-purple-600 border-purple-500 text-white shadow-sm'
                          : unitState === 'some'
                          ? 'bg-purple-100 dark:bg-purple-950 border-purple-500/80 text-purple-700 dark:text-purple-300'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent hover:border-slate-400 dark:hover:border-slate-500'
                      }`}
                      title={unitState === 'all' ? 'إلغاء تحديد الوحدة' : 'تحديد جميع دروس الوحدة'}
                    >
                      {unitState === 'all' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      {unitState === 'some' && <Minus className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    {/* Unit Index & Title */}
                    <div 
                      onClick={() => toggleUnitExpand(unit.unit_code)}
                      className="flex items-center gap-2 cursor-pointer flex-1 min-w-0 text-right"
                    >
                      <span className="text-[10px] font-mono font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded shrink-0 border border-slate-300 dark:border-slate-700">
                        وحدة {uIdx + 1}
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {unit.unit_name}
                      </span>
                    </div>
                  </div>

                  {/* Right: Counter badge & Collapse arrow */}
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      selectedInThisUnit > 0
                        ? 'bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/20 dark:border-purple-500/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}>
                      {selectedInThisUnit} / {unitLessons.length} دروس
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleUnitExpand(unit.unit_code)}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Child Lessons List (Hierarchical Branches) */}
                <AnimatePresence>
                  {isExpanded && unitLessons.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="p-2 space-y-1.5 bg-slate-50/50 dark:bg-slate-950/40"
                    >
                      {unitLessons.map((lesson, lIdx) => {
                        const isLessonSelected = selectedLessonCodes.includes(lesson.lesson_code);

                        return (
                          <div
                            key={lesson.lesson_code || lesson.id || lIdx}
                            onClick={() => handleToggleLesson(unit, lesson.lesson_code)}
                            className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-all cursor-pointer border pr-5 rtl:pr-5 ltr:pl-5 relative min-h-[44px] ${
                              isLessonSelected
                                ? 'bg-purple-50 dark:bg-purple-950/30 border-purple-300 dark:border-purple-500/40 text-purple-900 dark:text-purple-200 ring-1 ring-purple-500/20'
                                : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {/* Hierarchy Tree Branch Guide */}
                            <div className="absolute right-2 rtl:right-2 ltr:left-2 top-0 bottom-0 w-0.5 bg-slate-200 dark:bg-slate-800" />

                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              {/* Lesson Checkbox */}
                              <div
                                className={`w-4 h-4 rounded-md flex items-center justify-center transition-all shrink-0 border ${
                                  isLessonSelected
                                    ? 'bg-purple-600 border-purple-500 text-white'
                                    : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
                                }`}
                              >
                                {isLessonSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>

                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                  {lIdx + 1}.
                                </span>
                                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {lesson.lesson_name}
                                </span>
                              </div>
                            </div>

                            {/* Lesson Page Numbers */}
                            {lesson.start_page && lesson.end_page && (
                              <span className="text-[10px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/50 px-2 py-0.5 rounded-md shrink-0 font-mono">
                                ص {lesson.start_page} - {lesson.end_page}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Selection Summary & Actions */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 shrink-0 space-y-3">
        {/* Live Scope Preview Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/80 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">النطاق المختار:</span>
            <span className="px-2 py-0.5 bg-purple-500/10 text-purple-700 dark:text-purple-300 font-bold rounded-md border border-purple-500/20 text-[11px]">
              {selectedLessonCodes.length} دروس مختارة
            </span>
            <span className="px-2 py-0.5 bg-blue-500/10 text-blue-700 dark:text-blue-300 font-bold rounded-md border border-blue-500/20 text-[11px]">
              {selectedUnitCodes.length} وحدات كاملة
            </span>
          </div>

          {scopeSummary && (
            <div className="text-[11px] text-slate-700 dark:text-slate-300 font-semibold truncate max-w-md">
              {scopeSummary}
            </div>
          )}
        </div>

        {/* Validation Error Banner */}
        {validationError && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs px-3 py-2 rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
            <span className="font-bold">{validationError}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent rounded-xl text-xs font-bold transition-colors cursor-pointer min-h-[44px] flex items-center justify-center"
          >
            إلغاء والعودة
          </button>

          <button
            type="button"
            onClick={handleApply}
            disabled={selectedLessonCodes.length === 0}
            className="w-full sm:w-auto px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[44px]"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>تأكيد وتطبيق نطاق الاختبار</span>
          </button>
        </div>
      </div>
    </div>
  );

  // If embedded, return content directly without modal overlay
  if (embedded) {
    return content;
  }

  // Otherwise, return as elevated standalone modal with z-[9999] portaled to document.body
  const modalMarkup = (
    <AnimatePresence>
      <div 
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
        dir="rtl"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-purple-500/30 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 my-4 pb-20 sm:pb-6 max-h-[92vh] flex flex-col justify-between overflow-hidden text-right text-slate-900 dark:text-white"
        >
          {content}
        </motion.div>
      </div>
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalMarkup, document.body) : modalMarkup;
};
