export interface CourseLessonContext {
  id?: string;
  course_slug?: string;
  subject_name?: string;
  subject_code?: string;
  unit_name?: string;
  unit_code?: string;
  lesson_name?: string;
  lesson_code?: string;
  content_pages?: { page_number: number; text: string; images?: any[] }[];
  questions?: { question_text: string; question_type: string; correct_answer: string; sample_answer: string; page_number?: number }[];
  flashcards?: { front: string; back: string; card_type?: string }[];
  lesson_html?: string | null;
  slides?: any[];
  practices?: any[];
  classrooms?: any[];
}

export type DeepTutorTab = 'chat' | 'mindmap' | 'mastery' | 'practice' | 'partners' | 'notes' | 'analytics';

export type TutorPersona = 'socratic' | 'explainer' | 'quizmaster' | 'simplified' | 'coach';

export type DeepTutorTheme = 'snow' | 'dark' | 'glass' | 'light' | 'neon';

export interface PartnerAgent {
  id: string;
  name: string;
  avatar: string;
  role: string;
  description: string;
  color: string;
  skills: string[];
}

export interface ChatMessage {
  id: string;
  sender: 'tutor' | 'user' | 'system';
  text: string;
  timestamp: number;
  suggestions?: string[];
  concepts?: string[];
  codeSnippet?: string;
  formula?: string;
  isAudioPlaying?: boolean;
  thinkingSteps?: string[];
  partnerId?: string;
  citations?: Array<{ sourceType: string; label: string; pageNumber?: number }>;
  sourceMode?: 'bridge' | 'direct-ws' | 'offline-fallback';
  isUnavailable?: boolean;
  needsVoucher?: boolean;
  creditsCharged?: number;
  conversationId?: string;
}

export interface DeepTutorNote {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
  tags: string[];
}

export interface SelectedUnitContext {
  course_id: string;
  course_slug: string;
  subject_name: string;
  subject_code: string;
  unit_name: string;
  unit_code: string;
  unit_id: string;
  lessons: Array<{
    lesson_name: string;
    lesson_code: string;
    lesson_id: string;
  }>;
}

export interface CourseContextSelection {
  selectedUnits: SelectedUnitContext[];
  totalLessons: number;
  totalUnits: number;
  subjects: string[];
}

export interface DeepTutorPluginProps {
  courseData?: CourseLessonContext;
  /** Multi-unit context selection */
  selectedContexts?: SelectedUnitContext[];
  mode?: 'widget' | 'sidebar' | 'fullscreen' | 'embed';
  isOpen?: boolean;
  onClose?: () => void;
  userRole?: 'student' | 'teacher';
  theme?: DeepTutorTheme;
  primaryColor?: string;
  onEvent?: (event: string, payload: any) => void;
}
