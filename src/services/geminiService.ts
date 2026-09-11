import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || '' });

export interface GeneratedCourse {
  title: string;
  description: string;
  subCourses: {
    title: string;
    description: string;
    modules: {
      title: string;
      lessons: {
        title: string;
        activities: {
          type: 'html' | 'video' | 'quiz' | 'external_simulator' | 'internal_simulator';
          title: string;
          data: any;
        }[];
      }[];
    }[];
  }[];
}

export const geminiService = {
  async generateCourseStructure(topic: string, grade?: string, subject?: string): Promise<GeneratedCourse> {
    const prompt = `Generate a comprehensive course structure for the topic: "${topic}".
    ${grade ? `The course should be targeted at ${grade} level.` : ''}
    ${subject ? `The primary subject is ${subject}.` : ''}
    
    The course MUST be composed of 2-3 Sub-courses (major Units/Categories).
    Each Sub-course should have 2 modules.
    Each module should have 2 lessons.
    Each lesson should have 1-2 activities. 
    Activities can be of type 'html' (with content in html field), 'video' (with a YouTube URL in video_url field - use placeholders), 'quiz' (with questions array), 'external_simulator' (with an iframe url), or 'internal_simulator' (with embedded js_code).
    
    IMPORTANT: Provide realistic and educational content for the html activities. Use formatted text (h1, h2, p, strong, ul, li).
    
    Return the response in valid JSON format.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            subCourses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  modules: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        lessons: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              title: { type: Type.STRING },
                              activities: {
                                type: Type.ARRAY,
                                items: {
                                  type: Type.OBJECT,
                                  properties: {
                                    type: { type: Type.STRING, enum: ['html', 'video', 'quiz', 'external_simulator', 'internal_simulator'] },
                                    title: { type: Type.STRING },
                                    data: { type: Type.OBJECT }
                                  },
                                  required: ['type', 'title', 'data']
                                }
                              }
                            },
                            required: ['title', 'activities']
                          }
                        }
                      },
                      required: ['title', 'lessons']
                    }
                  }
                },
                required: ['title', 'description', 'modules']
              }
            }
          },
          required: ['title', 'description', 'subCourses']
        }
      }
    });

    const text = response.text || '';
    return JSON.parse(text);
  },

  async generateLessonContent(
    type: 'quiz' | 'slides' | 'game' | 'infographic' | 'video' | 'podcast' | 'story' | 'simulation',
    topic: string,
    context?: string
  ): Promise<any> {
    const prompt = `أنت خبير تعليمي ذكي ومبدع. قم بإنشاء محتوى تعليمي عالي الجودة من نوع "${type}" حول الموضوع التالي: "${topic}".
    ${context ? `تعليمات وسياق إضافي: ${context}` : ''}
    
    يجب أن يكون المحتوى باللغة العربية الفصحى، وبأسلوب شيق ودقيق، ومناسب للطلاب، مع الالتزام التام بالسياق التعليمي.

    الإرشادات الخاصة بكل نوع:
    - 'quiz': قم بإنشاء اختبار اختيار من متعدد. أرجع كائن JSON يحتوي على مصفوفة 'questions'. كل سؤال يحتوي على 'question' (نص)، و 'options' (مصفوفة من 4 خيارات)، و 'correctAnswer' (رقم الفهرس الصحيح 0-3).
    - 'slides': قم بإنشاء محتوى شرائح عرض. أرجع كائن JSON يحتوي على 'html' مهيأ بتنسيق HTML حديث وأنيق مع استخدام ألوان جذابة وتنسيق متجاوب (استخدم tailwind إن أردت داخل ستايل).
    - 'game': قم بإنشاء لعبة تفاعلية بسيطة باستخدام JavaScript/HTML/CSS. أرجع كائن JSON يحتوي على نص 'js_code' (الكود المتكامل والستايل والعناصر، بدون وسوم html/body الخارجية).
    - 'infographic': قم بإنشاء انفوجرافيك مرئي. أرجع كائن JSON يحتوي على 'html' بتنسيق Flexbox/Grid وتصميم بصري احترافي وجذاب.
    - 'video': قم بكتابة سيناريو فيديو تعليمي مفصل ولقطات مقترحة. أرجع كائن JSON يحتوي على 'video_url' (رابط وهمي) و 'html' لسيناريو الفيديو.
    - 'podcast': قم بكتابة نص حوار بودكاست تعليمي بين شخصين. أرجع كائن JSON يحتوي على 'html' منسق لعرض الحوار بشكل جميل.
    - 'story': قم بكتابة قصة سردية تعليمية مشوقة. أرجع كائن JSON يحتوي على 'html' لعرض القصة.
    - 'simulation': قم بإنشاء تجربة محاكاة تفاعلية بسيطة باستخدام JavaScript/HTML/CSS. أرجع كائن JSON يحتوي على نص 'js_code' (الكود المتكامل والستايل والعناصر، بدون وسوم html/body الخارجية بحيث يمكن تشغيله داخل iframe أو صفحة).
    
    بالنسبة للمخرجات التي تحتوي على HTML، استخدم وسوم <style> متضمنة بتصميم احترافي (ألوان مثل Slate و Indigo)، مع التنسيق من اليمين لليسار (dir="rtl").

    النتيجة يجب أن تكون كائن JSON صالح فقط بدون أي نصوص إضافية.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            html: { type: Type.STRING },
            video_url: { type: Type.STRING },
            js_code: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  correctAnswer: { type: Type.INTEGER }
                },
                required: ['question', 'options', 'correctAnswer']
              }
            }
          },
          required: ['title']
        }
      }
    });

    const text = response.text || '';
    return JSON.parse(text);
  }
};
