# التوثيق والدليل التفاعلي — المدرسة الرقمية الذكية

موقع توثيق ثابت (Static) مبني بلا أي اعتماديات خارجية، ومنشور على **Cloudflare Pages**.

| | |
| --- | --- |
| **الرابط المباشر** | https://lms-yemen-docs.pages.dev |
| **لوحة Cloudflare** | https://dash.cloudflare.com/656055b2b0eea86b43dd2fd4853c100f/pages/view/lms-yemen-docs |
| **مشروع Pages** | `lms-yemen-docs` (Production branch: `main`) |
| **اللغة** | العربية، RTL بالكامل |
| **الصفحات** | 25 صفحة (13 توثيق + 5 مختبر تفاعلي + 6 شروحات + الرئيسية) |
| **التفاعل** | 4 مختبرات عملية، جولتان مصوّرتان، 5 اختبارات فهم، وتتبّع تقدم محلي |
| **الأداء** | صور WebP متعددة المقاسات + srcset، أوزان 41–119KB لكل صفحة، وPWA يعمل دون اتصال |

## البنية

```text
docs-site/
  content/            صفحات Markdown مع ترويسة (title, description, section, order)
    index.md          الرئيسية (layout: home — تُبنى من قالب في build.mjs)
    docs/*.md         التوثيق الفني
    lab/*.md          المختبرات التفاعلية (عناصر data-lab)
    tutorials/*.md    الشروحات المصوّرة + جولات + اختبارات
  lib/markdown.mjs    محرّر Markdown مصغّر (عناوين، جداول، تنبيهات، أكواد، صور)
  build.mjs           المولّد: قوالب + قائمة جانبية + TOC + بحث + sitemap
  assets/css/         site.css + interactive.css
  assets/js/          site.js (بحث/مظهر/قراءة) + interactive.js (جولات/اختبارات/تقدم) + lab.js (4 مختبرات)
  assets/img/         صور WebP بثلاثة مقاسات + أيقونات PWA + غلاف OG + manifest.json
  tools/              optimize_images.py (توليد الصور) + audit.cjs (قياس الأداء والوصول)
  dist/               مخرجات البناء (تُرفع إلى Cloudflare Pages)
  verify.mjs          فحص الروابط والوسوم الوصفية
```

## البناء والتحقق

```bash
cd marketing/docs-site
python tools/optimize_images.py   # مرة واحدة، أو بعد تغيير الصور
node build.mjs                    # يبني dist/ (25 صفحة + PWA + sitemap)
node verify.mjs                   # يتحقق من 1062 رابطًا داخليًا والوسوم الوصفية
node tools/audit.cjs              # قياس الوزن والوصول (يتطلب خادمًا محليًا)
```

## النشر (Cloudflare Worker + Assets)

```bash
npm install     # wrangler + cf (مرة واحدة)
npm run deploy  # يبني dist/ تلقائيًا ثم ينشر
```

`predeploy` يشغّل `node build.mjs` قبل `wrangler deploy`، لذلك لا يظهر خطأ
`assets.directory does not exist` حتى لو لم يكن `dist/` موجودًا.

**إعداد Workers Builds (لوحة Cloudflare):**

| الحقل | القيمة |
| --- | --- |
| Build command | `node build.mjs` |
| Deploy command | `npx wrangler deploy` (أو `npm run deploy`) |

> ⚠️ إن كان Deploy command هو `npx wrangler deploy` فقط، فيجب أن ينفّذ Build command أولًا؛
> وإلا فسيفشل النشر لأن `dist/` غير موجود. استخدم `npm run deploy` لتجنب ذلك كليًا.

### بديل: Cloudflare Pages

```bash
npx wrangler pages deploy dist --project-name=lms-yemen-docs --branch=main
```

## إضافة صفحة

1. أنشئ ملفًا في `content/docs/` أو `content/tutorials/`.
2. أضف الترويسة:

```markdown
---
title: عنوان الصفحة
navTitle: عنوان قصير للقائمة
description: وصف يظهر تحت العنوان وفي نتائج البحث
section: platform
order: 50
---
```

3. شغّل `node build.mjs` — تُضاف الصفحة تلقائيًا إلى القائمة والتنقل والبحث وsitemap.

الأقسام المتاحة: `start`, `platform`, `integrations`, `ops`, `tutorials`.

## الطبقة التفاعلية

| المكوّن | الملف | الأثر |
| --- | --- | --- |
| المختبرات الأربعة | `assets/js/lab.js` | مدير ميزات حيّ، حاسبة نقاط، محاكي xAPI، درس ثلاثي المراحل |
| الجولات المصوّرة | `assets/js/interactive.js` | نقاط مرقّمة فوق لقطات حقيقية مع شرح لكل جزء |
| اختبارات الفهم | `interactive.js` + `<div data-quiz>` | 3 أسئلة لكل شرح، تصحيح فوري وشرح، ونتيجة قابلة للإعادة |
| تتبّع التقدم | `interactive.js` | قائمة خطوات تلقائية من عناوين الصفحة، شريط تقدم، وحفظ محلي |

### كيف تُضاف جولة أو اختبار؟

```html
<!-- جولة: نقاط بنسبة مئوية من الصورة -->
<div class="tour" data-tour data-image="/assets/img/01-home.png">
  <div class="tour__step" data-x="24" data-y="4" data-title="شريط الحالة" data-text="..."></div>
</div>

<!-- اختبار: JSON في وسم script -->
<div data-quiz>
<script type="application/json" class="quiz-data">{"title":"...","questions":[{"q":"...","options":["أ","ب"],"answer":1,"explain":"..."}]}</script>
</div>
```

:::warn صياغة JSON
يجب أن يكون JSON في سطر واحد دون أسطر فارغة، وإلا انكسر تدفّق HTML الخام في المحرّر.
:::

### مفاتيح التخزين المحلي

| المفتاح | المحتوى |
| --- | --- |
| `lmsdocs-theme` | الوضع الليلي/النهاري |
| `lmsdocs-progress:<path>` | خطوات الشرح المكتملة |
| `lmsdocs-lab-features` | حالات الميزات في المختبر |

## الأداء والجودة

### خط أنابيب الصور

```bash
python tools/optimize_images.py   # من marketing/images إلى WebP (480/960/1440) + أيقونات + غلاف OG
```

ينتج السكربت `assets/img/manifest.json`، ويستخدمه `build.mjs` لتوليد `srcset` و`sizes` وأبعاد ثابتة لكل صورة. **أعد تشغيله عند تغيير أي لقطة شاشة** ثم أعد البناء.

| الصورة | PNG الأصلي | WebP 960 |
| --- | --- | --- |
| `01-home` | 318 KB | 37 KB |
| `02-courses-catalog` | 885 KB | 87 KB |
| `12-teacher-dashboard` | 226 KB | 36 KB |
| `23-act-videos` | 1042 KB | 38 KB |

### القياس

```bash
python -m http.server 4400 --directory dist &
node tools/audit.cjs http://127.0.0.1:4400
```

يعطي الأداة: الوزن عند التحميل البارد، الصور بلا `alt`، قفزات العناوين، العناصر بلا اسم، نسب التباين الفعلية (مع تركيب الشفافية)، وجود JSON-LD، وسلوك الهاتف عند 390px.

**آخر نتيجة:** 41–119 KB لكل صفحة (تحميل بارد)، 0 صورة بلا alt، 0 قفزة عناوين، 0 عنصر بلا اسم، تباين AA في كل العناصر المفحوصة، و0 عنصر تحكم أصغر من 40px على الهاتف.

### العمل دون اتصال

- `manifest.webmanifest` + `sw.js` (يُولَّدان أثناء البناء بإصدار جديد).
- الصفحات: شبكة أولًا مع رجوع للنسخة المحفوظة، والملفات الثابتة: كاش أولًا.
- صفحة `/offline/` تظهر عند فتح رابط غير محفوظ دون اتصال.
- لتحديث النسخة: أي بناء جديد يغيّر اسم الكاش فتُحذف النسخ القديمة تلقائيًا.

### SEO والوصول

- JSON-LD لكل صفحة (`WebSite` + `BreadcrumbList` + `TechArticle`).
- غلاف مشاركة 1200×630 (`/assets/img/og-cover.jpg`).
- `sitemap.xml` مع `lastmod`، و`_headers` لرؤوس الأمان والتخزين.
- تباين AA، تركيز مرئي، إدارة تركيز في نافذة البحث، وتسميات ARIA للأزرار.

## ميزات الموقع

- **بحث عربي كامل** (Ctrl + K) مع تطبيع الهمزات والتشكيل — 160 مدخلًا.
- **وضع ليلي/نهاري** محفوظ محليًا.
- **فهرس محتويات** لكل صفحة مع تتبّع التمرير.
- **تنقل بين الصفحات** (السابق/التالي) وقائمة جانبية مجمّعة.
- **متجاوب** مع قائمة منسدلة على الهاتف ولوحة مفاتيح بحث.
- **جاهز للطباعة** — تُخفى الواجهة ويظهر المحتوى فقط.
- **تفاعلي بلا خادم** — كل التجارب تعمل في المتصفح وتحفظ حالتها محليًا.
- **يعمل دون اتصال** — PWA مع كاش للصفحات والملفات وصفحة بديلة.
- **صور خفيفة** — WebP بثلاثة مقاسات تُختار تلقائيًا حسب الشاشة.
- **سريع**: بلا خطوط خارجية، بلا أطر عمل، صفحة واحدة لكل قسم.

## ملاحظات

- روابط الصور تشير إلى `/assets/img/` وتُنسخ من `marketing/images` أثناء البناء.
- `_headers` في `dist` تضبط رؤوس الأمان والتخزين المؤقت على Cloudflare.
- لا تستخدم روابط `file://` داخل المحتوى — استخدم مسارات مطلقة `/docs/...`.
