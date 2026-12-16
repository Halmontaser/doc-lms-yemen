import { aiClient } from './aiClient';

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

/**
 * Server-proxied AI course & lesson content service (zero browser-side provider secrets).
 */
export const geminiService = {
  async generateCourseStructure(topic: string, grade?: string, subject?: string): Promise<GeneratedCourse> {
    const planRes = await aiClient.generateLessonPlan({
      lessonName: topic,
      subject: subject || topic,
      grade: grade || '10',
      teachingMode: 'lms_yemen',
    });

    if (!planRes.ok) {
      throw new Error((planRes.data as any)?.error || 'تعذر توليد هيكل المقرر عبر الخادم.');
    }

    const plan = (planRes.data as any)?.plan || {};
    const htmlSummary = [
      `<h1>${topic}</h1>`,
      Array.isArray(plan.objectives) ? `<ul>${plan.objectives.map((o: string) => `<li>${o}</li>`).join('')}</ul>` : '',
      plan.activities ? `<p>${plan.activities}</p>` : '',
    ]
      .filter(Boolean)
      .join('');

    return {
      title: topic,
      description: `${subject || 'المنهج'} — ${grade ? `الصف ${grade}` : 'المرحلة الدراسية'}`,
      subCourses: [
        {
          title: `الوحدة الأولى: ${topic}`,
          description: plan.intro || `محتوى تعليمي تفاعلي حول ${topic}`,
          modules: [
            {
              title: topic,
              lessons: [
                {
                  title: topic,
                  activities: [
                    {
                      type: 'html',
                      title: `ملخص ${topic}`,
                      data: { html: htmlSummary },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
  },

  async generateLessonContent(
    type: 'quiz' | 'slides' | 'game' | 'infographic' | 'video' | 'podcast' | 'story' | 'simulation',
    topic: string,
    context?: string
  ): Promise<any> {
    if (type === 'quiz') {
      const examRes = await aiClient.generateExamDraft({
        courseSlug: context || 'general',
        title: topic,
        numQuestions: 5,
      });
      if (!examRes.ok) {
        throw new Error((examRes.data as any)?.error || 'تعذر توليد الأسئلة عبر الخادم.');
      }
      const questions = (examRes.data as any)?.paper?.payload?.questions || [];
      return {
        title: topic,
        questions: questions.map((q: any) => ({
          question: q.question_text,
          options: q.options || [],
          correctAnswer: Math.max(0, (q.options || []).indexOf(q.correct_answer)),
        })),
      };
    }

    if (type === 'slides') {
      const clsRes = await aiClient.generateClassroomDraft({
        courseSlug: context || 'general',
        title: topic,
      });
      if (!clsRes.ok) {
        throw new Error((clsRes.data as any)?.error || 'تعذر توليد الشرائح عبر الخادم.');
      }
      const scenes = (clsRes.data as any)?.draft?.dsl_payload?.scenes || [];
      const html = scenes
        .map(
          (s: any) =>
            `<section dir="rtl"><h2>${s.title}</h2>${(s.content?.blocks || [])
              .map((b: any) => `<p>${b.text || ''}</p>`)
              .join('')}</section>`
        )
        .join('');
      return { title: topic, html, draft: (clsRes.data as any)?.draft };
    }

    const planRes = await aiClient.generateLessonPlan({
      lessonName: topic,
      subject: context || topic,
      grade: '10',
      teachingMode: 'lms_yemen',
    });
    if (!planRes.ok) {
      throw new Error((planRes.data as any)?.error || 'تعذر توليد المحتوى التعليمي عبر الخادم.');
    }
    const plan = (planRes.data as any)?.plan || {};
    return {
      title: topic,
      html: `<div dir="rtl"><h2>${topic}</h2><p>${plan.intro || ''}</p><p>${plan.activities || ''}</p><p>${plan.summary || ''}</p></div>`,
    };
  },
};
