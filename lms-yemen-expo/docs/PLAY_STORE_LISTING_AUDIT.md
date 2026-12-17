# Google Play Store Listing & Graphics Readiness Audit — com.lmsyemen.expo

> **Verdict: NOT READY for a production rollout.** Listing text is compliant, but the live store listing is protected by **10 blocking gaps**: empty production draft, 0/12 testers, duplicate/login-only screenshots, unverified App-content declarations, and a non-compliant store icon. See the ranked blockers and the remediation checklist below.

> **Path note.** All paths in this document are relative to the repo root `E:\Books\lms_yemen`. The deliverable was requested at `../docs/PLAY_STORE_LISTING_AUDIT.md`; that location is outside this session's write sandbox (workspace-write → `lms-yemen-expo/`), so the file is delivered at `lms-yemen-expo/docs/PLAY_STORE_LISTING_AUDIT.md`. Move it to `docs/` on the dev host if that is preferred.

| Field | Value |
| --- | --- |
| App | **LMS Yemen / المدرسة الرقمية الذكية** |
| Package | `com.lmsyemen.expo` |
| Live tracks (Play Developer API v3, read 2026-12-10) | internal `1.0.10 (16)` completed · alpha `1.0.11 (17)` completed · beta `1.0.11 (17)` completed (+ orphan draft) · custom `harby audence` draft · **production = draft with no versionCode** |
| Play store URL state | `https://play.google.com/store/apps/details?id=com.lmsyemen.expo` → **HTTP 404 (not publicly available)** |
| Audit date | 2026-12-10 |
| Auditor | store-audit (delegated subagent) |
| Play API snapshot | read-only edit session `13737304674816956986` created, fully read, then **deleted with 0 commits** |
| Artifacts inspected | `google-play-assets/` (5 files), `lms-yemen-expo/scratch/play-status.json`, 3 gate suites, 2 Play scripts, `lms-yemen-expo/app.json`, Android manifest/gradle, privacy + deletion pages, live HTTPS endpoints |
| Files written by this audit | **only this document** |

---

## 1. Status table

Legend: **PASS** = verified compliant · **FAIL** = verified non-compliant / defect · **BLOCKER** = release cannot proceed (or cannot be verified) until resolved.

### 1.1 Store listing text (live API read, ar + en-US)

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | ar title ≤ 30 chars | **PASS** | 26 code points — `LMS Yemen - المدرسة الذكية` |
| 2 | ar shortDescription ≤ 80 | **PASS** | 71 code points |
| 3 | ar fullDescription ≤ 4,000 | **PASS** | 3,049 code points (3,061 UTF-16 units), 49 line breaks, 13 emoji |
| 4 | en-US title ≤ 30 | **PASS** | 24 code points — `LMS Yemen - Smart School` |
| 5 | en-US shortDescription ≤ 80 | **PASS** | 78 code points |
| 6 | en-US fullDescription ≤ 4,000 | **PASS** | 3,444 code points (3,456 UTF-16 units) |
| 7 | Listing text encoding integrity | **PASS** | live API returns **0 U+FFFD** in both locales. (The scratch dump contains 4×U+FFFD in the ar text — a dump/encoding artifact, *not* live corruption; see §2.3) |
| 8 | Default language + contact details | **PASS** | `defaultLanguage: ar`, `contactEmail: support@lms-yemen.com` |
| 9 | Store contact website uses HTTPS | **FAIL** | live value is `http://lms-yemen.com` (redirects to https, but should be stored as https) |
| 10 | Listing describes concrete features (prior rejection reason) | **PASS** | both full descriptions enumerate offline mode, question banks, PhET labs, sync, gamification, teacher/parent portals |
| 11 | Title vs in-app brand name consistency | **FAIL** (minor) | in-app name is `المدرسة الرقمية الذكية` (`lms-yemen-expo/app.json:3`) vs store `المدرسة الذكية`. Not fixable by renaming under the 30-char limit (`LMS Yemen - ` + full name = 33) — keep the title, document the variance |

### 1.2 Graphics (local files + live Play uploads)

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 12 | App icon exactly 512×512 | **PASS** | 512×512 PNG (see #13 for bit depth) |
| 13 | App icon is a **32-bit PNG with alpha** | **FAIL** | `google-play-icon-512x512.png` is **24-bit RGB, no alpha channel**; Play spec requires a 32-bit PNG with alpha. Live Play icon sha1 `2472dccd…b92193` is byte-identical to this file, so the non-compliant file is what is published |
| 14 | Icon ≤ 1 MB | **PASS** | 100,401 bytes |
| 15 | Icon visual quality (no baked plate / consistent with launcher icon) | **FAIL** | opaque white plate 333×383 px (bbox `[90,64]–[422,446]` = 48.7 % of canvas) over navy `#020617`; differs from the adaptive launcher icon `lms-yemen-expo/assets/adaptive-icon.png` (book on navy, no plate) |
| 16 | Feature graphic exactly 1024×500 | **PASS** | 1024×500, PNG 24-bit RGB, 222,042 bytes (≤ 15 MB). Live Play feature graphic sha1 `a383b2e0…c3e8fc67` matches this file |
| 17 | Feature graphic allowed format | **PASS** | 24-bit PNG (no alpha) is valid for feature graphics |
| 18 | Feature graphic claims are accurate | **FAIL** | badge reads **`منصة التعليم الذكية الرسمية`** ("the official smart-education platform") while the legal charter declares the platform **independent / non-governmental** (`src/docs/privacyPolicyContent.ts:50-54`) and the Play "Government apps" answer must be **No** — misrepresentation risk under Play's Deceptive Behaviour policy. The 🇾🇪 emoji also rasterises as the letters "YE" on Windows (visible artifact) |
| 19 | Screenshot pixel sizes within 320–3840 px | **PASS** | all 1080×1920 |
| 20 | Screenshot aspect ratio ≤ 2:1 | **PASS** | 1920 / 1080 = 1.777 |
| 21 | Screenshot format / size | **PASS** | 24-bit PNG (no alpha), 90,181–90,182 bytes each (≤ 8 MB) |
| 22 | ≥ 2 **distinct** phone screenshots | **BLOCKER** | only **1 unique screen** exists: `screenshot-2-simulators.png` and `screenshot-3-auth.png` are **byte-identical** (same SHA-256 `37872b31…`); `screenshot-1-courses.png` differs from screenshot-2 by **5 pixels** (bbox `[353,1022]–[727,1025]`, 0.0002 %) — all three are the same login page |
| 23 | Live Play phone screenshots are the same duplicates | **BLOCKER** | live `phoneScreenshots` has exactly 2 images, sha1 `e26c9743…` (= screenshot-1) and `1447b0b0…` (= screenshot-2 = screenshot-3) → the store shows two near-identical authentication screens |
| 24 | Screenshots show real app functionality (courses / labs / quizzes) | **FAIL** | all captures show the auth screen; filenames claim `courses`/`simulators` but content is the login form; capture came from the **web build** (footer link `تحميل التطبيق (APK)` is web-only, no Android status/nav bar) |
| 25 | Screenshot composition / full-bleed quality | **FAIL** | app UI occupies only 388×775 px = **35.9 % width × 40.4 % height** of the 1080×1920 canvas (dark letterbox ≈64 % of width) |
| 26 | 7-inch tablet screenshots | **FAIL** (recommended) | live `sevenInchScreenshots` = **0 images**; no local asset exists |
| 27 | 10-inch tablet screenshots | **FAIL** (recommended) | live `tenInchScreenshots` = **0 images**; no local asset exists |
| 28 | Promo video / TV banner | PASS (n/a) | `tvBanner` = 0 (optional) |
| 29 | Artwork uploaded to Play and in sync with repo | **PASS** | ar locale: icon 1, feature graphic 1, phone screenshots 2 — all sha1-identical to `google-play-assets/`. en-US locale: 0 images (falls back to ar creatives) |
| 30 | Localized (en-US) graphics | **FAIL** (minor) | the English store page will display Arabic-only creatives |

### 1.3 Release, SDK, permissions, build

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 31 | Production track has a shippable release | **BLOCKER** | production release is `{"status":"draft"}` with **no versionCode / no name**; store URL → **404** |
| 32 | Version alignment app.json ↔ AAB ↔ alpha | **PASS** | `lms-yemen-expo/app.json` version `1.0.11` / versionCode `17`; `android/app/build.gradle:94-95` `versionCode 17 / versionName "1.0.11"`; alpha & beta hold 17; bundle 17 present (sha256 `d9f3c23f…`) |
| 33 | Closed-testing cohort (12 testers × 14 days) | **BLOCKER** | Play API: `testers/internal = {}`, `testers/alpha = {}` (no Google Groups, no e-mails). Live `/api/v1/play-testing/summary` → `activeTestersCount: 0`, `daysElapsed: 0`, `daysRemaining: 14`, minimum required 12 |
| 34 | targetSdk / compileSdk for the 2026 target-API mandate | **PASS** | 36 / 36 (`app.json` expo-build-properties; `android/build.gradle:5-8`); minSdk 24, buildTools 35.0.0 |
| 35 | Permission minimisation (storage/overlay/location) | **PASS** | manifest has none of `READ/WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW`, `ACCESS_FINE_LOCATION`; `AD_ID` removed via `tools:node="remove"` |
| 36 | Declared permissions match actual features (justifiability) | **FAIL** | `CAMERA` is declared (`app.json:109-114`, manifest line 3) but the shipped bundle never uses a camera (QR codes are only *generated* via `qrcode` in `PrintableStudentCards.tsx`/`PrintableVouchersSheet.tsx`); conversely the web layer requests the **microphone** (`src/features/chat/components/MessageComposer.tsx:130-134`) yet `RECORD_AUDIO` is absent |
| 37 | Manifest hardening | **PASS** | `usesCleartextTraffic="false"`, `allowBackup="false"`, App-Links `autoVerify="true"` for `https://lms-yemen.com` |
| 38 | Release signing key hygiene | **FAIL** (minor) | `android/app/build.gradle:107,112` use `signingConfigs.debug` for release builds → locally-prebuilt AABs would be debug-signed (EAS managed builds are unaffected) |
| 39 | Google Sign-In works in the Play build | **FAIL** (verify) | no `google-services.json` anywhere; `@react-native-google-signin` configured with placeholder `iosUrlScheme` and `extra.googleWebClientId: ""` (`app.json:136-145`); a Chrome-Custom-Tabs fallback exists (`src/lib/mobileBridge.ts:380`, `src/pages/AuthPage.tsx:472`) but the native path is unconfigured — the button is prominent in the store screenshots |
| 40 | Gradle lean-build invariants | **PASS** | proguard + resource shrinking on; `ignoreAssetsPattern … *.map:*.md`; `assets/web/index.html` present, no `assets/web/courses` |

### 1.4 URLs, policies, gates

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 41 | Privacy policy URL reachable over HTTPS | **PASS** | `https://lms-yemen.com/privacy-policy` → 200 (26,006 B); `/privacy-policy.html` → 200 |
| 42 | Account/data-deletion URL reachable over HTTPS | **PASS** | `https://lms-yemen.com/account-deletion` → 200 (10,204 B); `/account-deletion.html` → 200; `/delete-account` and `/data-deletion` routes registered in `src/App.tsx:229-231` |
| 43 | Terms of service URL reachable | **PASS** | `https://lms-yemen.com/terms-of-service` → 200 (11,704 B) |
| 44 | Canonical legal URL consistent across sources | **FAIL** | three conflicting sets: code `https://lms-yemen.com/account-deletion` (`src/docs/privacyPolicyContent.ts:46`), guide `https://lmsyemen.vercel.app/account-deletion` (`docs/GOOGLE_PLAY_STORE_SUBMISSION_GUIDE.md:110,210,277`), plan `…/account-deletion.html` (`docs/superpowers/plans/2026-11-21-update-store-listing-and-app-content.md:20-21`) |
| 45 | App Links assetlinks.json | **PASS** | live 200, 1,074 B, package `com.lmsyemen.expo`, sha256_cert_fingerprints `15:24:CE:0F:7B:A8:1E:E0:F9:6E:D8:1A:74:69:B3:AC:70:E4:FA:44:A2:2C:9E:C0:5E:21:40:99:99:90:54…` |
| 46 | Dynamic in-app update control is current | **FAIL** | live `/api/v1/config/app_update_control` returns `latest_version: "1.0.7"`, `min_version: "1.0.0"` while the app is 1.0.11 — stale (harmless today, wrong for a 1.0.11 production rollout) |
| 47 | ▸ Data safety form (App content) | **BLOCKER** | **not exposed by any Play API** → cannot be verified from here; no evidence it is completed. Prepared answers exist (`docs/GOOGLE_PLAY_STORE_SUBMISSION_GUIDE.md:199-237`) |
| 48 | ▸ Content rating (IARC questionnaire) | **BLOCKER** | no API surface; prepared answers exist (guide §2.4) but completion is unverifiable |
| 49 | ▸ Store settings (category, tags, contact details, app-access instructions, ads/government/financial/health/news declarations, target audience) | **BLOCKER** | Play Console "App content"/"Store settings" only; guide §2.2-2.10/§3 is a prepared answer sheet, not proof of submission |
| 50 | Gate suite `tests/google-play-prelaunch.test.ts` (8 checks) | **PASS (static) / BLOCKER (execution)** | every assertion is satisfied by the current tree (targetSdk 36, manifest flags, sanitised permissions, deletion pages + routes, live assetlinks 200, live update-control 200, `dist/index.html` + `lms-yemen-expo/dist/metadata.json` present, constrained assetBundlePatterns, *.map ignore, proguard+shrink); **cannot be executed in this sandbox** — tsx/esbuild and `node --test` child spawns fail with `EPERM` |
| 51 | Gate suite `tests/google-play-e2e-readiness.test.ts` (7 checks) | **BLOCKER** | static checks 2-7 satisfiable; check 1 requires **live Supabase auth** for `demo@test.com / hossam@lms.com / parent123@lms.com` — unverified here (sandbox DB DNS gotcha) |
| 52 | Gate suite `tests/mobile-client-edition.test.ts` | **PASS (static)** | inputs present (`src/lib/appEdition.ts`, `.env.mobile` with `VITE_APP_EDITION="mobile_client"`, `VITE_EXCLUDE_ADMIN_DASHBOARDS="true"`); not store-listing related |
| 53 | This audit document | **PASS** | `lms-yemen-expo/docs/PLAY_STORE_LISTING_AUDIT.md` |

---

## 2. Evidence

### 2.1 Asset inventory — exact dimensions, bit depth, size, hashes

Produced with the bundled Python + Pillow 12.3.0 (`python.exe` from `load_workspace_dependencies`); SHA-256/SHA-1 computed over raw bytes.

| File | Dimensions | PNG mode / bit depth | Bytes | SHA-256 | SHA-1 |
| --- | --- | --- | --- | --- | --- |
| `google-play-icon-512x512.png` | **512 × 512** | RGB / **24-bit (no alpha)** | 100,401 | `30858bb9942b727a104d2ec79237348ec81abfc0865d152bb693892a208b8ef1` | `2472dccd0a2107355d66b71f054cf85b16b92193` |
| `google-play-feature-graphic-1024x500.png` | **1024 × 500** | RGB / 24-bit (no alpha) | 222,042 | `ec42fb3df72b13e26cb0f1ee30937fadcf13c69630050af243982d91a98c3b6a` | `a383b2e006b9ae407f549f438bd2c382d3e8fc67` |
| `screenshot-1-courses.png` | **1080 × 1920** | RGB / 24-bit | 90,181 | `305471395e87caf427b8807ddb13f592550947fbe61cf95ff910b7ecec150fef` | `e26c9743efc0d6e87591e6e497a047e0ba66a217` |
| `screenshot-2-simulators.png` | **1080 × 1920** | RGB / 24-bit | 90,182 | `37872b319d690916b65c6dae11c7514c6bf93e102f8af0c6df4e99696895f92d` | `1447b0b00f627eda4275afff5d797f4087ec85b4` |
| `screenshot-3-auth.png` | **1080 × 1920** | RGB / 24-bit | 90,182 | `37872b319d690916b65c6dae11c7514c6bf93e102f8af0c6df4e99696895f92d` | `1447b0b00f627eda4275afff5d797f4087ec85b4` |

**Duplicate detection (three independent methods):**

* byte hash — `screenshot-2` and `screenshot-3` share SHA-256 `37872b31…` and MD5 `7e22ae52d686f8f7054cd40546338c48` → **exact duplicates**;
* decoded-pixel hash (SHA-256 of the decoded RGB byte stream) — the same two files collide → duplicates at pixel level, not only at file level;
* `ImageChops.difference(screenshot-1, screenshot-2)` → only **5 differing pixels**, bbox `[353,1022]–[727,1025]` = 0.0002 % of the 2,073,600-pixel canvas (a 3 px highlight on the login tab).

**Play requirement maths**

| Requirement | Limit | Measured | Verdict |
| --- | --- | --- | --- |
| Icon | exactly 512×512, 32-bit PNG with alpha, ≤ 1 MB | 512×512, **24-bit RGB**, 100,401 B | dimensions + size PASS, **alpha FAIL** |
| Feature graphic | exactly 1024×500, 24-bit PNG or JPEG, ≤ 15 MB | 1024×500, 24-bit RGB, 222,042 B | PASS |
| Phone screenshots | 2–8 files, each side 320–3840 px, max aspect 2:1, 24-bit PNG/JPEG, ≤ 8 MB | 2 live files, both 1080×1920, 9:16 (1.777), 24-bit, ~88 KB | count nominally PASS, **content/duplicate FAIL** |
| Tablet screenshots | 0–8 per type (7" and 10") | 0 and 0 | absent (recommended) |

### 2.2 Live Play listing state (authoritative API read)

A temporary, **non-committed** edit session was opened with the existing service account (`lms-yemen-expo/secrets/google-play-api-key.json`), read, and deleted (HTTP 204, 0 commits) — no Play data was modified.

| Listing | title (≤ 30) | shortDescription (≤ 80) | fullDescription (≤ 4,000) | U+FFFD |
| --- | --- | --- | --- | --- |
| ar | `LMS Yemen - المدرسة الذكية` — **26** | `منصة اليمن التعليمية… دون إنترنت.` — **71** | **3,049** code points / 3,061 UTF-16 | **0** |
| en-US | `LMS Yemen - Smart School` — **24** | `Yemen interactive curriculum, labs and exams…` — **78** | **3,444** code points / 3,456 UTF-16 | **0** |

Tracks / testers / artwork as returned by `edits.tracks`, `edits.testers`, `edits.listings.images`:

* `production` → `[{status: "draft"}]` (empty — no versionCode)
* `alpha` → `1.0.11 / ["17"] / completed`; `internal` → `1.0.10 / ["16"] / completed`
* `beta` → `1.0.11 / ["17"] / completed` **plus an orphan `{status:"draft"}`**; custom track `harby audence` → `{status:"draft"}`
* `edits.testers/internal = {}`, `edits.testers/alpha = {}` → zero testers configured (the `production` testers call correctly returns `400 INVALID_ARGUMENT`)
* `ar` images: `icon` 1 (sha1 `2472dccd…`), `featureGraphic` 1 (sha1 `a383b2e0…`), `phoneScreenshots` **2** (sha1 `e26c9743…`, `1447b0b0…`), `sevenInchScreenshots` 0, `tenInchScreenshots` 0, `tvBanner` 0
* `en-US` images: 0 for every type

Live product checks: `https://play.google.com/store/apps/details?id=com.lmsyemen.expo` → **404 Not Found** (app not in production); `https://lms-yemen.com/api/v1/play-testing/summary` → `{"releaseStage":"closed_testing","activeTestersCount":0,"minimumRequiredTesters":12,"daysElapsed":0,"daysRemaining":14}`.

### 2.3 The `play-status.json` dump is a console transcript, not JSON

`scratch/play-status.json` is **UTF-16LE with BOM**, begins with `Edit ID: 16160663379538762845` followed by `Track internal: {…}` blocks (9,947 chars) — it cannot be `JSON.parse`d. It contains 4 literal U+FFFD code units (UTF-16 bytes `fd ff fd ff` at file offsets 6814-6817 and 11428-11431) inside `التعلي��ية` / `الاقتصا��ية`. The **live API returns those words intact** (0 U+FFFD), i.e. the corruption happened in the dump pipeline only — do **not** rewrite the live listing for this, but do stop parsing this file as JSON.

### 2.4 Legal / compliance URLs (live HTTPS checks, 2026-12-10)

| URL | Status | Size | Note |
| --- | --- | --- | --- |
| `https://lms-yemen.com/privacy-policy` | 200 | 26,006 B | bilingual, `<html lang="ar" dir="rtl">` |
| `https://lms-yemen.com/privacy-policy.html` | 200 | 26,006 B | alias served from `public/privacy-policy.html` |
| `https://lms-yemen.com/account-deletion` | 200 | 10,204 B | Data-safety deletion URL |
| `https://lms-yemen.com/account-deletion.html` | 200 | 10,204 B | in-app/static alias |
| `https://lms-yemen.com/terms-of-service` | 200 | 11,704 B | EULA |
| `https://lms-yemen.com/.well-known/assetlinks.json` | 200 | 1,074 B | `com.lmsyemen.expo` + cert fingerprints |
| `https://lmsyemen.vercel.app/account-deletion` | 302 → `https://lms-yemen.com/account-deletion` | — | canonical host is `lms-yemen.com` |
| `http://lms-yemen.com/` | 301 → `https://lms-yemen.com/` | — | yet `details.contactWebsite` stores the http form |
| `https://lms-yemen.com/api/v1/config/app_update_control` | 200 | — | `latest_version 1.0.7`, `min_version 1.0.0`, `force_update false` — stale |

Privacy/deletion content is substantive: `PublicAccountDeletionPage.tsx` documents in-app erasure plus unauthenticated e-mail erasure (DPO `privacy@lms-yemen.com` / `support@lms-yemen.com`, ≤ 24 h) and the complete erasure scope; `privacyPolicyContent.ts` covers sub-processors (Supabase, Cloudflare, Sentry), retention, COPPA/minors, camera/permission purposes and `DELETION_PORTAL_URL`. Store-asset gaps are therefore *presentation*, not *absence of policy*.

### 2.5 Root cause of the screenshot defect

`scripts/generate-google-play-assets.cjs` is the generator. It screenshots **live web routes** in Chromium(msedge):

* icon: `<img src="data:…assets/icon.png">` rendered on `#020617` at 512×512 then `page.screenshot` → explains *24-bit RGB without alpha* and the baked white plate;
* feature graphic: HTML banner with badge `🇾🇪 منصة التعليم الذكية الرسمية` (line 143) → explains the `الرسمية` claim and the "YE" fallback glyph;
* screenshots: `viewport 1080×1920`, navigates to `https://lmsyemen.vercel.app/courses-v2`, `/simulators`, `/auth` — the first two are auth-gated, so the web app redirects both to `/auth` → all three captures are the same login page, and a `try/catch` keeps stale files on failure.

The same three (duplicated) screenshots are also deposited in `docs/copyright-registration/DEPOSIT_DISC_PACKAGE/03_App_Build_And_Media/media/` — the duplicate defect propagates to the copyright deposit.

---
## 3. Blocking gaps, ranked

| Rank | Gap | Why it blocks production | Evidence |
| --- | --- | --- | --- |
| **1** | **Production release is an empty draft** | there is literally nothing to roll out: no versionCode, no release notes, store URL 404 | `tracks/(production).releases = [{status:"draft"}]`; store URL 404 |
| **2** | **0 testers / 0 of 14 closed-testing days** | for personal developer accounts Play requires ≥ 12 testers opted in for 14 continuous days before granting production access; the "Apply for production" Q1–Q3 answers depend on this cohort | `testers/internal = {}`, `testers/alpha = {}`; live summary `activeTestersCount 0 / daysElapsed 0` |
| **3** | **Store screenshots are duplicates of one login page** | Play requires ≥ 2 screenshots that represent the app; duplicate/near-identical auth screens are a classic "listing quality / misleading metadata" rejection and show none of the advertised features | 2 live phone screenshots = sha1 `e26c9743` + `1447b0b0`; local s2 = s3 byte-identical; s1↔s2 differ by 5 px; UI covers 35.9 %×40.4 % of canvas |
| **4** | **App-content declarations unverified** (Data safety, Content rating, Store settings, App access, target audience, ads/government/financial/health) | Play blocks "Send changes for review" until every App-content task is green; none of it is exposed via API, so no evidence of completion exists | `docs/GOOGLE_PLAY_STORE_SUBMISSION_GUIDE.md:101-279` is a *prepared answer sheet*; the Play Developer API has no data-safety/content-rating endpoint |
| **5** | **Store icon is 24-bit RGB (no alpha) with a baked white plate** | violates the documented 32-bit-PNG-with-alpha asset spec and looks inconsistent with the adaptive launcher icon; the non-compliant file is already uploaded | asset hashes §2.1; live icon sha1 `2472dccd…` = local file |
| **6** | **Feature graphic claims "الرسمية" (official)** | contradicts the non-government legal disclaimer and the required "Government apps: No" answer — misrepresentation/impersonation risk in review | `scripts/generate-google-play-assets.cjs:143`; `src/docs/privacyPolicyContent.ts:50-54` |
| **7** | **Three conflicting legal-URL sets** | the Data-safety deletion URL and privacy URL must be stable; submitting a `vercel.app` or `.html` variant creates a broken/duplicated reference later | guide `:110,210,277` (vercel) vs plan `:20-21` (.html) vs code `privacyPolicyContent.ts:46` (lms-yemen.com) |
| **8** | **Permission justification mismatch** (CAMERA unused, RECORD_AUDIO missing) | Play reviews declared permissions against behaviour; an unused `CAMERA` plus a used-but-undeclared microphone path invites permission-policy questions and Data-safety inconsistencies | `lms-yemen-expo/app.json:109-114`, manifest line 3, `MessageComposer.tsx:130-134` |
| **9** | **Native Google Sign-In unconfigured** | the login button visible in every screenshot may dead-end in the Play build (no `google-services.json`, blank `googleWebClientId`, placeholder iOS scheme); only the Custom-Tabs fallback is wired | `app.json:136-145`, `mobileBridge.ts:380`, `AuthPage.tsx:472` |
| **10** | **Stale in-app update control** | after rolling out 1.0.11 the app would still advertise `latest_version 1.0.7` | live `/api/v1/config/app_update_control` |

Secondary (non-blocking): no 7"/10" tablet screenshots, no en-US localized graphics, `contactWebsite` stored as http, brand-name variance in the AR title, beta/`harby audence` orphan draft releases, debug signing config in `android/app/build.gradle`, `lms-yemen-expo/package.json` version still `1.0.0`.

---

## 4. Remediation checklist

> Environment notes: **npm is unusable in this sandbox**, and `tsx`/`node --test` child processes are denied (`spawn EPERM`) — run the gate suites on the developer host. Run everything from the repo root `E:\Books\lms_yemen`. The `node node_modules/tsx/dist/cli.mjs …` form is the npm-free equivalent of the `npm run …` scripts.

### Phase 0 — reproduce the current state (5 min)

```powershell
cd E:\Books\lms_yemen
$TSX = "node_modules\tsx\dist\cli.mjs"
node $TSX scripts/check-google-play-status.ts                     # === npm run play:status
node $TSX scripts/test-google-play-connection.ts                  # === npm run test:google-play:connection
node $TSX scripts/play-production-readiness.ts --json --out=scratch/play-readiness.json   # === npm run play:production:check
node $TSX --test tests/google-play-prelaunch.test.ts              # === npm run test:google-play
node $TSX --test tests/google-play-e2e-readiness.test.ts          # === npm run test:google-play:e2e
```

Exit criteria: `Play connection: ACTIVE`, `availableTesters ≥ 12`, `daysElapsed ≥ 14`, `readyForProductionApply: true`, all tests green.

### Phase 1 — fix the graphics (owner: design/store; 1–2 days)

1. **Icon (32-bit PNG with alpha, clean plate).** Export directly from the RGBA source instead of screenshotting it, e.g. with the bundled Python + Pillow:

   ```powershell
   & "C:\Users\har\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" -c "from PIL import Image; im = Image.open(r'E:\Books\lms_yemen\lms-yemen-expo\assets\icon.png').convert('RGBA').resize((512,512), Image.LANCZOS); im.save(r'E:\Books\lms_yemen\google-play-assets\google-play-icon-512x512.png', 'PNG', optimize=True)"
   ```

   Verify afterwards that `im.mode == 'RGBA'`, dimensions are 512×512 and size < 1 MB. Decide on the white plate: Play masks the icon to a rounded square, so a full-bleed navy icon (matching `adaptive-icon.png`) is the cleanest option.

2. **Screenshots (2–8 distinct, full-bleed, real screens).** Fix `scripts/generate-google-play-assets.cjs` so it (a) authenticates before navigating, (b) captures the app UI at device density, (c) never letterboxes. Minimum set:

   | Slot | Screen | Route | Size |
   | --- | --- | --- | --- |
   | 1 | Courses / curriculum library | `/courses-v2` (authenticated, `demo@test.com / Password123!`) | 1080×1920 or 1080×2400 |
   | 2 | Lesson viewer with content | `/course/.../lesson/...` | 1080×1920 |
   | 3 | Interactive lab (PhET) | `/simulators` | 1080×1920 |
   | 4 | Ministerial question bank / mock exam | quiz route | 1080×1920 |
   | 5 | Points / leaderboard | `/dashboard` points card | 1080×1920 |
   | 6 | Parent progress dashboard | `/parent-dashboard` | 1080×1920 |
   | 7 | 7-inch tablet set | same routes | 1200×1920 |
   | 8 | 10-inch tablet set | same routes | 1600×2560 |

   Preferred capture path for authenticity: install the alpha AAB on a physical device/emulator and use `adb exec-out screencap -p > screenshot-N.png`; fall back to Playwright with a saved `storageState` only if no device is available. Delete `screenshot-3-auth.png` (duplicate) and remove the catch-block fallback that keeps stale files.

3. **Feature graphic.** Remove the word `الرسمية` (e.g. `منصة تعليمية تفاعلية لليمن`) and replace the 🇾🇪 emoji with a real flag asset or drop it, so no "YE" glyph artifact appears; keep 1024×500 24-bit PNG ≤ 15 MB.

4. **Upload** via Play Console → `Store listing → Graphics` (App icon, Feature graphic, Phone screenshots 2–8, 7-inch, 10-inch), or via API inside one committed edit:

   ```text
   POST https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/com.lmsyemen.expo/edits/{editId}/listings/ar/phoneScreenshots?uploadType=media
   # raw PNG body; imageType ∈ {icon, featureGraphic, phoneScreenshots, sevenInchScreenshots, tenInchScreenshots, tvBanner}
   ```

   Recommended code change (small): add `listImages()`/`uploadListingImage()` helpers next to `listBundles/getListings` in `scripts/lib/googlePlayClient.ts` so this audit — and future releases — can be verified programmatically instead of by eye.

### Phase 2 — listing metadata (15 min, mostly API)

1. Texts are compliant — **do not** reword/expand; the 30/80/4,000 limits are already satisfied (26/71/3,049 and 24/78/3,444).
2. Update the contact website to https: Play Console → `Store settings → Store listing contact details`, or `PUT …/edits/{editId}/details` with `{"defaultLanguage":"ar","contactWebsite":"https://lms-yemen.com","contactEmail":"support@lms-yemen.com"}` then `POST …/edits/{editId}:commit`.
3. Optional but recommended: upload en-US screenshots so the English page is not Arabic-only (Play otherwise falls back to the default locale).

### Phase 3 — App content / policy declarations (owner: account admin, ~1 h; Console only)

| Console task | Required answer | Source of truth |
| --- | --- | --- |
| Privacy policy | `https://lms-yemen.com/privacy-policy` | live 200 |
| App access | "All or some functionality is restricted" + 3 demo logins: `demo@test.com / Password123!` (student), `hossam@lms.com / Password123!` (teacher), `parent123@lms.com / Password123!` (parent) — verify each still authenticates (gate suite #1) | guide §2.2 |
| Ads | No ads | guide §2.3 |
| Content rating (IARC) | Education/Reference; No to sex, violence, profanity, drugs, alcohol, gambling, location sharing, digital purchases; UGC moderated (report + block + parental gate) → expected `Everyone / PEGI 3` | guide §2.4 |
| Target audience | 13–15, 16–17, 18+ ; "unintended appeal to children: No" | guide §2.5 |
| Data safety | Collects: name, e-mail/phone, app interactions (scores/progress), crash logs (Sentry, anonymised); encrypted in transit; deletable; **deletion URL** `https://lms-yemen.com/account-deletion`. Answer "No" for advertising/device IDs (`AD_ID` is removed from the manifest). Reconcile camera/photos: `CAMERA` is declared but unused — declare no photo/camera collection *and* remove the unused permission, or implement and declare it | guide §2.6 |
| Government apps | **No** — independent platform, and the feature graphic must stop saying "الرسمية" | guide §2.7, `privacyPolicyContent.ts:50-54` |
| Financial features | None (points are gamification only) | guide §2.8 |
| Health | No | guide §2.9 |
| News app | No | — |
| Store settings | Category `Education`; tags Education/Reference/Science & Technology; e-mail `support@lms-yemen.com`; website `https://lms-yemen.com`; phone `+967785662525` | guide §3 |

### Phase 4 — close testing, then production

1. **Recruit the cohort** (12 minimum, 20 target): announce the Google Group `lms-yemen-testers@googlegroups.com` + opt-in URL `https://play.google.com/apps/testing/com.lmsyemen.expo`, then register them:

   ```powershell
   node $TSX scripts/manage-google-play-testers.ts --add    # === npm run play:testers:add
   node $TSX scripts/check-google-play-status.ts            # confirm testers/alpha is non-empty
   ```

2. **Wait out the 14 continuous days**; track with `https://lms-yemen.com/api/v1/play-testing/summary` (must reach `activeTestersCount ≥ 12` and `daysElapsed ≥ 14`) and rerun `play-production-readiness.ts --json` until `readyForProductionApply: true`; the generated Q1–Q3 answers (`buildProductionQuestionnaire` in the script) are what you paste into "Apply for production".
3. **Promote the tested bundle:**

   ```powershell
   node $TSX scripts/publish-google-play-headless.ts --promote-from=alpha --track=production   # === npm run play:promote
   ```

   or build a fresh one: `npm run bundle:expo:local` then `cd lms-yemen-expo && npx eas-cli build -p android --profile production` and upload the AAB to the production draft with versionCode 18 / 1.0.12.
4. **Clean up stale tracks:** delete the orphan drafts on `beta` and the custom `harby audence` track, add release notes to the production draft, and confirm `production` now lists a versionCode.
5. **Bump the in-app update control** (endpoint requires a super-admin JWT):

   ```text
   PUT https://lms-yemen.com/api/super-admin/config/app-update-control
   {"latest_version":"1.0.11","version_code":17,"min_version":"1.0.0","release_stage":"production","force_update":false}
   ```

   (route: `api/_lib/super_admin_router.ts:1144-1219`; alternatively upsert `system_app_config` key `app_update_control` with the service role). Then re-check `/api/v1/config/app_update_control` reports 1.0.11.

### Phase 5 — final pre-submission gate

* `node $TSX --test tests/google-play-prelaunch.test.ts` → 8/8 pass
* `node $TSX --test tests/google-play-e2e-readiness.test.ts` → 7/7 pass (needs live Supabase credentials)
* `node $TSX scripts/play-production-readiness.ts --json` → `readyForProductionApply: true`, crash rate ≤ 1.09 %
* re-read the live listing artwork (`edits.images.list`) and confirm: icon 512×512 RGBA, feature-graphic text corrected, ≥ 4 distinct phone screenshots, tablet sets present
* Play Console `Publishing overview` → every App-content task green → **Send changes for review**
* after rollout: `https://play.google.com/store/apps/details?id=com.lmsyemen.expo` returns 200 and the listing shows the new screenshots

---

## 5. Arabic summary — ملخّص عربي

**النتيجة: بطاقة المتجر غير جاهزة للإطلاق الإنتاجي.** نصوص البطاقة مطابقة للحدود (العنوان 26/24 حرفًا، الوصف القصير 71/78، الوصف الكامل 3,049/3,444 حرفًا)، والصفحات القانونية تعمل (سياسة الخصوصية 200، حذف الحساب 200، assetlinks 200)، لكن توجد **عشرة عوائق حقيقية**:

1. **مسار الإنتاج فارغ**: إصدار `production` حالته `draft` بلا رقم إصدار، ورابط المتجر يعيد 404.
2. **صفر مختبرين**: قائمتا مختبري `internal` و`alpha` فارغتان — لا يوجد 12 مختبرًا ولا 14 يومًا متصلة، وهي شرط الوصول إلى الإنتاج للحسابات الشخصية.
3. **لقطات الشاشة مكرّرة**: اللقطتان الحيّتان هما الشاشة نفسها لصفحة الدخول (الثانية والثالثة متطابقتان بايت ببايت، والأولى تختلف بـ5 بكسل فقط)، ولا تظهر المناهج ولا المعامل، والمحتوى يشغل 35.9% فقط من عرض الصورة.
4. **نماذج «محتوى التطبيق» غير مُتحقَّق منها** (أمان البيانات، تصنيف المحتوى، إعدادات المتجر) — لا يمكن قراءتها عبر واجهة Play API.
5. **الأيقونة 24-bit RGB بلا قناة شفافية** مع لوحة بيضاء مدمجة، والمطلوب PNG 32-bit بقناة alpha.
6. **الرسم المميز يقول «الرسمية»** ما يناقض إقرار «التطبيقات الحكومية: لا» وإخلاء المسؤولية في ميثاق الخصوصية.
7. **ثلاث مجموعات روابط متعارضة** لحذف الحساب/الخصوصية (vercel.app مقابل lms-yemen.com مقابل .html).
8. **تعارض الصلاحيات**: `CAMERA` معلنة بلا استخدام، والميكروفون مستخدم في الويب بلا `RECORD_AUDIO`.
9. **تسجيل Google غير مهيّأ أصليًا** (لا يوجد `google-services.json` ولا `googleWebClientId`).
10. **إعدادات التحديث متأخرة**: التطبيق 1.0.11 بينما الخادم يعلن 1.0.7.

**الخطوات الحرجة بالترتيب:** (أ) إعادة توليد الأيقونة بقناة شفافية 32-bit، (ب) تصوير 6–8 لقطات حقيقية من داخل التطبيق (بعد تسجيل الدخول إلى المسارات المحمية) وإضافة لقطات 7 و10 بوصة، (ج) إكمال نماذج «محتوى التطبيق» (أمان البيانات، تصنيف المحتوى، وصول التطبيق، الجمهور المستهدف، الإعلانات)، (د) تسجيل 12–20 مختبرًا وانتظار 14 يومًا، (هـ) طرح الإصدار على `production` وتحديث `app_update_control`، (و) إرسال التغييرات للمراجعة. الأوامر التفصيلية في القسم 4 أعلاه.

*ملاحظة: هذا التدقيق للقراءة فقط؛ لم تُعدَّل أي ملفات تطبيق أو أصول أو إعدادات، ولم يُنفَّذ أي commit على Google Play (جلسة تحرير للقراءة فقط أُنشئت ثم حُذفت).*
