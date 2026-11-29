import type {
  CourseStructureData,
  LessonActivityData
} from '../../services/courseApi';

export type VideoProvider = 'solo' | 'in_app' | 'native_voice';
export type NetworkProfile = '2g_voice' | '3g_saver' | 'wifi_standard';
export type StudyPartyMode = 'lobby' | 'party';
export type PartyStageView = 'session' | 'resources';
export type SideTab = 'timer' | 'notes' | 'music' | 'chat' | 'formulas';
export type SubjectType = 'chemistry' | 'physics' | 'math';

export type LessonResourceKind =
  | 'printed'
  | 'html_view'
  | 'videos'
  | 'flashcards'
  | 'simulations'
  | 'practices'
  | 'all_activities';

export interface TargetLessonSyncPayload {
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  lessonName?: string;
  resourceKind?: LessonResourceKind;
  senderId?: string;
  senderName?: string;
}

export interface Message {
  id: string;
  sender: string;
  senderName: string;
  avatar?: string;
  text: string;
  time: string;
}

export interface Peer {
  id: string;
  name: string;
  avatar?: string;
  status: 'active' | 'away' | 'focus';
  isMuted: boolean;
  isVideoOn: boolean;
  score: number;
}

export interface BattleQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  points?: number;
}

export interface FormulaItem {
  name: string;
  formula: string;
  unit: string;
  note: string;
}

export interface Track {
  title: string;
  url: string;
}

export interface LiveClassSession {
  id: string;
  title: string;
  description?: string | null;
  subject?: string | null;
  grade?: string | null;
  teacher_name?: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  share_token: string;
  session_type?: string | null;
  network_profile?: NetworkProfile | null;
  active_peers_count?: number;
}

export interface StudyCourseOption {
  id: string;
  title: string;
  subject: string;
  subjectCode?: string;
  grade?: number | null;
}

export interface HonorEntry {
  user_id: string;
  full_name: string;
  avatar_url?: string | null;
  total_xp: number;
  level: number;
}

export interface StudyTaskItem {
  id: string;
  text: string;
  done: boolean;
  subject?: string;
  createdAt: string;
}

export interface StudyPartyProps {
  initialSubject?: SubjectType;
  initialTitle?: string;
  initialMode?: StudyPartyMode;
  initialPartyView?: PartyStageView;
  courseData?: CourseStructureData;
  initialUnitIdx?: number;
  initialLessonIdx?: number;
  initialLessonData?: LessonActivityData | null;
  onClose?: () => void;
  isModal?: boolean;
}
