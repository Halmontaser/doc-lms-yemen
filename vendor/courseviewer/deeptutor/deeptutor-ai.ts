import type { CourseLessonContext, ChatMessage, TutorPersona } from './deeptutor-types';

export function extractKeywordsFromLesson(courseData?: CourseLessonContext): string[] {
  if (!courseData) return ['المفاهيم الأساسية', 'الدرس التفاعلي'];
  const text = [
    courseData.lesson_name || '',
    courseData.unit_name || '',
    ...(courseData.content_pages?.map(p => p.text) || [])
  ].join(' ');

  const words = text.match(/[\u0600-\u06FF]{4,}/g) || [];
  const stopWords = new Set(['هذا', 'هذه', 'التي', 'الذي', 'على', 'إلى', 'يكون', 'يمكن', 'فيها', 'منها', 'عنها']);
  const freq: Record<string, number> = {};

  words.forEach(w => {
    if (!stopWords.has(w)) {
      freq[w] = (freq[w] || 0) + 1;
    }
  });

  const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
  return sorted.slice(0, 6).map(entry => entry[0]);
}

export function extractLessonContextSummary(courseData?: CourseLessonContext): string {
  if (!courseData) return "درس تعليمي عام في منصة DeepTutor.";
  const pagesText = courseData.content_pages?.map(p => p.text).join('\n') || '';
  return `المادة: ${courseData.subject_name || 'المنهج'} | الوحدة: ${courseData.unit_name || 'عام'} | الدرس: ${courseData.lesson_name || 'الدرس'}\nمحتوى الدرس: ${pagesText.slice(0, 300)}...`;
}

export function generateTutorResponse(
  query: string,
  courseData?: CourseLessonContext,
  persona: TutorPersona = 'socratic'
): Partial<ChatMessage> {
  const lessonName = courseData?.lesson_name || 'هذا الدرس';
  const keywords = extractKeywordsFromLesson(courseData);
  const contextSummary = extractLessonContextSummary(courseData);

  let responseText = '';
  let suggestions: string[] = [];

  switch (persona) {
    case 'socratic':
      responseText = `### 🏛️ التوجيه السقراطي (Socratic Guidance)\n\nبناءً على محتوى **${lessonName}** وبحثك حول "${query}":\n\nاسأل نفسك: كيف ترتبط المفاهيم الأساسية (${keywords.slice(0, 3).join('، ')}) بهذه المسألة؟ ما هي النتيجة المتوقعة إذا قمنا بتغيير إحدى المدخلات الرئيسية؟`;
      suggestions = [
        `كيف أطبق المفهوم في ${keywords[0] || 'الدرس'}؟`,
        `ما الفرق بين العوامل الأساسية؟`,
        `أعطني تلميحاً إضافياً`
      ];
      break;

    case 'explainer':
      responseText = `📘 **DeepTutor (المعلم الشارح)**: سأشرح لك الخطوات بالتفصيل الممتع.\n\nأهلاً بك في المساحة التعليمية لـ **${lessonName}**.\n\n${contextSummary.slice(0, 200)}\n\n**أهم النقاط:**\n- **المفهوم الأول**: فهم الأساس النظري.\n- **المفهوم الثاني**: التطبيق والتجريب.\n- **النتيجة**: استيعاب العلاقة بين العناصر.`;
      suggestions = [
        'أعطني أمثلة من واقع الحياة',
        'خصّص لي أهم 3 قوانين',
        'انتقل للتطبيقات العملية'
      ];
      break;

    case 'quizmaster':
      responseText = `⚔️ **DeepTutor (سيد الاختبارات)**: مستعد للتحدي وقياس مستواك!\n\nأهلاً بك في المساحة التعليمية لـ **${lessonName}**.\n\nسؤال التحدي السريع لدرس **${lessonName}**:\n*كيف توظف المفاهيم الآتية (${keywords.slice(0, 2).join(' و ')}) في حل التمارين التفاعلية؟*`;
      suggestions = [
        'اختبرني بسؤال خيارات متعددة',
        'أريد مسألة صعبة جداً',
        'قيّم مستوى إتقاني الآن'
      ];
      break;

    case 'simplified':
      responseText = `### 💡 التبسيط الفائق (Simple Math & Logic)\n\nتخيل مفهوم **${lessonName}** كأنه لعبة حركية بسيطة!\n\nعندما تزيد القوة، تزداد الاستجابة فوراً، مثل التبديل في الدراجة. السر يكمن في فهم التناسب والمحافظة على الاتزان.`;
      suggestions = [
        'اشرح لي كأنني في 10 سنوات',
        'ارسم لي خريطة مفهوم ذهنية',
        'اعطني تشبيهاً سهلاً تذكره'
      ];
      break;

    case 'coach':
      responseText = `🏆 **DeepTutor (مدرب التفوق)**: نطور مهارتك ونسرّع استيعابك.\n\nأهلاً بك في المساحة التعليمية لـ **${lessonName}**.\n\n**استراتيجية التفوق:**\n1. ركز على المفاهيم الأكثر تكراراً: ${keywords.join('، ')}.\n2. تدرب على التمارين التكيّفية أولاً بأول.\n3. استخدم المسودة لتأكيد المفاهيم قبل الاختبار.`;
      suggestions = [
        'كيف أحصل على الشارة الذهبية؟',
        'ما هي نقاط ضعفي المتوقعة؟',
        'بدء مؤقت التركيز (Pomodoro)'
      ];
      break;
  }

  return {
    text: responseText,
    suggestions,
    concepts: keywords
  };
}
