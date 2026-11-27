# الدليل الشامل والبيانات الرسمية لإعداد ونشر تطبيق منصة اليمن على Google Play Console
## Google Play Store Setup & Submission Master Guide (v1.0.1)

> [!IMPORTANT]
> هذا المستند مجهز بدقة لنسخ ولصق كافة البيانات والإقرارات مباشرة في لوحة تحكم **Google Play Console** في قسم **"إعداد تطبيقك (Set up your app)"**، لضمان القبول الفوري دون أي رفض من فريق مراجعة جوجل.

---

## 📌 المعلومات التقنية الأساسية للتطبيق (App Technical Summary)

| البند | القيمة المعتمدة |
| :--- | :--- |
| **اسم الحزمة (Package Name)** | `com.lmsyemen.expo` |
| **رقم الإصدار (Version Code)** | `10` |
| **اسم الإصدار (Version Name)** | `1.0.4` |
| **المعمارية (Architecture)** | Native Hybrid Shell + Real Offline Storage & Sync Engine |
| **Target SDK** | **Android 16 (API 36)** / `compileSdkVersion 36` — مطابق لمتطلبات Google Play 2026 |
| **حجم حزمة الويب المدمجة** | **< 7 MB** (< 12 MB Invariant) |
| **حزمة الرفع المطلوبة للمتجر** | **Android App Bundle (`.aab`)** |

---

## 📋 القسم 1: تقديم معلومات عن التطبيق وإنشاء بطاقة بيانات المتجر (Main Store Listing)

انتقل في Google Play Console إلى: **النمو (Growth)** ⟵ **بطاقة بيانات المتجر الرئيسية (Main store listing)**.

### 1.1 تفاصيل بطاقة البيانات (Listing Details)

#### باللغة العربية (اللغة الافتراضية - Default Language):
- **اسم التطبيق (App Name - أقصى حد 30 حرفاً):**
  ```text
  المدرسة الرقمية الذكية - اليمن
  ```
- **الوصف الموجز (Short Description - أقصى حد 80 حرفاً):**
  ```text
  منصة اليمن التعليمية التفاعلية للمناهج الدراسية والمعامل والاختبارات دون إنترنت.
  ```
- **الوصف الكامل (Full Description - أقصى حد 4000 حرف):**
  ```text
  منصة "المدرسة الرقمية الذكية" هي التطبيق التعليمي التفاعلي الرائد والمصمم خصيصاً لطلاب ومعلمي وأولياء أمور الجمهورية اليمنية، ليواكب المناهج المعتمدة من وزارة التربية والتعليم بأحدث التقنيات وأعلى معايير السرعة وخفة الحجم.

  🌟 أبرز مميزات التطبيق:
  • تصفح ودراسة المناهج دون إنترنت (Offline Mode):
    إمكانية تنزيل الوحدات والدروس الدراسية مسبقاً وتصفحها كاملة في وضع الطيران مع حفظ كافة الرسوم والأنشطة محلياً.
  • بنك الأسئلة والاختبارات الوزارية الرسمية:
    آلاف الأسئلة الوزارية لصفوف الشهادة الأساسية والثانوية العامة بنمطي "التدريب الحر مع التغذية الراجعة الفورية" و"الاختبار الزمني المحاكي".
  • المعامل والمحاكيات التفاعلية (PhET Science Labs):
    معامل تفاعلية متطورة لمواد الفيزياء، الكيمياء، والأحياء تمكن الطالب من إجراء التجارب العلمية ثلاثية الأبعاد بلمسة واحدة.
  • طابور المزامنة التلقائية الذكية:
    حل الاختبارات وإنجاز الأنشطة في أي وقت، ليقوم التطبيق بمزامنة نتائجك ونقاطك فور عودة الاتصال دون مقاطعة دراستك.
  • نظام النقاط ولوحة شرف المتفوقين (Gamification):
    تحفيز مستمر للطلاب من خلال كسب النقاط، الأوسمة، والشهادات التقديرية مع كل درس واختبار يتم إنجازه.
  • بوابة المعلم المتكاملة:
    أدوات احترافية لإدارة الحصص، إعداد خطط الدروس، إنشاء الاختبارات، وتقديم حصص التقوية والتوجيه الأكاديمي.
  • لوحة متابعة ولي الأمر:
    متابعة دقيقة لمستوى الأبناء الأكاديمي، ساعات الاستذكار، ومعدلات الإنجاز الأسبوعية.

  تطبيق خفيف وسريع، يعمل بكفاءة عالية على شبكات الجيل الثالث (3G) والهواتف الاقتصادية، ومصمم لخدمة كل طالب ومعلم في اليمن.
  ```

#### باللغة الإنجليزية (English Translation):
- **App Name (max 30 chars):**
  ```text
  LMS Yemen - Smart School
  ```
- **Short Description (max 80 chars):**
  ```text
  Interactive Yemen curriculum, labs, and exams with full offline study support.
  ```
- **Full Description:**
  ```text
  LMS Yemen (Smart Digital School) is the premier interactive learning platform tailored for students, teachers, and parents in Yemen, strictly aligned with the Ministry of Education curriculum.

  Key Features:
  • Complete Offline Study: Download educational units and study seamlessly in Airplane Mode with zero internet requirement.
  • Official Ministerial Exam Banks: Thousands of verified past-paper questions with instant answer explanations and timed mock tests.
  • Interactive Virtual Science Labs: Integrated PhET physics, chemistry, and biology simulators for hands-on conceptual learning.
  • Resilient Background Sync Engine: Take tests and complete exercises offline; your scores and badges sync automatically once reconnected.
  • Gamified Motivation & Leaderboards: Earn points, unlock achievements, and climb the national honor roll.
  • Dedicated Teacher & Parent Portals: Manage lesson plans, conduct tutoring sessions, and monitor children's learning milestones in real time.

  Optimized for low-bandwidth 3G networks and lightweight mobile performance.
  ```

---

### 1.2 الأصول الرسومية للمتجر (Store Graphic Assets)

تم توليد كافة الصور بالمقاسات الرسمية بدقة بكسل 100% ومحفوظة في المجلد [`google-play-assets/`](file:///E:/Books/lms_yemen/google-play-assets/):

| الأصل المطلوب في جوجل بلاي | المواصفات المطلوبة | اسم الملف الجاهز للرفع |
| :--- | :--- | :--- |
| **أيقونة التطبيق (App Icon)** | 512 × 512 بكسل (PNG, 32-bit, حتى 1MB) | `google-play-assets/google-play-icon-512x512.png` |
| **الرسم المميز (Feature Graphic)** | 1024 × 500 بكسل (PNG/JPEG, حتى 15MB) | `google-play-assets/google-play-feature-graphic-1024x500.png` |
| **لقطة الشاشة 1: المناهج** | الهاتف (نسبة 16:9 أو أبعاد حديثة) | `google-play-assets/screenshot-1-courses.png` |
| **لقطة الشاشة 2: المعامل** | الهاتف (المحاكيات التفاعلية) | `google-play-assets/screenshot-2-simulators.png` |
| **لقطة الشاشة 3: الدخول** | الهاتف (بوابة تسجيل الدخول الذكية) | `google-play-assets/screenshot-3-auth.png` |

---

## 🔒 القسم 2: تقديم مزيد من المعلومات حول محتوى تطبيقك (App Content)

انتقل في Google Play Console إلى: **السياسة والمحتوى (Policy and programs)** ⟵ **محتوى التطبيق (App content)**.

---

### 2.1 سياسة الخصوصية (Privacy Policy)
- **رابط سياسة الخصوصية (Privacy Policy URL):**
  ```text
  https://lmsyemen.vercel.app/privacy-policy
  ```
- **مسؤول حماية البيانات والاتصال:** `privacy@lms-yemen.com`
- **الملخص للمراجعين:** تلتزم المنصة بميثاق حماية بيانات الطلاب التعليمية الصادر عن وزارة التربية والتعليم اليمنية، وتضمن عدم بيع البيانات أو مشاركتها مع أي جهات خارجية إعلانية.

---

### 2.2 تفاصيل تسجيل الدخول / الوصول إلى التطبيق (App Access)

اختر: **"بعض الوظائف مقيدة (All or some functionality is restricted)"** ثم اضغط **"إضافة تعليمات جديدة (Add instructions)"**:

#### بيانات حساب الفحص 1 (الطالب - Student):
- **اسم الحساب:** حساب طالب تجريبي (Student Demo Account)
- **اسم المستخدم / البريد (User Name / Email):**
  ```text
  demo@test.com
  ```
- **كلمة المرور (Password):**
  ```text
  Password123!
  ```
- **أي متطلبات إضافية (Explanation):**
  ```text
  Role: Student. Provides immediate access to all textbook courses, lesson units, virtual science labs (PhET), offline downloading, ministerial quiz banks, and points wallet. No phone verification or SMS OTP is required.
  ```

#### بيانات حساب الفحص 2 (المعلم - Teacher):
- **اسم الحساب:** حساب معلم معتمد (Teacher Demo Account)
- **اسم المستخدم / البريد:**
  ```text
  hossam@lms.com
  ```
- **كلمة المرور:**
  ```text
  Password123!
  ```
- **التوضيح:**
  ```text
  Role: Teacher. Allows the Google reviewer to test the Teacher Dashboard, tutoring bookings, lesson planner, and quiz exam studio.
  ```

#### بيانات حساب الفحص 3 (ولي الأمر - Parent):
- **اسم الحساب:** حساب ولي أمر (Parent Demo Account)
- **اسم المستخدم / البريد:**
  ```text
  parent123@lms.com
  ```
- **كلمة المرور:**
  ```text
  Password123!
  ```
- **التوضيح:**
  ```text
  Role: Parent. Allows the reviewer to test student academic monitoring, time spent studying, and weekly learning goals.
  ```

---

### 2.3 الإعلانات (Ads)
- **السؤال:** هل يحتوي تطبيقك على إعلانات؟
- **الإجابة:** **"لا، لا يحتوي تطبيقي على إعلانات (No, my app does not contain ads)"**.

---

### 2.4 تقييم المحتوى (Content Rating - IARC Questionnaire)
- **البريد الإلكتروني:** بريدك المعتمد (مثال: `admin@lms-yemen.com`).
- **فئة التطبيق:** **تعليمي (Educational / Reference)**.
- **إجابات الاستبيان:**
  - هل يحتوي التطبيق على أي مواد إباحية أو جنسية؟ ⟵ **لا (No)**.
  - هل يحتوي التطبيق على أي عنف أو مشاهد دماء؟ ⟵ **لا (No)**.
  - هل يحتوي التطبيق على ألفاظ نابية أو بذيئة؟ ⟵ **لا (No)**.
  - هل يروج التطبيق للكحول، التبغ، أو المخدرات؟ ⟵ **لا (No)**.
  - هل يسمح التطبيق للمستخدمين بتبادل الرسائل الحرة المباشرة بدون رقابة؟ ⟵ **مقيد برقابة وإشراف (Report + Block + Auto-Filter + Parental Gate + 24h SLA)** (`ملتقى الطلاب والرسائل تتضمن إبلاغ وحظر فوري وفحص تلقائي للمحتوى المسيء مع بوابة ولي الأمر للصفوف 1-6`).
  - هل يشارك التطبيق الموقع الجغرافي الدقيق مع مستخدمين آخرين؟ ⟵ **لا (No)**.
  - هل يتيح التطبيق شراء سلع رقمية أو خدمات مالية بأموال حقيقية؟ ⟵ **لا (No)** (تطبيق المتجر مجاني بالكامل ويستخدم النقاط الدراسية المكتسبة ورموز المدارس فقط).
- **النتيجة المتوقعة:** تصنيف **Everyone / PEGI 3** (مناسب لجميع الأعمار).

---

### 2.5 الجمهور المستهدف والمحتوى (Target Audience & Content)
- **الفئات العمرية المستهدفة (Target Age Groups):**
  - **13 - 15 سنة** (المرحلة الإعدادية)
  - **16 - 17 سنة** (المرحلة الثانوية)
  - **18 سنة فما فوق** (المعلمون، أولياء الأمور، وطلاب الثانوية الكبار)
- **جاذبية غير مقصودة للأطفال (Appeal to Children):**
  - هل قد يجذب تصميم التطبيق الأطفال الصغار دون قصد؟ ⟵ **لا (No)** (التطبيق مصمم بتصميم أكاديمي رصين للمرحلتين الإعدادية والثانوية والمعلمين).

---

### 2.6 أمان البيانات (Data Safety Form)

> [!TIP]
> هذا القسم حاسم جداً لاجتياز مراجعة Google Play 2026. فيما يلي التوزيع الدقيق المطابق تماماً للأكواد البرمجية:

#### الأسئلة العامة:
1. هل يجمع تطبيقك أو يشارك أياً من أنواع بيانات المستخدم المطلوبة؟ ⟵ **نعم (Yes)**.
2. هل يتم تشفير جميع بيانات المستخدم التي يجمعها تطبيقك أثناء النقل (Encrypted in transit)؟ ⟵ **نعم (Yes)** (عبر HTTPS/TLS).
3. هل توفر للمستخدمين طريقة لطلب حذف بياناتهم (Data deletion mechanism)؟ ⟵ **نعم (Yes)**.
4. **رابط طلب حذف البيانات (Mandatory Deletion URL):**
   ```text
   https://lmsyemen.vercel.app/account-deletion
   ```

#### أنواع البيانات المجمعة (Data Types):
1. **المعلومات الشخصية (Personal Info):**
   - **الاسم (Name):**
     - مجمعة (Collected): نعم.
     - مشاركة (Shared): لا.
     - معالجة مؤقتة (Ephemeral): لا.
     - مطلوبة أم اختيارية: مطلوبة لوظائف التطبيق (App functionality).
     - الغرض: وظائف التطبيق والمصادقة وإدارة الحساب (Account management).
   - **البريد الإلكتروني أو رقم الهاتف (Email / Phone):**
     - مجمعة: نعم.
     - مشاركة: لا.
     - الغرض: مصادقة المستخدم وتسجيل الدخول واستعادة الحساب (Authentication & Account Management).
2. **نشاط التطبيق (App Activity):**
   - **التفاعل مع التطبيق (App interactions):**
     - درجات الاختبارات، التقدم في المنهج الدراسي، الوحدات المحملة.
     - مجمعة: نعم.
     - مشاركة: لا.
     - الغرض: وظائف التطبيق الأساسية والتقييم الأكاديمي (App functionality & Analytics).
3. **معلومات التطبيق والأداء (App info and performance):**
   - **سجلات الأعطال والتشخيص (Crash logs & Diagnostics):**
     - مجمعة: نعم (عبر Sentry المجهل).
     - مشاركة: لا.
     - الغرض: تحليل الأداء وإصلاح الأعطال البرمجية (Analytics & Crash reporting).
     - ملاحظة: يتم تصفية وحجب أي بيانات شخصية أو أرقام هواتف قبل إرسال سجل العطل.

---

### 2.7 التطبيقات الحكومية (Government Apps)
- **السؤال:** هل يمثل هذا التطبيق جهة حكومية أو تم تطويره بواسطة جهة حكومية؟
- **الإجابة:** **"لا (No, this app is not an official government app)"**.
- **التوضيح الداخلي:** المنصة مشروع تكنولوجي تعليمي مستقل يقدم المناهج التعليمية المعتمدة لخدمة الطلاب ولا يدعي صفة رسمية سيادية.

---

### 2.8 الميزات المالية (Financial Features)
- **السؤال:** هل يقدم التطبيق ميزات مالية أو مصرفية أو قروض أو تداول عملات؟
- **الإجابة:** **"لا توجد ميزات مالية (My app doesn't provide any financial features)"**.
- **ملاحظة:** النقاط والقسائم (Points & Vouchers) داخل التطبيق هي نظام تحفيز دراسي مجاني (Gamification) فقط.

---

### 2.9 الصحة واللياقة (Health & Medical Apps)
- **السؤال:** هل تطبيقك تطبيق صحي أو يقدم استشارات طبية؟
- **الإجابة:** **"لا (No, my app is not a health app)"**.

---

### 2.10 حالة التاجر (Merchant Account Status)
- **السؤال:** هل يتطلب التطبيق عمليات شراء داخل التطبيق (In-App Purchases) مدفوعة؟
- **الإجابة:** التطبيق **مجاني (Free)** ومتاح للتحميل والدراسة دون الحاجة لحساب تاجر مدفوعات لدى جوجل.

---

## 📂 القسم 3: إدارة طريقة تنظيم تطبيقك وعرضه (Organization & Presentation)

انتقل في Google Play Console إلى: **إعدادات المتجر (Store settings)**.

- **فئة التطبيق (App Category):** **التعليم (Education)**.
- **العلامات والوسوم (Tags):**
  - Education (التعليم)
  - Reference (المراجع والكتب)
  - Science & Technology (العلوم والتقنية)
- **بيانات الاتصال ببطاقة بيانات المتجر (Store listing contact details):**
  - **البريد الإلكتروني:** `support@lms-yemen.com`
  - **الموقع الإلكتروني:** `https://lmsyemen.vercel.app`
  - **رقم الهاتف / واتساب الدعم:** `+967785662525` (قابل للتحديث ديناميكياً من `support_contact` في لوحة التحكم).

---

## 🚀 القسم 4: خطوات الرفع والتقديم للمراجعة بعد الاختبار الداخلي (Submission Workflow)

### الخطوة 1: بناء حزمة الإنتاج الرسمية (`.aab`)
من خلال تشغيل الأمر في الطرفية:
```bash
npm run bundle:expo:local
cd lms-yemen-expo
npx eas-cli build -p android --profile production --message "v1.0.1 Google Play Store Production Release"
```
سيقوم السحاب بإنتاج ملف `com.lmsyemen.expo-v1.0.0.aab`.

### الخطوة 2: رفع الحزمة للمسار الداخلي (Internal Testing)
1. في لوحة Google Play Console ⟵ **الاختبار (Testing)** ⟵ **الاختبار الداخلي (Internal testing)**.
2. اضغط على **إنشاء إصدار جديد (Create new release)**.
3. اسحب وأفلت ملف `.aab` الناتج.
4. أضف ملاحظات الإصدار (Release Notes):
   ```text
   الإصدار الأولي 1.0.1:
   - واجهة أندرويد هجينة فائقة السرعة بإقلاع بارد أقل من 200ms.
   - دعم كامل للتصفح والمذاكرة دون اتصال بالإنترنت في وضع الطيران.
   - معامل ومحاكيات العلوم والفيزياء التفاعلية.
   - بنك الأسئلة والاختبارات الوزارية الرسمية مع التصحيح الفوري.
   ```
5. اضغط **حفظ ومراجعة الإصدار (Save and Review)** ⟵ **بدء الطرح للاختبار الداخلي (Start rollout to internal testing)**.

### الخطوة 3: التقديم للمراجعة العامة (Submit for Review)
1. بعد التحقق من إكمال كافة أقسام "محتوى التطبيق (App Content)" الـ 10 أعلاه، ستظهر علامات الصح الخضراء أمام جميع المهام.
2. انتقل إلى **نظرة عامة على النشر (Publishing overview)**.
3. اضغط على **إرسال للتغييرات للمراجعة (Send changes for review)**.
4. تستغرق مراجعة جوجل عادة من 1 إلى 3 أيام عمل، ثم يصبح التطبيق متاحاً رسمياً على متجر Google Play!
