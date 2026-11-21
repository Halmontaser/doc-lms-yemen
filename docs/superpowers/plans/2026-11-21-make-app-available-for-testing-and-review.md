# Make App Available for Testing, App Review, and Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve why the Google Play app is currently unavailable for testing and review, attach authorized tester lists, configure country targeting, clear console blockers, and trigger official Google review and tester distribution.

**Architecture:** A staged dual-track resolution process: (1) enable immediate, zero-review tester installation via the Internal Testing track by linking tester email lists and distributing the direct opt-in URL, and (2) unlock Closed Testing (`alpha`) for formal Google review by setting country availability, validating store listings, clearing pending declarations in App Content, and sending all staged changes for review via Publishing Overview.

**Tech Stack:** Google Play Developer API (v3, Node.js/TypeScript OAuth2 Service Account), Google Play Console UI, Expo SDK 52 / Android SDK 36 Native bundle, Vercel Production (`lms-yemen.com`).

**Spec:** Google Play Store Policy (Nov 2023 20-tester closed testing rules, target API level 35/36 mandate, Managed Publishing workflow).

## Global Constraints

- Package Name: `com.lmsyemen.expo`
- Target SDK: 36 (Android 16 Native) - Version Code: `6`
- Active Tracks: `internal` and `alpha` (Both currently completed with Version 6)
- Service Account Key: `lms-yemen-expo/secrets/google-play-api-key.json`
- Privacy Policy Live Endpoint: `https://lms-yemen.com/privacy-policy.html` and `https://lms-yemen.com/web/privacy-policy.html`
- Tester Opt-In URL: `https://play.google.com/apps/testing/com.lmsyemen.expo`
- Secrets strictly git-ignored; zero plain-text credentials in logs or public commits.

## Review Focus

1. **"App not available for this account" error on Opt-in URL:** Caused when tester Google account email is not in an active, checked email list under Console > Internal testing > Testers.
2. **"We're sorry, the requested URL was not found on this server" on Play Store link:** Caused when tester attempts to access `play.google.com/store/apps/details?id=com.lmsyemen.expo` BEFORE clicking "Become a tester" on the opt-in URL.
3. **Closed Testing track invisible to testers:** Caused because Closed Testing (`alpha`) releases must be reviewed and approved by Google reviewers before becoming active.
4. **"Send changes for review" button grayed out / disabled:** Caused by pending App Content declarations (e.g. Advertising ID declaration answer, Financial Features declaration) or missing Country selection.
5. **Vercel Legal redirect vs direct static HTML:** Ensured static HTML files at `https://lms-yemen.com/privacy-policy.html` and `/web/privacy-policy.html` return HTTP 200 without SPA client routing interference.

---

### Task 1: Verify & Audit Live Google Play API State

**Files:**
- Test / Query: `scripts/check-google-play-status.ts`

**Interfaces:**
- Consumes: `lms-yemen-expo/secrets/google-play-api-key.json`
- Produces: JSON dump of live tracks (`internal`, `alpha`), release version codes, tester group status, and listing text.

- [ ] **Step 1: Execute the live status script to verify Version Code 6 and track health**

```bash
npx tsx scripts/check-google-play-status.ts
```

Expected: Both `internal` and `alpha` report `versionCodes: ["6"]`, `status: "completed"`. Listings for `ar` and `en-US` verified. Confirm `testers: {}` confirming no email list is attached.

- [ ] **Step 2: Commit audit script updates**

```bash
git add scripts/check-google-play-status.ts
git commit -m "chore: update google play status audit script"
```

---

### Task 2: Enable Immediate Tester Access via Internal Testing (Zero Review Delay)

Internal testing requires NO review from Google and is active within minutes.

**Files:**
- Google Play Console: `https://play.google.com/console/`

**Interfaces:**
- Consumes: Tester Gmail addresses (e.g., developer, QA, stakeholders).
- Produces: Active Internal Testing track with authorized testers able to install immediately.

- [ ] **Step 1: Open Internal Testing Testers Tab in Google Play Console**
  - Navigate to **[Google Play Console](https://play.google.com/console/)**.
  - Select app **LMS Yemen منصة اليمن التعليمية** (`com.lmsyemen.expo`).
  - In left menu under **Testing** (الاختبار), click **Internal testing** (الاختبار الداخلي).
  - Click on the **Testers** tab (المختبرون) at the top.

- [ ] **Step 2: Create or Select Email List**
  - Under **Email lists** (قوائم العناوين الإلكترونية):
    - If no list exists: click **Create email list** (إنشاء قائمة عناوين إلكترونية).
    - Enter list name: `LMS-Internal-Testers`.
    - Enter tester Google email(s) (comma-separated or one per line).
    - Click **Save changes** (حفظ التغييرات).
  - **CRITICAL STEP:** Ensure the **checkbox next to the list name is CHECKED** (محددة).
  - In **Feedback URL or email address**, enter: `support@lms-yemen.com`.
  - Click **Save changes** (حفظ التغييرات) at the bottom right.

- [ ] **Step 3: Copy and Verify the Internal Opt-In Link**
  - Scroll down to **How testers join your test** (كيفية انضمام المختبرين إلى الاختبار).
  - Copy the link: `https://play.google.com/apps/testing/com.lmsyemen.expo`.

---

### Task 3: Configure Closed Testing Track (`alpha`) & Country Availability

Closed testing is the formal track used for the 20-tester 14-day production requirement.

**Files:**
- Google Play Console: `https://play.google.com/console/`

**Interfaces:**
- Consumes: Target countries list (Yemen + worldwide).
- Produces: Enabled Closed Testing track ready for Google Review.

- [ ] **Step 1: Set Country Availability**
  - In left menu, click **Closed testing** (الاختبار المغلق).
  - Click on the **Countries/regions** tab (البلدان/المناطق).
  - Click **Add countries/regions** (إضافة بلدان/مناطق).
  - Select **Yemen** (اليمن) and any other desired countries (or select all 177 countries).
  - Click **Save** (حفظ).

- [ ] **Step 2: Attach Tester List to Closed Testing**
  - Click on the **Testers** tab (المختبرون) in Closed testing.
  - Check the checkbox for the tester email list (e.g. `LMS-Internal-Testers` or dedicated closed testers group).
  - Set Feedback email: `support@lms-yemen.com`.
  - Click **Save changes** (حفظ التغييرات).

---

### Task 4: Complete Pending App Content Declarations in Console

Before Google permits review submission, all mandatory declarations under "App content" must be marked completed.

**Files:**
- Google Play Console: Policy and programs > App content (محتوى التطبيق)

**Interfaces:**
- Consumes: App feature declarations.
- Produces: Clean status with 0 pending policy blockers.

- [ ] **Step 1: Declare Advertising ID (AD_ID)**
  - Go to **App content** (محتوى التطبيق) in left navigation.
  - Locate **Advertising ID** (معرّف الإعلانات).
  - Click **Start** or **Manage**.
  - Question: *"Does your app use advertising ID?"* -> Select **No** (لا).
  - (Reason: In Version 6, `com.google.android.gms.permission.AD_ID` has been completely removed from AndroidManifest.xml).
  - Click **Save**.

- [ ] **Step 2: Declare Financial Features**
  - In **App content**, locate **Financial features** (الميزات المالية).
  - Question: *"Does your app provide financial features?"* -> Select **My app doesn't provide any financial features** (لا يوفر تطبيقي أي ميزات مالية).
  - Click **Save**.

- [ ] **Step 3: Verify Privacy Policy Link in Console**
  - In **App content** > **Privacy policy** (سياسة الخصوصية).
  - Verify URL is set to: `https://lms-yemen.com/privacy-policy.html`.
  - Click **Save**.

- [ ] **Step 4: Verify Data Safety (أمان البيانات) & Target Audience (الجمهور المستهدف)**
  - Ensure Data Safety is completed (App collects Name, Email for authentication; no data shared with third parties; encrypted in transit).
  - Ensure Target Audience is declared (e.g. 13+ or all ages appropriate).

---

### Task 5: Submit Track & Changes for Official Google Review (Publishing Overview)

**Files:**
- Google Play Console: **Publishing overview** (نظرة عامة على النشر)

**Interfaces:**
- Consumes: Staged changes from Version 6 release, Closed testing, Store listings, and App content declarations.
- Produces: Google Play review status `In review` (قيد المراجعة).

- [ ] **Step 1: Open Publishing Overview**
  - In the left sidebar of Google Play Console, click **Publishing overview** (نظرة عامة على النشر) at the very top.
  - Inspect the table under **Changes ready to send for review** (تغييرات جاهزة للإرسال للمراجعة).
  - You should see:
    - Release: `1.0.0 (Code 6 - SDK 36)` on Closed testing (`alpha`)
    - Store listing updates (Arabic & English descriptions)
    - App content declaration changes

- [ ] **Step 2: Click "Send changes for review"**
  - Click the blue button at top right: **Send changes for review** (إرسال التغييرات للمراجعة) or **Send 1 change for review**.
  - In the confirmation modal, click **Send for review** (إرسال للمراجعة).
  - The status will immediately change to: **In review** (قيد المراجعة).

---

### Task 6: Tester Acceptance and Installation Protocol

**Files:**
- Tester Android mobile device or desktop browser

**Interfaces:**
- Consumes: Direct opt-in testing link.
- Produces: Successful download and execution of Version 6 APK/AAB on tester device.

- [ ] **Step 1: Open Testing Opt-In Link on Tester's Account**
  - Log in to the tester's Google Account on Google Chrome.
  - Navigate to: `https://play.google.com/apps/testing/com.lmsyemen.expo`.

- [ ] **Step 2: Click "Become a tester"**
  - On the web page, confirm the button **Become a tester** (الانضمام إلى برنامج الاختبار) is clicked.
  - The page will display: *"You are now a tester"* (أنت الآن مختبِر).

- [ ] **Step 3: Install the App from Google Play**
  - Click the link on the page: **Download it on Google Play** (تنزيل التطبيق من Google Play).
  - The Google Play Store app opens directly to `LMS Yemen منصة اليمن التعليمية`.
  - Tap **Install** (تثبيت).
  - Verify app launches cleanly, connects to `https://lms-yemen.com`, and loads offline assets.
