# Update Store Listing & App Content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve Google Play Console blocker ("بطاقة بيانات المتجر لديك لا تصف بوضوح ميزات تطبيقك / Your store listing does not clearly describe your app's features") by deploying rich, compliant, feature-complete store listing metadata directly via Google Play Publisher API and providing exact guidance for App Content (Data Safety, App Access, Target Audience) from `docs/GOOGLE_PLAY_STORE_SUBMISSION_GUIDE.md`.

**Architecture:** Automated API update for Store Listing metadata (Title, Short Description, Full Description in Arabic and English) via OAuth2 Service Account into Google Play Developer API v3, combined with a step-by-step verification protocol for App Content (Data Safety, App Access accounts, Target Audience, Declarations) and Publishing Overview submission.

**Tech Stack:** Google Play Developer API (v3, Node.js/TypeScript), Google Play Console, `docs/GOOGLE_PLAY_STORE_SUBMISSION_GUIDE.md`.

**Spec:** Google Play Store Policy on Store Listing Quality (Clear App Purpose & Feature Descriptions) and Data Safety requirements.

## Global Constraints

- Package Name: `com.lmsyemen.expo`
- App Title: strictly <= 30 characters
- Short Description: strictly <= 80 characters
- Full Description: strictly <= 4000 characters
- Zero claims of being an official government entity; clearly identify as independent interactive learning platform aligned with ministerial curriculum.
- Data Safety Deletion URL: `https://lms-yemen.com/account-deletion.html`
- Privacy Policy URL: `https://lms-yemen.com/privacy-policy.html`

## Review Focus

1. **Character limit overflow on Store Listing:** Title > 30 chars or Short Description > 80 chars triggers immediate API HTTP 400 error.
2. **Generic description rejection:** Google Play flags listings that don't explain concrete features, offline functionality, subjects, and target roles (Students, Teachers, Parents).
3. **App Access credentials for Google Reviewers:** Google reviewers need test accounts (`demo@test.com`, `hossam@lms.com`, `parent123@lms.com`) to evaluate restricted dashboard features.
4. **Data Safety consistency:** Matching declared collected data (Name, Email/Phone, Test activity, Sentry anonymized diagnostics) with code implementation.
5. **Publishing Overview release block:** Clearing the warning so "Send changes for review" becomes active and clickable.

---

### Task 1: Update `scripts/update-store-listings.ts` with Guide-Compliant Descriptions

**Files:**
- Modify: `scripts/update-store-listings.ts`

**Interfaces:**
- Consumes: Metadata definitions from `docs/GOOGLE_PLAY_STORE_SUBMISSION_GUIDE.md`.
- Produces: `STORE_LISTINGS` dictionary with verified character lengths and comprehensive feature descriptions.

- [ ] **Step 1: Write compliant Arabic and English metadata into `scripts/update-store-listings.ts`**
  - Arabic Title: `LMS Yemen - المدرسة الذكية` (25 chars <= 30)
  - Arabic Short Description: `منصة اليمن التعليمية للمناهج والمعامل والاختبارات التفاعلية دون إنترنت.` (71 chars <= 80)
  - Arabic Full Description: Rich breakdown including Offline Mode, Ministerial Question Banks, PhET Science Labs, Offline Sync Engine, Gamification Points, Teacher Portal, and Parent Monitoring.
  - English Title: `LMS Yemen - Smart School` (24 chars <= 30)
  - English Short Description: `Yemen interactive curriculum, labs, and exams with full offline study support.` (77 chars <= 80)
  - English Full Description: Comprehensive English equivalent.

- [ ] **Step 2: Add character count validation assert in the script**
  Verify before API submission:
  - `title.length <= 30`
  - `shortDescription.length <= 80`
  - `fullDescription.length <= 4000`

- [ ] **Step 3: Run the updated script via `npx tsx scripts/update-store-listings.ts`**
  Expected: Authenticated successfully, Edit created, Arabic listing updated (200 OK), English listing updated (200 OK), Edit committed cleanly (200 OK).

- [ ] **Step 4: Commit changes to git**
  ```bash
  git add scripts/update-store-listings.ts
  git commit -m "fix(play-store): update store listings with compliant comprehensive feature descriptions"
  ```

---

### Task 2: Verify Updated Store Listing in Google Play API

**Files:**
- Test / Verify: `scripts/check-google-play-status.ts`

**Interfaces:**
- Consumes: Live Google Play Developer API.
- Produces: JSON confirmation of live committed listings.

- [ ] **Step 1: Run `npx tsx scripts/check-google-play-status.ts`**
  Expected: `listings` reflects the new titles, short descriptions, and full descriptions in Arabic and English.

---

### Task 3: Guide App Content (Data Safety & Reviewer Access) Configuration

**Files:**
- Google Play Console: **App content (محتوى التطبيق)**

**Interfaces:**
- Consumes: Test accounts and Data Safety answers from `docs/GOOGLE_PLAY_STORE_SUBMISSION_GUIDE.md`.
- Produces: 100% completed App Content status with zero blockers.

- [ ] **Step 1: Provide App Access (بيانات دخول الفحص) credentials for Google Reviewers**
  - Account 1 (Student): `demo@test.com` / `Password123!`
  - Account 2 (Teacher): `hossam@lms.com` / `Password123!`
  - Account 3 (Parent): `parent123@lms.com` / `Password123!`
  - Requirement text: No SMS OTP or phone verification needed.

- [ ] **Step 2: Provide Data Safety (أمان البيانات) responses**
  - Data collected: Name, Email/Phone, App activity (Quiz scores/progress), Crash logs (Sentry).
  - Encrypted in transit: Yes (HTTPS/TLS).
  - Deletion URL: `https://lms-yemen.com/account-deletion.html`.

- [ ] **Step 3: Provide Advertising ID and Declarations**
  - Advertising ID: No.
  - Financial features: My app doesn't provide any financial features.
  - Government apps: No.

---

### Task 4: Submit for Official Google Review in Publishing Overview

**Files:**
- Google Play Console: **Publishing overview (نظرة عامة على النشر)**

- [ ] **Step 1: Refresh Publishing Overview in Google Play Console**
  Verify the warning *"بطاقة بيانات المتجر لديك لا تصف بوضوح ميزات تطبيقك"* has disappeared.
- [ ] **Step 2: Click "Send changes for review" (إرسال التغييرات للمراجعة)**
  Confirm changes submitted. Status changes to **In review (قيد المراجعة)**.
