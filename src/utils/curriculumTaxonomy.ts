/**
 * Yemeni Curriculum Taxonomy & Specialization Matcher
 * Maps teacher specializations to courses, subject codes, and curriculum categories.
 */

export interface TaxonomyCategory {
  id: string;
  name: string;
  names: string[];
  patterns: RegExp[];
  codePrefixes: string[];
  color: string;
}

export const CURRICULUM_TAXONOMY: TaxonomyCategory[] = [
  {
    id: 'phy',
    name: 'الفيزياء',
    names: ['فيزياء', 'فيزيائية', 'فيزيا', 'physics', 'phy'],
    patterns: [/فيزياء/i, /physics/i],
    codePrefixes: ['phy'],
    color: 'text-cyan-400'
  },
  {
    id: 'math',
    name: 'الرياضيات',
    names: ['رياضيات', 'حساب', 'جبر', 'هندسة', 'تفاضل', 'تكامل', 'math', 'mth'],
    patterns: [/رياضيات/i, /حساب/i, /جبر/i, /هندسة/i, /math/i],
    codePrefixes: ['math', 'mathl', 'log'],
    color: 'text-blue-400'
  },
  {
    id: 'chem',
    name: 'الكيمياء',
    names: ['كيمياء', 'كيميا', 'كيميائية', 'chem', 'chemistry'],
    patterns: [/كيمياء/i, /chem/i],
    codePrefixes: ['chm', 'chem'],
    color: 'text-purple-400'
  },
  {
    id: 'bio',
    name: 'الأحياء والجيولوجيا',
    names: ['احياء', 'جيولوجيا', 'ارض', 'علم الاحياء', 'علم الارض', 'bio', 'biology'],
    patterns: [/أحياء|احياء/i, /جيولوجيا/i, /علم الأرض|علم الارض/i, /bio/i],
    codePrefixes: ['bio', 'gly'],
    color: 'text-emerald-400'
  },
  {
    id: 'sci',
    name: 'العلوم العامة',
    names: ['علوم', 'العلوم', 'science', 'sci'],
    patterns: [/علوم|العلوم/i, /science/i],
    codePrefixes: ['sci', 'sc'],
    color: 'text-teal-400'
  },
  {
    id: 'ar',
    name: 'اللغة العربية',
    names: [
      'لغة عربية', 'عربي', 'عربية', 'نحو', 'صرف', 'ادب', 'بلاغة', 
      'قراءة', 'نصوص', 'املاء', 'لغتي', 'arabic', 'ar'
    ],
    patterns: [/لغة عربية|عربي|عربية/i, /نحو/i, /صرف/i, /أدب|ادب/i, /بلاغة/i, /لغتي/i, /قراءة/i],
    codePrefixes: ['ar', 'arabic', 'rd', 'adb', 'nhw'],
    color: 'text-amber-400'
  },
  {
    id: 'eng',
    name: 'اللغة الإنجليزية',
    names: ['لغة انجليزية', 'انجليزي', 'انجليزية', 'انكليزي', 'english', 'eng'],
    patterns: [/انجليزي|إنجليزية|انكليزي/i, /english/i],
    codePrefixes: ['eng', 'crescent'],
    color: 'text-rose-400'
  },
  {
    id: 'islm',
    name: 'الدراسات الإسلامية والقرآن',
    names: [
      'قران', 'تربية اسلامية', 'اسلامية', 'اسلام', 'فقه', 'حديث', 
      'سيرة', 'ايمان', 'تهذيب', 'تجويد', 'توحيد', 'islamic', 'quran', 'islm', 'qrn'
    ],
    patterns: [/قرآن|قران/i, /إسلام|اسلام/i, /فقه/i, /حديث/i, /سيرة/i, /إيمان|ايمان/i],
    codePrefixes: ['islm', 'islamic', 'qrn', 'fkh', 'quran', 'iman', 'hadith'],
    color: 'text-emerald-400'
  },
  {
    id: 'soc',
    name: 'الدراسات الاجتماعية',
    names: [
      'اجتماعيات', 'دراسات اجتماعية', 'تاريخ', 'جغرافيا', 'وطنية', 
      'تربية وطنية', 'مجتمع', 'social', 'geo', 'hst', 'soc'
    ],
    patterns: [/اجتماعيات|دراسات اجتماعية/i, /تاريخ/i, /جغرافيا/i, /وطنية/i, /مجتمع/i],
    codePrefixes: ['soc', 'geo', 'hst', 'ne', 'map', 'ysoc'],
    color: 'text-yellow-400'
  },
  {
    id: 'comp',
    name: 'الحاسوب والتقنية',
    names: ['حاسوب', 'تقنية', 'برمجة', 'كمبيوتر', 'تكنولوجيا', 'computer', 'comp', 'tech'],
    patterns: [/حاسوب/i, /تقنية/i, /برمجة/i, /كمبيوتر/i, /computer/i],
    codePrefixes: ['comp'],
    color: 'text-violet-400'
  },
  {
    id: 'humanities',
    name: 'الفلسفة والعلوم الإنسانية',
    names: ['فلسفة', 'علم نفس', 'منطق', 'اقتصاد', 'philosophy', 'psychology', 'eco'],
    patterns: [/فلسفة/i, /علم نفس/i, /منطق/i, /اقتصاد/i],
    codePrefixes: ['phs', 'psy', 'eco'],
    color: 'text-indigo-400'
  }
];

/**
 * Normalize Arabic string for accurate matching (stripping diacritics, unifying characters)
 */
export function normalizeArabicText(text?: string | null): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove Arabic tashkeel
    .replace(/[إأآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

/**
 * Identify all taxonomy category IDs matching a teacher's specialization string.
 * Handles compound specializations like "الفيزياء والرياضيات" or "الكيمياء والأحياء".
 */
export function getSpecializationCategoryIds(specialization?: string | null): string[] {
  if (!specialization) return [];
  const normalized = normalizeArabicText(specialization);
  if (!normalized || normalized === 'all' || normalized === 'عام') return [];

  const matched = new Set<string>();

  // Check each category
  for (const cat of CURRICULUM_TAXONOMY) {
    // 1. Direct name match
    if (cat.names.some(n => normalized.includes(normalizeArabicText(n)))) {
      matched.add(cat.id);
      continue;
    }

    // 2. Pattern match
    if (cat.patterns.some(p => p.test(specialization))) {
      matched.add(cat.id);
      continue;
    }
  }

  return Array.from(matched);
}

/**
 * Get category breakdown objects for a teacher's specialization.
 * E.g. for "الفيزياء والرياضيات", returns category objects for Physics and Math.
 */
export function getSpecializationCategories(specialization?: string | null): TaxonomyCategory[] {
  const catIds = getSpecializationCategoryIds(specialization);
  return CURRICULUM_TAXONOMY.filter(cat => catIds.includes(cat.id));
}

/**
 * Check if a course matches the given specialization.
 * @param course Course object with title, subject, subject_code, filename
 * @param specialization Teacher's specialization string
 * @param activeCategory Optional category ID filter to narrow down compound specializations
 */
export function isCourseMatchingSpecialization(
  course: {
    title?: string;
    subject?: string;
    subject_code?: string;
    filename?: string;
  },
  specialization?: string | null,
  activeCategory: string = 'all'
): boolean {
  if (!specialization || specialization === 'all' || specialization === 'عام') {
    return true; // No specialization filter
  }

  const categoryIds = getSpecializationCategoryIds(specialization);

  // If no known category was detected from specialization string, do a direct fuzzy text search
  if (categoryIds.length === 0) {
    const normSpec = normalizeArabicText(specialization);
    const normTitle = normalizeArabicText(course.title);
    const normSub = normalizeArabicText(course.subject);
    return normTitle.includes(normSpec) || normSub.includes(normSpec);
  }

  // Filter categories to check
  const targetCategoryIds = activeCategory === 'all' 
    ? categoryIds 
    : categoryIds.filter(id => id === activeCategory);

  if (targetCategoryIds.length === 0 && activeCategory !== 'all') {
    return false;
  }

  const normTitle = normalizeArabicText(course.title);
  const normSub = normalizeArabicText(course.subject);
  const code = (course.subject_code || course.filename || '').toLowerCase();

  for (const catId of targetCategoryIds) {
    const cat = CURRICULUM_TAXONOMY.find(c => c.id === catId);
    if (!cat) continue;

    // 1. Check code prefix match (e.g. 'phy10p1' starts with 'phy')
    if (cat.codePrefixes.some(prefix => code.startsWith(prefix))) {
      return true;
    }

    // 2. Check title / subject text match
    if (cat.names.some(name => normTitle.includes(normalizeArabicText(name)) || normSub.includes(normalizeArabicText(name)))) {
      return true;
    }

    // 3. Check regex patterns
    if (cat.patterns.some(p => p.test(course.title || '') || p.test(course.subject || ''))) {
      return true;
    }
  }

  return false;
}

/**
 * Educational Stage Tiers in Yemen
 */
export type StageTier = 'secondary' | 'middle' | 'primary' | 'all';

export interface StageTierInfo {
  id: StageTier;
  title: string;
  shortTitle: string;
  scopeLabel: string;
  grades: string[];
  gradeNumbers: number[];
  badgeBg: string;
  icon: string;
}

export const STAGE_TIERS: Record<StageTier, StageTierInfo> = {
  secondary: {
    id: 'secondary',
    title: 'المرحلة الثانوية (الصفوف 10 - 12)',
    shortTitle: 'صفوف 10 إلى 12',
    scopeLabel: 'الصفوف: 10، 11، 12',
    grades: ['10', '11', '12'],
    gradeNumbers: [10, 11, 12],
    badgeBg: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
    icon: '🎓'
  },
  middle: {
    id: 'middle',
    title: 'المرحلة الإعدادية / الأساسية العليا (الصفوف 7 - 9)',
    shortTitle: 'صفوف 7 إلى 9',
    scopeLabel: 'الصفوف: 7، 8، 9',
    grades: ['7', '8', '9'],
    gradeNumbers: [7, 8, 9],
    badgeBg: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
    icon: '🏫'
  },
  primary: {
    id: 'primary',
    title: 'المرحلة الابتدائية / الأساسية الأولى (الصفوف 1 - 6)',
    shortTitle: 'صفوف 1 إلى 6',
    scopeLabel: 'الصفوف: 1 إلى 6',
    grades: ['1', '2', '3', '4', '5', '6'],
    gradeNumbers: [1, 2, 3, 4, 5, 6],
    badgeBg: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    icon: '🎒'
  },
  all: {
    id: 'all',
    title: 'جميع المراحل الدراسية (الصفوف 1 - 12)',
    shortTitle: 'جميع الصفوف',
    scopeLabel: 'الصفوف: 1 إلى 12',
    grades: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
    gradeNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    badgeBg: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    icon: '🌐'
  }
};

/**
 * Get grade list for a specific stage
 */
export function getGradesForStage(stage?: StageTier | null): string[] {
  if (!stage || stage === 'all') return STAGE_TIERS.all.grades;
  return STAGE_TIERS[stage]?.grades || STAGE_TIERS.secondary.grades;
}

/**
 * Detect stage tier from an array of grade strings
 */
export function detectStageFromGrades(grades?: string[] | null): StageTier {
  if (!grades || grades.length === 0) return 'secondary';
  const hasSec = grades.some(g => ['10', '11', '12'].includes(g));
  const hasMid = grades.some(g => ['7', '8', '9'].includes(g));
  const hasPri = grades.some(g => ['1', '2', '3', '4', '5', '6'].includes(g));
  if (hasSec && !hasMid && !hasPri) return 'secondary';
  if (hasMid && !hasSec && !hasPri) return 'middle';
  if (hasPri && !hasSec && !hasMid) return 'primary';
  return 'all';
}

/**
 * Filter courses by both specialization and stage tier
 */
export function filterCoursesByStageAndSpecialization<T extends {
  title?: string;
  subject?: string;
  subject_code?: string;
  filename?: string;
  grade?: number | string | null;
  parent_subject_code?: string | null;
  is_master?: boolean;
}>(
  courses: T[],
  specialization?: string | null,
  stageTier: StageTier = 'secondary',
  activeCategory: string = 'all'
): T[] {
  const stageGrades = getGradesForStage(stageTier);

  return courses.filter(c => {
    // 1. Skip non-master sub-parts if parent code exists and not master
    if (c.parent_subject_code && c.parent_subject_code !== c.subject_code && !c.is_master) {
      return false;
    }

    // 2. Stage Grade Check
    if (stageTier !== 'all') {
      const gStr = c.grade != null ? String(c.grade).replace(/\D/g, '') : null;
      if (!gStr || !stageGrades.includes(gStr)) {
        return false;
      }
    }

    // 3. Specialization Check
    return isCourseMatchingSpecialization(c, specialization, activeCategory);
  });
}

