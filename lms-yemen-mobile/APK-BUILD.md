# Building an APK

The project is ready for APK builds in two ways:

## Option 1 — EAS Build (cloud, recommended)

EAS CLI is already installed and `eas.json` is configured.

```bash
cd E:\Books\lms_yemen\.worktrees\mobile-design-shift\lms-yemen-mobile
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

The `preview` profile produces an **APK** (internal distribution).
When the build finishes, EAS gives you a download link.

## Option 2 — Build locally with Android Studio

The native Android project is generated at `lms-yemen-mobile\android`.

1. Install Android Studio + Android SDK (API 35 recommended).
2. Open `lms-yemen-mobile\android` in Android Studio.
3. Let Gradle sync (first run needs internet).
4. Build > Build Bundle(s) / APK(s) > Build APK(s).
5. APK is written to `android\app\build\outputs\apk\debug\app-debug.apk`.

Or from the command line (with Android SDK + JDK 17 installed):

```bash
cd lms-yemen-mobile\android
gradlew.bat assembleDebug
```

Release APK:

```bash
gradlew.bat assembleRelease
```

> Note: this sandbox cannot run Gradle because `services.gradle.org` is blocked and no Android SDK is installed.

## Before building

Set your real Supabase keys in `.env` (optional — app works in demo mode without them):

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```
