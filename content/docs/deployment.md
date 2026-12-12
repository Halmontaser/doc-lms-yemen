---
title: النشر والتشغيل
navTitle: النشر والتشغيل
description: Vercel وCloudflare Pages وR2 وSupabase — كيف تُنشر المنصة ومتغيرات كل بيئة.
section: ops
order: 10
---

المنصة تعمل على ثلاث بنى سحابية، لكل منها دور واضح. هذا الدليل يشرح ماذا يُنشر وأين، وكيف تتحقق من نجاح النشر.

## خريطة النشر

| الطبقة | المزوّد | العنوان | المحتوى |
| --- | --- | --- | --- |
| التطبيق | Vercel | `lms-yemen.com` | واجهة React + دوال `api/` |
| المشغّل | Cloudflare Pages | `courseviewer.lms-yemen.com` | مشغّل المقررات والصفوف |
| الملفات | Cloudflare R2 | `pub-*.r2.dev` | صور، صوت، حزم، صفحات |
| البيانات | Supabase | `okpruwomwojoshrbdewg` | Postgres وAuth وRealtime |

## النشر على Vercel

```bash
npm run build:vercel
```

يُنفّذ الأمر خطوتين: `build:api` (تجميع `api/index.ts` إلى `api/server.mjs` عبر esbuild)، ثم `vite build` للواجهة.

| الإعداد | القيمة |
| --- | --- |
| أمر البناء | `npm run build:vercel` |
| مجلد المخرجات | `dist` |
| إطار العمل | Vite |
| Node | 22.x |

:::note الدوال في Vercel
كل مسار في `api/` يجب أن يظل متوافقًا مع بيئة serverless: بلا حالة، وبلا اتصالات دائمة، مع إغلاق الاتصالات قاعدة البيانات بعد كل طلب.
:::

## النشر على Cloudflare Pages

المشغّل مشروع Pages مستقل. لرفع نسخة جديدة:

```bash
npx wrangler pages deploy <dist-dir> --project-name=courseviewer-cf-pages --branch=main
```

لإنشاء مشروع جديد (مثل هذا الموقع التوثيقي):

```bash
npx wrangler pages project create lms-yemen-docs --production-branch=main
npx wrangler pages deploy dist --project-name=lms-yemen-docs
```

:::tip التحقق من الحساب
`npx wrangler whoami` يعرض الحساب والصلاحيات. إن ظهر «Not authenticated» شغّل `npx wrangler login` أو مرّر `CLOUDFLARE_API_TOKEN`.
:::

## المتغيرات حسب البيئة

| المتغير | التطوير | الإنتاج (Vercel) |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | مطلوب | مطلوب |
| `VITE_SUPABASE_ANON_KEY` | مطلوب | مطلوب |
| `SUPABASE_SERVICE_ROLE_KEY` | اختياري | **مطلوب** (خادم فقط) |
| `R2_ACCOUNT_ID` | اختياري | مطلوب |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | اختياري | مطلوب |
| `VITE_R2_PUBLIC_URL` | موصى به | مطلوب |
| `VITE_CLOUDFLARE_PAGES_URL` | موصى به | مطلوب |
| `ENGYUP_URL` / `ENGYUP_API_KEY` | اختياري | مطلوب |
| `GEMINI_API_KEY` | اختياري | مطلوب للتوليد |

:::danger مفاتيح الخادم
المتغيرات التي لا تبدأ بـ`VITE_` تبقى على الخادم. لا تضع `SERVICE_ROLE` أو مفاتيح R2 الخاصة في أي متغير يبدأ بـ`VITE_`.
:::

## قاعدة البيانات

```bash
npx tsx run_migrations.js
```

الهجرات مرتبة زمنيًا في `supabase/migrations/`. عند إضافة هجرة:

1. سمّها `YYYYMMDDHHMMSS_name.sql`.
2. أضفها إلى قائمة `run_migrations.js`.
3. طبّقها محليًا وتحقق من نجاحها.
4. ارفعها مع الكود في نفس الدفعة.

:::warn مضيف قاعدة البيانات
`db.<project>.supabase.co` قد لا يُحلّ من الشبكات المقيّدة أو CI. استخدم REST للاستعلامات، وطبّق DDL من جهازك أو من محرر SQL.
:::

## أعطال البناء الشائعة

| العرض | السبب | الحل |
| --- | --- | --- |
| `esbuild-* Access is denied` على Windows | قفل ملفات مؤقتة | اضبط `TEMP` و`TMP` إلى مجلد على نفس القرص |
| فشل `build:api` | استيراد حزمة Node داخل كود الواجهة | انقل الاستيراد إلى الخادم |
| صفحة بيضاء بعد النشر | مسار أساس مختلف | تحقق من `base` في `vite.config.ts` |
| خطأ RLS عند التشغيل | مفتاح anon في مكان service role | راجع أي مفتاح يُستخدم في كل مسار |

## قائمة تحقق قبل النشر

- [ ] `npm run test:features` ناجح.
- [ ] `npm run test:tracking` ناجح.
- [ ] `npm run build:api` بلا أخطاء.
- [ ] `npx tsc --noEmit` بلا أخطاء جديدة.
- [ ] المتغيرات الجديدة مضافة في Vercel.
- [ ] الهجرات الجديدة مطبّقة.
- [ ] تم فتح المنصة والتأكد من تسجيل الدخول ودرس واحد.
