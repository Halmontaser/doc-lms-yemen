import { FeatureManifest } from '../core/types';

export const SocialHubManifest: FeatureManifest = {
  id: 'social-hub',
  name: 'Social Hub',
  nameAr: 'ملتقى الطلاب',
  description: 'Student social feed, study resource sharing, friend requests, and peer-to-peer points gifting',
  descriptionAr: 'مجتمع طلابي تفاعلي، تبادل المذكرات والملخصات المنهجية، الصداقة وإهداء النقاط',
  icon: 'MessagesSquare',
  defaultEnabled: true,
  routes: ['/social'],
  category: 'social',
  tags: ['social', 'community', 'resources', 'friends', 'gifting']
};

export const socialHubManifest = SocialHubManifest;
