# تطبيق المدرسة الرقمية الذكية (Expo / React Native)

تطبيق هجين أصيل (Native Hybrid App) مبني باستخدام **React Native** و **Expo** لمنصة `https://lms-yemen.com`.

---

## 🌟 مميزات التطبيق

1. **أداء سلس وشاشات كاملة (Zero Browser Bar):**
   * يعمل التطبيق في وضع Native App كامل بدون أي شريط متصفح أو إطارات خارجية.
2. **التعامل مع زر الرجوع في أندرويد (Hardware Back Button):**
   * عند الضغط على زر الرجوع في الهاتف أو الإيماءات، يعود للتنقل للخلف داخل الدروس والصفحات بدلاً من إغلاق التطبيق.
3. **كاشف حالة الشبكة (Offline Detection):**
   * شريط تنبيه فوري عند انقطاع الإنترنت، وشاشة إعادة محاولة مخصصة باللغة العربية مع دعم السحب للتحديث (Pull-to-refresh).
4. **تكامل كامل مع النظام:**
   * شريط الحالة (Status Bar) متناسق مع هوية المنصة الكحلية (`#0a1628`).
   * مراعاة مناطق النتوء والأمان (Safe Area Insets) على جميع الهواتف.

---

## 📁 هيكلية المشروع

```
lms-yemen-expo/
├── assets/                  # أيقونات وشاشات البداية (Icon & Splash)
│   ├── icon.png
│   ├── splash.png
│   └── adaptive-icon.png
├── App.tsx                  # كود التطبيق المطور مع WebView والتعامل مع الشبكة
├── app.json                 # إعدادات الهوية والحزم (com.lmsyemen.expo)
├── eas.json                 # إعدادات بناء APK عبر EAS Cloud
├── package.json             # التبعيات الرسمية (Expo SDK 52)
└── tsconfig.json
```

---

## 🚀 طرق توليد ملف الـ APK

### 1. الطريقة التلقائية (GitHub Actions) — الأسهل والموصى بها:
تم تجهيز سير عمل آلي جاهز في المستودع: `.github/workflows/build-expo-apk.yml`.
1. اذهب إلى تبويب **Actions** في مستودع GitHub.
2. اختر **Build Expo Android APK** واضغط على **Run workflow**.
3. خلال 3 دقائق سينتهي البناء وستجد ملف الـ `apk` جاهزاً للتحميل في قسم **Artifacts**.

### 2. طريقة Expo الرسمية (EAS Cloud Build):
1. سجّل الدخول إلى حساب Expo:
   ```bash
   npx eas login
   ```
2. ابنِ ملف الـ APK مباشرة:
   ```bash
   npx eas build -p android --profile preview
   ```
   سيقوم خادم Expo ببناء التطبيق وإعطائك رابطاً مباشراً لتحميل ملف الـ `apk` أو مسح رمز QR لتثبيته فوراً على الهاتف.

### 3. طريقة البناء المحلي (Local Gradle Build):
إذا كان متوفراً لديك Android SDK و Java JDK محلياً:
```bash
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```
سيتم إنشاء ملف الـ APK في المسار:
`android/app/build/outputs/apk/release/app-release.apk`

---

## 📱 التجربة الفورية عبر Expo Go
لتجربة التطبيق مباشرة على أي هاتف بدون انتظار بناء الـ APK:
1. ثبّت تطبيق **Expo Go** من متجر Google Play أو App Store.
2. شغّل خادم التطوير:
   ```bash
   npm start
   ```
3. امسح رمز الـ QR الظاهر في شاشة الأوامر بكاميرا هاتفك أو تطبيق Expo Go.
