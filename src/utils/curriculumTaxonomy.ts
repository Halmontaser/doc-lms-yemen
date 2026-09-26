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
    codePrefixes: ['chm'],
    color: 'text-purple-400'
  },
  {
    id: 'bio',
    name: 'الأحياء والجيولوجيا',
    names: ['احياء', 'جيولوجيا', 'ارض', 'علم الاحياء', 'علم الارض', 'bio', 'biology'],
    patterns: [/أحياء|احياء/i, /جيولوجيا/i, /علم الأرض|علم الارض/i, /bio/i],
    codePrefixes: ['bio'],
    color: 'text-emerald-400'
  },
  {
    id: 'sci',
    name: 'العلوم العامة',
    names: ['علوم', 'العلوم', 'science', 'sci'],
    patterns: [/علوم|العلوم/i, /science/i],
    codePrefixes: ['sci'],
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
    codePrefixes: ['ar', 'arabic', 'rd'],
    color: 'text-amber-400'
  },
  {
    id: 'eng',
    name: 'اللغة الإنجليزية',
    names: ['لغة انجليزية', 'انجليزي', 'انجليزية', 'انكليزي', 'english', 'eng'],
    patterns: [/انجليزي|إنجليزية|انكليزي/i, /english/i],
    codePrefixes: ['eng'],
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
    codePrefixes: ['islm', 'islamic', 'qrn'],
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
