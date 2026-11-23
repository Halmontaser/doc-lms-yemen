@echo off
title LMS Yemen - Build Android APK on Windows
echo ======================================================================
echo    المدرسة الرقمية الذكية - LMS Yemen Android APK Builder (Windows)
echo ======================================================================
echo.

if not exist "%~dp0android\gradlew.bat" (
    echo [ERROR] android\gradlew.bat not found. Generating prebuild...
    call npx expo prebuild --platform android
)

echo [INFO] Running Gradle build on Windows...
cd /d "%~dp0android"
call gradlew.bat assembleRelease

if %ERRORLEVEL% equ 0 (
    echo.
    echo ======================================================================
    echo   [SUCCESS] APK build finished!
    echo   File location:
    echo   android\app\build\outputs\apk\release\app-release.apk
    echo ======================================================================
) else (
    echo.
    echo [NOTICE] If build failed due to missing Java 17 or Android SDK:
    echo 1. You can run 'npx eas build -p android --profile preview' for cloud build.
    echo 2. Or trigger GitHub Actions workflow (.github/workflows/build-expo-apk.yml).
)
echo.
pause
