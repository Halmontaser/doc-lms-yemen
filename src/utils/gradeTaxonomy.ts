/**
 * Grade & Educational System Taxonomy
 * Handles country-specific curriculum grade mapping, stage grouping, and labels.
 * Designed primarily for the Yemeni Curriculum:
 * - Basic Education (التعليم الأساسي): Grades 1 to 9 (من الصف الأول الأساسي إلى الصف التاسع الأساسي)
 * - Secondary Education (المرحلة الثانوية): Grades 10 to 12 (الأول ثانوي، الثاني ثانوي، الثالث ثانوي)
 * Also extensible for Saudi Arabia (SA), Egypt (EG), and generic systems.
 */

export type CountryCode = 'YE' | 'SA' | 'EG' | 'DEFAULT' | string;

export interface GradeItem {
  /** Numeric grade value (1 to 12) */
  grade: number;
  /** Full official Arabic name, e.g. "الصف الأول الأساسي" / "الصف الأول الثانوي" */
  label: string;
  /** Medium/button Arabic name, e.g. "الأول أساسي" / "الأول ثانوي" */
  shortLabel: string;
  /** Ultra-compact Arabic name for tight spaces, e.g. "1 أساسي" / "1 ثانوي" */
  compactLabel: string;
  /** Stage identifier */
  stageId: string;
  /** Stage name, e.g. "المرحلة الأساسية" / "المرحلة الثانوية" */
  stageName: string;
  /** Stage range string, e.g. "(1 - 9)" */
  stageRange: string;
  /** Special badge/marker (e.g. ministerial exam year) */
  badge?: string;
  /** Description or notes */
  description?: string;
}

export interface EducationStage {
  id: string;
  name: string;
  rangeLabel: string;
  description?: string;
  badgeBg: string;
  badgeTextColor: string;
  accentColor: string;
  icon: string;
  grades: GradeItem[];
}

export interface CountryGradeSystem {
  code: CountryCode;
  countryName: string;
  countryFlag: string;
  stages: EducationStage[];
  defaultGrade: number;
}

// -------------------------------------------------------------
// Yemen Curriculum Configuration (Official LMS Yemen Standard)
// -------------------------------------------------------------
const YEMEN_BASIC_GRADES: GradeItem[] = [
  {
    grade: 1,
    label: 'الصف الأول الأساسي',
    shortLabel: 'الأول أساسي',
    compactLabel: '1 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9'
  },
  {
    grade: 2,
    label: 'الصف الثاني الأساسي',
    shortLabel: 'الثاني أساسي',
    compactLabel: '2 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9'
  },
  {
    grade: 3,
    label: 'الصف الثالث الأساسي',
    shortLabel: 'الثالث أساسي',
    compactLabel: '3 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9'
  },
  {
    grade: 4,
    label: 'الصف الرابع الأساسي',
    shortLabel: 'الرابع أساسي',
    compactLabel: '4 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9'
  },
  {
    grade: 5,
    label: 'الصف الخامس الأساسي',
    shortLabel: 'الخامس أساسي',
    compactLabel: '5 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9'
  },
  {
    grade: 6,
    label: 'الصف السادس الأساسي',
    shortLabel: 'السادس أساسي',
    compactLabel: '6 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9'
  },
  {
    grade: 7,
    label: 'الصف السابع الأساسي',
    shortLabel: 'السابع أساسي',
    compactLabel: '7 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9'
  },
  {
    grade: 8,
    label: 'الصف الثامن الأساسي',
    shortLabel: 'الثامن أساسي',
    compactLabel: '8 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9'
  },
  {
    grade: 9,
    label: 'الصف التاسع الأساسي',
    shortLabel: 'التاسع أساسي',
    compactLabel: '9 أساسي',
    stageId: 'basic',
    stageName: 'التعليم الأساسي',
    stageRange: '1 - 9',
    badge: 'شهادة أساسية',
    description: 'امتحانات الشهادة الأساسية الوزارية'
  }
];

const YEMEN_SECONDARY_GRADES: GradeItem[] = [
  {
    grade: 10,
    label: 'الصف الأول الثانوي',
    shortLabel: 'الأول ثانوي',
    compactLabel: '1 ثانوي',
    stageId: 'secondary',
    stageName: 'المرحلة الثانوية',
    stageRange: '10 - 12',
    description: 'المرحلة العامة للثانوية'
  },
  {
    grade: 11,
    label: 'الصف الثاني الثانوي',
    shortLabel: 'الثاني ثانوي',
    compactLabel: '2 ثانوي',
    stageId: 'secondary',
    stageName: 'المرحلة الثانوية',
    stageRange: '10 - 12',
    description: 'القسم العلمي والأدبي'
  },
  {
    grade: 12,
    label: 'الصف الثالث الثانوي',
    shortLabel: 'الثالث ثانوي',
    compactLabel: '3 ثانوي',
    stageId: 'secondary',
    stageName: 'المرحلة الثانوية',
    stageRange: '10 - 12',
    badge: 'ثانوية عامة',
    description: 'امتحانات الشهادة الثانوية الوزارية'
  }
];

export const YEMEN_SYSTEM: CountryGradeSystem = {
  code: 'YE',
  countryName: 'الجمهورية اليمنية',
  countryFlag: '🇾🇪',
  defaultGrade: 10,
  stages: [
    {
      id: 'basic',
      name: 'التعليم الأساسي',
      rangeLabel: 'الصفوف 1 - 9',
      description: 'التعليم الأساسي العام والشهادة الأساسية',
      badgeBg: 'bg-emerald-500/10 border-emerald-500/30',
      badgeTextColor: 'text-emerald-400',
      accentColor: 'emerald',
      icon: '🎒',
      grades: YEMEN_BASIC_GRADES
    },
    {
      id: 'secondary',
      name: 'المرحلة الثانوية',
      rangeLabel: 'الصفوف 10 - 12',
      description: 'المرحلة الثانوية العامة والأقسام العلمية والأدبية',
      badgeBg: 'bg-amber-500/10 border-amber-500/30',
      badgeTextColor: 'text-amber-400',
      accentColor: 'amber',
      icon: '🎓',
      grades: YEMEN_SECONDARY_GRADES
    }
  ]
};

/**
 * Sort grade items ascending or descending by numeric grade
 */
export function sortGrades(grades: GradeItem[], order: 'desc' | 'asc' = 'desc'): GradeItem[] {
  return [...grades].sort((a, b) => (order === 'desc' ? b.grade - a.grade : a.grade - b.grade));
}


// -------------------------------------------------------------
// Saudi Arabia System (ابتدائي 1-6، متوسط 7-9، ثانوي 10-12)
// -------------------------------------------------------------
const SAUDI_SYSTEM: CountryGradeSystem = {
  code: 'SA',
  countryName: 'المملكة العربية السعودية',
  countryFlag: '🇸🇦',
  defaultGrade: 10,
  stages: [
    {
      id: 'primary',
      name: 'المرحلة الابتدائية',
      rangeLabel: 'الصفوف 1 - 6',
      badgeBg: 'bg-emerald-500/10 border-emerald-500/30',
      badgeTextColor: 'text-emerald-400',
      accentColor: 'emerald',
      icon: '🎒',
      grades: [
        { grade: 1, label: 'الصف الأول الابتدائي', shortLabel: 'الأول ابتدائي', compactLabel: '1 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 2, label: 'الصف الثاني الابتدائي', shortLabel: 'الثاني ابتدائي', compactLabel: '2 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 3, label: 'الصف الثالث الابتدائي', shortLabel: 'الثالث ابتدائي', compactLabel: '3 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 4, label: 'الصف الرابع الابتدائي', shortLabel: 'الرابع ابتدائي', compactLabel: '4 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 5, label: 'الصف الخامس الابتدائي', shortLabel: 'الخامس ابتدائي', compactLabel: '5 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 6, label: 'الصف السادس الابتدائي', shortLabel: 'السادس ابتدائي', compactLabel: '6 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
      ]
    },
    {
      id: 'middle',
      name: 'المرحلة المتوسطة',
      rangeLabel: 'الصفوف 7 - 9',
      badgeBg: 'bg-blue-500/10 border-blue-500/30',
      badgeTextColor: 'text-blue-400',
      accentColor: 'blue',
      icon: '🏫',
      grades: [
        { grade: 7, label: 'الصف الأول المتوسط', shortLabel: 'الأول متوسط', compactLabel: '1 متوسط', stageId: 'middle', stageName: 'المرحلة المتوسطة', stageRange: '7 - 9' },
        { grade: 8, label: 'الصف الثاني المتوسط', shortLabel: 'الثاني متوسط', compactLabel: '2 متوسط', stageId: 'middle', stageName: 'المرحلة المتوسطة', stageRange: '7 - 9' },
        { grade: 9, label: 'الصف الثالث المتوسط', shortLabel: 'الثالث متوسط', compactLabel: '3 متوسط', stageId: 'middle', stageName: 'المرحلة المتوسطة', stageRange: '7 - 9' },
      ]
    },
    {
      id: 'secondary',
      name: 'المرحلة الثانوية',
      rangeLabel: 'الصفوف 10 - 12',
      badgeBg: 'bg-amber-500/10 border-amber-500/30',
      badgeTextColor: 'text-amber-400',
      accentColor: 'amber',
      icon: '🎓',
      grades: [
        { grade: 10, label: 'الصف الأول الثانوي', shortLabel: 'الأول ثانوي', compactLabel: '1 ثانوي', stageId: 'secondary', stageName: 'المرحلة الثانوية', stageRange: '10 - 12' },
        { grade: 11, label: 'الصف الثاني الثانوي', shortLabel: 'الثاني ثانوي', compactLabel: '2 ثانوي', stageId: 'secondary', stageName: 'المرحلة الثانوية', stageRange: '10 - 12' },
        { grade: 12, label: 'الصف الثالث الثانوي', shortLabel: 'الثالث ثانوي', compactLabel: '3 ثانوي', stageId: 'secondary', stageName: 'المرحلة الثانوية', stageRange: '10 - 12' },
      ]
    }
  ]
};

// -------------------------------------------------------------
// Egypt System (ابتدائي 1-6، إعدادي 7-9، ثانوي 10-12)
// -------------------------------------------------------------
const EGYPT_SYSTEM: CountryGradeSystem = {
  code: 'EG',
  countryName: 'جمهورية مصر العربية',
  countryFlag: '🇪🇬',
  defaultGrade: 10,
  stages: [
    {
      id: 'primary',
      name: 'المرحلة الابتدائية',
      rangeLabel: 'الصفوف 1 - 6',
      badgeBg: 'bg-emerald-500/10 border-emerald-500/30',
      badgeTextColor: 'text-emerald-400',
      accentColor: 'emerald',
      icon: '🎒',
      grades: [
        { grade: 1, label: 'الصف الأول الابتدائي', shortLabel: 'الأول ابتدائي', compactLabel: '1 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 2, label: 'الصف الثاني الابتدائي', shortLabel: 'الثاني ابتدائي', compactLabel: '2 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 3, label: 'الصف الثالث الابتدائي', shortLabel: 'الثالث ابتدائي', compactLabel: '3 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 4, label: 'الصف الرابع الابتدائي', shortLabel: 'الرابع ابتدائي', compactLabel: '4 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 5, label: 'الصف الخامس الابتدائي', shortLabel: 'الخامس ابتدائي', compactLabel: '5 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
        { grade: 6, label: 'الصف السادس الابتدائي', shortLabel: 'السادس ابتدائي', compactLabel: '6 ابتدائي', stageId: 'primary', stageName: 'المرحلة الابتدائية', stageRange: '1 - 6' },
      ]
    },
    {
      id: 'middle',
      name: 'المرحلة الإعدادية',
      rangeLabel: 'الصفوف 7 - 9',
      badgeBg: 'bg-blue-500/10 border-blue-500/30',
      badgeTextColor: 'text-blue-400',
      accentColor: 'blue',
      icon: '🏫',
      grades: [
        { grade: 7, label: 'الصف الأول الإعدادي', shortLabel: 'الأول إعدادي', compactLabel: '1 إعدادي', stageId: 'middle', stageName: 'المرحلة الإعدادية', stageRange: '7 - 9' },
        { grade: 8, label: 'الصف الثاني الإعدادي', shortLabel: 'الثاني إعدادي', compactLabel: '2 إعدادي', stageId: 'middle', stageName: 'المرحلة الإعدادية', stageRange: '7 - 9' },
        { grade: 9, label: 'الصف الثالث الإعدادي', shortLabel: 'الثالث إعدادي', compactLabel: '3 إعدادي', stageId: 'middle', stageName: 'المرحلة الإعدادية', stageRange: '7 - 9', badge: 'الشهادة الإعدادية' },
      ]
    },
    {
      id: 'secondary',
      name: 'المرحلة الثانوية',
      rangeLabel: 'الصفوف 10 - 12',
      badgeBg: 'bg-amber-500/10 border-amber-500/30',
      badgeTextColor: 'text-amber-400',
      accentColor: 'amber',
      icon: '🎓',
      grades: [
        { grade: 10, label: 'الصف الأول الثانوي', shortLabel: 'الأول ثانوي', compactLabel: '1 ثانوي', stageId: 'secondary', stageName: 'المرحلة الثانوية', stageRange: '10 - 12' },
        { grade: 11, label: 'الصف الثاني الثانوي', shortLabel: 'الثاني ثانوي', compactLabel: '2 ثانوي', stageId: 'secondary', stageName: 'المرحلة الثانوية', stageRange: '10 - 12' },
        { grade: 12, label: 'الصف الثالث الثانوي', shortLabel: 'الثالث ثانوي', compactLabel: '3 ثانوي', stageId: 'secondary', stageName: 'المرحلة الثانوية', stageRange: '10 - 12', badge: 'الثانوية العامة' },
      ]
    }
  ]
};

// Registered Country Systems
export const COUNTRY_GRADE_SYSTEMS: Record<string, CountryGradeSystem> = {
  YE: YEMEN_SYSTEM,
  YEMEN: YEMEN_SYSTEM,
  SA: SAUDI_SYSTEM,
  SAUDI: SAUDI_SYSTEM,
  EG: EGYPT_SYSTEM,
  EGYPT: EGYPT_SYSTEM,
  DEFAULT: YEMEN_SYSTEM // Default to Yemen for this LMS
};

/**
 * Get Country Grade System configuration (Defaults to Yemen 'YE')
 */
export function getCountryGradeSystem(country?: string): CountryGradeSystem {
  if (!country) return YEMEN_SYSTEM;
  const key = country.trim().toUpperCase();
  return COUNTRY_GRADE_SYSTEMS[key] || YEMEN_SYSTEM;
}

/**
 * Get flat list of all grades for a given country
 */
export function getAllGrades(country?: string): GradeItem[] {
  const system = getCountryGradeSystem(country);
  return system.stages.flatMap(stage => stage.grades);
}

/**
 * Find a specific grade item by its numeric value
 */
export function getGradeItem(
  grade: number | string | null | undefined,
  country?: string
): GradeItem | undefined {
  if (grade === null || grade === undefined || grade === '') return undefined;
  const num = typeof grade === 'number' ? grade : parseInt(String(grade).replace(/\D/g, ''), 10);
  if (isNaN(num)) return undefined;

  const grades = getAllGrades(country);
  return grades.find(g => g.grade === num);
}

/**
 * Format a grade number into a localized Arabic label based on country.
 * @param grade Numeric grade (1 to 12)
 * @param country Country code (defaults to 'YE')
 * @param style 'full' | 'short' | 'compact'
 */
export function formatGradeLabel(
  grade: number | string | null | undefined,
  country = 'YE',
  style: 'full' | 'short' | 'compact' = 'full'
): string {
  if (grade === null || grade === undefined || grade === '') return 'عام';
  const item = getGradeItem(grade, country);
  if (!item) {
    const rawNum = typeof grade === 'number' ? grade : parseInt(String(grade).replace(/\D/g, ''), 10);
    return isNaN(rawNum) ? String(grade) : `الصف ${rawNum}`;
  }

  if (style === 'compact') return item.compactLabel;
  if (style === 'short') return item.shortLabel;
  return item.label;
}

/**
 * Get stage by grade number
 */
export function getStageForGrade(
  grade: number | string,
  country?: string
): EducationStage | undefined {
  const num = typeof grade === 'number' ? grade : parseInt(String(grade).replace(/\D/g, ''), 10);
  if (isNaN(num)) return undefined;

  const system = getCountryGradeSystem(country);
  return system.stages.find(stage => stage.grades.some(g => g.grade === num));
}

// -------------------------------------------------------------
// Secondary Track Specializations (علمي / أدبي) for Grades 11-12
// -------------------------------------------------------------
export type SecondaryTrackId = 'all' | 'scientific' | 'literary';

export interface SecondaryTrack {
  id: SecondaryTrackId;
  name: string;
  shortName: string;
  icon: string;
  badgeBg: string;
  accentColor: string;
}

export const SECONDARY_TRACKS: SecondaryTrack[] = [
  {
    id: 'scientific',
    name: 'القسم العلمي',
    shortName: 'علمي',
    icon: '🔬',
    badgeBg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    accentColor: 'cyan'
  },
  {
    id: 'literary',
    name: 'القسم الأدبي',
    shortName: 'أدبي',
    icon: '📚',
    badgeBg: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    accentColor: 'purple'
  }
];

/**
 * Returns available tracks for a given grade.
 * In the Yemeni curriculum, Grade 10 is general, while Grades 11 and 12 branch into Scientific and Literary.
 */
export function getSecondaryTracks(grade?: number | null, country = 'YE'): SecondaryTrack[] {
  if (!grade) return [];
  const normalizedCountry = country.trim().toUpperCase();
  if (normalizedCountry === 'YE' || normalizedCountry === 'YEMEN') {
    if (grade === 11 || grade === 12) {
      return SECONDARY_TRACKS;
    }
  }
  return [];
}

