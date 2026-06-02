// Kid-friendly color palettes and animation variants
// Bright, playful, candy-colored — designed for young learners

export const KID_COLORS = {
  rainbow: [
    { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-600', gradient: 'from-rose-400 to-pink-400', light: 'bg-rose-100', badge: 'bg-rose-500' },
    { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-600', gradient: 'from-amber-400 to-orange-400', light: 'bg-amber-100', badge: 'bg-amber-500' },
    { bg: 'bg-lime-50', border: 'border-lime-200', text: 'text-lime-600', gradient: 'from-lime-400 to-green-400', light: 'bg-lime-100', badge: 'bg-lime-500' },
    { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-600', gradient: 'from-emerald-400 to-teal-400', light: 'bg-emerald-100', badge: 'bg-emerald-500' },
    { bg: 'bg-sky-50', border: 'border-sky-200', text: 'text-sky-600', gradient: 'from-sky-400 to-cyan-400', light: 'bg-sky-100', badge: 'bg-sky-500' },
    { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-600', gradient: 'from-indigo-400 to-violet-400', light: 'bg-indigo-100', badge: 'bg-indigo-500' },
    { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-600', gradient: 'from-purple-400 to-fuchsia-400', light: 'bg-purple-100', badge: 'bg-purple-500' },
  ],
  // For gradients
  candyGradients: [
    'from-rose-400 via-pink-400 to-rose-300',
    'from-amber-400 via-orange-400 to-yellow-300',
    'from-lime-400 via-green-400 to-emerald-300',
    'from-sky-400 via-cyan-400 to-blue-300',
    'from-indigo-400 via-violet-400 to-purple-300',
    'from-fuchsia-400 via-pink-400 to-rose-300',
    'from-teal-400 via-emerald-400 to-green-300',
  ],
};

// Grade display helpers
export const GRADE_EMOJI: Record<string, string> = {
  'Grade 7': '🌟',
  'Grade 8': '💫',
  'Grade 9': '🔥',
  'Grade 10': '⚡',
  'Grade 11': '🎯',
  'Grade 12': '👑',
};

export const SUBJECT_EMOJI: Record<string, string> = {
  'التربية الإسلامية': '🕌',
  'اللغة العربية': '📖',
  'لغتي العربية': '📖',
  'الرياضيات': '🔢',
  'العلوم': '🔬',
  'العلوم العامة': '🔬',
  'الفيزياء': '⚛️',
  'الكيمياء': '🧪',
  'الأحياء': '🧬',
  'القرآن الكريم': '📿',
  'القرآن الكريم وعلومه': '📿',
  'التربية الوطنية': '🇾🇪',
  'التاريخ': '📜',
  'تاريخ': '📜',
  'الجغرافيا': '🌍',
  'الدراسات الاجتماعية': '🌏',
  'المجتمع اليمني': '🏘️',
  'اللغة الإنجليزية': '🌐',
  'النحو والصرف': '✍️',
  'الأدب والنصوص والبلاغة': '📝',
  'الأدب والنصوص والنقد': '📝',
  'الإيمان': '💚',
  'الفقه': '⚖️',
  'الحديث والتهذيب': '💬',
  'السيرة النبوية': '🌙',
  'القراءة': '📚',
  'جغرافية القارات': '🗺️',
  'جغرافية الإنسان والبيئة': '🌳',
  'مبادئ الجغرافيا الطبيعية': '⛰️',
  'تاريخ الحضارات العربية القديمة': '🏛️',
  'تاريخ حضارات العالم القديم': '🏺',
  'علم الأحياء وعلم الأرض': '🌿',
};

// Celebration emojis for completion effects
export const CELEBRATION_EMOJIS = ['🎉', '⭐', '🏆', '🎊', '🌟', '💪', '🔥', '👏', '🥇', '✨'];

// Bouncy spring animation
export const bounceSpring = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 15,
};

export const gentleSpring = {
  type: 'spring' as const,
  stiffness: 200,
  damping: 20,
};

// Stagger delay helper
export const staggerDelay = (index: number, base: number = 0.06) => index * base;

// Confetti-like particle colors
export const PARTICLE_COLORS = ['#f43f5e', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#6366f1', '#a855f7', '#ec4899'];
