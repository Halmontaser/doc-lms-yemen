import { FeatureManifest } from '../core/types';

export const StudyPartyManifest: FeatureManifest = {
  id: 'study-party',
  name: 'Study Party',
  nameAr: 'غرف المذاكرة والتركيز',
  description: 'Interactive peer study sessions with audio, video, Pomodoro timer, and battle quizzes',
  descriptionAr: 'غرف التركيز والاستذكار الجماعي بمؤقت بومودورو وغرف صوتية وتحديات لزيادة الإنتاجية',
  icon: 'Timer',
  defaultEnabled: true,
  routes: ['/study-party'],
  apiBase: '/api/meet',
  category: 'collaboration',
  tags: ['webrtc', 'google-meet', 'study', 'audio', 'pomodoro']
};

export const studyPartyManifest = StudyPartyManifest;
