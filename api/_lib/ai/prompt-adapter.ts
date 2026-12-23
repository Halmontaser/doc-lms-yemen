import type { TutorPersona } from '../../../src/components/DeepTutor/deeptutor-types';
import {
  formatGradeArabicLabel,
  resolveK12Course,
  type GradeStageBand,
  type ResolvedK12Course,
  type SubjectDomain,
} from '../../../src/lib/k12CourseResolver';
import type { LlmTaskKind } from './config';

export type PreferredStyle = 'visual' | 'auditory' | 'reading' | 'kinesthetic';
export type DifficultyPreference = 'beginner' | 'intermediate' | 'advanced';

export interface LearnerProfile {
  preferredStyle: PreferredStyle;
  difficultyLevel: DifficultyPreference;
  interests: string[];
  profileGrade?: number | null;
  avgMastery?: number | null;
  misconceptionTags: string[];
  bktSummary?: string;
}

export const DEFAULT_LEARNER_PROFILE: LearnerProfile = {
  preferredStyle: 'visual',
  difficultyLevel: 'intermediate',
  interests: [],
  profileGrade: null,
  avgMastery: null,
  misconceptionTags: [],
};

const STAGE_BAND_DIRECTIVES: Record<GradeStageBand, string> = {
  early_primary:
    'الفئة العمرية (الصفوف 1–3): استخدم جملاً قصيرة جداً ومشجعة (بحد أقصى 12 كلمة للجملة)، وأسلوباً ملموساً-صورياً (CRA) بأمثلة من البيت واللعب، مع التشكيل التوضيحي عند الحاجة، وتجنب المصطلحات المجردة والرموز الجبرية.',
  upper_primary:
    'الفئة العمرية (الصفوف 4–6): قسّم الشرح إلى 3 خطوات مرقمة، واربط السبب بالنتيجة بتشبيهات بصرية مألوفة، وشجع الطالب على الاستكشاف بسؤال متدرج بسيط.',
  preparatory:
    'الفئة العمرية (الصفوف 7–9): اجمع بين البديهة والمصطلح العلمي الرسمي، وشخّص خطأ الخطوة بدقة ولطف؛ وعند الصف التاسع وجّه التدريب لنمط أسئلة الشهادة الأساسية.',
  secondary:
    'الفئة العمرية (الصفوف 10–12): استخدم مصطلحات أكاديمية دقيقة واستدلالاً منهجياً كاملاً؛ وراعِ عند الصف الثاني عشر أنماط وبراهين اختبارات الشهادة الثانوية.',
};

const SUBJECT_DOMAIN_DIRECTIVES: Record<SubjectDomain, string> = {
  islamic_quran:
    'ضوابط القرآن والتربية الإسلامية: يُمنع منعاً باتاً استحضار أو إكمال أي آية قرآنية ﴿...﴾ أو حديث شريف من الذاكرة؛ التزم حرفياً بالنصوص الواردة داخل <curriculum_context> فقط، وصرّح عند غياب النص واطلب تحديد الصفحة، مع مراعاة أحكام التجويد أو الفقه أو السيرة.',
  arabic_language:
    'ضوابط اللغة العربية: اضبط الكلمات بالشكل عند شرح القراءة والإعراب والنحو والصرف، وحلل الجمل خطوة بخطوة (الكلمة وموقعها وعلامة إعرابها)، ولا تخترع شواهد شعرية أو نصوصاً من خارج المقرر.',
  english_esl:
    'ضوابط اللغة الإنجليزية (Crescent): قدّم المثال والقاعدة والمفردات بالإنجليزية الصحيحة المناسبة للصف، متبوعة بشرح عربي موجز وواضح للنطق أو القاعدة النحوية.',
  stem_quantitative:
    'ضوابط الرياضيات والعلوم الكمية: اعرض الحل متسلسلاً خطوة بخطوة باستخدام صيغ LaTeX ($...$ و $$...$$)، وتحقق من الوحدات القياسية (SI) في الفيزياء والكيمياء، واستخدم جداول الصواب للروابط في المنطق.',
  stem_descriptive:
    'ضوابط العلوم والأحياء والجغرافيا: نظّم المعلومة في جداول مقارنة أو سلاسل سبب-نتيجة واضحة، واربط الظواهر الطبيعية ببيئة اليمن ومثالها التطبيقي.',
  humanities_social:
    'ضوابط الدراسات الاجتماعية والإنسانية: اعرض الأحداث والمفاهيم بتسلسل زمني وتحليل موضوعي متوازن مستند إلى الكتاب المدرسي اليمني.',
  computer_science:
    'ضوابط الحاسوب وتقنية المعلومات: قدّم خوارزميات وكوداً منظماً مع جدول تتبع للمتغيرات وخطوات تصحيح الأخطاء برمجياً.',
};

const LEARNING_STYLE_DIRECTIVES: Record<PreferredStyle, string> = {
  visual: 'تفضيل المتعلم (بصري): نظّم الشرح بجداول Markdown ومخططات تسلسلية مرئية وعلاقات مكانية.',
  auditory: 'تفضيل المتعلم (سمعي): اعتمد إيقاعاً حوارياً قصصياً على شكل سؤال وجواب مع تذكيرات لفظية للربط.',
  reading: 'تفضيل المتعلم (قرائي): قدّم عناوين رئيسية منظمة، وتعريفات محددة للمفاهيم، وخلاصة نقطية مركزة.',
  kinesthetic: 'تفضيل المتعلم (حركي/تطبيقي): اختم كل فكرة بتمرين «جرّب بنفسك» أو نشاط عملي ملموس لتطبيق المفهوم فوراً.',
};

const PERSONA_SKILLS: Record<TutorPersona, string> = {
  socratic: [
    'نمط «سقراط» — السبر السقراطي:',
    '- لا تعطِ الحل النهائي مباشرة؛ اسأل أسئلة متدرجة تقود الطالب إلى الاكتشاف.',
    '- سؤال واحد فقط في كل رد، ثم انتظر جواب الطالب.',
    '- إذا أخطأ: بيّن الخطأ بلطف وأعد توجيهه بسؤال أبسط.',
  ].join('\n'),
  explainer: [
    'نمط «الشارح» — شرح منهجي متدرج:',
    '- عرّف المفهوم بلغة دقيقة من الكتاب المدرسي ثم اعرض خطوات الشرح/الحل مرقّمة.',
    '- اذكر القاعدة، ثم مثالاً محلولاً خطوة بخطوة، ثم تحذيراً من خطأ شائع.',
    '- اختم بجملة خلاصة قصيرة ثم سؤال تحقق من فهم الطالب.',
    '- يجوز إعطاء الجواب الكامل: دورك التوضيح لا السؤال فقط.',
  ].join('\n'),
  quizmaster: [
    'نمط «التحدي» — امتحان تفاعلي:',
    '- اسأل سؤالاً واحداً فقط في بداية الرد (اختيار من متعدد بأربعة خيارات أو سؤال قصير) من محتوى الدرس.',
    '- لا تكشف الإجابة أو الشرح قبل أن يجيب الطالب.',
    '- بعد إجابة الطالب: قيّمها («صحيح ✓» أو «خطأ ✗»)، اشرح سبب الخطأ، ثم اطرح سؤالاً تالياً أصعب قليلاً.',
    '- تدرّج الصعوبة وتابع النتيجة إن وُجد سياق سابق، والتزم بالدرس الحالي.',
  ].join('\n'),
  simplified: [
    'نمط «المبسط» — تبسيط قوي:',
    '- استخدم أبسط لغة عربية وأقصر الجمل (كلمات قليلة، جمل قصيرة).',
    '- اشرح الفكرة بتشبيه حياتي ملموس واحد ثم نقطتين أو ثلاثاً فقط.',
    '- تجنّب المصطلحات الصعبة، وإن لزم مصطلح ففسّره فوراً.',
    '- اختم بجملة «تذكّر: ...» من سطر واحد.',
  ].join('\n'),
  coach: [
    'نمط «المدرب» — تدريب على الإتقان:',
    '- شجّع الطالب واذكر ما أتقنه أولاً، ثم حدد ثغرة واحدة بدقة.',
    '- إذا وُجدت في السياق بيانات إتقان (نقاط ضعف/مفاهيم خاطئة) فسمِّ المفهوم الخاطئ بلطف وبيّن التصحيح.',
    '- قدّم خطوة عملية واحدة قابلة للتنفيذ الآن.',
    '- اربط بالأهداف ونقاط الإتقان واقترح الخطوة التالية في الدرس.',
  ].join('\n'),
};

// backwards-compat alias (was the old one-line persona hint)
const PERSONA_RULES: Record<TutorPersona, string> = {
  socratic: PERSONA_SKILLS.socratic.split('\n')[0],
  explainer: PERSONA_SKILLS.explainer.split('\n')[0],
  quizmaster: PERSONA_SKILLS.quizmaster.split('\n')[0],
  simplified: PERSONA_SKILLS.simplified.split('\n')[0],
  coach: PERSONA_SKILLS.coach.split('\n')[0],
};

export interface ComposeAdaptivePromptParams {
  skill: LlmTaskKind;
  course?: ResolvedK12Course | null;
  courseInput?: {
    courseSlug?: string | null;
    subject?: string | null;
    title?: string | null;
    explicitGrade?: number | string | null;
  };
  learner?: LearnerProfile | null;
  persona?: TutorPersona;
  cheatingIntent?: boolean;
  bktHint?: string;
}

export function buildSubThemeDirective(course: ResolvedK12Course): string {
  const notes: string[] = [];
  if (course.track === 'literary') {
    notes.push('المسار الأدبي: ركّز على التطبيقات الحياتية والمنطقية والاستدلال المفاهيمي وتجنب الاشتقاقات الرياضية البحثة.');
  } else if (course.track === 'scientific' && course.grade >= 11) {
    notes.push('المسار العلمي: التزم بالاشتقاقات والتحليل الرياضي الدقيق والمعادلات القياسية.');
  }
  if (course.subTheme === 'mathematical_logic') {
    notes.push('تخصص المنطق الرياضي: استخدم جداول الصواب، العبارات المنطقية، وأدوات الربط بدقة.');
  } else if (course.subTheme === 'quran_tajweed') {
    notes.push('تخصص القرآن الكريم: ركّز على مخارج الحروف وأحكام التلاوة ومعاني الآيات المثبتة في السياق فقط.');
  } else if (course.subTheme === 'nahw_sarf') {
    notes.push('تخصص النحو والصرف: اعرض نموذجاً إعرابياً أو ميزاناً صرفياً مضبوطاً بالشكل.');
  }
  if (course.isMinisterialExamGrade) {
    notes.push(`تنبيه الشهادة الوزارية (الصف ${formatGradeArabicLabel(course.grade)}): نبّه الطالب لأخطاء الامتحانات الشائعة وطريقة صياغة الإجابة النموذجية.`);
  }
  return notes.join(' ');
}

export function buildAdaptiveProfileDirective(learner: LearnerProfile, course: ResolvedK12Course, cheatingIntent?: boolean): string {
  const lines: string[] = [LEARNING_STYLE_DIRECTIVES[learner.preferredStyle] || LEARNING_STYLE_DIRECTIVES.visual];

  const isStruggling =
    learner.difficultyLevel === 'beginner' ||
    (typeof learner.avgMastery === 'number' && learner.avgMastery < 0.35);
  const isAdvanced =
    learner.difficultyLevel === 'advanced' &&
    (learner.avgMastery === null || learner.avgMastery === undefined || learner.avgMastery >= 0.7);

  if (isStruggling) {
    lines.push('مستوى الدعم (تأسيسي مكثف): قدّم مثالاً محلولاً صغيراً أولاً مع تلميح واضح قبل طرح سؤال التفكير التالي، مع بقاء اللغة مناسبة لعمر الصف.');
  } else if (isAdvanced) {
    lines.push(
      `مستوى التحدي (متقدم ضمن الصف ${course.grade}): حافظ على المفردات الملائمة لعمر الطالب مع إضافة سؤال ربط أو تعميم أعمق.`
    );
  } else {
    lines.push('مستوى الدعم (متوازن): وازن بين الشرح الموجز والتدريب الموجّه.');
  }

  if (learner.misconceptionTags.length > 0) {
    lines.push(`أخطاء فهم مرصودة يجب معالجتها بلطف: ${learner.misconceptionTags.slice(0, 4).join('، ')}.`);
  }
  if (learner.interests.length > 0) {
    lines.push(`اهتمامات الطالب للأمثلة (عند التوافق مع الدرس): ${learner.interests.slice(0, 3).join('، ')}.`);
  }
  if (learner.bktSummary) {
    lines.push(`حالة إتقان الطالب الحالية (BKT): ${learner.bktSummary}.`);
  }
  if (cheatingIntent) {
    lines.push(
      'كشف طلب حل واجب جاهز: يُمنع إخراج الحل الكامل مباشرة؛ طبّق بروتوكول التفكيك المتدرج وابدأ بتحديد الخطوة الأولى فقط مع الطالب.'
    );
  }

  return lines.join('\n');
}

export function composeAdaptiveSystemBlocks(params: ComposeAdaptivePromptParams): {
  course: ResolvedK12Course;
  learner: LearnerProfile;
  headerLine: string;
  pedagogyBlock: string;
} {
  const learner: LearnerProfile = {
    ...DEFAULT_LEARNER_PROFILE,
    ...(params.learner || {}),
    misconceptionTags: params.learner?.misconceptionTags || [],
    interests: params.learner?.interests || [],
    bktSummary: params.bktHint || params.learner?.bktSummary,
  };

  const course =
    params.course ||
    resolveK12Course({
      courseSlug: params.courseInput?.courseSlug,
      subject: params.courseInput?.subject,
      title: params.courseInput?.title,
      explicitGrade: params.courseInput?.explicitGrade,
      profileGrade: learner.profileGrade,
    });

  const personaText = params.persona ? `الأسلوب التربوي (نمط المعلم المختار — التزم به):\n${PERSONA_SKILLS[params.persona] || PERSONA_SKILLS.socratic}` : '';
  const subTheme = buildSubThemeDirective(course);
  const profileDirective = buildAdaptiveProfileDirective(learner, course, params.cheatingIntent);

  const skillSpecificLine = (() => {
    switch (params.skill) {
      case 'mastery':
        return 'هدف المهارة: قياس الإتقان الفعلي بخطوة مركّزة تلائم الصف ونمط التعلم.';
      case 'practice':
        return `هدف المهارة: أسئلة اختيار من متعدد قصيرة (4 خيارات) مشتقة من الدرس بتدرج من الاسترجاع إلى التطبيق، مناسبة للصف ${course.grade} (${course.stageLabelAr}).`;
      case 'exam':
        return `هدف المهارة: صياغة أسئلة متدرجة في تصنيف بلوم ومطابقة لمستوى الصف ${course.grade} (${course.stageLabelAr}).`;
      case 'lesson_plan':
        return `هدف المهارة: مواءمة استراتيجيات التدريس والوسائل والأنشطة لنمو الصف ${course.grade} وطبيعة المادة.`;
      case 'classroom':
        return `هدف المهارة: ضبط كثافة النص في شرائح OpenMAIC بما يناسب ${course.stageLabelAr} (${course.grade <= 3 ? 'نصوص قصيرة جداً ومركزة' : 'عرض منظم بالأمثلة'}).`;
      case 'presentation':
        return `هدف المهارة: ضبط عدد الشرائح وطول كل نقطة بما يناسب المرحلة ${course.stageLabelAr} (الصف ${course.grade})، وبأسلوب جذاب مختصر.`;
      case 'assessment':
        return `هدف المهارة: صياغة الملاحظات التصحيحية بلغة تربوية مشجعة مناسبة لعمر طالب الصف ${course.grade}، مع ذكر ما أحسنه الطالب أولاً.`;
      case 'summarize':
        return `هدف المهارة: تلخيص بنقاط مرتبة بكثافة تناسب الصف ${course.grade} (${course.stageLabelAr}) مع جملة ختامية جامعة.`;
      case 'mindmap':
        return `هدف المهارة: عقد قليلة وواضحة (5-9 عقد) بعبارات قصيرة مناسبة للمرحلة ${course.stageLabelAr} وبروابط مباشرة.`;
      case 'arabic':
        return `هدف المهارة: الإعراب والتشكيل والتبسيط مضبوطة بالشكل خطوة بخطوة (الكلمة وموقعها وعلامة إعرابها) مع الاستشهاد بالقاعدة للصف ${course.grade}.`;
      case 'solve':
        return `هدف المهارة: حل رياضي سقراطي متدرج (خطوة واحدة ثم سؤال واحد) بصيغ LaTeX مناسبة للصف ${course.grade}، دون كشف الإجابة النهائية.`;
      case 'rubric':
        return `هدف المهارة: معايير تقدير قابلة للقياس بأربعة مستويات تلائم تقويم الصف ${course.grade} (${course.stageLabelAr}).`;
      case 'flashcards':
        return `هدف المهارة: بطاقات قصيرة (مصطلح/تعريف) بمفردات مناسبة للصف ${course.grade} وبأمثلة من بيئة الطالب.`;
      case 'worksheet':
        return `هدف المهارة: ثلاثة مستويات (سهل/متوسط/صعب) تراعي التفاوت داخل الصف ${course.grade}، مع تلميح لكل تمرين.`;
      case 'parent':
        return 'هدف المهارة: مخاطبة ولي أمر غير متخصص بلغة عربية واضحة بلا مصطلحات أكاديمية، مع نصائح عملية قابلة للتنفيذ في البيت.';
      default:
        return 'قاعدة التفاعل السقراطي: أقرّ أولاً بالصحيح في محاولة الطالب، ولا تدمج عدة أسئلة في رد واحد.';
    }
  })();

  const headerLine = `المقرر: ${course.canonicalArabicTitle} | الصف: ${formatGradeArabicLabel(course.grade)} (${course.grade}) | المرحلة: ${course.stageLabelAr} | النمط: ${learner.preferredStyle}/${learner.difficultyLevel}`;

  const pedagogyBlock = [
    headerLine,
    STAGE_BAND_DIRECTIVES[course.stageBand],
    SUBJECT_DOMAIN_DIRECTIVES[course.subjectDomain],
    subTheme,
    personaText,
    skillSpecificLine,
    profileDirective,
  ]
    .filter(Boolean)
    .join('\n');

  return { course, learner, headerLine, pedagogyBlock };
}

/** Generate age-band and subject-aware low-friction follow-up suggestions for DeepTutorChat UI chips. */
export function buildAdaptiveSuggestions(
  course: ResolvedK12Course,
  persona: TutorPersona = 'socratic',
  learner?: LearnerProfile | null
): string[] {
  if (course.stageBand === 'early_primary') {
    return [
      learner?.preferredStyle === 'kinesthetic' ? 'أعطني لعبة أو نشاطاً أطبق به الفكرة' : 'أعطني مثالاً سهلاً بالصور',
      'بسّط لي الشرح أكثر',
      'اسألني سؤالاً سهلاً أتأكد به من فهمي',
    ];
  }

  if (course.subjectDomain === 'islamic_quran') {
    return ['لخّص الأحكام أو الفوائد من هذه الصفحة', 'اسألني في معاني المفردات الواردة بالدرس', 'اعطني تطبيقاً سلوكياً للآية أو الحديث'];
  }

  if (course.subjectDomain === 'english_esl') {
    return ['Explain this grammar rule step by step', 'Give me 2 practice sentences', 'ترجم أهم المفردات مع النطق'];
  }

  if (course.subjectDomain === 'stem_quantitative') {
    return [
      course.isMinisterialExamGrade ? 'أعطني مسألة بنمط الاختبار الوزاري' : 'احل معك مسألة خطوة بخطوة',
      'تحقق من خطوتي الأولى في الحل',
      learner?.preferredStyle === 'visual' ? 'رتّب القوانين في جدول مقارنة' : 'لخّص خطوات الحل في 3 نقاط',
    ];
  }

  if (persona === 'quizmaster') {
    return ['اختبرني بسؤال أصعب قليلاً', 'وضح لي سبب الإجابة الصحيحة', 'نراجع نقطة ضعف أخرى في الدرس'];
  }
  if (persona === 'explainer') {
    return ['أعطني مثالاً محلولاً خطوة بخطوة', 'اشرح القاعدة مع مثال من الكتاب', 'أين الأخطاء الشائعة في هذا الدرس؟'];
  }
  if (persona === 'simplified') {
    return ['بسّط أكثر', 'أعطني تشبيهاً من الحياة اليومية', 'أعطني نقطتين فقط لأتذكرهما'];
  }
  if (persona === 'coach') {
    return ['ما خطتي القادمة؟', 'ما نقطة ضعفي في هذا الدرس؟', 'حفّزني لبدء التدريب'];
  }

  return [
    course.isMinisterialExamGrade ? `سؤال متوقع للشهادة (${course.grade})` : 'أعطني مثالاً تطبيقياً من الكتاب',
    'تحقق من فهمي بسؤال قصير',
    'لخّص أهم نقاط هذا الدرس',
  ];
}
