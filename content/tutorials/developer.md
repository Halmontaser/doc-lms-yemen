---
title: شرح المطور — من الاستنساخ إلى النشر
navTitle: شرح المطور
description: تجهيز البيئة، فهم الطبقات، إضافة ميزة، تشغيل الاختبارات، ثم النشر.
section: tutorials
order: 50
---

دليل عملي لفريق التطوير. يفترض معرفة بـ React وTypeScript وNode.

## 1. تجهيز البيئة

```bash
git clone <repo-url> lms_yemen
cd lms_yemen
npm install
cp .env.example .env
npx tsx run_migrations.js
npm run dev
```

| الأمر | الغرض |
| --- | --- |
| `npm run dev` | خادم التطوير مع Vite |
| `npm run build` | بناء الواجهة |
| `npm run build:api` | تجميع دالة Vercel |
| `npm run lint` | فحص TypeScript |

## 2. خريطة الكود

```text
src/
  features/core/        مدير الميزات (types, config, guards, router)
  features/<id>/        كل ميزة: manifest + منطقها
  components/           واجهات العرض وأنشطة الدرس
  pages/                صفحات المسارات
  services/             xapi، courseApi، gemini، r2
  lib/                  resolveUrl، الأدوات المساعدة
api/                    دوال Vercel + منطق الخادم المشترك
server.ts               خادم التطوير (يعيد استخدام نفس المسارات)
supabase/migrations/    مخطط قاعدة البيانات
tests/                  حزم الاختبار الآلي
```

## 3. إضافة ميزة (الخطوات الخمس)

1. `FeatureId` في `src/features/core/types.ts`.
2. عنصر في `FEATURES_CONFIG` + `PLATFORM_FEATURE_IDS`.
3. `src/features/<id>/manifest.ts` + تسجيل في `src/features/index.ts`.
4. هجرة تضيف الصف إلى `public.platform_features`.
5. حماية: `<FeatureGuard>` في الواجهة، و`featureGate.require()` في `server.ts` و`api/index.ts`.

## 4. إضافة نشاط للدرس

```tsx
// src/components/ActivityRenderers.tsx
export function MyActivityViewer({ data }: { data: MyActivityData }) {
  useStudentTrackingAgent(); // التتبع تلقائي عند التركيز
  return <div className="..." dir="rtl">{data.html}</div>;
}
```

ثم أضف الحالة في `renderActivityContent()` داخل `LessonActivityViewer.tsx`، وأضف النوع إلى مخطط بيانات الدرس.

:::warn كل نشاط يجب أن يمر بالتتبع
إن أضفت نشاطًا لا يستدعي وكيل التتبع، فلن يظهر في تقارير الطالب أو ولي الأمر. استخدم `StudentTrackingAgent` أو الـhook الجاهز.
:::

## 5. تشغيل الاختبارات

```bash
npm run test:features   # مدير الميزات + الاستوديو + الإدارة
npm run test:tracking   # xAPI + CourseViewer2 + حزمة Vercel
npm run test           # الاثنان معًا
npx tsc --noEmit        # الأنواع
```

`test:tracking` تتضمن `feature-manager-governance` — اختبار يفشل تلقائيًا إذا أضفت مسارًا غير محمي.

## 6. قاعدة البيانات

- اسم الهجرة: `YYYYMMDDHHMMSS_name.sql`.
- أضف الملف إلى `run_migrations.js`.
- لا تعدّل هجرة مطبّقة؛ أنشئ هجرة جديدة.
- كل جدول جديد يحتاج RLS وسياسات صريحة.

## 7. النشر

```bash
npm run build:vercel          # الواجهة + دالة Vercel
npx wrangler pages deploy dist --project-name=<name>
```

بعد النشر، افتح الموقع وتحقق من:

- تسجيل الدخول.
- فتح درس واحد على الأقل.
- ظهور الجلسة في التقدم.

## 8. قواعد لا تُخالف

1. كل مسار في `server.ts` **و**`api/index.ts`.
2. كل نص للمستخدم بالعربية وRTL.
3. لا أسرار في متغيرات `VITE_`.
4. كل كتابة IDempotent بمعرّف عميل.
5. حدّث `PROGRESS_LOG.md` و`HANDOFF.md` بعد كل تغيير.

## 9. وثّق بدل أن تشرح مرتين

هذا الموقع نفسه مبني من `markdown` داخل `marketing/docs-site/content`:

```bash
cd marketing/docs-site
node build.mjs
```

أضف صفحة جديدة بملف `.md` مع ترويسة، وأعد البناء — تظهر في القائمة والبحث والـsitemap تلقائيًا.

<div data-quiz>
<script type="application/json" class="quiz-data">{"title":"اختبر فهمك — مسار المطور","questions":[{"q":"أين تُسجَّل الميزة الجديدة؟","options":["في ملف واحد فقط","في خمسة أماكن: types وconfig وmanifest وindex وقاعدة البيانات","في package.json"],"answer":1,"explain":"أي تسجيل ناقص يفشل في اختبار feature-manager-governance."},{"q":"أي أمر يفحص الالتزام بحماية الميزات؟","options":["npm run build","npm run test:tracking","npm run lint"],"answer":1,"explain":"test:tracking تضم اختبار الحوكمة الذي يفشل عند مسار غير محمي."},{"q":"أين يجب تسجيل كل مسار API؟","options":["في server.ts فقط","في api/index.ts فقط","في server.ts و api/index.ts معًا"],"answer":2,"explain":"حماية بيئة واحدة فقط تعني ثغرة في البيئة الأخرى."}]}</script>
</div>

