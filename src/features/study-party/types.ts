export type VideoProvider = 'in_app' | 'google_meet' | 'native_voice';
export type NetworkProfile = '2g_voice' | '3g_saver' | 'wifi_standard';
export type StudyPartyMode = 'lobby' | 'party' | 'battle';
export type SideTab = 'timer' | 'notes' | 'music' | 'chat' | 'formulas';
export type SubjectType = 'chemistry' | 'physics' | 'math';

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

export interface StudyPartyProps {
  initialSubject?: 'chemistry' | 'physics' | 'math';
  initialTitle?: string;
  initialMode?: 'lobby' | 'party' | 'battle';
  onClose?: () => void;
  isModal?: boolean;
}
