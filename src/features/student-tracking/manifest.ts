import type { FeatureManifest } from '../core/types';

export const StudentTrackingManifest: FeatureManifest = {
  id: 'student-tracking',
  name: 'Student Activity & Session Tracking',
  nameAr: 'تتبع نشاط وجلسات الطالب',
  description:
    'Core xAPI-powered student activity and online/offline session tracking synced with CourseViewer2 assets and Parent/Student dashboards.',
  descriptionAr:
    'نظام تتبع الجلسات والأنشطة الدراسية (متصل وبدون إنترنت) عبر xAPI ومزامنته مع لوحة الطالب وولي الأمر وCourseViewer2.',
  icon: 'Activity',
  defaultEnabled: true,
  routes: ['/progress'],
  apiBase: '/api/tracking',
  category: 'analytics',
  tags: ['xapi', 'tracking', 'sessions', 'offline-sync', 'courseviewer2', 'parent-sync', 'core'],
};

export const studentTrackingManifest = StudentTrackingManifest;
