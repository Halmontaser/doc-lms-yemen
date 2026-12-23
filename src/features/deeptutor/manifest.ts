import type { FeatureManifest } from '../core/types';

export const DeepTutorManifest: FeatureManifest = {
  id: 'deeptutor',
  name: 'DeepTutor AI',
  nameAr: 'المعلم الذكي DeepTutor',
  description: 'Curriculum-grounded LocalDeepTutor AI with hybrid RAG, BKT mastery paths, and teacher generation studio',
  descriptionAr: 'مساعد ذكي تفاعلي مرتبط بالمنهج اليمني مع مسار الإتقان وتوليد الدروس والاختبارات بإشراف المعلم',
  icon: 'Bot',
  defaultEnabled: false,
  routes: ['/deeptutor'],
  apiBase: '/api/ai',
  category: 'ai',
  tags: ['ai', 'deeptutor', 'rag', 'bkt', 'mastery', 'teacher-studio'],
};

export const deepTutorManifest = DeepTutorManifest;
