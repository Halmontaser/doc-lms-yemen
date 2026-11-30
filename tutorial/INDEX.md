# 📚 المنصة التعليمية اليمنية (`lms-yem.com`): المستودع الشامل للأدلة، الشروحات، وإنتاج الفيديو
# LMS Yemen: Complete Master Tutorial & Strategic Engineering Repository

> **دليل استراتيجي وشامل موجه حصرياً لمنصة `lms-yem.com`:**  
> للطلاب وأولياء الأمور المبتدئين تقنياً • للمعلمين الباحثين عن التمكين المهني والمالي • لمهندسي البرمجيات ومجتمع المصدر المفتوح.

---

## 🧭 خريطة محتويات مجلد الشروحات (`/tutorial`)

```
tutorial/
├── INDEX.md                                      # 📍 الفهرس العام وخريطة التنقل الشاملة (هذا الملف)
├── 00_PLATFORM_PLAN_AND_ARCHITECTURE.md          # 🏗️ خطة المنصة، منطق "الحل الفائق"، ومعمارية الأنظمة
├── 01_BEGINNER_MASTER_GUIDE_EVERY_TOOL.md        # 📖 الدليل المبسط للأدوات الـ 10 الأساسية لغير التقنيين
├── 02_ADVANCED_RATIONALE_VALIDATION_COMMUNITY.md # 🔬 التحليل المتقدم: 7 مناظرات جريئة ودعوة المجتمع
├── 03_MCP_BROWSER_MOTIONS_HYPERFRAME_PIPELINE.md # 🎥 خط أنابيب الفيديو: MCP، Remotion، وHyperframe
├── 04_MODULAR_SCRIPTS_LONG_AND_VIRAL_REELS.md   # 🎬 سيناريوهات الـ 9 حلقات الكاملة + 18 ريلز فيروسي
└── 05_AUTOMATION_TOOLKIT/                        # ⚙️ حقيبة الأتمتة الصوتية والموشن جرافيكس
    ├── generate_tutorial_tts.py                  # محرك توليد الصوت الآلي المشكول (TTS) + التبديل الساخن
    ├── render_tutorial_videos.py                 # محرك الرندرة والتحقق النهائي لملفات MP4 (Pillow RTL + FFmpeg)
    ├── capture_hyperframe_walkthrough.js         # سكريبت Playwright/MCP لتسجيل الشاشات بحركات سلسة
    ├── remotion_overlay_template.tsx             # قالب الموشن جرافيكس الأساسي في Remotion
    ├── ReelSafeFrame.tsx                         # إطار الأمان المشترك (1080x1400) ومنحنى التسارع
    ├── LmsYemOverviewReel.tsx                    # مكوّن Remotion السينمائي لحلقة النظرة العامة (EP00)
    ├── LmsYemDeepTutorReel.tsx                   # مكوّن Remotion التفاعلي لـ DeepTutor والـ Confetti (EP05)
    ├── LmsYemTeacherReel.tsx                     # مكوّن Remotion للوحة المعلم وورقة A4 والمحفظة (EP06)
    ├── LmsYemClassroomReel.tsx                   # مكوّن Remotion لمشغل الجلسات Light Mode (EP08)
    └── README.md                                 # دليل تشغيل حقيبة الأتمتة
```

---

## 🎬 خريطة السلسلة المرئية الشاملة (9 حلقات + 18 ريلز فيروسي + ريلز اختبار Google Play EP09)

| الحلقة | العنوان | المحور الرئيسي |
|---|---|---|
| **EP00** | الرؤية والحل الهندسي الفائق | كيف تحل `lms-yem.com` أزمات الطالب والمعلم اليمني |
| **EP01** | البداية السريعة والأوفلاين | التثبيت الفوري (PWA)، الدخول بـ PIN، وتنزيل الوحدات بدون نت |
| **EP02** | دورة إتقان الدرس (3 مراحل) | تعلّم ← تدرّب (بطاقات وألعاب) ← طبّق (وزاري) |
| **EP03** | معمل العلوم الافتراضي PhET | تجارب الفيزياء والكيمياء في الجيب بدون نت |
| **EP04** | قهر الأتمتة الوزارية | بنك الأسئلة الوزارية المؤتمتة بوضعي التدريب والامتحان |
| **EP05** | أستاذك الذكي DeepTutor والتلعيب | الحوار السقراطي، المسار التكيفي، الخرائط الذهنية، XP وConfetti |
| **EP06** | إمبراطورية المعلم (الأستاذ أحمد) | توليد امتحانات A4، إدارة الفصول، الترويج الذاتي، والحصص المدفوعة |
| **EP07** | بوابة ولي الأمر واقتصاد النقاط | كود الربط العائلي، متابعة الإنجاز، والقسائم وفترة السماح |
| **EP08** | مشغل الجلسات Classroom Player | بديل المعلم التفاعلي في الوضع الفاتح بالصوت والـ 3D الانتقائي |
| **EP09** | دعوة مختبري Google Play الرسميين | تجنيد 12–20 مختبراً عبر `lms-yem.com/download` لإكمال فترة الـ 14 يوماً قبل الإطلاق العام |

> 📁 جميع الفيديوهات الجاهزة (9 حلقات `16:9` + 19 ريلز `9:16`) تُنتَج داخل: `tutorial/05_AUTOMATION_TOOLKIT/rendered_videos/` via `render_tutorial_videos.py`.

---

## 🎯 المبادئ الجوهرية لهذه الحزمة

1. **الحصرية المطلقة لـ `lms-yem.com`**: جميع الأدلة والسيناريوهات تركز على الأدوات المدمجة في المنصة فقط.
2. **السيناريو المشكول أولاً (Script-First TTS)**: نصوص عربية مشكولة بالكامل مع وسوم الوقفات الصوتية، جاهزة للتوليد الفوري بالصوت الآلي أو التبديل الساخن بصوت معلم بشري عبر FFmpeg.
3. **التمكين الاقتصادي للمعلم**: تغطية متعمقة لكيفية تحويل خبرة المعلم إلى امتحانات جاهزة ودخل كريم عبر الحصص الافتراضية المباشرة.

---

## 🚀 ابدأ من هنا

- **للطالب أو ولي الأمر أو المعلم**: [الدليل المبسط للأدوات الـ 10](file:///E:/Books/lms_yemen/tutorial/01_BEGINNER_MASTER_GUIDE_EVERY_TOOL.md)
- **للمهندسين والباحثين التربويين**: [خطة وهندسة المنصة](file:///E:/Books/lms_yemen/tutorial/00_PLATFORM_PLAN_AND_ARCHITECTURE.md) و [التحليل المتقدم والمناظرات](file:///E:/Books/lms_yemen/tutorial/02_ADVANCED_RATIONALE_VALIDATION_COMMUNITY.md)
- **لصناع المحتوى والمسوّقين**: [أنابيب الفيديو وRemotion](file:///E:/Books/lms_yemen/tutorial/03_MCP_BROWSER_MOTIONS_HYPERFRAME_PIPELINE.md) و [السيناريوهات الكاملة والريلز](file:///E:/Books/lms_yemen/tutorial/04_MODULAR_SCRIPTS_LONG_AND_VIRAL_REELS.md)
