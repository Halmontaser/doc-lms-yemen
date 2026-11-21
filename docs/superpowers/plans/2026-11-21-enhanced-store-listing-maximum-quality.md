# Enhanced Store Listing (Maximum Quality English & Arabic) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permanently resolve the Google Play Console blocker ("بطاقة بيانات المتجر لديك لا تصف بوضوح ميزات تطبيقك") by upgrading the store listing to maximum depth, quality, and clarity in both Arabic and English, utilizing comprehensive feature breakdowns, exact subject lists, offline architecture details, and user role specifications, and deploying it directly via the Google Play Publisher API.

**Architecture:** Automated deployment of comprehensive metadata to Google Play Developer API v3 using `scripts/update-store-listings.ts` with built-in character limit assertions (Title <= 30, Short Description <= 80, Full Description <= 4000), followed by live API verification and clearance of the Google Play Console blocker.

**Tech Stack:** Google Play Developer API (v3, Node.js/TypeScript), Google OAuth2 Service Account (`lms-yemen-expo/secrets/google-play-api-key.json`), `docs/GOOGLE_PLAY_STORE_SUBMISSION_GUIDE.md`.

**Spec:** Google Play Store Metadata & Policy Guidelines (Accurate, detailed, high-quality app descriptions, strict character ceilings: Title 30 chars, Short Description 80 chars, Full Description 4000 chars).

## Global Constraints

- Package Name: `com.lmsyemen.expo`
- Title limit: strictly <= 30 characters
- Short description limit: strictly <= 80 characters
- Full description limit: strictly <= 4000 characters
- Zero misleading or government entity claims; explicit description of educational features, subjects, and offline functionality.
- Support Email: `support@lms-yemen.com`
- Website: `https://lms-yemen.com`

## Review Focus

1. **Title and Short Description character bounds:** Arabic title must be <= 30 chars, short description <= 80 chars; English title <= 30 chars, short description <= 80 chars. Any breach causes HTTP 400 failure in Google Play Publisher API.
2. **Explicit feature descriptions addressing Google's flag:** Must explicitly detail:
   - 1. Offline Mode (Airplane Mode local textbook reading)
   - 2. Question Banks & Ministerial Exams (9th Grade & Secondary, practice & mock test modes)
   - 3. 3D PhET Interactive Science Labs (Physics, Chemistry, Biology)
   - 4. Offline-First Sync Engine (auto-queue and sync upon reconnection)
   - 5. Gamification (points, badges, leaderboards)
   - 6. Teacher Portal (lesson planning, exam studio, tutoring)
   - 7. Parent Dashboard (progress monitoring, study hours)
   - 8. Low-Bandwidth/3G Performance Optimization
3. **Clean API commit:** Must obtain an active edit ID, update both `ar` and `en-US` listings, commit the edit session with HTTP 200, and leave no lingering dangling edit sessions.
4. **Console warning clearance:** Verify that the warning in Publishing Overview is fully satisfied.

---

### Task 1: Update `scripts/update-store-listings.ts` with Maximum Quality Content

**Files:**
- Modify: `scripts/update-store-listings.ts`

**Interfaces:**
- Consumes: Rich metadata constants for `ar` and `en-US`.
- Produces: Executable deployment script with automated length validation.

- [x] **Step 1: Embed maximum-quality Arabic metadata**
  - Title: `LMS Yemen - المدرسة الذكية` (25 chars)
  - Short Description: `منصة اليمن التعليمية للمناهج والمعامل والاختبارات التفاعلية دون إنترنت.` (71 chars)
  - Full Description: Comprehensive 8-pillar educational breakdown (~2,800 characters).

- [x] **Step 2: Embed maximum-quality English metadata**
  - Title: `LMS Yemen - Smart School` (24 chars)
  - Short Description: `Yemen interactive curriculum, labs, and exams with full offline study support.` (77 chars)
  - Full Description: Comprehensive 8-pillar educational breakdown in English (~3,100 characters).

- [x] **Step 3: Add pre-flight validation assertions**
  Ensure script validates:
  ```typescript
  for (const [lang, listing] of Object.entries(STORE_LISTINGS)) {
    if (listing.title.length > 30) throw new Error(`${lang} title exceeds 30 chars: ${listing.title.length}`);
    if (listing.shortDescription.length > 80) throw new Error(`${lang} shortDescription exceeds 80 chars: ${listing.shortDescription.length}`);
    if (listing.fullDescription.length > 4000) throw new Error(`${lang} fullDescription exceeds 4000 chars: ${listing.fullDescription.length}`);
  }
  ```

---

### Task 2: Deploy and Commit Listings to Google Play Developer API

**Files:**
- Execute: `scripts/update-store-listings.ts`

- [x] **Step 1: Execute the update script**
  Run: `npx tsx scripts/update-store-listings.ts`
  Expected:
  - Pre-flight checks pass.
  - Authenticated via Google OAuth2.
  - New Edit session created.
  - `ar` listing updated: HTTP 200 OK.
  - `en-US` listing updated: HTTP 200 OK.
  - Edit committed: HTTP 200 OK.

- [x] **Step 2: Verify live listing status via API**
  Run: `npx tsx scripts/check-google-play-status.ts`
  Expected: Listings array returns the updated detailed descriptions for both `ar` and `en-US`.

---

### Task 3: Commit Codebase and Document Walkthrough

**Files:**
- Modify: `walkthrough.md`
- Git commit

- [x] **Step 1: Commit the updated script to git**
  ```bash
  git add scripts/update-store-listings.ts docs/superpowers/plans/2026-11-21-enhanced-store-listing-maximum-quality.md
  git commit -m "feat(store-listing): deploy enhanced maximum-quality arabic and english descriptions to google play"
  ```

- [x] **Step 2: Update walkthrough artifact**
  Update `walkthrough.md` with the new listing status, character counts, and verification proof.
