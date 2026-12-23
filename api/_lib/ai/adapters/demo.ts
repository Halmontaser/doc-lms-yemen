import type { TutorPersona } from '../../../../src/components/DeepTutor/deeptutor-types';
import type { LlmTaskKind } from '../config';
import type { AdapterMessage } from './openai-compat';

export const DEMO_MODEL_ID = 'demo-grounded-v1';

interface ExtractedContextInfo {
  subject: string;
  lesson: string;
  gradeLabel: string;
  gradeNumber: number | null;
  styleMode: string;
  lines: string[];
  questions: Array<{ stem: string; answer: string }>;
}

function parseCurriculumContext(messages: AdapterMessage[], fallbackLesson?: string): ExtractedContextInfo {
  const systemText = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n');

  const userText =
    messages
      .slice()
      .reverse()
      .find((m) => m.role === 'user')?.content || '';

  const subjectMatch = systemText.match(/المادة:\s*([^\n|]+)/);
  const lessonMatch = systemText.match(/الدرس:\s*([^\n|]+)/) || userText.match(/لدرس\s+"([^"]+)"/);
  const gradeMatch = systemText.match(/الصف:\s*([^\n|(]+)\s*\((\d{1,2})\)/);
  const styleMatch = systemText.match(/النمط:\s*([a-z]+\/[a-z]+)/i);
  const subject = subjectMatch?.[1]?.trim() || 'المنهج اليمني';
  const lesson = fallbackLesson || lessonMatch?.[1]?.trim() || 'الدرس التفاعلي';
  const gradeLabel = gradeMatch?.[1]?.trim() || '';
  const gradeNumber = gradeMatch?.[2] ? Number(gradeMatch[2]) : null;
  const styleMode = styleMatch?.[1]?.trim() || 'visual/intermediate';

  // Use the last <curriculum_context> block so system-prompt safety wording mentioning "<curriculum_context>" is ignored.
  const openTag = '<curriculum_context>\n';
  const openWin = '<curriculum_context>\r\n';
  const startIdx = Math.max(systemText.lastIndexOf(openTag), systemText.lastIndexOf(openWin));
  const endIdx = systemText.lastIndexOf('</curriculum_context>');
  const rawCtx =
    startIdx !== -1 && endIdx > startIdx
      ? systemText.slice(startIdx + openTag.length, endIdx)
      : '';

  const lines: string[] = [];
  const questions: Array<{ stem: string; answer: string }> = [];

  for (const rawLine of rawCtx.split(/\r?\n/)) {
    const line = rawLine.replace(/^\[[^\]]+\]\s*/, '').trim();
    if (!line) continue;
    if (rawLine.includes('[question#') && line.includes('الإجابة:')) {
      const [stem, ans] = line.split('الإجابة:');
      if (stem?.trim() && ans?.trim()) {
        questions.push({ stem: stem.trim(), answer: ans.trim() });
      }
      continue;
    }
    const sentences = line
      .split(/(?<=[.؟!])\s+/)
      .map((s) => s.replace(/^#+\s*/, '').trim())
      .filter((s) => s.length >= 18);
    lines.push(...sentences);
  }

  if (lines.length === 0 && userText.trim()) {
    lines.push(`يركز درس "${lesson}" على استيعاب المفاهيم الأساسية وتطبيقها بدقة.`);
  }

  return {
    subject,
    lesson,
    gradeLabel,
    gradeNumber,
    styleMode,
    lines: lines.slice(0, 6),
    questions: questions.slice(0, 4),
  };
}

function buildDemoChatText(params: {
  messages: AdapterMessage[];
  persona?: TutorPersona;
  lessonName?: string;
}): string {
  const ctx = parseCurriculumContext(params.messages, params.lessonName);
  const userQ =
    params.messages
      .slice()
      .reverse()
      .find((m) => m.role === 'user')?.content || '';

  const snippet1 = ctx.lines[0] || `تتضمن فقرات ${ctx.lesson} التعريف الأساسي والقاعدة التطبيقية.`;
  const snippet2 = ctx.lines[1] || (ctx.questions[0] ? `${ctx.questions[0].stem} ← ${ctx.questions[0].answer}` : '');
  const persona = params.persona || 'socratic';
  const badge = ctx.gradeLabel ? ` • ${ctx.gradeLabel}` : '';
  const isEarlyPrimary = typeof ctx.gradeNumber === 'number' && ctx.gradeNumber <= 3;
  const visualStyle = ctx.styleMode.startsWith('visual');

  if (persona === 'explainer') {
    const header = isEarlyPrimary
      ? `### 🌟 لنفهم معاً درس ${ctx.lesson}${badge} [وضع التجربة]`
      : `### 📘 شرح ميسر لدرس ${ctx.lesson} (${ctx.subject}${badge}) [وضع التجربة]`;
    const formatNote = visualStyle
      ? `\n| العنصر | الخلاصة من الكتاب |\n| :--- | :--- |\n| الفكرة الرئيسية | ${snippet1.slice(0, 110)} |\n`
      : `- **المقتطف المنهجي الأول:** ${snippet1}`;
    return [
      header,
      `بناءً على نصوص الكتاب المقررة حول **"${userQ.slice(0, 90)}"**:`,
      formatNote,
      snippet2 ? `- **تطبيق عملي من الدرس:** ${snippet2}` : '',
      isEarlyPrimary ? `\nهل نحل لعبة صغيرة على هذه الفكرة معاً؟` : `\nهل ترغب في حل مثال إضافي أم الانتقال إلى اختبار قصير؟`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (persona === 'quizmaster') {
    const q = ctx.questions[0];
    return [
      `### 🎯 سؤال تقويمي سريع — ${ctx.lesson} [وضع التجربة]`,
      q ? `**السؤال:** ${q.stem}` : `**السؤال:** ما الفكرة المحورية المستخلصة من النص التالي:\n> ${snippet1}`,
      q ? `💡 *تلميح للمراجعة:* الإجابة المرتبطة بنص الدرس هي: **${q.answer}** — جرّب صياغة السبب بكلماتك!` : `اكتب إجابتك باختصار وسأقيمها لك خطوة بخطوة.`,
    ].join('\n\n');
  }

  if (persona === 'simplified') {
    return [
      `### ✨ تلخيص مبسط — ${ctx.lesson} [وضع التجربة]`,
      `1. **الفكرة الأساسية:** ${snippet1.slice(0, 220)}`,
      snippet2 ? `2. **الخلاصة العملية:** ${snippet2.slice(0, 220)}` : `2. **نصيحة سريعة:** اربط التعريف بأمثلة الحياة اليومية.`,
    ].join('\n');
  }

  if (persona === 'coach') {
    return [
      `### 🧭 خطة مذاكرة مركزة — ${ctx.lesson} [وضع التجربة]`,
      `1. راجع التعريف المحوري من كتاب الدرس: *${snippet1.slice(0, 160)}*`,
      snippet2 ? `2. تدرّب على هذا التطبيق: *${snippet2.slice(0, 160)}*` : `2. حل تمرينين من نهاية الدرس.`,
      `3. قيّم نفسك في مسار الإتقان لرفع نسبة التمكن.`,
    ].join('\n');
  }

  // Default: socratic
  return [
    `### 🏛️ التوجيه السقراطي — ${ctx.lesson} [وضع التجربة]`,
    `انطلاقاً من كتاب المادة (${ctx.subject}):`,
    `> ${snippet1.slice(0, 260)}`,
    `**سؤال للتفكير:** في ضوء هذا النص، كيف يمكنك تطبيق القاعدة على سؤالك *"${userQ.slice(0, 80)}"*؟ وما الشرط اللازم لصحة النتيجة؟`,
  ].join('\n\n');
}

export function buildDemoResponse(params: {
  task: LlmTaskKind;
  messages: AdapterMessage[];
  persona?: TutorPersona;
  lessonName?: string;
}): { text: string; tokensIn: number; tokensOut: number } {
  const ctx = parseCurriculumContext(params.messages, params.lessonName);
  const sysAll = params.messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n');
  const isTraditional = /بدون منصة|تقليدي|يُمنع ذكر أي أدوات رقمية/.test(sysAll);

  let text = '';
  if (params.task === 'lesson_plan') {
    const firstConcept = (ctx.lines[0] || ctx.lesson).slice(0, 110);
    text = JSON.stringify({
      objectives: [
        `أن يوضح الطالب المفاهيم الأساسية الواردة في درس "${ctx.lesson}".`,
        `أن يطبّق الطالب القاعدة في حل المسائل: ${firstConcept}`,
      ],
      strategies: ['الحوار والمناقشة', 'التعلّم التعاوني', 'طرح الأسئلة السقراطية'],
      aids: isTraditional ? ['الكتاب المدرسي', 'السبورة', 'أقلام ملونة'] : ['الكتاب المدرسي', 'المعلم الذكي DeepTutor', 'بطاقات المراجعة'],
      intro: `تمهيد ومناقشة سريعة لربط موضوع "${ctx.lesson}" بالدرس السابق (5 دقائق).`,
      activities: `مناقشة فقرة الكتاب: "${firstConcept}" وحل تمرينين جماعياً على السبورة (25 دقيقة).`,
      summary: `تثبيت القواعد الأساسية لدرس "${ctx.lesson}" بمشاركة الطلاب (10 دقائق).`,
      evaluation: ctx.questions[0]?.stem || `اسأل الطلاب عن مثال تطبيقي على "${ctx.lesson}".`,
      homework: `حل أسئلة التقويم في الكتاب المدرسي لدرس "${ctx.lesson}".`,
    });
  } else if (params.task === 'exam') {
    const q1 = ctx.questions[0];
    const line1 = (ctx.lines[0] || `المفهوم الأساسي في ${ctx.lesson}`).slice(0, 95);
    const items = [
      {
        question_text: q1 ? `حول درس "${ctx.lesson}": ${q1.stem}` : `أي العبارات الآتية أدق حول "${ctx.lesson}"؟`,
        question_type: 'mcq',
        options: q1
          ? [q1.answer, 'عبارة مخالفة للقاعدة المقررة', 'معطى غير كافٍ للحل', 'استنتاج غير مرتبط بالدرس']
          : [line1, 'تعريف غير مرتبط بالدرس', 'فرضية مخالفة للمنهج', 'نتيجة غير دقيقة'],
        correct_answer: q1 ? q1.answer : line1,
        explanation: `مستخلص مباشرة من محتوى درس "${ctx.lesson}".`,
        difficulty: 'medium',
      },
      {
        question_text: `ما المهارة الأساسية المطلوبة عند دراسة "${ctx.lesson}"؟`,
        question_type: 'mcq',
        options: [
          'تحليل المعطيات وتطبيق القاعدة العلمية بدقة',
          'الاعتماد على التخمين العشوائي',
          'تجاهل شروط القاعدة',
          'حفظ الأرقام دون فهم العلاقات',
        ],
        correct_answer: 'تحليل المعطيات وتطبيق القاعدة العلمية بدقة',
        explanation: 'يتطلب الدرس الفهم والتحليل قبل التطبيق.',
        difficulty: 'easy',
      },
    ];
    text = JSON.stringify({ questions: items });
  } else if (params.task === 'classroom') {
    const concept = (ctx.lines[0] || `المفهوم الأساسي لدرس ${ctx.lesson}`).slice(0, 160);
    text = JSON.stringify({
      title: `فصل تفاعلي: ${ctx.lesson}`,
      scenes: [
        {
          id: 'sc-1',
          type: 'slide',
          title: `مقدمة: ${ctx.lesson}`,
          content: {
            blocks: [
              { type: 'text', text: concept },
              { type: 'text', text: ctx.lines[1]?.slice(0, 160) || `نستعرض معاً أمثلة الكتاب المدرسي وتطبيقاتها.` },
            ],
          },
        },
        {
          id: 'sc-2',
          type: 'quiz',
          title: `تحقق من فهمك`,
          content: {
            blocks: [
              {
                type: 'text',
                text: ctx.questions[0]
                  ? `${ctx.questions[0].stem} (الإجابة النموذجية: ${ctx.questions[0].answer})`
                  : `اذكر مثالاً صحيحاً وآخر غير صحيح من درس ${ctx.lesson}.`,
              },
            ],
          },
        },
      ],
    });
  } else if (params.task === 'class_mgmt') {
    text = [
      `### 📊 توصيات الإدارة الصفية (وضع التجربة)`,
      `- **نقطة القوة:** تفاعل جيد مع أنشطة ${ctx.lesson}.`,
      `- **أولوية الدعم:** مراجعة المقتطف التالي مع المجموعة المحتاجة للدعم: "${(ctx.lines[0] || ctx.lesson).slice(0, 120)}"`,
    ].join('\n');
  } else if (params.task === 'cove_verify') {
    text = JSON.stringify({ grounded: true });
  } else {
    text = buildDemoChatText(params);
  }

  const inputLen = params.messages.reduce((s, m) => s + (m.content?.length || 0), 0);
  return {
    text,
    tokensIn: Math.max(10, Math.ceil(inputLen / 4)),
    tokensOut: Math.max(10, Math.ceil(text.length / 4)),
  };
}
