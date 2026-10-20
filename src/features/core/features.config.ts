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
    nameAr: 'غرف المذاكرة والتركيز الجماعية'
  },
  'social-hub': {
    id: 'social-hub',
    defaultEnabled: true,
    envVar: 'VITE_FEATURE_SOCIAL_HUB',
    name: 'Social Hub & Community',
    nameAr: 'ملتقى الطلاب والمجتمع التعليمي'
  },
  'chat': {
    id: 'chat',
    defaultEnabled: true,
    envVar: 'VITE_FEATURE_CHAT',
    name: 'Chat & Contacts',
    nameAr: 'المحادثات ودليل جهات الاتصال'
  },
  'contacts': {
    id: 'contacts',
    defaultEnabled: true,
    envVar: 'VITE_FEATURE_CONTACTS',
    name: 'Contacts Directory',
    nameAr: 'دليل جهات الاتصال والتواصل'
  }
};
