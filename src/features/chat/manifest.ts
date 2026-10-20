import { FeatureManifest } from '../core/types';

export const ChatManifest: FeatureManifest = {
  id: 'chat',
  name: 'Chat & Contacts',
  nameAr: 'المحادثات والتواصل',
  description: 'Real-time 1-on-1 direct messaging, contacts directory, presence, and WhatsApp fallback for students, teachers, and parents.',
  descriptionAr: 'المحادثات المباشرة الفورية، دليل جهات الاتصال، وتكامل واتساب للتواصل بين الطلاب والمعلمين وأولياء الأمور.',
  icon: 'MessageSquare',
  defaultEnabled: true,
  routes: ['/chat'],
  category: 'social',
  tags: ['chat', 'messaging', 'contacts', 'realtime', 'whatsapp']
};

export const chatManifest = ChatManifest;
