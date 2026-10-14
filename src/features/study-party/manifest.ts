import { FeatureManifest } from '../core/types';

export const StudyPartyManifest: FeatureManifest = {
  id: 'study-party',
  name: 'Study Party',
  nameAr: 'سهرة المذاكرة الجماعية',
  description: 'Interactive peer study sessions with audio, video, Pomodoro timer, and battle quizzes',
  descriptionAr: 'غرف المذاكرة المرئية والصوتية التفاعلية مع مؤقت البومودورو، والملاحظات، والمسابقات المباشرة',
  icon: 'Users',
  defaultEnabled: true,
  routes: ['/study-party'],
  apiBase: '/api/meet',
  category: 'collaboration',
  tags: ['webrtc', 'google-meet', 'study', 'audio', 'pomodoro']
};

export const studyPartyManifest = StudyPartyManifest;
