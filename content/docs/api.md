---
title: واجهات API
navTitle: واجهات API
description: مجموعات المسارات، المصادقة، حواجز الميزات، وأمثلة استدعاء.
section: ops
order: 20
---

تعمل الواجهة البرمجية من نفس التعليمات البرمجية على بيئتين: `server.ts` محليًا، و`api/index.ts` على Vercel. لذلك أي مسار جديد يجب أن يُسجَّل في الملفين معًا.

## المصادقة

| النوع | الاستخدام | الرأس |
| --- | --- | --- |
| مستخدم | كل مسارات الطالب والمعلم | `Authorization: Bearer <jwt>` |
| خدمة | مهام إدارية داخلية | مفتاح الخدمة على الخادم فقط |
| شريك | تكامل Engyup | `X-API-Key` |

:::danger لا تثق أبدًا بالواجهة
كل مسار يتحقق من الهوية والصلاحية على الخادم. إخفاء زر في الواجهة ليس حماية.
:::

## مجموعات المسارات

| المجموعة | الغرض |
| --- | --- |
| `/api/courses` `/api/modules` `/api/lessons` `/api/course-v2` | بنية المقررات والدروس |
| `/api/enroll` `/api/my-courses` `/api/my-enrollments` | الالتحاق والمقررات |
| `/api/tracking` `/api/xapi` | تتبع الجلسات وبيانات xAPI |
| `/api/parent` `/api/link-parent` `/api/link-student` | ربط ومتابعة أولياء الأمور |
| `/api/social` `/api/contacts` `/api/meet` | الملتقى والمحادثات وغرف المذاكرة |
| `/api/quiz` `/api/exams` | الاختبارات والتصحيح |
| `/api/deeptutor` | جسر المعلم الذكي |
| `/api/engyup` | رمز تضمين دروس الإنجليزية |
| `/api/r2` `/api/sync` | التخزين والمزامنة |
| `/api/schools` `/api/admin` `/api/subscriptions` | إدارة المدرسة والاشتراكات |
| `/api/search` `/api/events` `/api/notifications` | البحث والأحداث والتنبيهات |

## حواجز الميزات

```ts
import { featureGate } from './_lib/feature_controller_router';

app.use('/api/social', featureGate.require('social-hub'), socialRouter);
app.use('/api/deeptutor', featureGate.require('deeptutor'), deeptutorRouter);
app.use('/api/tracking', featureGate.require('student-tracking'), trackingRouter);
```

عند إيقاف ميزة، ترجع المسارات `403` مع رمز واضح، لا صفحة خطأ عامة.

## مثال: بدء جلسة دراسة

```bash
curl -X POST "$BASE/api/tracking/session" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "client_session_id": "a1b2c3d4-...",
    "lesson_id": "...",
    "connectivity_mode": "online",
    "asset_source": "online_r2"
  }'
```

الرد:

```json
{ "ok": true, "session_id": "...", "started_at": "2026-12-10T12:00:00Z" }
```

## مثال: بيان xAPI

```bash
curl -X POST "$BASE/api/xapi/statements" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "client_statement_id": "s-001",
    "verb": "completed",
    "object_id": "lesson-123",
    "result": { "duration": "PT12M30S", "success": true }
  }'
```

## قواعد إلزامية

1. **Idempotency** — كل كتابة تحمل معرّف عميل فريد. الإرسال المتكرر لا يضاعف البيانات.
2. **p_user_id** — دوال `xapi_*` تتطلب تمرير المستخدم صراحة.
3. **حدود المعدل** — المسارات العامة (بحث، تسجيل) محدودة لمنع الإساءة.
4. **أخطاء موحّدة** — `{ ok: false, error: 'code', message: '...' }`.
5. **لا أسرار في الردود** — لا تُرجع مفاتيح أو مسارات ملفات داخلية.

## التحقق

```bash
npm run test:tracking
```

يشمل اختبار توافق حزمة Vercel (`vercel-bundle-smoke`) الذي يفشل إذا أضفت مسارًا في `server.ts` دون `api/index.ts`.
