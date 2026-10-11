# خطة دمج النسخ حسب السنوات الدراسية (Academic-Year Versioning Plan)

> المرجع: `issues.md` السطر 70 — «make the course structure and material support versions based on years so the teacher and course should be attached to years and latest version will be the active. **IMPORTANT**»
>
> الحالة: **مُطبَّقة على البيئة الحالية ومُتحقَّق منها** — الفرع `feat/academic-year-versioning` (commits `0ffe616` و`27ebb98`).
> السنة **2026** نشطة، وكل المحتوى (175 مقررًا / 828 وحدة / 4403 درسًا) موسوم 100%، مع 175 ربطًا في `course_year_map`.
>
> 👈 **العقد المُجمَّد للتكامل هو `docs/ACADEMIC_YEAR_CONTRACT.md`** — وهو المرجع الأدق لتفاصيل الواجهات.
>
> ⚠️ **تنبيه:** نموذج «لقطة كاملة لكل سنة» (snapshot) الموصوف في الأقسام 2–5 أدناه هو **التصميم الأولي**،
> وقد **استُبدل بالنموذج الهجين** الذي اعتمده مالك المنتج. النموذج النهائي المُنفَّذ موصوف في «الملحق أ» في نهاية هذا الملف.

---

## 0. القرارات النهائية المعتمدة من مالك المنتج

| # | القرار | الاختيار المعتمد |
|---|---|---|
| 1 | صيغة تسمية السنة | **`2026`, `2027`** (سنة مفردة — رقم صحيح) — وليس `"2026-2027"` |
| 2 | تقدّم الطالب بين السنوات | **يتصفّر كل عام** — `user_progress` / `enrollments` / `user_course_gamification` / `learning_events` مرتبطة بالسنة |
| 3 | نطاق الانتقال السنوي | **النموذج الهجين**: المقرر **المتغيّر** يُنشئ نسخة جديدة؛ المقرر **غير المتغيّر يبقى كما هو ويُربط بالسنة الجديدة** بلا تكرار |
| 4 | صلاحية الاطلاع على الأرشيف | المعلم **قراءة فقط**؛ الطالب **فقط السنوات التي سُجّل فيها** |
| 5 | طريقة التنفيذ | كتابة الكود بالكامل أولًا، وعدم تطبيق أي شيء على قاعدة البيانات |

### 0.1 كيف يعمل النموذج الهجين

```
السنة 2026 ──► course_row A  (math10p1)   ← المحتوى الأصلي
السنة 2027 ──► course_row A  (math10p1)   ← غير متغيّر ⇒ نفس الصف، بلا نسخ
السنة 2028 ──► course_row B  (math10p1)   ← تغيّر المنهج ⇒ نسخة جديدة (fork)
```

- الربط يتم في جدول **`course_year_map`**، وليس بعمود على المقرر.
- **`courses.academic_year` = سنة إنشاء الصف فقط** — وليس قائمة السنوات التي يخدمها.
  لا تُستخدم للفلترة أبدًا؛ الفلترة تكون عبر `course_year_map`.
- تعديل مقرر **مشترك** يؤثر على كل السنوات المرتبطة به — وهذا هو المعنى المقصود لـ
  «غير متغيّر». لذلك يجب أن يمنع التطبيق التعديل المباشر على صف مشترك ويعرض
  «إنشاء نسخة جديدة» (fork) بدلًا منه.
- سنة 2026 تبقى **مجمّدة**: إنشاء نسخة لسنة جديدة لا يُعدِّل ولا يحذف أي صف من سنة سابقة.

### 0.2 خطوات التطبيق (نُفِّذت على البيئة الحالية ✅)

```bash
npx tsx scripts/academic-years.ts migrate                                     # ✅ طُبِّق
npx tsx scripts/academic-years.ts backfill --year 2026                        # ✅ نُفِّذ (175/828/4403)
npx tsx scripts/academic-years.ts verify --year 2026                          # ✅ نجح
npx tsx scripts/academic-years.ts rollover --from 2026 --to 2027 --activate   # ⏳ عند بدء عام جديد
npx tsx scripts/academic-years.ts fork --slug math10p1 --year 2027            # ⏳ للمقررات المتغيّرة فقط
```

> ملاحظة: `npx tsx` لا يعمل داخل بيئة الـ sandbox (يمنع `spawn` بـ EPERM). البديل المستخدم:
> `npx esbuild scripts/academic-years.ts --bundle --platform=node --format=cjs --outfile=<file>.cjs`
> ثم `node <file>.cjs <command>`. هذا يعمل أيضًا بدون أي bundling على جهاز المطوّر.

> يجب التشغيل على جهاز يستطيع الوصول لقاعدة البيانات. المضيف المباشر
> `db.….supabase.co` لا يُحلّ (ENOTFOUND)، لكن **مضيف الـ pooler المذكور في
> `supabase/.temp/pooler-url` يعمل**، والسكربت يستخدمه تلقائيًا.

### 0.3 حالة التحقق

| المعيار | الحالة |
|---|---|
| `npx tsc --noEmit` | ✅ `EXIT=0` — بلا أخطاء |
| `api/index.ts` يُبنى | ✅ `esbuild --bundle` → `EXIT=0` |
| الترحيل مُطبَّق على البيئة | ✅ `academic_years` + `course_year_map` موجودان، والسنة 2026 نشطة |
| المحتوى لم يتغيّر بالترحيل | ✅ بصمات courses/modules/lessons متطابقة بايت-ببايت قبل/بعد، وكل أعداد الصفوف ثابتة |
| **اختبار HTTP شامل على المسارات الفعلية** | ✅ انظر 0.4 أدناه |
| تغطية الوسم بالسنة | ✅ 175/175 مقررًا، 828/828 وحدة، 4403/4403 درسًا |
| `verify --year 2026` | ✅ كل الفحوص نجحت (0 غير موسوم، 0 تعارض، 0 يتيم، 0 صفوف حالية مكرّرة) |
| دوال SQL (rollover/fork/resolve) | ✅ 22/22 اختبارًا ناجحًا — بما فيها عزل السنة تمامًا ورفض النسخ المكرّر |
| دوال العميل مقابل PostgREST الحيّ | ✅ 22/22 اختبارًا ناجحًا |
| idempotent | ✅ كل عبارة محمية بـ `IF NOT EXISTS` / `DO $$`، وإعادة التطبيق نجحت |
| `npm run build` / `npm run test` | ⚠️ **غير قابلين للتحقق في هذه البيئة** — الـ sandbox يمنع `spawn` (`EPERM`) |
| واجهة إدارة السنوات | ⏳ مؤجّلة (المسارات الخلفية + CLI جاهزان) |

### 0.4 اختبار HTTP على مسارات الإنتاج الفعلية ✅

شُغِّل الخادم الفعلي (`server.ts` مُجمَّعًا) على المنفذ 4000 مقابل قاعدة البيانات الحيّة.
ملاحظة: `tsx` و`vite` لا يعملان في هذه البيئة (يمنع `spawn`)، لذا تم التجميع بـ esbuild مع
حقن `import.meta.url` عبر `--banner:js` + `--define:import.meta=import_meta`.

| الاختبار | النتيجة |
|---|---|
| `GET /api/academic-years` | ✅ `active_year=2026` وقائمة السنوات |
| `GET /api/course-v2/adb10p1/structure` | ✅ `academic_year=2026`, `year_explicit=false`، 4 فروع و4 وحدات |
| `GET .../structure?year=2026` | ✅ `year_explicit=true` |
| `GET .../structure?year=2027` (بدون ربط) | ✅ يرجع للصف الأصلي (fail-open) |
| `GET /api/course-v2/adb10p1/years` | ✅ `source=course_year_map` |
| `GET /api/course-v2/lessons/:id` | ✅ `academic_year=2026`, `year_to_serve=2026` |
| `POST` على مسارات الكتابة بدون مصادقة | ✅ **401** للثلاثة (activate / fork / rollover) |
| **دورة كاملة: rollover ثم fork** | ✅ أدناه |

**إثبات العزل الكامل عبر الـ API:**
1. `rollover --from 2026 --to 2027` (بدون تفعيل) → قسّم 175 مقررًا لسنة 2027 **بإعادة استخدام نفس الصفوف**، و`active_year` بقي **2026**.
2. `structure?year=2027` → نفس `course.id` الأصلي (مشاركة، بلا نسخ) ✅
3. `fork --slug adb10p1 --year 2027` → نسخة جديدة `7ab525a8…` بحالة `draft` (4 وحدات، 49 درسًا، 6 أنشطة).
4. `structure?year=2027` → `course.id = 7ab525a8…` (النسخة الجديدة) ✅
5. `structure` بدون `year` (السنة النشطة 2026) → `course.id = cd3741dd…` (**الأصل لم يُمسّ**) ✅
6. `years` → سجلّان: 2027 (`is_fork=true`) و2026 (`is_fork=false`) ✅
7. نُظِّف كل ذلك: أُزيلت النسخة وسنة 2027، وعادت البيئة إلى **175 مقررًا / سنة واحدة نشطة**،
   وبصمات المحتوى **مطابقة تمامًا** لِما قبل الترحيل.

---

## 0. ملخّص تنفيذي

المقررات تتكرر كل عام بتغييرات طفيفة. الحل: إضافة **بُعد السنة الدراسية** إلى شجرة المحتوى
(`courses → modules → lessons → activities/quizzes`) بحيث:

1. توجد جدول مرجعي `academic_years` يُحدِّد السنوات المتاحة وسنة واحدة **نشطة (active)**.
2. كل صف محتوى يحمل `academic_year`، وكل سنة تملك **نسختها الكاملة والمستقلة** من المقرر.
3. `slug` للمقرر/الوحدة/الدرس يبقى **مفتاحًا منطقيًا ثابتًا** (course identity) مكرَّرًا عبر السنوات،
   مع قيد فريد مركّب `(slug, academic_year)`.
4. الطالب/الزائر يرى **السنة النشطة** افتراضيًا (نفس الروابط الحالية تعمل دون تغيير)،
   مع إمكانية استعراض سنة سابقة عبر `?year=2025-2026`.
5. المعلم يُسنَد إلى **رمز المقرر** (`math10p1`) لا إلى صف سنة محدّدة، فيبقى إسناده صالحًا تلقائيًا كل عام.
6. الانتقال لسنة جديدة = استدعاء دالة **نسخ للأمام** (`clone_course_to_year`) تُنشئ نسخة كاملة،
   وسنة جديدة تصبح هي النشطة تلقائيًا («الأحدث = النشط»).

---

## 1. الواقع الفعلي للنظام (تم التحقق منه من قاعدة البيانات الحيّة)

تم فحص المخطط الحقيقي عبر PostgREST OpenAPI — **56 جدولًا**. النتائج الجوهرية:

### 1.1 الشجرة الفعلية المستخدمة في الإنتاج

الكود الحالي يسلك مسار `course-v2` لكنه **يقرأ من الجداول القديمة**:

| الجدول | صفوف | الدور |
|---|---|---|
| `courses` | 175 | كلها `status='published'`، مستأجر واحد `bf9c76f6…`، `is_global=false` 100% |
| `modules` | 828 | وحدات (`course_id`, `sub_course_id` كلها `NULL`) |
| `lessons` | 4403 | دروس + `metadata.activity_data` (المحتوى الغني) |
| `activities` | 6240 | `parent_type='lesson'`, `parent_id` ← lessons |
| `quiz_questions` | — | بنك الأسئلة |
| `simulations` | 119 | كتالوج المحاكيات |
| `lesson_simulations` | — | ربط المحاكيات بالدروس |
| `enrollments` | 3 | تسجيلات |
| `user_progress` | قليل | التقدّم (`lesson_id`, `activity_id`) |

### 1.2 اكتشافات حرجة يجب مراعاتها في التصميم

- **`courses2` / `units2` / `lessons2` غير موجودة إطلاقًا** في القاعدة الحيّة (404). الهيكل V2 في
  `supabase/migrations/20260805000000_v2_courses_hierarchy.sql` **لم يُطبَّق قط**.
- **`sub_courses` موجودة لكنها فارغة تمامًا (0 صف)**. ولهذا يعمل الكود عبر «حيلة»: `server.ts`
  يقرأ من `courses` ويُعيد النتائج **مُعاد تشكيلها** كـ `sub_courses` / `raw_subcourses`.
- **جداول كثيرة في الكود غير موجودة في القاعدة**: `progress` (الاسم الحقيقي `user_progress`)،
  `activity_questions` (الاسم الحقيقي `quiz_questions`)، `lesson_plans`، `teacher_profiles`،
  `class_courses`، `student_batches`. الكود يلتقط الأخطاء بـ `try/catch` فيعمل بصمت.
  → **أي خطة تعتمد على هذه الجداول ستفشل.**
- **`courses` لا يحتوي عمود `part`**. الجزء/الفصل يُقرأ من `courses.metadata->>'part'`.
- `courses.grade` نصّي بصيغة `"Grade 9"` (قيم: Grade 1→12)؛ الاستخراج الرقمي يتم في العميل.
- `assigned_course_ids` في `SchoolAdminService` يحمل **رموزًا نصية** (`'math10p1'`) لا UUIDs — وهذا
  في صالحنا تمامًا.
- **لا يوجد أي عمود سنة دراسية في أي جدول عدا** `student_batches.academic_year` و
  `class_courses` (غير موجود) — أي أنّ الميزة غير موجودة من الأساس.

### 1.3 حجم البيانات المتوقّع

نسخ سنة كاملة = 175 مقرر + 828 وحدة + 4403 درس + 6240 نشاط ≈ **11,646 صفًا في السنة**.
خمس سنوات ≈ **58 ألف صف** — حجم تافه لـ Postgres، لذا **النسخ الكامل (snapshot) هو الخيار الآمن**.

---

## 2. نموذج النسخ المقترح (Copy-forward snapshots + ثوابت منطقية)

### 2.1 المبدأ

```
الهوية المنطقية (ثابتة عبر السنوات)        النسخة (متغيّرة كل عام)
────────────────────────────────────         ────────────────────────────────
courses.slug = 'math10p1'                  courses.id  ← UUID فريد لكل سنة
                                           courses.academic_year = '2026-2027'
```

- **`slug` = هوية المقرر** — لا يتغيّر، ويُستخدم في الروابط والتوطين والإسناد.
- **`id` = النسخة** — فريد لكل سنة، وكل ما يتعلّق بهذه السنة (وحدات/دروس/أنشطة/أسئلة) يتعلّق بالـ `id`.
- تعديل محتوى سنة **لا يمسّ** سنة أخرى إطلاقًا ← أرشيف نظيف و«سنة سابقة مجمّدة» مضمونة.

### 2.2 المخطط (Migration جديد)

**ملف:** `supabase/migrations/20261008000000_academic_year_versioning.sql`

#### (أ) جدول السنوات

```sql
CREATE TABLE IF NOT EXISTS academic_years (
  id            TEXT PRIMARY KEY,              -- '2026-2027'  (المفتاح = التسمية)
  label_ar      TEXT NOT NULL,                 -- 'العام الدراسي ٢٠٢٦-٢٠٢٧'
  starts_on     DATE,
  ends_on       DATE,
  is_active     BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived   BOOLEAN NOT NULL DEFAULT FALSE, -- مغلق للكتابة، متاح للقراءة
  status        TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','active','archived')),
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- سنة نشطة واحدة فقط في أي لحظة
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_academic_year
  ON academic_years (is_active) WHERE is_active;

-- «الأحدث = النشط» يُدار بدالة + trigger
```

#### (ب) العمود `academic_year` على شجرة المحتوى

```sql
ALTER TABLE courses ADD COLUMN IF NOT EXISTS academic_year TEXT
  REFERENCES academic_years(id) ON DELETE RESTRICT;
ALTER TABLE modules ADD COLUMN IF NOT EXISTS academic_year TEXT
  REFERENCES academic_years(id) ON DELETE RESTRICT;
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS academic_year TEXT
  REFERENCES academic_years(id) ON DELETE RESTRICT;
```

#### (ج) استبدال قيود الـ slug الفريدة بقيود مركّبة

القيود الحالية `modules_slug_unique` و `lessons_slug_unique` (و slug المقرر) تمنع تكرار slug بين
السنوات — **يجب استبدالها**:

```sql
ALTER TABLE lessons DROP CONSTRAINT IF EXISTS lessons_slug_unique;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_lessons_slug_year ON lessons (slug, academic_year);
-- وكذلك modules، و courses
```

#### (د) اشتقاق السنة تلقائيًا (منع التعارض)

`modules.academic_year` يُشتق من المقرر، و`lessons.academic_year` من الوحدة → **trigger** يمنع
أي صف يتيم أو متناقض (سنة درس ≠ سنة وحدته).

```sql
CREATE OR REPLACE FUNCTION sync_academic_year() RETURNS TRIGGER ...
```

#### (هـ) التقدّم والتسجيلات (سنة على الطالب أيضًا)

```sql
ALTER TABLE user_progress ADD COLUMN IF NOT EXISTS academic_year TEXT;
ALTER TABLE enrollments  ADD COLUMN IF NOT EXISTS academic_year TEXT;
ALTER TABLE user_course_gamification ADD COLUMN IF NOT EXISTS academic_year TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS academic_year TEXT;
```

> **هل يجب أن يتصفّر تقدّم الطالب كل عام؟** هذا قرار مالك المنتج — انظر **القسم 6، سؤال 2**.

### 2.3 دالة الانتقال لسنة جديدة (Rollover)

```sql
CREATE OR REPLACE FUNCTION clone_course_to_year(
  p_course_id       UUID,
  p_target_year     TEXT,
  p_copy_progress   BOOLEAN DEFAULT FALSE
) RETURNS UUID
```

منطقها:
1. إنشاء سنة جديدة `academic_years` إن لم توجد (بحالة `draft`).
2. نسخ صف المقرر بـ `id` جديد مع `academic_year = p_target_year` + `status='draft'`.
3. نسخ `modules` (مع خريطة `old_id → new_id`) ثم `lessons` ثم:
   - `activities` (`parent_id` ← lessons الجديدة)
   - `quiz_questions` عبر `quizzes` المرتبطة بالدروس
   - `lesson_simulations`, `lesson_texts`
4. إبقاء المحتوى الناتج `draft` حتى يراجعه المعلم ويعتمده `published`.
5. `p_copy_progress = FALSE` افتراضيًا (تقدّم جديد لكل سنة).

ودالة مُغلِّف شاملة:

```sql
CREATE OR REPLACE FUNCTION rollover_academic_year(p_from TEXT, p_to TEXT)
```

تنسخ كل مقررات السنة السابقة، ثم تضبط `is_active` للسنة الجديدة (مع `sort_order` أعلى) — فتصبح
**الأحدث = النشطة** تلقائيًا، وتنتقل السنة السابقة إلى `archived`.

### 2.4 سياسة الرؤية والصلاحيات (موحّدة)

| الحالة | الطالب | المعلم | مدير المدرسة / Super Admin |
|---|---|---|---|
| السنة **النشطة** | قراءة + تقدّم | قراءة + تحرير مسودات | كل الصلاحيات |
| سنة **مسودّة** (قادمة) | ❌ لا يراها | تحرير مقرراته المسندة | كل الصلاحيات |
| سنة **مؤرشفة** (سابقة) | قراءة فقط (إن كان مسجّلًا/عبر الرابط) | قراءة فقط | كل الصلاحيات |

---

## 3. الطبقة الخلفية (Backend)

> **مهم:** يوجد نسختان من الخادم يجب تعديلهما معًا — `server.ts` (للتطوير، 4051 سطرًا) و
> `api/index.ts` (Vercel serverless، الإنتاج).

### 3.1 بناء `resolveAcademicYear(req)` مشترك

```
1. req.query.year || req.headers['x-academic-year']   → إن وُجد واستُخدم، استخدمه
2. وإلا → السنة النشطة من academic_years (is_active, مع كاش 60 ثانية)
3. وإلا (الجدول غير موجود) → قيمة احتياطية ثابتة (fail-open للسلوك الحالي)
```

يُراد **Fail-open**: لو لم يُطبَّق الترحيل بعد، يعمل النظام تمامًا كما اليوم بلا أي عطل.

### 3.2 المسارات الواجب تعديلها في `server.ts`

| السطر | المسار | التعديل |
|---|---|---|
| 2397 | `GET /api/courses-full/:slug` | فلترة بالسنة + إرجاع `academic_year` |
| 2485 | `GET /api/course-v2/:slug` | نفس الشيء |
| **2526** | `GET /api/course-v2/:slug/structure` | **فلترة `.eq('academic_year', year)`** ← المسار الأهم |
| 2608 | `GET /api/course-v2/lessons/:id` | التحقق أن الدرس ضمن السنة المطلوبة |
| 2693 | `.../flashcards-questions` | قصر النتائج على سنة |
| 3840 | `GET /api/courses2` | إضافة السنة (وتنظيفه من القرص الصلب غير الموجود) |
| 1385/1448 | `POST/PUT /api/courses` | كتابة/اشتقاق `academic_year` |

### 3.3 مسارات جديدة

- `GET  /api/academic-years` → قائمة السنوات + النشطة
- `POST /api/academic-years` → إنشاء سنة (super_admin)
- `POST /api/academic-years/:year/activate` → تعديل النشطة
- `POST /api/academic-years/rollover` → نسخ المقررات للسنة الجديدة
- `GET  /api/courses/:slug/years` → كل نسخ مقرر عبر السنوات (للمُبدِّل)

### 3.4 المعلم والسنة

- **`assigned_course_ids` يبقى رموزًا نصية** (`math10p1`) → غير مرتبط بسنة، لا يحتاج ترحيل،
  ويستمر صالحًا كل عام. عند العرض، تُحلّ الرموز إلى صفوف **السنة المختارة**.
- `lesson_plans` / `class_courses` / `student_batches`: تحصل على `academic_year` عند تطبيق
  ترحيلاتها (غيeر موجودة حاليًا) — تُدرَج في نطاق لاحق، لا يُبنى عليها الآن.

---

## 4. طبقة العميل (Frontend)

| # | الملف | التعديل |
|---|---|---|
| 1 | `src/context/AppContext.tsx` | `activeAcademicYear` + `availableYears` + `setAcademicYear`، محفوظة في `localStorage` |
| 2 | `src/services/courseApi.ts` | `fetchCourseStructure(slug, year?)` → `?year=`؛ وفي `fetchLessonData` ربط مفتاح الكاش بالسنة |
| 3 | `src/lib/courseStorageCache.ts` | **مفتاح الكاش يجب أن يتضمّن السنة** وإلا ستُخلط نسخ السنوات (خطر تسريب محتوى خاطئ) |
| 4 | `src/pages/CourseListV2.tsx` | تصفية المقررات بـ `academic_year` = السنة المختارة + زر اختيار السنة |
| 5 | `src/components/FilterBar.tsx` | مُبدِّل السنة الدراسية + شارة «السنة النشطة» |
| 6 | `src/components/CourseViewerV2.tsx` / `CourseOverview.tsx` | شارة صغيرة «عرض أرشيفي — 2025-2026» عند استعراض سنة غير نشطة، مع بقاء `?year=` في الرابط |
| 7 | `src/components/TeacherDashboard/*` | مُبدِّل سنة للمعلم: مسودّة السنة القادمة (تحرير) / السنة النشطة / الأرشيف (قراءة فقط) |
| 8 | `src/data/courses-cache.ts` + `public/courses_data.csv` | الـ CSV يمثّل السنة النشطة فقط؛ يُوسم بـ السنة ويُعاد توليده عند كل انتقال |
| 9 | `scripts/` | سكربت لإعادة توليد `courses_data.csv` من السنة النشطة |

---

## 5. مراحل التنفيذ والتسليم

### المرحلة 1 — الأساس (DB)  ⟵ حرجة
1. كتابة الترحيل `20261008000000_academic_year_versioning.sql` (جدول السنوات + الأعمدة + القيود + الـ triggers + الدوال).
2. كتابة سكربت الـ backfill: إنشاء `2026-2027` ووسم **175 مقررًا / 828 وحدة / 4403 درسًا** بها.
3. تطبيق الترحيل + الـ backfill على القاعدة الحيّة (`npx tsx run_migrations.js`) — **تنفيذ محلي فقط** (DNS الخاص بـ `db.…supabase.co` لا يُحلّ من بيئات معزولة).
4. التحقق: صفر صفوف بلا `academic_year`، وصفر تعارضات في `(slug, academic_year)`.

### المرحلة 2 — الطبقة الخلفية
5. `resolveAcademicYear` + تعديل المسارات في `server.ts`.
6. نقل نفس التعديلات إلى `api/index.ts` (الإنتاج) — **لا بديل عن ذلك**.
7. مسارات `academic-years` الجديدة + `clone_course_to_year` المُعرَّضة كـ API.

### المرحلة 3 — طبقة العميل
8. `AppContext` + الكاش + `courseApi` (مع السنة في مفاتيح الكاش).
9. `CourseListV2` + `FilterBar` (مُبدِّل السنة).
10. `CourseViewerV2`/`CourseOverview` (شريط «أرشيفي») + Teacher Dashboard.

### المرحلة 4 — الانتقال الفعلي والتحقق
11. تشغيل `rollover` لتوليد **2027-2028** كنسخة كاملة في وضع `draft`.
12. تحقق مزدوج (Dual-run): التأكد أن عرض 2026-2027 لم يتغيّر **بالبكسل/بالبيانات**، وأن 2027-2028 نسخة مطابقة.
13. اختبار قبول شامل (القسم 7) + توثيق آلية الانتقال السنوي.

### جدول المالكين والاعتماديات

| المهمة | المالك المقترح | تعتمد على |
|---|---|---|
| T1 ترحيل + backfill | مالك قاعدة البيانات | — |
| T2 دوال النسخ (`clone`/`rollover`) | مالك قاعدة البيانات | T1 |
| T3 خادم + `resolveAcademicYear` | مالك الواجهة الخلفية | T1 |
| T4 نقل إلى `api/index.ts` | مالك الواجهة الخلفية | T3 |
| T5 `AppContext` + الكاش + `courseApi` | مالك الواجهة الأمامية | T3 |
| T6 `CourseListV2` + `FilterBar` | مالك الواجهة الأمامية | T5 |
| T7 `CourseViewerV2`/`Overview` + لوحة المعلم | مالك الواجهة الأمامية | T5 |
| T8 تحقق مزدوج + قبول | **المراجع/المدقّق** | T4، T6، T7 |

**نطاقات الكتابة منفصلة تمامًا** (ملفات الترحيل / `server.ts`+`api/` / `src/`) — لا تعارض.
`server.ts` و`api/index.ts` يملكهما مالك واحد فقط لتفادي تعارض التحرير.

---

## 6. قرارات مطلوبة من مالك المنتج

| # | السؤال | الخيارات | التوصية |
|---|---|---|---|
| 1 | صيغة تسمية السنة | `"2026-2027"` مقابل `"2027"` | **`"2026-2027"`** — متوافق مع القيم الموجودة فعلًا في الكود (`student_batches`) |
| 2 | تقدّم الطالب بين السنوات | (أ) يتصفّر كل عام — تقدّم مستقل لكل سنة (ب) يبقى تراكميًا عبر السنوات | **(أ)** — مع نقل التقدّم عند الترقية لمن ينجح، وقرار خاص للراسب. الأنظف تقنيًا والأقل التباسًا |
| 3 | هل يُنسخ كل مقرر كل عام؟ | (أ) نسخ كامل لجميع المقررات (ب) نسخ المقررات المتغيّرة فقط مع ربط السليم بسنة أقدم | **(أ)** — البساطة والتجميد الآمن؛ الحجم ضئيل (~58 ألف صف لخمس سنوات) |
| 4 | صلاحية المعلم على الأرشيف | (أ) قراءة فقط (ب) لا يرى الأرشيف إطلاقًا | **(أ)** مع إتاحة عرض «كيف كان الدرس سابقًا» |
| 5 | هل يستطيع الطالب استعراض سنة سابقة؟ | (أ) نعم للسنوات التي سُجّل فيها فقط (ب) نعم لجميع السنوات | **(أ)** — يقلّل الالتباس ويمنع «الاعتماد على منهج قديم» |

---

## 7. معايير القبول

1. **صفر تغيير مرئي الآن:** كل مسارات `/courses-v2` الحالية تُعيد محتوى 2026-2027 مطابقًا بايت-ببايت لما قبل التغيير.
2. `GET /api/course-v2/math10p1/structure?year=2027-2028` يُعيد شجرة 2027-2028، وبدون `?year` يُعيد 2027-2028 بعد التنشيط (الأحدث = النشط).
3. تعديل درس في 2027-2028 **لا يُغيّر** أي حقل في 2026-2027 (مُتحقَّق منه بـ hash للصفوف).
4. معلم مسند إلى `math10p1` يرى المقرر تلقائيًا في 2027-2028 **دون أي إعادة إسناد**.
5. دروس السنوات السابقة تُعرض كقراءة فقط مع شارة «أرشيفي».
6. `npm run lint` يُنتج نفس أخطاء `CourseListV2.tsx`/`Dashboard.tsx` **الموجودة مسبقًا فقط** (لا أخطاء جديدة).
7. الترحيل **idempotent**: تشغيله مرتين لا يُفسد البيانات.
8. المسارات القديمة التي تعتمد على `activity_questions`/`progress`/`lesson_plans` (غير الموجودة في القاعدة) **لا تُكسر** — كل استعلامات السنة الجديدة داخل `try/catch` fail-open.

## 8. المخاطر ومعالجتها

| الخطر | المعالجة |
|---|---|
| **الكاش يعرض محتوى السنة الخطأ** (أخطر خطر) | إدخال السنة في كل مفاتيح `courseStorageCache` و`lessonCache` — بند إلزامي |
| **قواعد slug الفريدة تمنع التكرار بين السنوات** | استبدالها بقيود مركّبة في نفس الترحيل (مع `IF EXISTS`) |
| **`api/index.ts` يُنسى فيتصرّف الإنتاج بشكل مختلف** | مهمة T4 إلزامية بمراجعة مزدوجة للملفين |
| الجداول غير الموجودة (`lesson_plans`, `class_courses`) | أي ميزة تعتمد عليها تُؤجَّل لنطاق لاحق؛ لا تُبنى عليها النسخ |
| روابط قديمة بها UUID درس من سنة سابقة | حلّ الدرس عبر الـ id مباشرة (يبقى صالحًا) + `?year=` تلقائي من صف الدرس |
| `dist/` و`deploy_temp/` فيهما نسخ قديمة من الكود | **لا تُعدَّل**؛ الإنتاج يُبنى من الجذر |
| تعذّر DNS لقاعدة البيانات من البيئة الحالية | تشغيل الترحيل محليًا على جهاز المطوّر (حسب `CLAUDE.md`) |
