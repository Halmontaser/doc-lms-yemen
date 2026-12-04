# Saudi Arabia PDPL Compliance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement end-to-end technical controls to comply with Saudi Arabia’s Personal Data Protection Law (PDPL / SDAIA) across the Expo mobile app and React/Express full-stack platform before app store release.

**Architecture:**
- **Consent Gatekeeper & Ledger:** Zero-telemetry default policy where analytics/marketing SDKs are blocked until opt-in. A PostgreSQL ledger (`user_consents`) tracks granular consents with hash and timestamps via `POST /api/v1/consents`.
- **DSAR Engine:** Self-service `DELETE /api/v1/user/account` endpoint with password/re-auth verification, PII wiping/anonymization in PostgreSQL, Supabase Auth session revocation, and `GET /api/v1/user/export` data portability.
- **Minimization & Retention:** Android manifest audit removing `SYSTEM_ALERT_WINDOW` and external storage permissions, AES-256 PII field encryption, and automated retention cleanup worker (`scripts/pdpl-retention-cleanup.ts`).
- **Compliance Verification:** Automated test suite (`tests/pdpl-compliance.test.ts`) covering SDK blocking, default false states, revocation logs, account wiping, and 100% Arabic strings without missing keys.

**Tech Stack:** React 19, TypeScript, Expo SDK 52 (React Native 0.76), Express.js (Node 22), Supabase (PostgreSQL + Auth), Motion, Tailwind CSS, Node test runner (`tsx --test`).

---

## Tasks

### Task 1: Database Migration for PDPL Consent Ledger
- [ ] Create `supabase/migrations/20261117000000_pdpl_consent_ledger.sql`
- [ ] Define table `user_consents` (`id`, `user_id`, `consent_type`, `granted`, `policy_version`, `ip_or_device_hash`, `timestamp`, `revocation_timestamp`)
- [ ] Apply RLS policies allowing authenticated users to select/insert their own records
- [ ] Execute migration against the live Supabase instance using `lms_query_db`

### Task 2: Backend Consent & DSAR Router
- [ ] Create `api/_lib/pdpl_router.ts` implementing:
  - `POST /api/v1/consents`: Records consent granting or revocation with IP/device hash
  - `GET /api/v1/consents`: Retrieves active user consents
  - `GET /api/v1/user/export`: Packages user profile, enrolled courses, quiz attempts, and settings in structured JSON
  - `DELETE /api/v1/user/account`: Verifies credentials, irreversibly wipes PII in `profiles`, and revokes auth sessions
- [ ] Mount `pdpl_router` in `api/index.ts` under `/api/v1`

### Task 3: Client-Side Consent Gatekeeper & Telemetry Interceptor
- [ ] Create `src/lib/consentManager.ts` managing client consent state, persistence, and event listeners
- [ ] Update `src/services/eventService.ts` to block all non-essential telemetry if analytics consent is false
- [ ] Update `src/services/xapiService.ts` to check consent before firing network requests
- [ ] Expose web-to-native event bridging in `lms-yemen-expo/App.tsx`

### Task 4: Granular Consent UI & Privacy Settings Screen
- [ ] Create `src/components/Privacy/GranularConsentModal.tsx` with unchecked-by-default checkboxes for (a) Essential, (b) Analytics, and (c) Marketing, with full Arabic localization
- [ ] Integrate granular consent flow into `src/pages/AuthPage.tsx`
- [ ] Create `src/components/Privacy/PrivacySettingsTab.tsx` with real-time toggles, DSAR Export button, and Delete Account trigger
- [ ] Create `src/components/Privacy/DeleteAccountModal.tsx` with password re-auth and irreversible wiping confirmation
- [ ] Mount `'privacy'` tab in `src/components/Settings.tsx`

### Task 5: Security Minimization, PII Encryption & Retention Purge Job
- [ ] Audit and patch `lms-yemen-expo/android/app/src/main/AndroidManifest.xml` (remove `SYSTEM_ALERT_WINDOW` & storage permissions, enforce `android:allowBackup="false"`)
- [ ] Update `lms-yemen-expo/app.json` permissions list
- [ ] Create `api/_lib/crypto_pii.ts` for AES-256-GCM encryption of sensitive identity fields
- [ ] Create `scripts/pdpl-retention-cleanup.ts` for automated retention purging

### Task 6: Automated Pre-Launch Compliance Tests
- [ ] Create `tests/pdpl-compliance.test.ts` covering:
  - Zero tracking calls before consent
  - Optional consent checkboxes default to `false`
  - Toggling consent off stops tracking and records revocation
  - Account deletion wipes PII from database and revokes session
  - 100% Arabic localization completeness (zero missing keys)
- [ ] Add `"test:pdpl": "tsx --test tests/pdpl-compliance.test.ts"` to `package.json`
- [ ] Run test suite and ensure all tests pass cleanly
