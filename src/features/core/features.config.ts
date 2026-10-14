import { FeatureId } from './types';

export interface FeatureConfigItem {
  id: FeatureId;
  defaultEnabled: boolean;
  envVar?: string;
  name: string;
  nameAr: string;
}

export const FEATURES_CONFIG: Record<FeatureId, FeatureConfigItem> = {
  'study-party': {
    id: 'study-party',
    defaultEnabled: true,
    envVar: 'VITE_FEATURE_STUDY_PARTY',
    name: 'Study Party & Live Rooms',
    nameAr: 'سهرة المذاكرة الجماعية وغرف الفيديو'
  },
  'social-hub': {
    id: 'social-hub',
    defaultEnabled: true,
    envVar: 'VITE_FEATURE_SOCIAL_HUB',
    name: 'Social Hub & Community',
    nameAr: 'عالم الأصدقاء والمركز الاجتماعي'
  }
};
