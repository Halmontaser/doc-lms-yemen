---
name: expo-play-internal
description: Run headless Expo EAS builds, prebuilds, automated verification gates, and Google Play internal/alpha track submissions completely non-interactively. Use when building, submitting, or automating Android releases without UI prompts, browser popups, or interactive login gates.
---

# Expo Play Internal (Headless Automation)

This skill provides an automated, 100% non-interactive, headless playbook and operational standards for building, bundling, and publishing the LMS Yemen mobile application to Google Play Console Internal Testing and Closed Testing tracks.

## Core Headless Invariants

1. **Zero-Interaction Mandate (`--non-interactive`):**
   - Every EAS command MUST include `--non-interactive`.
   - Never allow CLI processes to halt on stdin prompt requests for logins, password inputs, or confirmation dialogs.
   - Credentials MUST be pre-authenticated or supplied via environment variables (`EXPO_TOKEN`, `EAS_NO_VCS=1`).

2. **Automated OAuth2 Service Account Publisher:**
   - Headless Google Play deployments use direct Google Play Developer API v3 calls via pure server-to-server JWT RSA-SHA256 signatures (`lms-yemen-expo/secrets/google-play-api-key.json`).
   - Zero human browser login or web console interaction is required.

3. **Lean Embedded Bundle Verification (< 12 MB):**
   - The web shell embedded into `lms-yemen-expo/android/app/src/main/assets/web/` must be compiled and verified under 12 MB headlessly via `npm run bundle:expo:local`.

4. **Deterministic Route & Track Isolation:**
   - On Android native builds, mobile routes strictly utilize `/courses-v2` (`CourseListV2`).
   - Track targeting is explicitly chosen: `internal` for Internal Testing (instant testing with team), or `alpha` for Closed Testing.

---

## Headless Commands Reference

### 1. One-Step Automated Headless Deployment
Execute full verification, asset bundling, and release publishing in a single headless command:
```bash
# Publish to Google Play Internal Testing Track:
npm run play:headless -- --track=internal

# Publish to Google Play Closed Testing Track (Alpha):
npm run play:headless -- --track=alpha
```

### 2. Direct Headless Track Publisher
Publish releases directly to Google Play via service account without rebuilding:
```bash
# Internal Track:
npx tsx scripts/publish-google-play-headless.ts --track=internal

# Closed (Alpha) Track:
npx tsx scripts/publish-google-play-headless.ts --track=alpha

# Custom version override:
npx tsx scripts/publish-google-play-headless.ts --track=internal --code=9 --version=1.0.3
```

### 3. Headless EAS Cloud Builds (`.aab`)
Trigger non-interactive EAS cloud builds:
```bash
cd lms-yemen-expo

# Build production App Bundle headlessly:
npx eas-cli build -p android --profile production --non-interactive

# Build and auto-submit to Google Play Internal Track headlessly:
npx eas-cli build -p android --profile production --auto-submit-with-profile production --non-interactive

# Submit existing build to Google Play Closed (Alpha) Track:
npx eas-cli submit -p android --profile closed --latest --non-interactive
```

### 4. Headless Local Web Asset Bundler
Synchronize and strip heavy assets without interactive prompts:
```bash
npm run bundle:expo:local
```

### 5. Headless Status & Verification
Inspect the live status of all Google Play tracks non-interactively:
```bash
npm run play:status
```

---

## Headless Troubleshooting Playbook

### Issue: EAS CLI prompts "Log in to Expo"
- **Cause:** EAS session token missing from non-interactive environment.
- **Fix:** Set the environment variable `EXPO_TOKEN` in the terminal/runner, or ensure session is logged in with `npx eas-cli whoami`.

### Issue: "Google Play API returned 401 Unauthorized"
- **Cause:** Service account key expired or clock skew.
- **Fix:** Ensure system clock is synced and verify `lms-yemen-expo/secrets/google-play-api-key.json` has valid permissions on Google Cloud Console for Android Publisher API.

### Issue: "Version code already used"
- **Cause:** Google Play rejects duplicate version codes.
- **Fix:** Bump `versionCode` in `lms-yemen-expo/app.json` and `lms-yemen-expo/android/app/build.gradle` before running the headless publisher.
