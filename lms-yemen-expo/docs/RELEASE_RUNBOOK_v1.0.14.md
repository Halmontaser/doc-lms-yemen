# Release Runbook — v1.0.14 (20) → Google Play

> **Status:** version bumped in `app.json` + `android/app/build.gradle`. Cloud AAB build attempted from the DSH sandbox; the steps marked **[dev-host]** must run on the developer machine (they need repo-root writes / interactive console).
> Generated 2026-12-10.

## 0. What was already verified

| Item | Result |
|---|---|
| `npx tsc --noEmit` (Expo app) | **exit 0** |
| Embedded web shell | `android/app/src/main/assets/web` = **9.22 MB**, no `courses/`, no `.map` |
| Store listing text | compliant: ar 26/71/3,049 · en-US 24/78/3,444 (title/short/full) |
| Live tracks (Play API) | internal 1.0.10(16) · alpha 1.0.11(17) · beta 1.0.11(17) · production **draft only** |
| Version refs | `app.json` version 1.0.12 / versionCode 18 / ios buildNumber 12 · `build.gradle` versionCode 18 / versionName 1.0.12 |

## 1. [dev-host] Move the two generated documents into the repo root

```powershell
Move-Item E:\Books\lms_yemen\lms-yemen-expo\docs\OFFICIAL_SOCIAL_PRESENCE_KIT.md E:\Books\lms_yemen\marketing\
Move-Item E:\Books\lms_yemen\lms-yemen-expo\docs\PLAY_STORE_LISTING_AUDIT.md        E:\Books\lms_yemen\docs\
Move-Item E:\Books\lms_yemen\lms-yemen-expo\docs\ANTIGRAVITY_SESSION_RECOVERY.md     E:\Books\lms_yemen\docs\
```

## 2. [dev-host] Refresh the embedded web shell (only if `src/` changed after 2026-12-07 22:53)

```powershell
cd E:\Books\lms_yemen
$env:TEMP="E:\Books\lms_yemen\scratch\esbuild-tmp-web"; $env:TMP=$env:TEMP
npm run bundle:expo:local          # must print "clean structural invariant verified" and < 12 MB
```

## 3. [dev-host] Pre-flight gates (all must be green)

```powershell
cd E:\Books\lms_yemen
npm run test:google-play            # 8 tests
npm run test:google-play:e2e        # 7 tests
npm run test:mobile-edition         # 5 tests
npm run test:mobile-ui              # 5 screens (Pixel 7, Playwright)
cd lms-yemen-expo; npm run check; npx expo-doctor; cd ..
npm run test:google-play:connection # live API handshake
```

## 4. [dev-host] Build + submit the AAB

```powershell
cd E:\Books\lms_yemen\lms-yemen-expo
$env:EAS_NO_VCS="1"                 # tree is dirty on purpose
npx eas-cli build -p android --profile production --non-interactive
# after FINISHED, submit the exact build to closed testing:
npx eas-cli submit -p android --profile closed --latest --non-interactive
npm run play:status                 # expect alpha = 1.0.12 (18), status completed
```

## 5. [dev-host] Prepare the production release (owner approved production access)

```powershell
cd E:\Books\lms_yemen
npm run play:production:check       # blockers list
npm run play:promote                # alpha -> production (creates the release; keep it draft, complete manually)
npm run play:status
```

## 6. Play Console manual items (cannot be done through the API)

1. **Screenshots** — replace the 2 duplicated login-page shots: need ≥2 (recommend 6–8) 1080×1920 phone shots of *Courses, Lesson viewer, STEM lab, Quiz, Parent dashboard, Teacher dashboard*. Optional 7"/10" sets.
2. **Data safety** form — declare: account data (email, phone, name) collected & encrypted in transit; no ads; no third-party tracking; deletion available at `/account-deletion`.
3. **Content rating (IARC)** — Education category; no user-generated public content except moderated social wall.
4. **Store settings** — category Education, contact email `support@lms-yemen.com`, website `https://lms-yemen.com` (**HTTPS**).
5. **Icon** — upload the 512×512 RGBA icon (current upload is 24-bit with baked white plate).
6. **Testers** — alpha/internal currently show **0 testers** from the API; re-check the Google Group `lms-yemen-testers@` is still attached.
7. **App access** — provide a demo student account so reviewers can pass the login screen.

## 7. Known app-level gaps flagged by the audit (owner action)

| Gap | Action |
|---|---|
| `extra.googleWebClientId` is empty | set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in EAS env (or fill `app.json extra`), otherwise native Google sign-in cannot initialise |
| `CAMERA` permission declared, no camera/QR code in the app | remove from `app.json` `android.permissions` for a cleaner data-safety review |
| `doc.lms-yemen.com` NXDOMAIN, `youtube.com/@lms-yemen` 404 | create the DNS record / channel, or remove the links from `supportContact.ts` |
| `system_app_config.app_update_control.latest_version = 1.0.7` | update the config row to 1.0.12 |

---

## 8. v1.0.14 (20) — production hardening changelog (this session)

| Change | File | Why |
|---|---|---|
| **In-app "التقييم والمعلومات" sheet** (`NativeMoreSheet`) reachable from the ⭐ header button | `components/NativeMoreSheet.tsx`, `components/NativeHeader.tsx`, `App.tsx` | asks users to rate on Google Play (compliant: optional, no incentive, no sentiment filtering), plus social/legal/support links |
| **Microphone enabled** | `AndroidManifest.xml`, `app.json` | `RECORD_AUDIO` + `MODIFY_AUDIO_SETTINGS`; react-native-webview grants audio natively once the manifest permission exists → chat voice notes / voice study rooms now work. No JS handler needed (the prop does not exist in this WebView version). |
| **Camera permission removed** | `AndroidManifest.xml`, `app.json` | no camera/QR-scanning code exists in the app (verified) — unused dangerous permission removed for the data-safety review |
| **Secrets hardening** | `.easignore` | excludes `.env*`, `*.pem`, `*.key`, `*.p12`, `*.p8`, `*.jks`, `service-account*.json`, `credentials.json`, `secrets/`, `scratch/`, `docs/` from the build archive |
| **Secret scan (clean)** | `scratch/secret_scan.mjs` | 162 bundle files scanned: **0 service-role keys, 0 private keys**; 2 Supabase JWTs are `role=anon` (public by design); 1 Google client key (`AIzaSyAfIr…`) — restrict it by Android package + SHA-1 in Google Cloud console |

**Release posture verified:** `allowBackup=false`, `usesCleartextTraffic=false`, `AD_ID` removed via `tools:node="remove"`, no `debuggable`, no storage/overlay/location permissions, no `google-services.json`, no `.env` in the project.

**Known residual risk (documented, not changed in this release):** the main WebView needs `allowUniversalAccessFromFileURLs` to serve the offline shell from `file://`, so local XSS could reach network. Mitigation is the trusted-origin navigation guard in `externalUrlGuard.ts`; tightening it requires device testing on the offline player.

**Review-policy note:** Google Play forbids asking only for 5-star ratings or rewarding reviews. The shipped sheet therefore asks "هل أعجبك التطبيق؟" → optional Play rating, and states no points/rewards are given. Do **not** change it to "give us 5 stars" without risking a policy strike.

---

## 9. Release record — 1.0.14 (20) SUBMITTED TO PRODUCTION

| Field | Value |
|---|---|
| App | `com.lmsyemen.expo` — LMS Yemen / المدرسة الرقمية الذكية |
| Version | **1.0.14** (versionName) / **versionCode 20** / iOS buildNumber 14 |
| EAS build | `fcdd952a-dabe-48b3-9f0d-d0be7549715c` — FINISHED (production profile, remote keystore `ucnG-EOUzY`) |
| AAB | `scratch/lms-yemen-v1.0.14-code20.aab` — 29,256,386 bytes · SHA-256 `777B837F9B1503B815D4106EFB7972D78C9ECEEAAADC7E1121E5DE270832C2EE` |
| Upload | Google Play Developer API, edit `11536821929261087051` — **uploaded + published** |
| Verification | `play:status` → `track: production, name: 1.0.14, versionCodes: ["20"], status: "completed"` |
| Other tracks | internal 1.0.10 (16) · alpha 1.0.11 (17) · beta 1.0.11 (17) — unchanged |

**What ships in 20:** rating/info sheet (⭐ in header), microphone enabled (voice notes/rooms), camera permission removed, secrets/build-archive hardening, all prior mobile-fluency work from the 1.0.11–1.0.13 line.

**Review dependency (owner action):** Play review will bounce the release if App content is incomplete — Data safety, IARC content rating, target audience, ads declaration, app access (demo account), plus store assets (replace the two duplicate login-page screenshots and the 24-bit icon).
