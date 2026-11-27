# الدليل الشامل لإعداد وتقديم تطبيق LMS Yemen على متجر Apple App Store
## Apple App Store Connect Submission & Review Readiness Guide (`v1.0.4` Build `10`)

> [!IMPORTANT]
> هذا الدليل يطابق 100% إعدادات `lms-yemen-expo/app.json` (`privacyManifests`, `ITSAppUsesNonExemptEncryption: false`, `infoPlist`) ووثيقة الخصوصية وشروط الاستخدام (`v2026.3`) لتجنب أي رفض أو ملاحظات من فريق Apple App Review.

---

## 1. معلومات التطبيق الأساسية في App Store Connect

| الحقل | القيمة المعتمدة |
|---|---|
| **Bundle ID** | `com.lmsyemen.expo` |
| **SKU** | `LMS_YEMEN_IOS_104` |
| **Primary Language** | `Arabic` (مع دعم كامل لصفحات الخصوصية بالإنجليزية) |
| **Category** | **Education** (Primary) / **Reference** (Secondary) |
| **Pricing & Availability** | **Free ($0.00)** — لا توجد مشتريات داخل التطبيق (Apple 3.1.1 safe) |

---

## 2. روابط الخصوصية والشروط والدعم (App Information URLs)

- **Privacy Policy URL (Required):** `https://lmsyemen.vercel.app/privacy-policy`
- **Terms of Use / EULA URL (Mandatory for Guideline 1.2 UGC):** `https://lmsyemen.vercel.app/terms-of-service`
- **Support URL (Required):** `https://lmsyemen.vercel.app/account-deletion` (أو صفحة الهبوط الرئيسية `https://lmsyemen.vercel.app`)
- **Marketing URL (Optional):** `https://lmsyemen.vercel.app`

---

## 3. ملصقات خصوصية التطبيق (App Privacy Nutrition Labels)

مطابقة تماماً لملف `PrivacyInfo.xcprivacy` / `privacyManifests` في `lms-yemen-expo/app.json`:

- **Does this app use advertising or cross-app tracking (ATT)?**
  ➔ **No** (`NSPrivacyTracking: false`, zero IDFA)
- **Data Types Collected:**
  1. **Contact Info — Name, Email Address, Phone Number**
     - Purpose: **App Functionality** (Authentication, Password Recovery, Student/Parent Account Linking)
     - Linked to user identity: **Yes**
     - Used for tracking: **No**
  2. **User Content — Other User Content** (Study hub posts, lesson discussion notes — user initiated only)
     - Purpose: **App Functionality**
     - Linked to user identity: **Yes**
     - Used for tracking: **No**
  3. **Diagnostics — Crash Data** (Optional opt-in only via Settings > Privacy; disabled by default)
     - Purpose: **App Functionality / Analytics**
     - Linked to user identity: **No** (PII scrubbed)
     - Used for tracking: **No**

---

## 4. إجابات التصنيف العمري والتصدير (Age Rating & Export Compliance)

- **Export Compliance (`ITSAppUsesNonExemptEncryption`):**
  ➔ Configured as `false` in `Info.plist` (uses standard iOS HTTPS/TLS only — no manual encryption compliance upload delay).
- **Content Descriptions & Age Rating:**
  - Restricted Sexual/Nudity/Alcohol/Gambling/Violence: **None**
  - Unrestricted Web Access: **No** (allowlisted educational domains only)
  - User-Generated Content (Student Hub / Lesson Notes): **Yes (12+ / 17+ per Apple UGC table)** with **EULA zero-tolerance clause, Profanity filter, Report button, Instant User Block button, and 24-hour moderation SLA**.
- **In-App Account Deletion (Guideline 5.1.1(v)):**
  - Directly accessible in 2 taps inside mobile shell via top **🛡️ button** (or Menu ➔ Settings ➔ `الخصوصية والصلاحيات` ➔ `طلب حذف الحساب والبيانات نهائياً`).
  - Deletion clears `profiles`, user UGC (`social_posts`, `social_comments`, `notes`), `user_consents`, and deletes auth record from `auth.users`.

---

## 5. ملاحظات فريق المراجعة (App Review Notes — Copy/Paste)

```text
Thank you for reviewing LMS Yemen (Smart Digital School).

1. IN-APP ACCOUNT DELETION (Guideline 5.1.1(v)):
Tap the top shield icon (🛡️) or open Settings -> Privacy & Permissions -> "طلب حذف الحساب والبيانات نهائياً" (Delete Account Permanently). Bilingual public portal: https://lmsyemen.vercel.app/account-deletion

2. USER-GENERATED CONTENT SAFETY (Guideline 1.2):
All users accept our EULA with zero tolerance for objectionable content. Every community post and lesson note features an immediate Report Content (Flag) button (24-hour moderation SLA) and Block User (Ban) button that immediately hides content from blocked authors. Profanity screening blocks objectionable posts prior to publish.

3. BUSINESS MODEL & ACCESS (Guideline 3.1.1):
Consumer mobile app access is completely free via Instant Guest Preview, earned in-app Study Points, or pre-provisioned school access codes. There are no external commercial payment links or IAP bypasses inside the iOS/Android binary.

4. INDEPENDENT PLATFORM ATTRIBUTION (Guideline 5.2.1):
LMS Yemen is an independent, non-governmental educational platform providing digital access to publicly available Yemeni textbooks.

5. SIGN-IN & GUEST PREVIEW (Guideline 4.8):
Users can try lessons immediately via Instant Guest Entry or sign in with Email/Password. Third-party OAuth is disabled on native builds.

6. DEMO CREDENTIALS:
Student: demo@test.com / Password123!
Teacher: hossam@lms.com / Password123!
Parent: parent123@lms.com / Password123!
```
