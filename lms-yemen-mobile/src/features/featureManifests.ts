export type FeatureStatus = 'ready' | 'stub' | 'missing';

export interface FeatureManifest {
  id: string;
  nameAr: string;
  route: string;
  status: FeatureStatus;
  descriptionAr: string;
  templateScreen?: string;
  expoScreen?: string;
  backend: string[];
}

export const FEATURE_MANIFESTS: FeatureManifest[] = [
  { id: 'student-home', nameAr: 'اليوم — لوحة الطالب', route: '/', status: 'ready', descriptionAr: 'اقتراح اليوم والمتابعة والاختصارات', templateScreen: 'screen-home', expoScreen: 'HomeScreen', backend: ['B10'] },
  { id: 'courses', nameAr: 'المناهج', route: '/courses-v2', status: 'ready', descriptionAr: 'دليل المناهج والبحث والتصفية', templateScreen: 'screen-courses', expoScreen: 'CoursesScreen', backend: ['B1'] },
  { id: 'course-detail', nameAr: 'تفاصيل المقرر', route: '/courses-v2/:slug', status: 'ready', descriptionAr: 'وحدات ودروس المقرر مع التقدم', templateScreen: 'screen-course', expoScreen: 'CourseDetailScreen', backend: ['B1'] },
  { id: 'lesson-player', nameAr: 'مشغل الدرس', route: '/lesson/:id', status: 'ready', descriptionAr: 'المراحل الثلاث وأنشطة الدرس', templateScreen: 'screen-lesson', expoScreen: 'LessonScreen', backend: ['B1', 'B3', 'B11'] },
  { id: 'activities', nameAr: 'أنشطة الدرس', route: '/activity/:id', status: 'ready', descriptionAr: '17 رندر حقيقي + قفل وإخفاء', templateScreen: 'screen-activity', expoScreen: 'ActivityScreen', backend: ['B1', 'B3', 'B9', 'B11'] },
  { id: 'progress', nameAr: 'تقدم الطالب', route: '/progress', status: 'ready', descriptionAr: 'الإتقان والنقاط والوسام', templateScreen: 'screen-progress', expoScreen: 'ProgressScreen', backend: ['B5'] },
  { id: 'settings', nameAr: 'الإعدادات والحساب', route: '/settings', status: 'ready', descriptionAr: 'الملف والأمان والتفضيلات', templateScreen: 'screen-profile', expoScreen: 'ProfileScreen', backend: [] },
  { id: 'teacher-home', nameAr: 'لوحة المعلم اليومية', route: '/teacher-dashboard', status: 'ready', descriptionAr: 'حصة اليوم والاختصارات والفصول', templateScreen: 'screen-thome', expoScreen: 'TeacherHomeScreen', backend: ['B10'] },
  { id: 'teacher-classes', nameAr: 'فصول المعلم', route: '/teacher-dashboard?tab=classes', status: 'ready', descriptionAr: 'قائمة الفصول + كشف الحضور والطلاب', templateScreen: 'screen-tclasses', expoScreen: 'TeacherClassesScreen', backend: ['B6'] },
  { id: 'lesson-planner', nameAr: 'استوديو خطة الدرس', route: '/teacher-dashboard?tab=lesson-planner', status: 'ready', descriptionAr: 'تحضير + معاينة A4 + حفظ', templateScreen: 'screen-tlessonplan', expoScreen: 'TeacherLessonPlanScreen', backend: ['B9'] },
  { id: 'quiz-studio', nameAr: 'استوديو الاختبارات', route: '/teacher-dashboard?tab=quiz-studio', status: 'ready', descriptionAr: 'بناء الأسئلة والنشر', templateScreen: 'screen-tquizstudio', expoScreen: 'TeacherQuizStudioScreen', backend: ['B9'] },
  { id: 'live-classes', nameAr: 'الحصص المباشرة', route: '/teacher-dashboard?tab=live', status: 'ready', descriptionAr: 'بث OpenMAIC وإدارة القاعة', templateScreen: 'screen-tlive', expoScreen: 'TeacherLiveScreen', backend: [] },
  { id: 'teacher-reports', nameAr: 'مركز التقارير', route: '/teacher-dashboard?tab=reports', status: 'ready', descriptionAr: 'تقدم الطلاب وتصدير CSV', templateScreen: 'screen-treports', expoScreen: 'TeacherReportsScreen', backend: ['B5'] },
  { id: 'points-features', nameAr: 'الميزات والنقاط', route: '/points-features', status: 'ready', descriptionAr: 'اقتصاد النقاط وإدارة الميزات', templateScreen: 'screen-points', expoScreen: 'PointsFeaturesScreen', backend: ['B2'] },
  { id: 'platform', nameAr: 'قدرات المنصة', route: '/platform', status: 'ready', descriptionAr: 'جاهزية كل القدرات', templateScreen: 'screen-platform', expoScreen: 'PlatformFeaturesScreen', backend: [] },
  { id: 'notifications', nameAr: 'الإشعارات والإعلانات', route: '/notifications', status: 'ready', descriptionAr: 'مركز إشعارات + إعلانات', templateScreen: 'screen-notifications', expoScreen: 'NotificationsScreen', backend: ['B7'] },
  { id: 'teachers-directory', nameAr: 'دليل المعلمين', route: '/teachers', status: 'ready', descriptionAr: 'بحث وتوثيق وحجز', templateScreen: 'screen-teachers', expoScreen: 'TeachersScreen', backend: ['B6', 'B8'] },
  { id: 'bookings', nameAr: 'الحجوزات والمواعيد', route: '/my-bookings', status: 'ready', descriptionAr: 'حجز ومتابعة وإلغاء', templateScreen: 'screen-bookings', expoScreen: 'BookingsScreen', backend: ['B8'] },
  { id: 'social-hub', nameAr: 'ملتقى الطلاب', route: '/social', status: 'ready', descriptionAr: 'مشاركة الموارد والتفاعل', templateScreen: 'screen-social', expoScreen: 'SocialScreen', backend: [] },
  { id: 'chat', nameAr: 'المحادثات', route: '/chat', status: 'ready', descriptionAr: 'تواصل مباشر وجهات اتصال', templateScreen: 'screen-chat', expoScreen: 'ChatScreen', backend: [] },
  { id: 'parent-dashboard', nameAr: 'لوحة ولي الأمر', route: '/dashboard', status: 'ready', descriptionAr: 'متابعة الأبناء والأهداف', templateScreen: 'screen-phome', expoScreen: 'ParentDashboardScreen', backend: ['B6', 'B7'] },
  { id: 'public-pages', nameAr: 'الصفحات العامة', route: '/auth /share /quiz /teacher /school', status: 'ready', descriptionAr: 'دخول ومشاركة وملفات عامة', templateScreen: 'screen-public', expoScreen: 'PublicPagesScreen', backend: [] },
];

export function getFeatureManifest(id: string): FeatureManifest | undefined {
  return FEATURE_MANIFESTS.find((f) => f.id === id);
}

export const READY_COUNT = FEATURE_MANIFESTS.filter((f) => f.status === 'ready').length;
export const STUB_COUNT = FEATURE_MANIFESTS.filter((f) => f.status === 'stub').length;
export const MISSING_COUNT = FEATURE_MANIFESTS.filter((f) => f.status === 'missing').length;
