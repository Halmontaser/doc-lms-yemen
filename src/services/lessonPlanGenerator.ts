import { supabase } from '../lib/supabase';
import { toApiUrl } from '../lib/apiConfig';
import { fetchCourseStructure, CourseStructureData } from './courseApi';
import { 
  LessonPlan, 
  CustomActivityAssets, 
  CustomFlashcard, 
  CustomQuestion, 
  CustomYoutubeResource,
  teacherService 
} from './teacherService';
import type { LessonActivityData } from '../components/LessonActivityViewer';

/**
 * Extracts clean 11-character YouTube video ID from various URL formats or raw ID.
 */
export function extractYouTubeVideoId(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  
  // If it's already an 11-char ID without slashes/question marks
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  // Regex patterns covering youtu.be, youtube.com/watch, embed, shorts
  const regExp = /(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/;
  const match = trimmed.match(regExp);
  return match && match[1] ? match[1] : trimmed;
}

/**
 * Validates, trims, and normalizes custom activity assets with deterministic IDs and custom badges.
 */
export function sanitizeCustomAssets(
  assets: Partial<CustomActivityAssets> = {}, 
  authorName?: string
): CustomActivityAssets {
  const sanitizedFlashcards: CustomFlashcard[] = (assets.flashcards || [])
    .filter(f => f && (f.front?.trim() || f.back?.trim()))
    .map(f => ({
      id: f.id || (typeof crypto !== 'undefined' ? crypto.randomUUID() : `fc-${Date.now()}-${Math.random()}`),
      front: (f.front || '').trim(),
      back: (f.back || '').trim(),
      is_custom: true,
      added_by_name: f.added_by_name || authorName || 'معلم المادة',
      created_at: f.created_at || new Date().toISOString()
    }));

  const sanitizedQuestions: CustomQuestion[] = (assets.questions || [])
    .filter(q => q && (q.question_text?.trim() || q.question?.trim()))
    .map(q => {
      const qText = (q.question_text || q.question || '').trim();
      const rawOptions = Array.isArray(q.options) ? q.options.map(o => String(o).trim()) : [];
      const opts = rawOptions.length >= 2 ? rawOptions : ['نعم / صحيح', 'لا / خطأ'];
      const correctIdx = typeof q.correct_option === 'number' && q.correct_option >= 0 && q.correct_option < opts.length
        ? q.correct_option
        : 0;

      return {
        id: q.id || (typeof crypto !== 'undefined' ? crypto.randomUUID() : `q-${Date.now()}-${Math.random()}`),
        question_text: qText,
        question: qText,
        question_type: q.question_type || (opts.length === 2 ? 'true_false' : 'multiple_choice'),
        options: opts,
        correct_option: correctIdx,
        correct_answer: opts[correctIdx] || opts[0],
        explanation: (q.explanation || '').trim(),
        points: q.points || 1,
        is_custom: true,
        added_by_name: q.added_by_name || authorName || 'معلم المادة',
        created_at: q.created_at || new Date().toISOString()
      };
    });

  const sanitizedYoutube: CustomYoutubeResource[] = (assets.youtube_resources || [])
    .filter(y => y && (y.url?.trim() || y.video_id?.trim()))
    .map(y => {
      const rawInput = y.url || y.video_id || '';
      const cleanId = extractYouTubeVideoId(rawInput);
      return {
        id: y.id || (typeof crypto !== 'undefined' ? crypto.randomUUID() : `yt-${Date.now()}-${Math.random()}`),
        video_id: cleanId,
        url: y.url || `https://www.youtube.com/watch?v=${cleanId}`,
        title: (y.title || 'شرح فيديو تعليمي').trim(),
        description: (y.description || '').trim(),
        duration: y.duration || '',
        is_custom: true,
        added_by_name: y.added_by_name || authorName || 'معلم المادة',
        created_at: y.created_at || new Date().toISOString()
      };
    });

  return {
    flashcards: sanitizedFlashcards,
    questions: sanitizedQuestions,
    youtube_resources: sanitizedYoutube,
    activity_visibility: assets.activity_visibility,
    activity_order: assets.activity_order,
    teacher_announcement: assets.teacher_announcement?.trim(),
    phase_durations: assets.phase_durations,
    recommended_activity: assets.recommended_activity
  };
}

export interface LessonPlanGenerationOptions {
  teachingMode?: 'lms_yemen' | 'traditional';
  schoolName?: string;
  durationMinutes?: number;
  grade?: string;
  subject?: string;
  title?: string;
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
}

/**
 * Pedagogical domain heuristics for Yemen Ministry of Education (MoE) curriculum
 */
function getSubjectPedagogy(
  subject: string,
  title: string,
  startPage?: number,
  endPage?: number,
  teachingMode: 'lms_yemen' | 'traditional' = 'lms_yemen'
) {
  const pageRangeStr = (startPage && endPage) ? `صفحة ${startPage} إلى ${endPage}` : 'الكتاب المدرسي المقرّر';
  const subLower = subject.toLowerCase();
  const isTrad = teachingMode === 'traditional';

  if (subLower.includes('فيزياء') || subLower.includes('كيمياء') || subLower.includes('علوم') || subLower.includes('science')) {
    return {
      objectives: [
        `أن يفسر الطالب الظواهر والمفاهيم العلمية الواردة في درس "${title}" (${pageRangeStr}) بدقة علمية.`,
        isTrad
          ? `أن يستنتج الطالب القوانين والعلاقات العلمية من خلال التجارب الصفية والأمثلة المحلولة على السبورة.`
          : `أن يستنتج الطالب القوانين والعلاقات الفيزيائية والكيميائية بتطبيق المحاكاة والتجارب المعملية.`,
        isTrad
          ? `أن يحل الطالب المسائل الحسابية والتمارين المنهجية في دفتر الصف بإتقان.`
          : `أن يحل الطالب المسائل الحسابية والنماذج الوزارية المؤتمتة الخاصة بالدرس بإتقان.`,
        `أن يثمّن الطالب دور الاكتشافات العلمية في تطوير العلوم وخدمة المجتمع.`
      ],
      strategies: isTrad
        ? ['الحوار والمناقشة الصفية', 'العصف الذهني', 'البيان العملي والتجربة الصفية', 'حل المشكلات']
        : ['التعلم بالاكتشاف', 'العصف الذهني', 'المحاكاة المعملية الرقمية PhET', 'حل المشكلات'],
      aids: isTrad
        ? ['الكتاب المدرسي المطبوع', 'السبورة والأقلام الملونة', 'الأدوات المخبرية والوسائل الإيضاحية المتاحة', 'البطاقات الورقية']
        : ['الكتاب المدرسي المطبوع', 'المعمل الافتراضي والمحاكاة التفاعلية', 'بنك الأسئلة المؤتمتة', 'السبورة الذكية']
    };
  }

  if (subLower.includes('رياضيات') || subLower.includes('math') || subLower.includes('جبر') || subLower.includes('هندسة')) {
    return {
      objectives: [
        `أن يوضح الطالب التعريفات والنظريات الرياضية الخاصة بدرس "${title}" (${pageRangeStr}).`,
        `أن يبرهن الطالب صحة المتطابقات الرياضية ويحل التمارين والمسائل المتنوعة بخطوات منطقية سليمة.`,
        isTrad
          ? `أن يطبق الطالب خطوات الحل الرياضي على أمثلة السبورة وتدريبات الكتاب المدرسي بدقة وسرعة.`
          : `أن يحل مسائل نماذج الاختبارات الوزارية المؤتمتة الخاصة بالدرس بدقة وسرعة.`,
        `أن يدرك الطالب أهمية التفكير الرياضي المنطقي والتجريدي في الحياة اليومية.`
      ],
      strategies: ['الاستنتاج الرياضي', 'النمذجة الرياضية', 'التعلم التعاوني الموجه', 'التدريب التكراري'],
      aids: isTrad
        ? ['كتاب الرياضيات المدرسي', 'السبورة والأدوات الهندسية', 'أوراق العمل المطبوعة', 'كراسة التدريبات الصفية']
        : ['كتاب الرياضيات المدرسي', 'الرسومات والأشكال الهندسية البيانية', 'بنك المسائل والأنشطة', 'الشاشة التفاعلية']
    };
  }

  if (subLower.includes('أحياء') || subLower.includes('biology')) {
    return {
      objectives: [
        `أن يتعرف الطالب على التراكيب الحيوية ووظائفها المذكورة في درس "${title}" (${pageRangeStr}).`,
        `أن يقارن الطالب بين الأنظمة البيولوجية ويرسم مخططات توضيحية تمثل العمليات الحيوية.`,
        `أن يربط الطالب بين المفاهيم البيولوجية والأنماط الصحية وتطبيقات الطب والزراعة.`,
        `أن يستشعر الطالب عظمة الخالق سبحانه وتعالى ودقة الصنع في الكائنات الحية.`
      ],
      strategies: isTrad
        ? ['الملاحظة والاستقصاء', 'الخرائط المفاهيمية على السبورة', 'الشرح المصور بالمجسمات', 'العصف الذهني']
        : ['الملاحظة والاستقصاء', 'الخرائط المفاهيمية', 'التعلم المرئي والمجسمات', 'العصف الذهني'],
      aids: isTrad
        ? ['كتاب الأحياء الوزاري', 'السبورة واللوحات الحائطية', 'المجسمات الورقية والمخبرية', 'بطاقات الأسئلة الصفية']
        : ['كتاب الأحياء الوزاري', 'المجسمات والمحاكاة ثلاثية الأبعاد', 'البطاقات التعليمية', 'بنك الأسئلة']
    };
  }

  if (subLower.includes('عربي') || subLower.includes('نحو') || subLower.includes('قراءة') || subLower.includes('أدب') || subLower.includes('بلاغة')) {
    return {
      objectives: [
        `أن يستخرج الطالب القواعد النحوية والبلاغية المتضمنة في درس "${title}" (${pageRangeStr}).`,
        `أن يعرب الطالب الشواهد والأمثلة إعراباً تفصيلياً سليماً طبقاً للمنهج المعتمد.`,
        `أن يوظف الطالب القواعد في صياغة جمل وعبارات فصيحة والتعبير عن أفكاره بطلاقة.`,
        `أن يعتز الطالب باللغة العربية لغة القرآن الكريم والتراث الحضاري العربي الأصيل.`
      ],
      strategies: ['الحوار والمناقشة', 'تحليل النصوص اللغوية', 'التعلم التعاوني', 'استراتيجية فكر-زاوج-شارك'],
      aids: isTrad
        ? ['كتاب اللغة العربية المقرر', 'السبورة والطباشير الملون', 'المعاجم اللغوية المطبوعة', 'أوراق العمل الصفية']
        : ['كتاب اللغة العربية المقرر', 'البطاقات اللغوية والقواميس', 'المعاجم والبطاقات التفاعلية', 'بنك الاختبارات']
    };
  }

  if (subLower.includes('english')) {
    return {
      objectives: [
        `To comprehend key vocabulary and grammatical structures in "${title}" (${pageRangeStr}).`,
        `To practice active listening, reading comprehension, and communicative language tasks.`,
        isTrad
          ? `To complete workbook exercises and oral classroom dialogues accurately.`
          : `To solve automated ministerial question items accurately.`,
        `To appreciate learning international languages for global communication and academic growth.`
      ],
      strategies: isTrad
        ? ['Communicative Language Teaching', 'Choral & Individual Reading', 'Pair Work & Dialogue', 'Board Drills']
        : ['Communicative Language Teaching', 'Task-Based Learning', 'Pair Work & Dialogue', 'Interactive Games'],
      aids: isTrad
        ? ['Official English Textbook & Workbook', 'Whiteboard & Markers', 'Printed Flashcards', 'Classroom Worksheets']
        : ['Official English Textbook & Workbook', 'Engyup Interactive Player', 'Flashcard Decks', 'Interactive Audio/Video']
    };
  }

  return {
    objectives: [
      `أن يستوعب الطالب المفاهيم الأساسية والأفكار الرئيسية في درس "${title}" (${pageRangeStr}).`,
      `أن يطبق الطالب المهارات المكتسبة في حل الأنشطة والتطبيقات والأسئلة الصفية بدقة.`,
      `أن ينمي الطالب مهارات التفكير الناقد وحل المشكلات بالتعاون مع زملائه.`,
      `أن يقدر الطالب قيمة العلم والتعلم في بناء الوطن والمستقبل.`
    ],
    strategies: ['التعلم النشط', 'العصف الذهني', 'الحوار والمناقشة', 'الاستقصاء الموجه'],
    aids: isTrad
      ? ['الكتاب المدرسي المقرر', 'السبورة والأقلام الملونة', 'أوراق العمل والبطاقات الصفية', 'الوسائل الإيضاحية']
      : ['الكتاب المدرسي المقرر', 'الأنشطة التفاعلية بالمنصة', 'بنك الأسئلة والتقويم', 'الوسائل الإيضاحية']
  };
}

/**
 * Generate a complete, ready-made master lesson plan from lesson activity data.
 */
export function generatePlanFromLessonActivity(
  data: LessonActivityData,
  teacherId: string = 'master_admin',
  isMaster: boolean = true,
  options: LessonPlanGenerationOptions = {}
): LessonPlan {
  const teachingMode: 'lms_yemen' | 'traditional' = options.teachingMode || 'lms_yemen';
  const isTrad = teachingMode === 'traditional';

  const title = options.title || data.lesson_name || 'درس نموذجي';
  const subject = options.subject || data.subject_name || data.subject_code || 'عام';
  const startPage = data.start_page;
  const endPage = data.end_page;
  const pageRangeStr = (startPage && endPage) ? `صفحة ${startPage} إلى ${endPage}` : 'الكتاب المدرسي';
  const pedagogy = getSubjectPedagogy(subject, title, startPage, endPage, teachingMode);

  // Append simulation aid only in LMS Yemen digital classroom mode
  const hasSims = !!((data.simulations && data.simulations.length > 0) || data.simulation);
  if (hasSims && !isTrad) {
    pedagogy.aids.push('معمل محاكاة PhET الافتراضي');
  }

  const courseSlug = options.courseSlug || data.course_slug || (data.subject_code ? data.subject_code.toLowerCase() : '');
  const lessonCode = options.lessonCode || data.lesson_code || (data.lesson_id || 'l1');
  const unitCode = options.unitCode || data.unit_code || 'u1';

  const gradeMatch = courseSlug.match(/(\d{1,2})/);
  const grade = options.grade || (gradeMatch ? gradeMatch[1] : '10');
  const durationMinutes = options.durationMinutes || 45;

  const defaultCustomActivities = sanitizeCustomAssets({
    flashcards: data.flashcards || [],
    questions: data.questions || [],
    youtube_resources: data.youtube_resources || []
  }, isMaster ? 'فريق المنهاج الوزاري' : undefined);

  const planId = isMaster ? `master_${courseSlug}_${lessonCode}` : (typeof crypto !== 'undefined' ? crypto.randomUUID() : `plan-${Date.now()}`);

  const lessonFlow = isTrad
    ? {
        intro: `التهيئة والتمهيد (5 دقائق): مراجعة سريعة للدرس السابق على السبورة وطرح سؤال شفهي تحفيزي يربط موضوع "${title}" بواقع الطالب.`,
        activities: `العرض والأنشطة الصفية (${Math.max(15, durationMinutes - 15)} دقيقة): قراءة فقرات الدرس في ${pageRangeStr}، وشرح المفاهيم والأمثلة على السبورة بمشاركة مجموعات العمل الصفية والسبورة الورقية.`,
        summary: `الخاتمة والتثبيت (10 دقائق): استخلاص أهم أفكار "${title}" وتدوين القاعدة والملخص على السبورة لينقله الطلاب في دفاترهم.`
      }
    : {
        intro: `التهيئة والتمهيد (5 دقائق): طرح سؤال استثاري وربط بالمفاهيم السابقة حول موضوع "${title}" لتحفيز الدافعية ولفت انتباه الطلاب.`,
        activities: `أنشطة العرض والاستكشاف (${Math.max(15, durationMinutes - 15)} دقيقة): قراءة وتحليل محتوى الدرس في ${pageRangeStr}، وإشراك الطلاب في مناقشة الأفكار وتطبيق المحاكاة والأنشطة العملية خطوة بخطوة.`,
        summary: `الخاتمة والتثبيت (10 دقائق): تلخيص القاعدة الرئيسية للدرس، وتوجيه أسئلة تقويمية من بنك الأسئلة للتحقق من بلوغ الأهداف السلوكية.`
      };

  return {
    id: planId,
    teacher_id: teacherId,
    course_slug: courseSlug,
    unit_code: unitCode,
    lesson_code: lessonCode,
    lesson_id: data.lesson_id || data.id,
    title,
    grade,
    subject,
    term: '1',
    duration_minutes: durationMinutes,
    learning_objectives: pedagogy.objectives,
    teaching_strategies: pedagogy.strategies,
    teaching_aids: pedagogy.aids,
    lesson_flow: lessonFlow,
    evaluation: isTrad
      ? `توجيه أسئلة شفهية مباشرة على السبورة ومتابعة حل الطلاب لتدريب الكتاب داخل دفاتر الصف.`
      : `حل أسئلة التقويم التكويني والمسائل النموذجية في بنك الأسئلة المتوافق مع نمط الاختبارات الوزارية المؤتمتة.`,
    homework: `حل أنشطة الدرس المخصصة في كراسة الأنشطة والكتاب المدرسي (${pageRangeStr}).`,
    is_public: true,
    is_master: isMaster,
    teaching_mode: teachingMode,
    ...(options.schoolName ? { school_name: options.schoolName } : {}),
    custom_activities: defaultCustomActivities,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
}

/**
 * AI-assisted Smart Lesson Plan Generator:
 * Queries DeepTutor / backend endpoint when available and cleanly falls back to deterministic MoE heuristics,
 * strictly enforcing Traditional Classroom hygiene (zero LMS/PhET/digital mentions) when requested.
 */
export async function generateSmartLessonPlanWithAI(input: {
  lessonName: string;
  subject: string;
  grade: string;
  durationMinutes?: number;
  teachingMode?: 'lms_yemen' | 'traditional';
  schoolName?: string;
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  startPage?: number;
  endPage?: number;
  teacherId?: string;
}): Promise<{ plan: LessonPlan; usedAI: boolean }> {
  const teachingMode: 'lms_yemen' | 'traditional' = input.teachingMode || 'lms_yemen';
  const basePlan = generatePlanFromLessonActivity(
    {
      lesson_name: input.lessonName || 'درس منهجي',
      lesson_code: input.lessonCode || 'l1',
      unit_code: input.unitCode || 'u1',
      course_slug: input.courseSlug || '',
      subject_name: input.subject || 'عام',
      start_page: input.startPage,
      end_page: input.endPage,
    } as LessonActivityData,
    input.teacherId || 'teacher',
    false,
    {
      teachingMode,
      schoolName: input.schoolName,
      durationMinutes: input.durationMinutes || 45,
      grade: input.grade || '10',
      subject: input.subject || 'عام',
      title: input.lessonName,
      courseSlug: input.courseSlug,
      unitCode: input.unitCode,
      lessonCode: input.lessonCode,
    }
  );

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const sessionRes = await supabase.auth.getSession();
    const token = sessionRes?.data?.session?.access_token;

    const promptText =
      teachingMode === 'traditional'
        ? `أعد تحضير درس صفي تقليدي (بدون منصة إلكترونية أو أجهزة أو محاكاة رقمية، باستخدام الكتاب والسبورة والأوراق فقط) لدرس "${input.lessonName}" مادة "${input.subject}" الصف ${input.grade} زمن ${input.durationMinutes || 45} دقيقة بصيغة JSON يحتوي: objectives[], strategies[], aids[], intro, activities, summary, evaluation, homework.`
        : `أعد تحضير درس تفاعلي حديث وفق منصة المدرسة الرقمية LMS Yemen لدرس "${input.lessonName}" مادة "${input.subject}" الصف ${input.grade} زمن ${input.durationMinutes || 45} دقيقة بصيغة JSON يحتوي: objectives[], strategies[], aids[], intro, activities, summary, evaluation, homework.`;

    const res = await fetch(toApiUrl('/api/deeptutor/chat'), {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        message: promptText,
        context: {
          subject: input.subject,
          grade: input.grade,
          lesson: input.lessonName,
          teaching_mode: teachingMode,
        },
      }),
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const rawText = typeof json?.reply === 'string' ? json.reply : typeof json?.answer === 'string' ? json.answer : '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const scrubTraditional = (s: string) =>
          teachingMode === 'traditional'
            ? s.replace(/منصة مدرستي الذكية|LMS Yemen|PhET|محاكاة رقمية|QR|إلكتروني/gi, 'الكتاب المدرسي والسبورة').trim()
            : s.trim();

        const nextPlan: LessonPlan = {
          ...basePlan,
          learning_objectives: Array.isArray(parsed.objectives) && parsed.objectives.length > 0
            ? parsed.objectives.map((o: any) => scrubTraditional(String(o)))
            : basePlan.learning_objectives,
          teaching_strategies: Array.isArray(parsed.strategies) && parsed.strategies.length > 0
            ? parsed.strategies.map((o: any) => scrubTraditional(String(o)))
            : basePlan.teaching_strategies,
          teaching_aids: Array.isArray(parsed.aids) && parsed.aids.length > 0
            ? parsed.aids.map((o: any) => scrubTraditional(String(o)))
            : basePlan.teaching_aids,
          lesson_flow: {
            intro: parsed.intro ? scrubTraditional(String(parsed.intro)) : basePlan.lesson_flow.intro,
            activities: parsed.activities ? scrubTraditional(String(parsed.activities)) : basePlan.lesson_flow.activities,
            summary: parsed.summary ? scrubTraditional(String(parsed.summary)) : basePlan.lesson_flow.summary,
          },
          evaluation: parsed.evaluation ? scrubTraditional(String(parsed.evaluation)) : basePlan.evaluation,
          homework: parsed.homework ? scrubTraditional(String(parsed.homework)) : basePlan.homework,
        };
        return { plan: nextPlan, usedAI: true };
      }
    }
  } catch {
    // Graceful fallback to deterministic MoE curriculum generation
  }

  return { plan: basePlan, usedAI: false };
}

/**
 * Bulk generate ready-made master lesson plans for all lessons in a course.
 * Reads the lightweight course structure and commits plans in a single batch upsert.
 */
export async function bulkGenerateCourseLessonPlans(
  teacherId: string, 
  courseSlug: string,
  onProgress?: (current: number, total: number) => void
): Promise<{ created: number; plans: LessonPlan[] }> {
  try {
    // 1. Fetch lightweight course structure (Navigation Skeleton)
    const struct: CourseStructureData = await fetchCourseStructure(courseSlug);
    if (!struct || !struct.units || struct.units.length === 0) {
      throw new Error(`Course structure for "${courseSlug}" could not be loaded.`);
    }

    const plansToCreate: LessonPlan[] = [];
    let totalLessonsCount = 0;

    for (const unit of struct.units) {
      totalLessonsCount += (unit.lessons || []).length;
    }

    let processedCount = 0;

    // 2. Iterate through units and lessons
    for (const unit of struct.units) {
      const lessons = unit.lessons || [];
      for (const les of lessons) {
        const fakeActivityData: LessonActivityData = {
          lesson_code: les.lesson_code,
          lesson_name: les.lesson_name,
          course_slug: struct.slug || courseSlug,
          unit_code: unit.unit_code,
          unit_name: unit.unit_name,
          subject_name: struct.title || struct.subject,
          subject_code: struct.subject_code || struct.slug,
          start_page: les.start_page,
          end_page: les.end_page
        };

        const plan = generatePlanFromLessonActivity(fakeActivityData, teacherId, false);
        // Ensure plan reflects the actual user as owner
        plan.teacher_id = teacherId;
        plan.is_master = false;
        plan.is_public = true; // Shared by default with teachers community

        plansToCreate.push(plan);
        processedCount++;
        onProgress?.(processedCount, totalLessonsCount);
      }
    }

    // 3. Resilient Single Batch Upsert to Supabase
    try {
      if (plansToCreate.length > 0) {
        // Sanitize for DB insertion (omit frontend-only fields or handle gracefully)
        const dbPayload = plansToCreate.map(p => ({
          id: p.id,
          teacher_id: p.teacher_id,
          course_slug: p.course_slug,
          unit_code: p.unit_code,
          lesson_code: p.lesson_code,
          title: p.title,
          grade: p.grade,
          subject: p.subject,
          term: p.term,
          duration_minutes: p.duration_minutes,
          learning_objectives: p.learning_objectives,
          teaching_strategies: p.teaching_strategies,
          teaching_aids: p.teaching_aids,
          lesson_flow: p.lesson_flow,
          evaluation: p.evaluation,
          homework: p.homework,
          is_public: p.is_public,
          is_master: p.is_master,
          custom_activities: p.custom_activities,
          updated_at: new Date().toISOString()
        }));

        await supabase.from('lesson_plans').upsert(dbPayload);
      }
    } catch (dbErr) {
      console.warn('Batch DB upsert fallback to localStorage:', dbErr);
    }

    // 4. Save to local storage for instant offline availability
    const existing = await teacherService.getLessonPlans(teacherId);
    const existingMap = new Map(existing.map(p => [p.id, p]));
    plansToCreate.forEach(p => existingMap.set(p.id, p));
    const merged = Array.from(existingMap.values());
    
    try {
      localStorage.setItem(`lms_teacher_plans_${teacherId}`, JSON.stringify(merged));
      // Store individual fast cache entries
      for (const p of plansToCreate) {
        if (p.course_slug && p.lesson_code) {
          localStorage.setItem(`lms_teacher_plan_${p.course_slug}_${p.lesson_code}_${teacherId}`, JSON.stringify(p));
        }
      }
    } catch (e) {
      console.warn('localStorage plan batch write note:', e);
    }

    return {
      created: plansToCreate.length,
      plans: plansToCreate
    };
  } catch (error) {
    console.error('Bulk generate plans error:', error);
    throw error;
  }
}
