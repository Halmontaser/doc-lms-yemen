# Payments — بيع أرصدة ونقاط الذكاء الاصطناعي في اليمن

## نظرة عامة
تمكّن هذه الوحدة بيع **أرصدة AI** و**نقاط المذاكرة (الجواهر)** لأي مستخدم عبر:
1. **كاش بلس (Cash Plus)** — المحفظة الأكثر انتشاراً في اليمن (تُنفَّذ عبر مجمّع **YouCan Pay** أو مباشرة).
2. **Hasad Pay** — بوابة دفع محلية يمنية.
3. **الدفع اليدوي/غير المتصل** — تحويل كاش بلس / حوالة بنكية ثم تأكيد يدوي من الإدارة (دائماً متاح كخيار احتياطي لأن انتشار البطاقات منخفض).

عند نجاح الدفع، تُمنح الأرصدة/النقاط للمشتري عبر **سجل حساب الخدمات** (`ai_service_credit_ledger`) المشفَّر وذو البصمة (SHA-256).

## الجداول
- `credit_packages` — باقات البيع (نوع: رصيد/نقطة، الكمية، السعر، العملة، مفعّل).
- `payment_providers` — مزوّدو الدفع (الكود، مفعّل، تجريبي/فعلي، `config.secret_cipher` سر مشفَّر AES-256-GCM).
- `payment_orders` — طلبات الشراء (مستخدم، باقة، الحالة pending/paid/failed/cancelled، مرجع المزوّد).

## الإعداد (خطوات التشغيل)
1. طبّق الهجرة: `npx tsx run_migrations.js --only=20261225000000_payments.sql`.
2. أنشئ حساب خدمات (المشغّل) واشحن رصيده: `POST /api/ai/service-accounts` ثم `POST /api/ai/service-accounts/:id/buy` و `/buy-points`.
3. أضف باقات البيع: `POST /api/payments/packages` (مشرف أعلى).
4. فعّل المزوّد وأدخل السر: `PUT /api/payments/providers` (مشرف أعلى) — يُخزَّن السر مشفَّراً ولا يُعاد أبداً.

## الواجهة البرمجية (API)
| الطريقة | المسار | الوصول | الوصف |
|---|---|---|---|
| GET | `/api/payments/packages` | عام | قائمة الباقات النشطة |
| POST | `/api/payments/packages` | مشرف أعلى | إنشاء/تعديل باقة |
| POST | `/api/payments/orders` | مستخدم مسجّل | إنشاء طلب شراء |
| POST | `/api/payments/webhook/:provider` | عام (موقّع HMAC) | استقبال تأكيد الدفع من Cash Plus / Hasad |
| POST | `/api/payments/orders/:id/confirm` | مشرف أعلى | تأكيد يدوي للدفع غير المتصل |
| GET | `/api/payments/providers` | مشرف أعلى | حالة المزوّدين (بدون السر) |
| PUT | `/api/payments/providers` | مشرف أعلى | حفظ إعدادات/سر المزوّد |

### توقيع الـ Webhook
`X-Payment-Signature = HMAC-SHA256(providerSecret, orderId + ':' + status)` (hex). يُرفض الطلب إذا كان التوقيع خاطئاً.

## تدفّق الشراء
1. المستخدم يختار باقة → `POST /api/payments/orders`.
2. يُعرض له رابط/تعليمات الدفع (كاش بلس / بوابة / يدوي).
3. عند نجاح الدفع: webhook أو تأكيد يدوي → `grantPaidOrder` يمنح الرصيد/النقاط عبر `sellCredits`/`sellPoints` ويسجّل في السجل المشفَّر، ويحوّل الطلب إلى `paid`.

## الأمان
- أسرار المزوّد مشفَّرة (AES-256-GCM)، لا تُعاد أبداً.
- الـ webhook موقَّع HMAC.
- منح الرصيد يمرّ عبر سجل حساب الخدمات ذي البصمة (غير قابل للعبث).
- الإعدادات والإدارة مقفلة بدور المشرف الأعلى فقط.

## بذرة باقات افتراضية (اختياري)
```sql
insert into public.credit_packages (kind, name, amount, price_usd_micros, currency, is_active, sort_order) values
  ('credit','100 رصيد AI',100,500000,'YER',true,1),
  ('credit','500 رصيد AI',500,2000000,'YER',true,2),
  ('credit','1000 رصيد AI',1000,3500000,'YER',true,3),
  ('point','100 نقطة',100,300000,'YER',true,4);
```