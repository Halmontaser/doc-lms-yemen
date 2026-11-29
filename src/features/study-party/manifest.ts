import { FeatureManifest } from '../core/types';

export const StudyPartyManifest: FeatureManifest = {
  id: 'study-party',
  name: 'Study Party',
  nameAr: 'غرف المذاكرة والتركيز',
  description: 'Interactive solo and peer study focus rooms with low-bandwidth audio, video, Pomodoro timer, and study planner',
  descriptionAr: 'غرف التركيز والاستذكار الفردي والجماعي بمؤقت بومودورو وغرف صوتية وخطة مذاكرة ديناميكية',
  icon: 'Timer',
  defaultEnabled: true,
  routes: ['/study-party'],
  apiBase: '/api/meet',
  category: 'collaboration',
  tags: ['webrtc', 'google-meet', 'study', 'audio', 'pomodoro', 'focus']
};

export const studyPartyManifest = StudyPartyManifest;
