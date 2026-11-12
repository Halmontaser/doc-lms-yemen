import { AmendmentType, SpecializationCode } from '../types/moeSupervision';

export function extractGradeFromSlug(slug?: string | null): string {
  if (!slug) return '12';
  const match = String(slug).match(/(\d+)/);
  return match ? match[1] : '12';
}

export type ResponsibilityRole = 'supervisor' | 'teacher' | 'student';

export type CoreActivityType = 
  | 'printed' 
  | 'html_file' 
  | 'html_view' 
  | 'content' 
  | 'videos' 
  | 'generated_video' 
  | 'slides' 
  | 'flashcards' 
  | 'edu_games' 
  | 'simulations' 
  | 'practices' 
  | 'questions' 
  | 'challenges' 
  | 'test' 
  | 'classrooms' 
  | 'engyup' 
  | 'almotahib';

export interface ActivityActionItem {
  id: string;
  label: string;
  description: string;
  icon: string; // lucide icon identifier name
  badge?: string;
  badgeColor?: 'emerald' | 'sky' | 'amber' | 'purple' | 'rose' | 'indigo' | 'cyan' | 'slate';
  category: 'audit' | 'teaching' | 'learning' | 'utility';
  isPrimary?: boolean;
  amendmentPrefill?: {
    type: AmendmentType;
    targetElementId?: string;
    courseId?: string;
    courseName?: string;
    grade?: string;
    lessonId?: string;
    lessonTitle?: string;
  };
  onClickAction: 
    | 'amendment' 
    | 'notes' 
    | 'bookmark' 
    | 'completed'
    | 'share' 
    | 'exam_studio' 
    | 'assign_homework' 
    | 'endorse' 
    | 'print' 
    | 'classroom' 
    | 'report_issue';
}

/**
 * Resolves authentic user responsibility based on Pure RBAC claims.
 */
export function resolveUserResponsibility(
  user: any,
  profile: any,
  userRole?: string
): ResponsibilityRole {
  // 1. Check supervisor & super_admin roles
  const profileRole = profile?.role;
  const userMetadataRole = user?.user_metadata?.role;
  const userEmail = (user?.email || '').toLowerCase();

  if (
    profileRole === 'supervisor' ||
    userMetadataRole === 'supervisor' ||
    (userEmail.startsWith('sup_') && userEmail.endsWith('@moe.lms-yemen.com')) ||
    profileRole === 'super_admin' ||
    userMetadataRole === 'super_admin'
  ) {
    return 'supervisor';
  }

  // 2. Check teacher role
  if (
    profileRole === 'teacher' ||
    userMetadataRole === 'teacher' ||
    userRole === 'teacher'
  ) {
    return 'teacher';
  }

  // 3. Fallback to student responsibility
  return 'student';
}

/**
 * Returns UI metadata for the responsibility role
 */
export function getRoleResponsibilityInfo(role: ResponsibilityRole): {
  title: string;
  badge: string;
  color: string;
  description: string;
} {
  switch (role) {
    case 'supervisor':
      return {
        title: 'المشرف التربوي الوزاري',
        badge: 'رقابة وتدقيق منهجي 🛡️',
        color: 'sky',
        description: 'صلاحيات التدقيق المنهجي، رفع طلبات التعديل الوزارية، واعتماد الموارد الإثرائية'
      };
    case 'teacher':
      return {
        title: 'معلم المادة',
        badge: 'إدارة وتدريس 👨‍🏫',
        color: 'amber',
        description: 'إسناد الأنشطة والواجبات، تحضير خطة الدرس، وإدراج الأسئلة في استوديو الاختبارات'
      };
    case 'student':
    default:
      return {
        title: 'طالب / متعلم',
        badge: 'تعلم وإتقان 🎓',
        color: 'emerald',
        description: 'الاستيعاب التفاعلي، حفظ الأنشطة في المفضلة، والمشاركة وتدوين الملاحظات'
      };
  }
}

/**
 * Builds prefilled amendment payload for supervisor audits
 */
export function buildSupervisorAmendmentPrefill(
  activityType: CoreActivityType | string | null,
  lessonData: {
    lesson_code?: string;
    lesson_name?: string;
    subject_code?: string;
    subject_name?: string;
    course_slug?: string;
  }
): {
  type: AmendmentType;
  courseId: string;
  courseName: string;
  grade: string;
  lessonId: string;
  lessonTitle: string;
  targetElementId: string;
} {
  const courseSlug = lessonData.course_slug || lessonData.subject_code || 'phy12p1';
  const grade = extractGradeFromSlug(courseSlug) || '12';
  const lessonCode = lessonData.lesson_code || 'lesson_unknown';
  const lessonTitle = lessonData.lesson_name || 'درس تعليمي';
  const courseName = lessonData.subject_name || courseSlug;

  switch (activityType) {
    case 'videos':
    case 'generated_video':
      return {
        type: 'yt_video_correction',
        courseId: courseSlug,
        courseName,
        grade,
        lessonId: lessonCode,
        lessonTitle,
        targetElementId: 'youtube_resources'
      };
    case 'questions':
    case 'test':
    case 'challenges':
    case 'almotahib':
      return {
        type: 'question_correction',
        courseId: courseSlug,
        courseName,
        grade,
        lessonId: lessonCode,
        lessonTitle,
        targetElementId: 'questions_bank'
      };
    case 'html_file':
    case 'html_view':
      return {
        type: 'html_content_amendment',
        courseId: courseSlug,
        courseName,
        grade,
        lessonId: lessonCode,
        lessonTitle,
        targetElementId: 'lesson_html'
      };
    case 'classrooms':
      return {
        type: 'classroom_comment',
        courseId: courseSlug,
        courseName,
        grade,
        lessonId: lessonCode,
        lessonTitle,
        targetElementId: 'virtual_classroom'
      };
    case 'simulations':
    case 'practices':
      return {
        type: 'lesson_update',
        courseId: courseSlug,
        courseName,
        grade,
        lessonId: lessonCode,
        lessonTitle,
        targetElementId: 'simulations'
      };
    case 'printed':
      return {
        type: 'lesson_update',
        courseId: courseSlug,
        courseName,
        grade,
        lessonId: lessonCode,
        lessonTitle,
        targetElementId: 'printed_book'
      };
    default:
      return {
        type: 'lesson_update',
        courseId: courseSlug,
        courseName,
        grade,
        lessonId: lessonCode,
        lessonTitle,
        targetElementId: 'general_activity'
      };
  }
}

/**
 * Returns contextual actions based on activity type and user responsibility
 */
export function getActivityActions(
  activityType: CoreActivityType | string | null,
  role: ResponsibilityRole,
  lessonData: any
): ActivityActionItem[] {
  const prefill = buildSupervisorAmendmentPrefill(activityType, lessonData);

  // 1. SUPERVISOR ACTIONS
  if (role === 'supervisor') {
    switch (activityType) {
      case 'videos':
      case 'generated_video':
        return [
          {
            id: 'amend_video',
            label: 'طلب تدقيق وتصحيح فيديو يوتيوب 🎬',
            description: 'رفع ملحوظة منهجية أو اقتراح رابط فيديو تعليمي بديل أكثر جودة ومطابقة',
            icon: 'Video',
            badge: 'تدقيق فيديو',
            badgeColor: 'rose',
            category: 'audit',
            isPrimary: true,
            amendmentPrefill: prefill,
            onClickAction: 'amendment'
          },
          {
            id: 'endorse_resource',
            label: 'اعتماد الفيديو كمورد وزاري موصى به ⭐',
            description: 'ختم وتوثيق الفيديو ضمن مكتبة الموارد الوزارية المعتمدة للجمهورية',
            icon: 'Sparkles',
            badge: 'اعتماد وزاري',
            badgeColor: 'amber',
            category: 'audit',
            onClickAction: 'endorse'
          },
          {
            id: 'lesson_notes',
            label: 'سجل نقاشات وملاحظات الدرس 💬',
            description: 'استعراض تعليقات المعلمين والطلاب والتوجيهات الميدانية',
            icon: 'MessageSquare',
            category: 'utility',
            onClickAction: 'notes'
          }
        ];

      case 'questions':
      case 'test':
      case 'challenges':
      case 'almotahib':
        return [
          {
            id: 'amend_question',
            label: 'طلب تصحيح سؤال أو خيارات وزارية ❓',
            description: 'رصد خطأ مطبعي أو علمي في نص السؤال أو الخيارات والتصحيح النموذجي المعتمد',
            icon: 'HelpCircle',
            badge: 'تدقيق اختبار',
            badgeColor: 'sky',
            category: 'audit',
            isPrimary: true,
            amendmentPrefill: prefill,
            onClickAction: 'amendment'
          },
          {
            id: 'endorse_questions',
            label: 'مطابقة الأسئلة مع مواصفات الاختبار المؤتمت 📋',
            description: 'تأكيد ملاءمة صياغة الأسئلة لمعايير الإدارة العامة للاختبارات',
            icon: 'CheckSquare',
            badge: 'مؤتمت وزاري',
            badgeColor: 'emerald',
            category: 'audit',
            onClickAction: 'endorse'
          },
          {
            id: 'lesson_notes',
            label: 'ملاحظات المعلمين حول بنك الأسئلة 💬',
            description: 'الاطلاع على تغذية راجعة من معلمي الميدان حول مستوى صعوبة الأسئلة',
            icon: 'MessageSquare',
            category: 'utility',
            onClickAction: 'notes'
          }
        ];

      case 'html_file':
      case 'html_view':
        return [
          {
            id: 'amend_html',
            label: 'طلب تدقيق محتوى الدرس التفاعلي 💻',
            description: 'طلب تعديل صياغة أو فقرة علمية أو معادلة تفاعلية داخل الدرس',
            icon: 'Code',
            badge: 'تدقيق HTML',
            badgeColor: 'indigo',
            category: 'audit',
            isPrimary: true,
            amendmentPrefill: prefill,
            onClickAction: 'amendment'
          },
          {
            id: 'endorse_html',
            label: 'اعتماد الدرس التفاعلي نموذجياً للمحافظات ⭐',
            description: 'ختم الدرس كمرجع رقمي تفاعلي معتمد للمعلمين والمدارس',
            icon: 'Sparkles',
            badge: 'مقرر تفاعلي',
            badgeColor: 'purple',
            category: 'audit',
            onClickAction: 'endorse'
          },
          {
            id: 'lesson_notes',
            label: 'نقاشات الدرس التفاعلي 💬',
            description: 'متابعة ملاحظات المعلمين والطلاب حول تفاعلية الدرس',
            icon: 'MessageSquare',
            category: 'utility',
            onClickAction: 'notes'
          }
        ];

      case 'classrooms':
        return [
          {
            id: 'amend_classroom',
            label: 'ملاحظة توجيهية على الحصة الافتراضية 🎙️',
            description: 'تدقيق الشرح الصوتي، مسارات السبورة الذكية، وتزامن المحتوى',
            icon: 'Radio',
            badge: 'توجيه حصة',
            badgeColor: 'emerald',
            category: 'audit',
            isPrimary: true,
            amendmentPrefill: prefill,
            onClickAction: 'amendment'
          },
          {
            id: 'endorse_classroom',
            label: 'اعتماد الحصة الافتراضية رسمياً ⭐',
            description: 'إتاحة الحصة كنموذج تدريسي ملهم لجميع معلمي الجمهورية',
            icon: 'Sparkles',
            category: 'audit',
            onClickAction: 'endorse'
          }
        ];

      case 'simulations':
      case 'practices':
        return [
          {
            id: 'amend_simulation',
            label: 'طلب تدقيق تجربة المعمل الافتراضي 🧪',
            description: 'فحص صحة المتغيرات العلمية الفيزيائية أو الكيميائية بالمحاكاة',
            icon: 'FlaskConical',
            badge: 'معمل افتراضي',
            badgeColor: 'cyan',
            category: 'audit',
            isPrimary: true,
            amendmentPrefill: prefill,
            onClickAction: 'amendment'
          },
          {
            id: 'lesson_notes',
            label: 'سجل تجارب المعامل الميدانية 💬',
            description: 'متابعة الصعوبات المخبرية التي يطرحها المعلمون',
            icon: 'MessageSquare',
            category: 'utility',
            onClickAction: 'notes'
          }
        ];

      default:
        return [
          {
            id: 'amend_general',
            label: 'طلب تعديل منهجي وزاري 📝',
            description: 'رفع طلب رسمي لتعديل أو تنقيح أو إضافة محتوى تعليمي لهذا الدرس',
            icon: 'FileText',
            badge: 'تعديل وزاري',
            badgeColor: 'amber',
            category: 'audit',
            isPrimary: true,
            amendmentPrefill: prefill,
            onClickAction: 'amendment'
          },
          {
            id: 'lesson_notes',
            label: 'سجل النقاشات والملاحظات 💬',
            description: 'الاطلاع على نقاشات وملاحظات الدرس',
            icon: 'MessageSquare',
            category: 'utility',
            onClickAction: 'notes'
          }
        ];
    }
  }

  // 2. TEACHER ACTIONS
  if (role === 'teacher') {
    switch (activityType) {
      case 'questions':
      case 'test':
      case 'challenges':
      case 'almotahib':
        return [
          {
            id: 'exam_studio',
            label: 'إضافة الأسئلة إلى استوديو الاختبارات 🎯',
            description: 'تجميع واختيار هذه الأسئلة لإعداد اختبار شهري أو نهائي للطلاب',
            icon: 'CheckSquare',
            badge: 'استوديو الاختبارات',
            badgeColor: 'sky',
            category: 'teaching',
            isPrimary: true,
            onClickAction: 'exam_studio'
          },
          {
            id: 'assign_homework',
            label: 'إسناد الأسئلة كواجب منزلي للطلاب 📚',
            description: 'إرسال مهمة حل الأسئلة إلكترونياً لطلاب الشعبة الصفية',
            icon: 'Layers',
            badge: 'واجب صفي',
            badgeColor: 'amber',
            category: 'teaching',
            onClickAction: 'assign_homework'
          },
          {
            id: 'lesson_notes',
            label: 'تدوين ملاحظة في تحضير الدرس 💬',
            description: 'إضافة توجيه أو تنبيه يظهر للطلاب في مقدمة الدرس',
            icon: 'MessageSquare',
            category: 'utility',
            onClickAction: 'notes'
          }
        ];

      case 'classrooms':
        return [
          {
            id: 'start_session',
            label: 'بدء حصة تفاعلية مباشرة مع الطلاب 📡',
            description: 'بث الحصة الافتراضية ودعوة الطلاب للحضور والمشاركة التفاعلية',
            icon: 'Radio',
            badge: 'بث مباشر',
            badgeColor: 'emerald',
            category: 'teaching',
            isPrimary: true,
            onClickAction: 'classroom'
          },
          {
            id: 'assign_homework',
            label: 'إسناد مشاهدة الحصة كواجب تحضيري 📚',
            description: 'إرسال رابط الحصة للطلاب مع إشعار تحضير صفي',
            icon: 'Layers',
            category: 'teaching',
            onClickAction: 'assign_homework'
          }
        ];

      case 'videos':
      case 'generated_video':
      case 'html_file':
      case 'html_view':
      case 'simulations':
      default:
        return [
          {
            id: 'assign_homework',
            label: 'إسناد هذا النشاط كمهمة تعليمية للطلاب 📚',
            description: 'مشاركة رابط النشاط مع الشعبة الصفية مع موعد تسليم محدد',
            icon: 'Layers',
            badge: 'إسناد صفي',
            badgeColor: 'amber',
            category: 'teaching',
            isPrimary: true,
            onClickAction: 'assign_homework'
          },
          {
            id: 'teacher_notes',
            label: 'إضافة توجيه المعلم على النشاط 💬',
            description: 'كتابة إرشادات للطلاب تظهر أعلى شاشة النشاط',
            icon: 'MessageSquare',
            category: 'utility',
            onClickAction: 'notes'
          },
          {
            id: 'report_supervisor',
            label: 'إبلاغ المشرف التربوي عن ملاحظة 🛡️',
            description: 'إرسال ملحوظة منهجية لموجه المادة لفحصها وتعديلها',
            icon: 'Send',
            category: 'teaching',
            onClickAction: 'notes'
          }
        ];
    }
  }

  // 3. STUDENT / PARENT ACTIONS
  return [
    {
      id: 'mark_completed',
      label: 'توثيق وإتمام إنجاز النشاط ✓',
      description: 'تأكيد إكمال استيعاب هذا النشاط واحتساب نقاط الإتقان في الدرس',
      icon: 'CheckSquare',
      badge: 'إنجاز',
      badgeColor: 'emerald',
      category: 'learning',
      isPrimary: true,
      onClickAction: 'completed'
    },
    {
      id: 'bookmark',
      label: 'حفظ النشاط في المفضلة والمراجعة ⭐',
      description: 'إضافة هذا النشاط إلى قائمة الاستذكار السريع قبل الاختبارات',
      icon: 'Star',
      badge: 'مفضلة',
      badgeColor: 'amber',
      category: 'learning',
      onClickAction: 'bookmark'
    },
    {
      id: 'student_notes',
      label: 'تدوين ملاحظة في كشكول الطالب ✍️',
      description: 'كتابة ملاحظات أو قوانين أو أسئلة للمناقشة مع أستاذ المادة',
      icon: 'MessageSquare',
      badge: 'كشكولي',
      badgeColor: 'sky',
      category: 'learning',
      onClickAction: 'notes'
    },
    {
      id: 'share',
      label: 'مشاركة رابط النشاط مع الزملاء 🔗',
      description: 'نسخ رابط مباشر لهذا النشاط لمشاركته مع زملائك بالصف',
      icon: 'ExternalLink',
      category: 'utility',
      onClickAction: 'share'
    },
    {
      id: 'report_issue',
      label: 'إبلاغ عن صعوبة أو خطأ في النشاط 🚩',
      description: 'إرسال تنبيه لمعلم المادة والمشرفين بوجود صعوبة في استيعاب المحتوى',
      icon: 'AlertCircle',
      category: 'learning',
      onClickAction: 'report_issue'
    }
  ];
}
