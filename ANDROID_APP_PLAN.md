# Android App Build Plan — المدرسة الرقمية الذكية (LMS Yemen)

> Convert the existing web app (`https://lms-yemen.com`) into an installable Android app
> optimized for **weak devices** and **slow connectivity**.

---

## 1. Goal

Produce a signed, installable Android package (`.apk` for sideloading + `.aab` for Play Store)
from the existing React/Vite LMS without rewriting the app.

**Primary targets:**

| Requirement | How it's met |
| --- | --- |
| Weak devices | Use Chrome's engine (TWA) — best JS performance on low-end phones; tiny APK footprint |
| Slow connectivity | Tiny APK download (~1–2 MB); reuse the existing PWA service worker for offline caching |
| Friendly & easy | Keep the existing Arabic RTL UI; `display: standalone`, portrait, native splash |
| No content re-download | App shell updates from the web; course content cached on-device after first load |

---

## 2. Approach — Trusted Web Activity (TWA)

A **TWA** is a thin native shell that opens the website full-screen in Chrome/WebView,
with the app's own name, icon, and splash screen. It is the official, lowest-overhead way
to turn a PWA into an Android app.

**Why TWA over Capacitor/bundled:**

| | TWA | Capacitor (bundled) |
| --- | --- | --- |
| APK size | ~1–2 MB | ~30–60 MB |
| Engine | Chrome (fast, up-to-date) | System WebView |
| Updates | Automatic (from web) | Need new APK |
| Offline | PWA service worker | Same + bundled assets |
| Requires Chrome on device | ✅ Yes | ❌ No |

> **Caveat:** TWA needs Chrome (or a Chrome-compatible browser) installed. Most Yemen
> devices with Google Play have it. If Chrome-less devices are a hard requirement, switch
> to a Capacitor bundled build (see §7).

---

## 3. Toolchain (installed once)

| Tool | Version | Purpose |
| --- | --- | --- |
| Temurin JDK | 17 | Gradle + keytool + apksigner |
| Android SDK cmdline-tools | latest | `sdkmanager` |
| Android platform | android-34 | compile target |
| Android build-tools | 34.0.0 | aapt2, zipalign, apksigner |
| Bubblewrap (`@bubblewrap/cli`) | latest | TWA project generator |
| Gradle | via wrapper | build the APK |

Installed under `.android-toolchain/` (gitignored). `JAVA_HOME` and `ANDROID_HOME` point here.

---

## 4. Build Steps

1. **Verify PWA baseline** — `https://lms-yemen.com` has a valid `manifest.webmanifest`
   (`display: standalone`, portrait, theme `#0a1628`) and a live service worker (`sw.js`).
   ✅ Done.

2. **Install toolchain** — JDK 17 + Android SDK (platform-tools, platform-34, build-tools-34).

3. **Generate signing keystore**
   ```bash
   keytool -genkeypair -v -keystore release.keystore -alias lmsyemen \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
   Store the keystore + password somewhere safe (needed for future updates / Play Store).

4. **Scaffold the TWA** (Bubblewrap `init`):
   - URL: `https://lms-yemen.com`
   - App name: `المدرسة الرقمية الذكية` — Smart Digital School
   - Package: `com.lmsyemen.app`
   - Icon: `public/logo.png` (squared to 512×512, maskable)
   - Theme color `#0a1628`, background `#020617`, portrait orientation
   - Fallback behavior: open in a custom tab when no Chrome/TWA support

5. **Build & sign**
   ```bash
   ./gradlew assembleRelease        # unsigned release
   zipalign -v 4 ...                 # align
   apksigner sign ...                # sign with release.keystore
   apksigner verify ...              # confirm signature
   ```

6. **Deliver** — signed `.apk` (sideload) + `.aab` (Play Store) + install instructions.

---

## 5. App Identity (config)

| Field | Value |
| --- | --- |
| App name | المدرسة الرقمية الذكية |
| Short name | Smart Digital School |
| Package | `com.lmsyemen.app` |
| Start URL | `https://lms-yemen.com/` |
| Theme color | `#0a1628` |
| Background | `#020617` |
| Orientation | portrait |
| Icons | 192 / 512 / maskable |

---

## 6. Deliverables

- `release/lms-yemen.apk` — signed, installable on any Android 5+ (sideload)
- `release/lms-yemen.aab` — Play Store upload bundle
- `release/release.keystore` — signing key (keep private)
- `ANDROID_APP_PLAN.md` — this document

**Install (sideload):** copy the `.apk` to the phone → open it → allow "install unknown apps".

---

## 7. Alternatives & Follow-ups

- **Capacitor bundled build** — if devices without Chrome matter. Larger APK, self-contained.
- **PWABuilder cloud** — no local toolchain; produces a TWA APK signed with a generic key.
- **Precache trim (recommended)** — the live `sw.js` currently precaches the entire
  `courses/**` tree (thousands of files). Trimming it to the app shell + current grade/term
  will greatly cut first-launch download on weak devices (see `pwa-performance-optimization` skill).

---

## 8. Reusable setup & update model (future apps)

The toolchain, signing key, and process are built **once** and reused for **every** future app,
so new apps can be developed and updated without redoing the setup.

**One-time shared infrastructure:**
- `.android-toolchain/` — JDK 17 + Android SDK. Any future build only needs `JAVA_HOME` +
  `ANDROID_HOME` pointed here (gitignored, not per-project).
- One organization signing keystore (`release.keystore`) — reuse the **same** key to sign every
  app **and every future update**. This is what lets the Play Store accept updates.

**Per-app template (copy-paste):**
- The Bubblewrap `twa-manifest.json` is the template. A new app = copy it and change only:
  `host` (URL), `appName`, `packageId`, `icon`, `themeColor`, `orientation`.

**Update model (content ships without an APK re-install):**
- TWA content **auto-updates from the web** — lesson fixes and new courses ship by editing the
  website; users get them on next launch (PWA cache refreshes in the background).
- The native APK shell only needs a re-release when the *identity* changes (name, icon,
  package, permissions). Re-sign that rare update with the **same keystore** → seamless upgrade.

**New-app checklist:**
1. Copy the Bubblewrap template → change URL / name / package / icon / colors.
2. `./gradlew assembleRelease` (toolchain already installed).
3. Sign with the shared keystore → done.

---

## 9. Status

**Delivered Version 2 (1.0.1)** — `release/lms-yemen-v2.apk` / `release/lms-yemen.apk` (signed, installable) + `release/lms-yemen-v2.aab` / `release/lms-yemen.aab` (Play Store bundle) + `release/signing.keystore` (kept private).

- [x] PWA baseline verified (manifest + service worker live)
- [x] APK + AAB built & signed — via **PWABuilder cloud** with organization keystore
- [x] Signing keystore verified (SHA-256 matches Digital Asset Links)
- [x] `assetlinks.json` deployed to `https://lms-yemen.com/.well-known/assetlinks.json` (verified via Google StatementList API)
- [x] URL browser bar suppressed in TWA via valid Asset Links verification
- [x] Version bumped to `versionCode: 2` (`1.0.1`) to bypass stale Chrome verification cache
- [x] Install + Play Store + update instructions written (`release/README.md`)

> **Approach note:** the original local build (JDK 17 + Android SDK + Gradle) was pivoted
> to PWABuilder's cloud APK generator because `dl.google.com` downloads from this machine
> run at ~8 KB/s (the SDK + Maven dependencies would have taken many hours). The cloud
> build produces the same Bubblewrap TWA result in ~55 seconds. The JDK 17 zip
> (`.android-toolchain/downloads/jdk17.zip`) was downloaded for any future local needs.
