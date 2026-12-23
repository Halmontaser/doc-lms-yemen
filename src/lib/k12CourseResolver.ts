/**
 * Canonical K-12 (Grades 1-12) Yemeni curriculum resolver and normalizer.
 * Browser & Node safe (no DOM/fs imports) so UI, CSV cache, and backend AI skills share one source of truth.
 */

export type GradeStageBand = 'early_primary' | 'upper_primary' | 'preparatory' | 'secondary';
export type CurriculumTrack = 'general' | 'scientific' | 'literary';
export type SubjectDomain =
  | 'islamic_quran'
  | 'arabic_language'
  | 'english_esl'
  | 'stem_quantitative'
  | 'stem_descriptive'
  | 'humanities_social'
  | 'computer_science';

export interface K12CourseInput {
  courseSlug?: string | null;
  subjectCode?: string | null;
  filename?: string | null;
  title?: string | null;
  subject?: string | null;
  explicitGrade?: number | string | null;
  explicitPart?: number | string | null;
  profileGrade?: number | string | null;
  trackHint?: CurriculumTrack | null;
}

export interface ResolvedK12Course {
  courseSlug: string;
  canonicalPrefix: string;
  grade: number;
  gradeEstimated: boolean;
  part: 1 | 2 | null;
  stageBand: GradeStageBand;
  stageLabelAr: string;
  track: CurriculumTrack;
  subjectDomain: SubjectDomain;
  subTheme: string;
  canonicalArabicSubject: string;
  canonicalArabicTitle: string;
  isMinisterialExamGrade: boolean;
  anomalies: string[];
}

const PREFIX_DOMAIN_MAP: Record<
  string,
  { domain: SubjectDomain; subTheme: string; defaultSubjectAr: string; defaultTrack?: CurriculumTrack }
> = {
  qrn: { domain: 'islamic_quran', subTheme: 'quran_tajweed', defaultSubjectAr: 'القرآن الكريم وعلومه' },
  quran: { domain: 'islamic_quran', subTheme: 'quran_tajweed', defaultSubjectAr: 'القرآن الكريم وعلومه' },
  islm: { domain: 'islamic_quran', subTheme: 'islamic_studies', defaultSubjectAr: 'التربية الإسلامية' },
  islamic: { domain: 'islamic_quran', subTheme: 'islamic_studies', defaultSubjectAr: 'التربية الإسلامية' },
  fkh: { domain: 'islamic_quran', subTheme: 'fiqh_sharia', defaultSubjectAr: 'الدراسات الإسلامية' },
  hadith: { domain: 'islamic_quran', subTheme: 'hadith_tahtheeb', defaultSubjectAr: 'الحديث والتهذيب' },
  iman: { domain: 'islamic_quran', subTheme: 'aqidah_iman', defaultSubjectAr: 'الإيمان' },
  sra: { domain: 'islamic_quran', subTheme: 'prophetic_seerah', defaultSubjectAr: 'السيرة النبوية' },

  rd: { domain: 'arabic_language', subTheme: 'arabic_reading', defaultSubjectAr: 'القراءة ولغتي العربية' },
  ar: { domain: 'arabic_language', subTheme: 'arabic_general', defaultSubjectAr: 'اللغة العربية' },
  arabic: { domain: 'arabic_language', subTheme: 'arabic_general', defaultSubjectAr: 'لغتي العربية' },
  nhw: { domain: 'arabic_language', subTheme: 'nahw_sarf', defaultSubjectAr: 'النحو والصرف' },
  adb: { domain: 'arabic_language', subTheme: 'adab_balagha', defaultSubjectAr: 'الأدب والنصوص والبلاغة' },

  eng: { domain: 'english_esl', subTheme: 'english_crescent', defaultSubjectAr: 'اللغة الإنجليزية (Crescent)' },
  crescent: { domain: 'english_esl', subTheme: 'english_crescent', defaultSubjectAr: 'اللغة الإنجليزية (Crescent)' },

  math: { domain: 'stem_quantitative', subTheme: 'mathematics_core', defaultSubjectAr: 'الرياضيات' },
  mathl: {
    domain: 'stem_quantitative',
    subTheme: 'mathematics_literary',
    defaultSubjectAr: 'الرياضيات (المسار الأدبي)',
    defaultTrack: 'literary',
  },
  log: {
    domain: 'stem_quantitative',
    subTheme: 'mathematical_logic',
    defaultSubjectAr: 'المنطق الرياضي',
    defaultTrack: 'literary',
  },
  phy: { domain: 'stem_quantitative', subTheme: 'physics', defaultSubjectAr: 'الفيزياء', defaultTrack: 'scientific' },
  chm: { domain: 'stem_quantitative', subTheme: 'chemistry', defaultSubjectAr: 'الكيمياء', defaultTrack: 'scientific' },
  chem: { domain: 'stem_quantitative', subTheme: 'chemistry', defaultSubjectAr: 'الكيمياء', defaultTrack: 'scientific' },

  sci: { domain: 'stem_descriptive', subTheme: 'general_science', defaultSubjectAr: 'العلوم' },
  sc: { domain: 'stem_descriptive', subTheme: 'general_science', defaultSubjectAr: 'العلوم' },
  bio: {
    domain: 'stem_descriptive',
    subTheme: 'biology_earth',
    defaultSubjectAr: 'علم الأحياء وعلم الأرض',
    defaultTrack: 'scientific',
  },
  gly: { domain: 'stem_descriptive', subTheme: 'geology', defaultSubjectAr: 'الجيولوجيا', defaultTrack: 'scientific' },
  geo: { domain: 'stem_descriptive', subTheme: 'geography', defaultSubjectAr: 'الجغرافيا' },
  map: {
    domain: 'stem_descriptive',
    subTheme: 'geography_atlas',
    defaultSubjectAr: 'الجغرافيا والخرائط',
    defaultTrack: 'literary',
  },

  hst: { domain: 'humanities_social', subTheme: 'history', defaultSubjectAr: 'التاريخ', defaultTrack: 'literary' },
  soc: { domain: 'humanities_social', subTheme: 'social_studies', defaultSubjectAr: 'الدراسات الاجتماعية' },
  ne: { domain: 'humanities_social', subTheme: 'national_education', defaultSubjectAr: 'التربية الوطنية' },
  ysoc: { domain: 'humanities_social', subTheme: 'yemen_society', defaultSubjectAr: 'المجتمع اليمني' },
  eco: { domain: 'humanities_social', subTheme: 'economics', defaultSubjectAr: 'الاقتصاد', defaultTrack: 'literary' },
  phs: { domain: 'humanities_social', subTheme: 'philosophy', defaultSubjectAr: 'الفلسفة', defaultTrack: 'literary' },
  psy: { domain: 'humanities_social', subTheme: 'psychology', defaultSubjectAr: 'علم النفس', defaultTrack: 'literary' },

  comp: { domain: 'computer_science', subTheme: 'computing', defaultSubjectAr: 'الحاسوب' },
};

const ARABIC_ORDINAL_GRADES: Record<number, string> = {
  1: 'الأول الأساسي',
  2: 'الثاني الأساسي',
  3: 'الثالث الأساسي',
  4: 'الرابع الأساسي',
  5: 'الخامس الأساسي',
  6: 'السادس الأساسي',
  7: 'السابع الأساسي',
  8: 'الثامن الأساسي',
  9: 'التاسع الأساسي',
  10: 'الأول الثانوي',
  11: 'الثاني الثانوي',
  12: 'الثالث الثانوي',
};

function parseValidGrade(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  const digits = String(val).replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
}

function parsePart(val: number | string | null | undefined): 1 | 2 | null {
  if (val === null || val === undefined) return null;
  const n = Number(String(val).replace(/[^\d]/g, ''));
  return n === 1 || n === 2 ? n : null;
}

function isPlaceholderText(text: string | null | undefined, code: string): boolean {
  const clean = String(text || '').trim();
  if (!clean) return true;
  if (clean === 'غير معروف' || /^unknown$/i.test(clean)) return true;
  if (/^[A-Z]{2,8}\d{1,2}(?:P\d)?$/i.test(clean)) return true;
  if (code && clean.toLowerCase() === code.toLowerCase()) return true;
  return false;
}

function inferDomainFromArabicText(rawText: string): keyof typeof PREFIX_DOMAIN_MAP {
  const s = String(rawText || '').trim();
  if (!s) return 'ar';
  if (/قرآن|تجويد|تلاوة/.test(s)) return 'qrn';
  if (/إسلامي|فقه|سيرة|حديث|إيمان|تهذيب/.test(s)) return 'islm';
  if (/نحو|صرف/.test(s)) return 'nhw';
  if (/أدب|بلاغة|نقد/.test(s)) return 'adb';
  if (/قراءة/.test(s)) return 'rd';
  if (/لغتي|عربي/.test(s)) return 'ar';
  if (/إنجليز|english|crescent/i.test(s)) return 'eng';
  if (/منطق/.test(s)) return 'log';
  if (/رياضيات|جبر|هندسة|تفاضل|تكامل/.test(s)) return 'math';
  if (/فيزياء/.test(s)) return 'phy';
  if (/كيمياء/.test(s)) return 'chm';
  if (/أحياء|أرض/.test(s)) return 'bio';
  if (/جغراف|خرائط/.test(s)) return 'geo';
  if (/تاريخ/.test(s)) return 'hst';
  if (/وطنية/.test(s)) return 'ne';
  if (/مجتمع يمني/.test(s)) return 'ysoc';
  if (/اجتماع/.test(s)) return 'soc';
  if (/اقتصاد/.test(s)) return 'eco';
  if (/فلسفة/.test(s)) return 'phs';
  if (/نفس/.test(s)) return 'psy';
  if (/حاسوب|برمجة/.test(s)) return 'comp';
  if (/علوم/.test(s)) return 'sci';
  return 'ar';
}

export function getStageBandForGrade(grade: number): { stageBand: GradeStageBand; stageLabelAr: string } {
  if (grade <= 3) return { stageBand: 'early_primary', stageLabelAr: 'الطفولة المبكرة (الصفوف 1-3)' };
  if (grade <= 6) return { stageBand: 'upper_primary', stageLabelAr: 'المرحلة الأساسية الوسطى (الصفوف 4-6)' };
  if (grade <= 9) return { stageBand: 'preparatory', stageLabelAr: 'المرحلة الإعدادية (الصفوف 7-9)' };
  return { stageBand: 'secondary', stageLabelAr: 'المرحلة الثانوية (الصفوف 10-12)' };
}

/** Resolve any LMS Yemen course identifier and metadata into a normalized K-12 curriculum descriptor. */
export function resolveK12Course(input: K12CourseInput): ResolvedK12Course {
  const anomalies: string[] = [];
  const rawSlug = String(input.courseSlug || input.subjectCode || '')
    .replace(/_final\.json$/i, '')
    .trim()
    .toLowerCase();
  const rawFilenameSlug = String(input.filename || '')
    .replace(/_final\.json$/i, '')
    .trim()
    .toLowerCase();

  const effectiveSlug = rawSlug || rawFilenameSlug || 'general';
  if (rawSlug && rawFilenameSlug && rawSlug !== rawFilenameSlug) {
    anomalies.push(`FILENAME_CODE_DRIFT:${rawFilenameSlug}->${rawSlug}`);
  }

  // Prefer prefix from filename when available for specialized sub-theme detection (e.g., nhw10p2/adb10p1 vs ar10p1)
  const slugMatch = effectiveSlug.match(/^([a-z]+)(\d{1,2})(?:p([012]))?/i);
  const fileMatch = rawFilenameSlug.match(/^([a-z]+)(\d{1,2})(?:p([012]))?/i);

  let prefix = (slugMatch?.[1] || fileMatch?.[1] || '').toLowerCase();
  if (!prefix || !PREFIX_DOMAIN_MAP[prefix]) {
    const inferred = inferDomainFromArabicText(`${input.subject || ''} ${input.title || ''}`);
    if (prefix && !PREFIX_DOMAIN_MAP[prefix]) {
      anomalies.push(`UNKNOWN_SUBJECT_PREFIX:${prefix}`);
    }
    prefix = inferred;
  }

  // Preserve sub-theme specialization from filename if subjectCode is broader (adb10p1 -> ar10p1, nhw10p2 -> ar10p2)
  const specializedPrefix =
    fileMatch?.[1] && PREFIX_DOMAIN_MAP[fileMatch[1].toLowerCase()] ? fileMatch[1].toLowerCase() : prefix;
  const domainMeta = PREFIX_DOMAIN_MAP[specializedPrefix] || PREFIX_DOMAIN_MAP[prefix];

  const slugGrade = parseValidGrade(slugMatch?.[2] || fileMatch?.[2]);
  const explicitGrade = parseValidGrade(input.explicitGrade);
  const profileGrade = parseValidGrade(input.profileGrade);

  if (!explicitGrade && !slugGrade && !profileGrade) {
    anomalies.push('MISSING_GRADE');
  } else if (!explicitGrade && slugGrade) {
    anomalies.push('MISSING_GRADE');
  } else if (explicitGrade && slugGrade && explicitGrade !== slugGrade) {
    anomalies.push(`GRADE_MISMATCH_VS_SLUG:csv=${explicitGrade}->slug=${slugGrade}`);
  }

  const grade = slugGrade ?? explicitGrade ?? profileGrade ?? 10;
  const gradeEstimated = slugGrade === null && explicitGrade === null;

  const slugPart = parsePart(slugMatch?.[3] || fileMatch?.[3]);
  const explicitPart = parsePart(input.explicitPart);
  if (slugPart && explicitPart && slugPart !== explicitPart) {
    anomalies.push(`PART_MISMATCH:csv=${explicitPart}->slug=${slugPart}`);
  }
  const part = slugPart ?? explicitPart ?? null;

  const { stageBand, stageLabelAr } = getStageBandForGrade(grade);

  let track: CurriculumTrack = input.trackHint || domainMeta.defaultTrack || 'general';
  if (track === 'general' && grade >= 11 && prefix === 'math') {
    track = 'scientific';
  }
  if (prefix === 'soc' && grade >= 11) {
    track = 'literary';
  }

  const rawTitle = String(input.title || '').trim();
  const rawSubject = String(input.subject || '').trim();
  const titleIsPlaceholder = isPlaceholderText(rawTitle, effectiveSlug);
  const subjectIsPlaceholder = isPlaceholderText(rawSubject, effectiveSlug);

  if (titleIsPlaceholder || subjectIsPlaceholder) {
    anomalies.push(`PLACEHOLDER_TITLE:${rawTitle || rawSubject || 'empty'}`);
  }
  if (prefix === 'log' && /الرياضيات/.test(rawTitle || rawSubject)) {
    anomalies.push('GENERIC_LOG_SUBJECT');
  }

  let canonicalArabicSubject = domainMeta.defaultSubjectAr;
  if (!subjectIsPlaceholder && prefix !== 'log') {
    canonicalArabicSubject = rawSubject;
  } else if (prefix === 'islm' && grade >= 10) {
    canonicalArabicSubject = 'الدراسات الإسلامية';
  } else if (prefix === 'ar' && grade <= 6) {
    canonicalArabicSubject = 'لغتي العربية';
  }

  let canonicalArabicTitle = !titleIsPlaceholder && prefix !== 'log' ? rawTitle : canonicalArabicSubject;
  if (titleIsPlaceholder || prefix === 'log') {
    const gradeLabel = ARABIC_ORDINAL_GRADES[grade] || `الصف ${grade}`;
    const partLabel = part === 1 ? ' - الجزء الأول' : part === 2 ? ' - الجزء الثاني' : '';
    canonicalArabicTitle = `${canonicalArabicSubject} (${gradeLabel}${partLabel})`;
  }

  return {
    courseSlug: effectiveSlug,
    canonicalPrefix: specializedPrefix,
    grade,
    gradeEstimated,
    part,
    stageBand,
    stageLabelAr,
    track,
    subjectDomain: domainMeta.domain,
    subTheme: domainMeta.subTheme,
    canonicalArabicSubject,
    canonicalArabicTitle,
    isMinisterialExamGrade: grade === 9 || grade === 12,
    anomalies,
  };
}

export function formatGradeArabicLabel(grade: number): string {
  return ARABIC_ORDINAL_GRADES[grade] || `الصف ${grade}`;
}
