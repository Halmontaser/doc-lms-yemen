// Icon registry — mirrors the old platform choices (lucide icon names + emoji from kidTheme)
// Used by activities, features, subjects, grades, navigation, and platform capabilities.

export const SUBJECT_EMOJI: Record<string, string> = {
  'التربية الإسلامية': '🕌', 'اللغة العربية': '📖', 'لغتي العربية': '📖', 'الرياضيات': '🔢',
  'العلوم': '🔬', 'العلوم العامة': '🔬', 'الفيزياء': '⚛️', 'الكيمياء': '🧪', 'الأحياء': '🧬',
  'القرآن الكريم': '📿', 'القرآن الكريم وعلومه': '📿', 'التربية الوطنية': '🇾🇪', 'التاريخ': '📜',
  'تاريخ': '📜', 'الجغرافيا': '🌍', 'الدراسات الاجتماعية': '🌏', 'المجتمع اليمني': '🏘️',
  'اللغة الإنجليزية': '🌐', 'النحو والصرف': '✍️', 'الأدب والنصوص والبلاغة': '📝',
  'الإيمان': '💚', 'الفقه': '⚖️', 'الحديث والتهذيب': '💬', 'السيرة النبوية': '🌙',
  'القراءة': '📚', 'جغرافية القارات': '🗺️', 'جغرافية الإنسان والبيئة': '🌳',
  'علم الأحياء وعلم الأرض': '🌿', 'الحاسوب والتقنية': '💻',
};

export const GRADE_EMOJI: Record<string, string> = {
  'Grade 7': '🌟', 'Grade 8': '💫', 'Grade 9': '🔥', 'Grade 10': '⚡', 'Grade 11': '🎯', 'Grade 12': '👑',
};

export interface ActivityIcon { emoji: string; lucide: string; ionicon: string; tint: string; }

export const ACTIVITY_ICONS: Record<string, ActivityIcon> = {
  video: { emoji: '🎬', lucide: 'Video', ionicon: 'videocam', tint: 'rgba(14,165,233,0.15)' },
  classroom: { emoji: '🏫', lucide: 'School', ionicon: 'school', tint: 'rgba(16,185,129,0.15)' },
  pages: { emoji: '📖', lucide: 'BookOpen', ionicon: 'book', tint: 'rgba(14,165,233,0.15)' },
  html: { emoji: '💻', lucide: 'Monitor', ionicon: 'desktop', tint: 'rgba(167,139,250,0.15)' },
  slides: { emoji: '📊', lucide: 'Presentation', ionicon: 'easel', tint: 'rgba(251,191,36,0.15)' },
  flashcards: { emoji: '🃏', lucide: 'Layers', ionicon: 'layers', tint: 'rgba(251,191,36,0.15)' },
  simulation: { emoji: '🔬', lucide: 'FlaskConical', ionicon: 'flask', tint: 'rgba(16,185,129,0.15)' },
  game: { emoji: '🎮', lucide: 'Gamepad2', ionicon: 'game-controller', tint: 'rgba(244,63,94,0.15)' },
  exercises: { emoji: '✏️', lucide: 'Lightbulb', ionicon: 'bulb', tint: 'rgba(14,165,233,0.15)' },
  quiz: { emoji: '📝', lucide: 'ClipboardCheck', ionicon: 'clipboard', tint: 'rgba(167,139,250,0.15)' },
  challenge: { emoji: '🏆', lucide: 'Trophy', ionicon: 'trophy', tint: 'rgba(251,191,36,0.15)' },
  solutions: { emoji: '📘', lucide: 'BookOpenCheck', ionicon: 'book', tint: 'rgba(16,185,129,0.15)' },
  exam: { emoji: '🎓', lucide: 'ShieldCheck', ionicon: 'shield-checkmark', tint: 'rgba(14,165,233,0.15)' },
  tutor: { emoji: '🧠', lucide: 'Bot', ionicon: 'chatbubble-ellipses', tint: 'rgba(167,139,250,0.15)' },
  notes: { emoji: '📝', lucide: 'FileText', ionicon: 'document-text', tint: 'rgba(251,191,36,0.15)' },
  party: { emoji: '🎉', lucide: 'Timer', ionicon: 'time', tint: 'rgba(244,63,94,0.15)' },
  offline: { emoji: '📥', lucide: 'Download', ionicon: 'download', tint: 'rgba(16,185,129,0.15)' },
  contentreader: { emoji: '📄', lucide: 'BookOpen', ionicon: 'reader', tint: 'rgba(14,165,233,0.15)' },
  questionbank: { emoji: '❓', lucide: 'HelpCircle', ionicon: 'help-circle', tint: 'rgba(167,139,250,0.15)' },
  whiteboard: { emoji: '🖊️', lucide: 'PenTool', ionicon: 'brush', tint: 'rgba(251,191,36,0.15)' },
  engyup: { emoji: '🧪', lucide: 'Monitor', ionicon: 'desktop', tint: 'rgba(16,185,129,0.15)' },
};

export const FEATURE_ICONS: Record<string, { emoji: string; lucide: string }> = {
  'student-tracking': { emoji: '📈', lucide: 'Activity' },
  'social-hub': { emoji: '👥', lucide: 'MessagesSquare' },
  chat: { emoji: '💬', lucide: 'MessageSquare' },
  'study-party': { emoji: '⏱️', lucide: 'Timer' },
  deeptutor: { emoji: '🧠', lucide: 'Bot' },
  classroom: { emoji: '🏫', lucide: 'School' },
  almotahib: { emoji: '🛡️', lucide: 'ShieldCheck' },
  'book-solutions': { emoji: '📘', lucide: 'BookOpenCheck' },
  flashcards: { emoji: '🃏', lucide: 'Layers' },
  contacts: { emoji: '👥', lucide: 'Users' },
  'teacher-dashboard-v2': { emoji: '📊', lucide: 'LayoutDashboard' },
};

export const PLATFORM_ICONS = {
  features: { emoji: '🧩', lucide: 'LayoutDashboard', labelAr: 'إدارة الميزات' },
  lock: { emoji: '🔒', lucide: 'Lock', labelAr: 'قفل وإخفاء الأنشطة' },
  tracking: { emoji: '📈', lucide: 'Activity', labelAr: 'إدارة التتبع' },
  enrollment: { emoji: '🎟️', lucide: 'Users', labelAr: 'التسجيل والمقاعد' },
  progress: { emoji: '🏆', lucide: 'Trophy', labelAr: 'تقدم الطلاب' },
  notifications: { emoji: '🔔', lucide: 'Bell', labelAr: 'الإشعارات' },
  announcements: { emoji: '📢', lucide: 'Megaphone', labelAr: 'الإعلانات' },
} as const;

export function getActivityIcon(type: string): ActivityIcon {
  return ACTIVITY_ICONS[type] || ACTIVITY_ICONS.video;
}

export function getSubjectEmoji(subject: string): string {
  return SUBJECT_EMOJI[subject] || '📚';
}

export function getFeatureIcon(id: string): { emoji: string; lucide: string } {
  return FEATURE_ICONS[id] || { emoji: '⭐', lucide: 'Circle' };
}
