import {
  Book, BookOpen, Calculator, Globe, Compass, Atom, FlaskConical, Brain, Dna,
  Gamepad2, Award, Flame, Layers, HelpCircle, Video, ClipboardCheck, Sparkles,
  Trophy, Lightbulb, Users, Target, Circle, FileText, CheckCircle2, Monitor,
  Heart, Quote, Feather
} from 'lucide-react';

export const IconMap: Record<string, any> = { Book, BookOpen, Calculator, Globe, Compass, Atom, FlaskConical, Brain, Dna, Gamepad2, Award, Flame, Layers, HelpCircle, Video, ClipboardCheck, Sparkles, Trophy, Lightbulb, Users, Target, Circle, FileText, CheckCircle2, Monitor };
export function getIconComponent(name: string, fallback: any = Book) { return IconMap[name] || fallback; }

const UnitPalette = [Layers, BookOpen, Compass, Target, Award, Trophy, Brain, Sparkles, Globe, Atom];
const LessonPalette = [BookOpen, FileText, Lightbulb, CheckCircle2, Sparkles, Target, HelpCircle, Award, Video, Monitor];

export function resolveUnitIcon(unit: any, mappedIconName?: string, subjectName: string = '') {
  if (mappedIconName && IconMap[mappedIconName]) return IconMap[mappedIconName];
  if (unit?.icon && IconMap[unit.icon]) return IconMap[unit.icon];
  const text = ((unit?.unit_name || '') + ' ' + subjectName).toLowerCase();
  if (text.includes('رياضيات') || text.includes('حساب')) return Calculator;
  if (text.includes('كيمياء')) return FlaskConical;
  if (text.includes('فيزياء')) return Atom;
  if (text.includes('أحياء') || text.includes('أرض')) return Dna;
  if (text.includes('علوم')) return Flame;
  if (text.includes('لغة') || text.includes('أدب') || text.includes('بلاغة')) return BookOpen;
  if (text.includes('قرآن') || text.includes('فقه') || text.includes('إسلام')) return Sparkles;
  if (text.includes('تاريخ') || text.includes('جغراف')) return Globe;
  if (text.includes('حاسوب') || text.includes('تقنية')) return Gamepad2;
  const codeNum = (unit?.unit_code || unit?.unit_name || '').replace(/\D/g, '');
  const idx = codeNum ? parseInt(codeNum, 10) % UnitPalette.length : 0;
  return UnitPalette[idx] || Layers;
}

export function resolveLessonIcon(lesson: any, mappedIconName?: string, index: number = 0) {
  if (mappedIconName && IconMap[mappedIconName]) return IconMap[mappedIconName];
  if (lesson?.icon && IconMap[lesson.icon]) return IconMap[lesson.icon];
  const text = (lesson?.lesson_name || lesson?.title || '').toLowerCase();
  if (text.includes('اختبار') || text.includes('تقويم') || text.includes('امتحان')) return CheckCircle2;
  if (text.includes('فيديو') || text.includes('شرح')) return Video;
  if (text.includes('نشاط') || text.includes('تفاعلي')) return Sparkles;
  if (text.includes('تمرين') || text.includes('مسألة')) return Lightbulb;
  return LessonPalette[index % LessonPalette.length] || BookOpen;
}

export interface SubjectMeta { id: string; name: string; icon: any; gradient: string; textColor: string; badgeBg: string; }

export function getSubjectMeta(subjectName: string = '', title: string = ''): SubjectMeta {
  const text = (subjectName + ' ' + title).toLowerCase();
  if (text.includes('إيمان')) return { id: 'islamic', name: 'الإيمان', icon: Heart, gradient: 'from-emerald-700/90 via-teal-800/90 to-green-950/90', textColor: 'text-emerald-300', badgeBg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' };
  if (text.includes('سيرة')) return { id: 'islamic', name: 'السيرة النبوية', icon: Compass, gradient: 'from-amber-600/90 via-emerald-800/90 to-slate-950/90', textColor: 'text-amber-300', badgeBg: 'bg-amber-500/15 border-amber-500/30 text-amber-300' };
  if (text.includes('فقه')) return { id: 'islamic', name: 'الفقه الإسلامي', icon: BookOpen, gradient: 'from-teal-700/90 via-emerald-900/90 to-slate-950/90', textColor: 'text-teal-300', badgeBg: 'bg-teal-500/15 border-teal-500/30 text-teal-300' };
  if (text.includes('حديث')) return { id: 'islamic', name: 'الحديث الشريف', icon: Quote, gradient: 'from-emerald-600/90 via-green-800/90 to-slate-950/90', textColor: 'text-emerald-400', badgeBg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' };
  if (text.includes('قرآن')) return { id: 'islamic', name: 'القرآن الكريم', icon: Sparkles, gradient: 'from-amber-500/90 via-emerald-800/90 to-green-950/90', textColor: 'text-amber-300', badgeBg: 'bg-amber-500/15 border-amber-500/30 text-amber-300' };
  if (text.includes('نحو') || text.includes('صرف')) return { id: 'arabic', name: 'النحو والصرف', icon: FileText, gradient: 'from-orange-600/90 via-amber-800/90 to-slate-950/90', textColor: 'text-orange-400', badgeBg: 'bg-orange-500/15 border-orange-500/30 text-orange-300' };
  if (text.includes('رياضيات') || text.includes('math')) {
    if (text.includes('علمي')) return { id: 'math', name: 'الرياضيات (علمي)', icon: Calculator, gradient: 'from-blue-600/90 via-indigo-800/90 to-slate-950/90', textColor: 'text-blue-400', badgeBg: 'bg-blue-500/10 border-blue-500/20 text-blue-300' };
    if (text.includes('أدبي') || text.includes('أدب')) return { id: 'math', name: 'الرياضيات (أدبي)', icon: Calculator, gradient: 'from-blue-600/90 via-indigo-800/90 to-slate-950/90', textColor: 'text-blue-400', badgeBg: 'bg-blue-500/10 border-blue-500/20 text-blue-300' };
    return { id: 'math', name: 'الرياضيات', icon: Calculator, gradient: 'from-blue-600/90 via-indigo-800/90 to-slate-950/90', textColor: 'text-blue-400', badgeBg: 'bg-blue-500/10 border-blue-500/20 text-blue-300' };
  }
  if (text.includes('أدب') || text.includes('بلاغة')) return { id: 'arabic', name: 'الأدب والبلاغة', icon: Feather, gradient: 'from-rose-600/90 via-pink-800/90 to-slate-950/90', textColor: 'text-pink-400', badgeBg: 'bg-pink-500/15 border-pink-500/30 text-pink-300' };
  if (text.includes('إنجليز') || text.includes('english') || text.includes('eng')) return { id: 'english', name: 'اللغة الإنجليزية', icon: Globe, gradient: 'from-sky-600/90 via-blue-800/90 to-slate-950/90', textColor: 'text-sky-400', badgeBg: 'bg-sky-500/10 border-sky-500/20 text-sky-300' };
  if (text.includes('كيمياء') || text.includes('chem')) return { id: 'chem', name: 'الكيمياء', icon: FlaskConical, gradient: 'from-purple-600/90 via-pink-800/90 to-slate-950/90', textColor: 'text-purple-400', badgeBg: 'bg-purple-500/10 border-purple-500/20 text-purple-300' };
  if (text.includes('فيزياء') || text.includes('phy')) return { id: 'phy', name: 'الفيزياء', icon: Atom, gradient: 'from-cyan-600/90 via-blue-800/90 to-slate-950/90', textColor: 'text-cyan-400', badgeBg: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300' };
  if (text.includes('أحياء') || text.includes('أرض') || text.includes('bio')) return { id: 'bio', name: 'الأحياء والجيولوجيا', icon: Dna, gradient: 'from-emerald-600/90 via-teal-800/90 to-slate-950/90', textColor: 'text-emerald-400', badgeBg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' };
  if (text.includes('علوم') || text.includes('sci')) return { id: 'science', name: 'العلوم العامة', icon: Flame, gradient: 'from-teal-600/90 via-emerald-800/90 to-slate-950/90', textColor: 'text-teal-400', badgeBg: 'bg-teal-500/10 border-teal-500/20 text-teal-300' };
  if (text.includes('لغة') || text.includes('لغتي') || text.includes('قراءة')) return { id: 'arabic', name: 'اللغة العربية', icon: BookOpen, gradient: 'from-amber-600/90 via-orange-800/90 to-slate-950/90', textColor: 'text-amber-400', badgeBg: 'bg-amber-500/10 border-amber-500/20 text-amber-300' };
  if (text.includes('إسلام')) return { id: 'islamic', name: 'الدراسات الإسلامية', icon: Sparkles, gradient: 'from-emerald-700/90 via-green-900/90 to-slate-950/90', textColor: 'text-green-400', badgeBg: 'bg-green-500/15 border-green-500/30 text-green-300' };
  if (text.includes('تاريخ') || text.includes('جغراف') || text.includes('اجتماع') || text.includes('وطن')) return { id: 'social', name: 'الدراسات الاجتماعية', icon: Globe, gradient: 'from-amber-700/90 via-yellow-900/90 to-slate-950/90', textColor: 'text-yellow-400', badgeBg: 'bg-yellow-500/10 border-yellow-500/20 text-yellow-300' };
  if (text.includes('حاسوب') || text.includes('تقنية') || text.includes('برمج')) return { id: 'tech', name: 'الحاسوب والتقنية', icon: Gamepad2, gradient: 'from-violet-600/90 via-indigo-900/90 to-slate-950/90', textColor: 'text-violet-400', badgeBg: 'bg-violet-500/10 border-violet-500/20 text-violet-300' };
  return { id: 'other', name: 'مواد متنوعة', icon: Book, gradient: 'from-slate-700/90 via-slate-800/90 to-slate-950/90', textColor: 'text-slate-400', badgeBg: 'bg-slate-800 border-slate-700 text-slate-300' };
}
import { formatGradeLabel } from '../utils/gradeTaxonomy';

export function formatGrade(grade?: number | null, country = 'YE'): string {
  return formatGradeLabel(grade, country, 'full');
}

export function formatTerm(part?: number | null) {
  if (!part || part === 0 || part === 3) return { text: 'منهج كامل', label: 'الترم الكامل', badgeBg: 'bg-slate-800/80 text-slate-300 border-slate-700/60' };
  if (part === 1) return { text: 'الفصل الدراسي الأول', label: 'الترم الأول', badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
  if (part === 2) return { text: 'الفصل الدراسي الثاني', label: 'الترم الثاني', badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
  return { text: `الفصل الدراسي ${part}`, label: `الترم ${part}`, badgeBg: 'bg-purple-500/15 text-purple-300 border-purple-500/30' };
}

export const subjectCategories = [
  { id: 'all', name: 'جميع المواد', icon: Layers },
  { id: 'arabic', name: 'اللغة العربية', icon: BookOpen },
  { id: 'english', name: 'اللغة الإنجليزية', icon: Globe },
  { id: 'math', name: 'الرياضيات', icon: Calculator },
  { id: 'science', name: 'العلوم العامة', icon: Flame },
  { id: 'chem', name: 'الكيمياء', icon: FlaskConical },
  { id: 'phy', name: 'الفيزياء', icon: Atom },
  { id: 'bio', name: 'الأحياء والجيولوجيا', icon: Dna },
  { id: 'islamic', name: 'الدراسات الإسلامية', icon: Sparkles },
  { id: 'social', name: 'الدراسات الاجتماعية', icon: Globe },
  { id: 'tech', name: 'الحاسوب والتقنية', icon: Gamepad2 }
];

export function normalizeCourseTitleAndSubject(rawTitle: string = '', slug: string = ''): { title: string; subject: string } {
  const s = (slug || '').toLowerCase().trim();
  const t = (rawTitle || '').trim();

  // 1. Math Scientific vs Literary differentiation (Grades 11 & 12)
  if (s.startsWith('mathl11') || s.startsWith('mathl12')) {
    return { title: 'الرياضيات (القسم الأدبي)', subject: 'الرياضيات (أدبي)' };
  }
  if (s.startsWith('math11') || s.startsWith('math12')) {
    return { title: 'الرياضيات (القسم العلمي)', subject: 'الرياضيات (علمي)' };
  }
  if (s.startsWith('math') || t.includes('رياضيات') || t.toLowerCase().includes('math')) {
    return { title: 'الرياضيات', subject: 'الرياضيات' };
  }

  // 2. Quran
  if (s.startsWith('qrn10') || s.startsWith('qrn11') || s.startsWith('qrn12')) {
    return { title: 'القرآن الكريم وعلومه', subject: 'القرآن الكريم وعلومه' };
  }
  if (s.startsWith('qrn') || t.includes('قرآن')) {
    return { title: 'القرآن الكريم', subject: 'القرآن الكريم' };
  }

  // 3. English
  if (s.startsWith('eng') || t.includes('إنجليز') || t.toLowerCase().includes('eng')) {
    return { title: 'اللغة الإنجليزية', subject: 'اللغة الإنجليزية' };
  }

  // 4. Islamic Studies
  if (s.startsWith('islm') || t.includes('إسلامية')) {
    return { title: 'التربية الإسلامية', subject: 'التربية الإسلامية' };
  }

  // 5. Science
  if (s.startsWith('sci') || t.includes('علوم')) {
    return { title: 'العلوم', subject: 'العلوم' };
  }

  // 6. History
  if (s.startsWith('hst') || t.includes('تاريخ')) {
    return { title: 'تاريخ', subject: 'تاريخ' };
  }

  return { title: t || slug, subject: t || slug };
}
