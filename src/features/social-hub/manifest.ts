import { FeatureManifest } from '../core/types';

export const SocialHubManifest: FeatureManifest = {
  id: 'social-hub',
  name: 'Social Hub',
  nameAr: 'عالم الأصدقاء والمركز الاجتماعي',
  description: 'Student social feed, study resource sharing, friend requests, and peer-to-peer points gifting',
  descriptionAr: 'حائط مشاركات الطلاب، تبادل المذكرات والمصادر التعليمية، الصداقة وإهداء النقاط',
  icon: 'MessageSquare',
  defaultEnabled: true,
  routes: ['/social'],
  category: 'social',
  tags: ['social', 'community', 'resources', 'friends', 'gifting']
};

export const socialHubManifest = SocialHubManifest;
