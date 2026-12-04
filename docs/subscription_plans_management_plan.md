# خطة تنفيذ نظام وإدارة خطط الاشتراكات المتقدمة (Subscription Plans Management Module)

## 1. Goal Description (وصف الهدف)
بناء نظام شامل ومتكامل لإدارة خطط الاشتراكات وتوزيع الصلاحيات (Subscription Plans & Entitlement Management) في منصة `lms_yemen`، وفق أفضل الممارسات البرمجية والتجربة الملائمة للبيئة التعليمية والتقنية في اليمن.

يقوم النظام على تقسيم واضح ومدروس بين:
1. **المحتوى المجاني بالكامل (100% Free)**: الدروس النصية المنهجية، قراءة الكتب المدرسية بصيغ HTML/PDF، الفيديوهات التعليمية، البطاقات التعليمية (Flashcards)، والمحاكيات التفاعلية (PhET Simulations).
2. **الميزات المتقدمة الخاضعة لقيود وخطط اشتراك (Tiered Features)**:
   - **DeepTutor (المعلم الذكي التفاعلي)**: يستهلك تكاليف استضافة واستهلاك توكنز (Tokens) وتخزين ذاكرة. لذلك:
     - **في الخطة المجانية**: يُتاح لطالب دراسة **وحدة واحدة إلى وحدتين فقط في مادة دراسية واحدة** مجاناً بحصة السيرفر.
     - **ميزة المفتاح الخاص (BYOK - Bring Your Own Key)**: إذا قام المستخدم بإدخال مفتاح الذكاء الاصطناعي الخاص به مجاناً من Google AI Studio (Gemini API Key)، يتم رفع القيد فوراً وتفعيل المعلم الذكي لجميع المواد والوحدات دون تكلفة على المنصة!
     - **في خطط الاشتراكات المدفوعة**: حصة توكنز سيرفرية موسعة مع دعم كامل لكافة المناهج.
   - **الفصول الافتراضية التفاعلية (Virtual Classrooms - OpenMAIC)**: جلسة تجريبية استكشافية مجانية، بينما تتاح الفصول الكاملة باشتراك فصلي (Term Pass) أو سنوي.
   - **تطبيقات EngyUp التفاعلية (EngyUp English)**: الوحدة الأولى تجريبية مجانية، والمنهج التفاعلي الكامل متاح باشتراك فصلي أو سنوي.
   - **اختبار وتحدي المتأهب (Almotahib)**: اختبار تجريبي استكشافي مجاني، وبنك الامتحانات الوزارية المحاكية الكامل متاح باشتراك فصلي أو سنوي.
   - **حلول ونماذج إجابات أسئلة الكتاب (Book Answers)**: بنك الأسئلة متاح للحل، بينما كشف **الحلول النموذجية وشروحات الإجابة الكاملة خطوة بخطوة** يتطلب اشتراك فصلي أو سنوي.

---

## 2. User Review Required (قرارات وتفاصيل للمراجعة)
> [!IMPORTANT]
> **طرق الدفع والتفعيل في اليمن**:
> تم تضمين نظام **كروت وأكواد التفعيل (Vouchers / Activation Codes)** بجانب التحويل عبر المحافظ والبنوك اليمنية (الكريمي، فلوسك، جوالي، ون كاش) وبطاقات الدفع، بحيث يمكن للطالب شراء كود تفعيل من المدرسة أو المكتبة وتفعيله مباشرة داخل المنصة.

> [!TIP]
> **ميزة BYOK (Bring Your Own Key) لـ DeepTutor**:
> تمكين المستخدم من حفظ مفتاح Gemini API الخاص به في حسابه بضغطة زر وتجربة الاتصال به مباشرة، مما يحرر المنصة من قيود التكلفة ويوفر للطلاب وصولاً غير محدود للمعلم الذكي.

---

## 3. خطط الاشتراكات المقترحة (Subscription Tiers Matrix)

| الميزة / الخدمة | الخطة المجانية (Free) | ميزة BYOK (مفتاحك الخاص) | اشتراك الترم (Term Pass) | الاشتراك السنوي الذهبي (Annual Pro) |
| :--- | :--- | :--- | :--- | :--- |
| **المناهج والكتب والمحاكاة** | مجاني 100% لجميع الصفوف | مجاني 100% | مجاني 100% | مجاني 100% |
| **DeepTutor (المعلم الذكي)** | وحدة أو وحدتان في مادة واحدة فقط | **جميع المواد والوحدات (غير محدود)** | 5 وحدات لكل مادة (سيرفر) + BYOK | **غير محدود لجميع المواد والوحدات** |
| **الفصول الافتراضية (Classrooms)** | جلسة معاينة تجريبية | حسب الخطة الأساسية | **وصول غير محدود لجميع فصول الترم** | **وصول غير محدود طوال العام** |
| **تطبيقات EngyUp التفاعلية** | الوحدة الأولى من كل كتاب | حسب الخطة الأساسية | **جميع وحدات ومستويات الترم** | **المنهج الإنجليزي كاملاً للعام** |
| **المتأهب الوزاري (Almotahib)** | اختبار تجريبي 1 لكل مادة | حسب الخطة الأساسية | **بنك الامتحانات الوزارية والتصحيح للترم** | **جميع الاختبارات التنافسية والمحاكية السنوية** |
| **حلول أسئلة الكتاب (Book Answers)** | عرض الأسئلة فقط | حسب الخطة الأساسية | **كشف الحلول النموذجية والشروحات للترم** | **كافة الحلول النموذجية لجميع الفصول** |
| **الدعم والمزايا الإضافية** | الدعم المجتمعي العام | مجتمعي | دعم ذو أولوية + تقارير متابعة | تقارير تفصيلية لولي الأمر + دعم VIP |
| **السعر المقترح** | **0 ريال / مجاناً** | **0 ريال (مجاناً للطالب)** | **25,000 ريال يمني (~15$)** | **45,000 ريال يمني (~28$)** |

---

## 4. البنية الهندسية المقترحة (Architecture & Modules)

```mermaid
flowchart TD
    subgraph UI ["واجهات المستخدم والمكونات"]
        SubPage["صفحة إدارة الاشتراكات (SubscriptionManagement)"]
        UpgradeModal["نافذة الترقية والاشتراك (UpgradeModal)"]
        ByokModal["نافذة مفتاح الذكاء الخاص (BYOKModal)"]
        VoucherRedeem["تفعيل كود الشحن / الكوبون (VoucherRedeem)"]
    end

    subgraph Guards ["بوابات التحقق من الصلاحيات (Feature Gates)"]
        DTGuard["DeepTutor Context Guard\n(فحص الوحدات والمواد)"]
        BookGuard["Book Answers Solution Guard\n(حجب الحل النموذجي)"]
        ClassroomGuard["Classroom Access Guard\n(حجب الجلسات غير التجريبية)"]
        EngyupGuard["EngyUp Access Guard\n(حجب الوحدات بعد الوحدة 1)"]
        AlmotahibGuard["Almotahib Exam Guard\n(حجب بنك الامتحانات المتقدم)"]
    end

    subgraph ServiceLayer ["طبقة الخدمات وإدارة الحالة"]
        Hook["useSubscription() Hook\n(الخطة الحالية، الصلاحيات، BYOK)"]
        EntitlementEngine["subscriptionService.ts\n(قواعد التحقق وفحص التوفر)"]
    end

    subgraph Backend ["الواجهة الخلفية وقاعدة البيانات (Supabase + Express)"]
        ApiSubs["/api/subscriptions"]
        ApiPlans["/api/subscription-plans"]
        ApiBYOK["/api/user/byok-key"]
        ApiVouchers["/api/subscriptions/redeem-voucher"]
        DBPlans[("جدول subscription_plans")]
        DBSubs[("جدول subscriptions")]
        DBKeys[("جدول user_api_keys / profiles")]
        DBVouchers[("جدول subscription_vouchers")]
    end

    SubPage --> Hook
    UpgradeModal --> Hook
    VoucherRedeem --> Hook
    ByokModal --> Hook

    DTGuard --> Hook
    BookGuard --> Hook
    ClassroomGuard --> Hook
    EngyupGuard --> Hook
    AlmotahibGuard --> Hook

    Hook --> EntitlementEngine
    EntitlementEngine --> ApiSubs
    EntitlementEngine --> ApiBYOK
    EntitlementEngine --> ApiPlans
    EntitlementEngine --> ApiVouchers

    ApiSubs --> DBSubs
    ApiPlans --> DBPlans
    ApiBYOK --> DBKeys
    ApiVouchers --> DBVouchers
```

---

## 5. التغييرات المقترحة بالتفصيل (Proposed Changes)

### أ. قاعدة البيانات (Supabase Migrations)
#### [NEW] `supabase/migrations/20260912120000_subscription_plans_and_entitlements.sql`
- إنشاء جدول `subscription_plans`:
  - `id` (VARCHAR: `free`, `term_pass`, `annual_pro`)
  - `name` (TEXT) و `name_ar` (TEXT)
  - `billing_cycle` (`term` | `year` | `free`)
  - `price_yer` (INTEGER), `price_usd` (NUMERIC)
  - `features` (JSONB): الميزات المفصلة
  - `limits` (JSONB): القيود (`deeptutor_units_limit: 2`, `deeptutor_courses_limit: 1`, `allow_byok_unlimited: true`, `classrooms: 'preview'|'unlimited'`, `engyup: 'unit1'|'unlimited'`, `almotahib: 'demo'|'unlimited'`, `book_solutions: false|true`)
  - `is_active` (BOOLEAN)
- تحديث جدول `subscriptions`:
  - إضافة حقول: `plan_id`, `billing_cycle`, `payment_method`, `metadata`, `renewal_date`.
- إنشاء جدول `subscription_vouchers` (أكواد التفعيل المسبقة):
  - `code` (TEXT UNIQUE), `plan_id` (TEXT), `duration_days` (INT), `is_redeemed` (BOOL), `redeemed_by` (UUID), `redeemed_at` (TIMESTAMP).
- إضافة عمود `gemini_api_key` المشفر أو المحفوظ للمستخدم في `profiles` أو جدول منفصل `user_api_keys`.

---

### ب. واجهات برمجة التطبيقات (Backend API in `api/index.ts`)
#### [MODIFY] `api/index.ts`
- **`GET /api/subscription-plans`**: استرجاع الخطط المتاحة مع مصفوفة الميزات والأسعار بالريال اليمني والدولار.
- **`GET /api/subscriptions/my-entitlements`**: فحص الخطة الحالية للمستخدم وحالة مفتاح BYOK وتاريخ انتهاء الصلاحية وقائمة الحدود.
- **`POST /api/subscriptions/subscribe`**: الاشتراك في خطة محددة وتحديث السجل.
- **`POST /api/subscriptions/redeem-voucher`**: تفعيل كود شحن أو بطاقة اشتراك للترم أو العام.
- **`POST /api/user/byok-key`**: حفظ والتحقق من صلاحية مفتاح Gemini الخاص بالمستخدم وتخزينه.
- **`GET /api/user/byok-key/status`**: فحص ما إذا كان للمستخدم مفتاح BYOK مفعل وموثق.

---

### ج. واجهة إدارة الاشتراكات والمستخدم (Frontend Service & Context)
#### [NEW] `src/services/subscriptionService.ts`
- إدارة جلب الخطط والتحقق من الصلاحيات محلياً وسيرفرياً:
  - `getSubscriptionPlans()`
  - `getUserEntitlements(userId, tenantId)`
  - `validateBYOKKey(apiKey)`
  - `saveBYOKKey(apiKey)`
  - `redeemVoucherCode(code)`
  - `canAccessDeepTutor(entitlements, selectedUnitsCount, selectedCoursesCount)`
  - `canAccessBookSolutions(entitlements)`
  - `canAccessClassroom(entitlements, lessonId)`
  - `canAccessEngyup(entitlements, unitIndex)`
  - `canAccessAlmotahib(entitlements)`

#### [NEW] `src/hooks/useSubscription.ts`
- ريفاكتور وإتاحة هوك موحد وسهل لجميع مكونات التطبيق:
```ts
export function useSubscription() {
  // Returns:
  // {
  //   currentPlan,
  //   isLoading,
  //   hasBYOK,
  //   isTermOrPro,
  //   canAccessDeepTutor(units, courses),
  //   canAccessBookSolutions(),
  //   canAccessClassroom(lessonIndex),
  //   canAccessEngyup(unitNumber),
  //   canAccessAlmotahib(),
  //   openUpgradeModal,
  //   openBYOKModal,
  //   refresh
  // }
}
```

#### [NEW] `src/components/Subscription/UpgradeModal.tsx`
- نافذة ترقية حديثة بتصميم جذاب تدعم:
  - التبديل بين الفصلي (Term) والسنوي (Annual).
  - عرض الميزات الخمس (DeepTutor, Classrooms, EngyUp, Almotahib, Book Answers) بوضوح.
  - خيار تفعيل كود الشحن (Voucher Code).
  - خيار التحويل المحلي اليمني (الكريمي / ون كاش / فلوسك) مع زر التأكيد الفوري عبر واتساب.

#### [NEW] `src/components/Subscription/BYOKModal.tsx`
- نافذة إدخال وفحص مفتاح الذكاء الاصطناعي (Gemini API Key):
  - شرح مبسط خطوة بخطوة بالصور/الروابط لكيفية الحصول على المفتاح المجاني من Google AI Studio في 30 ثانية.
  - فحص مباشر لحظي للمفتاح (Live Validation) قبل الحفظ.
  - رسالة نجاح مع إشعار فوري: "تم تفعيل DeepTutor غير المحدود لجميع المناهج والوحدات بنجاح!".

#### [MODIFY] `src/components/SubscriptionManagement.tsx`
- إعادة كتابة المكون ليكون لوحة تحكم كاملة ومتطورة للاشتراكات:
  1. **بطاقة الاشتراك النشط الحالية**: تعرض الخطة (مجاني / ترم / سنوي)، الأيام المتبقية، زر التجديد أو الترقية.
  2. **بطاقة ميزة الذكاء الاصطناعي الخاص (BYOK)**: تعرض حالة المفتاح (مفعّل / غير مفعّل)، وزر إدخال أو تعديل المفتاح.
  3. **محدد الدورة الزمنية والعملة**: تبديل بين فصلي وسنوي، وعرض الأسعار بالريال اليمني (YER) والدولار (USD).
  4. **جدول مقارنة الخطط التفصيلي**: مقارنة شاملة للميزات مع علامات صح/قفل ملونة وأنيقة.
  5. **قسم تفعيل الكروت والأكواد**: مدخل سريع لإدخال رقم بطاقة الاشتراك وتفعيلها.
  6. **دليل الدفع المباشر في اليمن**: توضيح حسابات الكريمي وجوالي والمحافظ الإلكترونية وطريقة التأكيد.

---

### د. ربط الميزات الخمس ببوابات الصلاحيات (Feature Gates Integration)

#### 1. بوابة DeepTutor (التحكم في عدد الوحدات والمواد):
- **[MODIFY] `src/components/CourseContextSelector.tsx`**:
  - فحص عدد الوحدات والمواد المختارة: إذا كان المستخدم على الخطة المجانية ولا يمتلك مفتاح BYOK:
    - السماح باختيار مادة واحدة فقط وبحد أقصى وحدتين.
    - عرض شريط توضيحي لطيف في أعلى النافذة: *"الخطة المجانية: وحدتان في مادة واحدة | أضف مفتاح Gemini الخاص بك مجاناً أو اشترك لفتح كافة الوحدات والمناهج"*.
    - عند محاولة اختيار مادة ثانية أو وحدة ثالثة: إظهار نافذة سريعة تتيح إما إدخال مفتاح BYOK المجاني فوراً أو الترقية.
- **[MODIFY] `src/pages/DeepTutorPage.tsx`**:
  - عرض شارة الخطة الحالية وحالة BYOK في رأس الصفحة.

#### 2. بوابة حلول ونماذج أسئلة الكتاب (Book Answers):
- **[MODIFY] `src/components/BookQuestionsViewer.tsx`**:
  - يستمر الطالب في الإجابة على الأسئلة وإرسالها وحساب نتيجته مجاناً.
  - عند الضغط على "عرض الإجابات النموذجية والشرح" (`showModelAnswers`):
    - إذا كان مشتركاً (Term أو Pro): تظهر الشروحات والحلول كاملة.
    - إذا كان على الخطة المجانية: تظهر الإجابة مظللة (Blurs) مع بطاقة أنيقة: *"الحلول النموذجية والشروحات التفصيلية لأسئلة الكتاب متاحة لمشتركي باقة الترم أو الباقة السنوية"* مع زر تفعيل أو اشتراك فوري.

#### 3. بوابة الفصول الافتراضية (Classrooms):
- **[MODIFY] `src/components/LessonActivityViewer.tsx`**:
  - السماح بالفصول الافتراضية في الدروس التجريبية المجانية.
  - في حال تطلب الدرس اشتراكاً: عرض كارت تشويقي للفصل الافتراضي مع زر ترقية وتفعيل.

#### 4. بوابة EngyUp:
- **[MODIFY] `src/components/LessonActivityViewer.tsx`**:
  - الوحدة الأولى من أي كتاب لغة إنجليزية متاحة مجاناً لجميع الطلاب.
  - الوحدات اللاحقة تتطلب باقة الترم أو السنوية، مع إشعار ترقية ذكي ومباشر.

#### 5. بوابة المتأهب (Almotahib):
- **[MODIFY] `src/components/LessonActivityViewer.tsx`**:
  - إتاحة الاختبار الوزاري التجريبي مجاناً.
  - الاختبارات الوزارية الشاملة والتنافسية تتطلب باقة الترم أو السنوية.

---

## 6. خطة التحقق والاختبار (Verification Plan)

### الاختبارات البرمجية والتحقق الآلي:
1. فحص البناء والأخطاء البرمجية:
   `npm run lint` (tsc --noEmit)
2. اختبار واجهات الـ API المنشأة:
   - فحص استجابة `GET /api/subscription-plans`
   - اختبار فحص واستقبال مفتاح `POST /api/user/byok-key`
   - اختبار تفعيل كود شحن تجريبي `POST /api/subscriptions/redeem-voucher`

### التحقق اليدوي التفاعلي (Manual Walkthrough):
1. **تجربة الخطة المجانية**:
   - الدخول إلى `DeepTutor` وتحديد وحدتين في مادة واحدة -> التحقق من عملها بنجاح.
   - محاولة تحديد وحدات في مادتين -> التحقق من ظهور رسالة القيد وعرض خيار BYOK أو الترقية.
2. **تجربة ميزة BYOK**:
   - إدخال مفتاح Gemini تجريبي في نافذة BYOK -> التحقق من نجاح الاختبار وحفظ المفتاح.
   - إعادة فتح `CourseContextSelector` -> التحقق من إمكانية اختيار مواد ووحدات متعددة بدون أي قيود!
3. **تجربة حلول الكتاب (Book Answers)**:
   - فتح `BookQuestionsViewer` على حساب مجاني -> حل الأسئلة والتأكد من حجب الحل النموذجي ببطاقة اشتراك أنيقة.
   - تفعيل كود اشتراك تجريبي -> التأكد من فتح الحلول النموذجية والشروحات فوراً.
4. **لوحة تحكم الاشتراكات (`/subscriptions`)**:
   - التحقق من تبديل الأسعار (YER / USD) والدورات (فصلي / سنوي).
   - التحقق من تفاصيل كروت الدفع المحلية في اليمن وأكواد التفعيل.
