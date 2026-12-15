import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import {
  POLICY_SECTIONS,
  COPYRIGHT_POLICY_VERSION,
  DPO_CONTACT_EMAIL,
  SUPPORT_CONTACT_EMAIL,
  DELETION_PORTAL_URL,
  OPERATOR_DISCLAIMER_AR,
  OPERATOR_DISCLAIMER_EN,
} from '../src/docs/privacyPolicyContent';
import { containsObjectionableContent } from '../src/hooks/useUgcSafety';
import { isMinorGradeProfile } from '../src/components/Privacy/ParentalGateModal';
import {
  normalizeSupportWhatsapp,
  extractLocalWhatsapp,
  buildSupportWhatsappUrl,
  DEFAULT_SUPPORT_WHATSAPP_LOCAL,
  DEFAULT_SUPPORT_WHATSAPP_INTL,
} from '../src/lib/supportContact';

describe('Apple App Store & Google Play Full Compliance Suite', () => {
  it('1. iOS Manifest, Purpose Strings, Export Compliance & PrivacyInfo (app.json)', () => {
    const appJson = JSON.parse(fs.readFileSync(path.resolve('lms-yemen-expo/app.json'), 'utf8'));
    const ios = appJson.expo.ios;
    assert.ok(ios, 'ios block must exist');
    assert.strictEqual(ios.bundleIdentifier, 'com.lmsyemen.expo');
    assert.strictEqual(ios.infoPlist.ITSAppUsesNonExemptEncryption, false);
    assert.ok(ios.infoPlist.NSCameraUsageDescription?.length > 20, 'Camera purpose string required');
    assert.ok(ios.infoPlist.NSMicrophoneUsageDescription?.length > 20, 'Microphone purpose string required');
    assert.ok(ios.infoPlist.NSPhotoLibraryUsageDescription?.length > 20, 'Photo library purpose string required');
    assert.strictEqual(ios.privacyManifests.NSPrivacyTracking, false, 'NSPrivacyTracking must be false');
    assert.ok(
      ios.privacyManifests.NSPrivacyAccessedAPITypes.some((t: any) =>
        t.NSPrivacyAccessedAPIType === 'NSPrivacyAccessedAPICategoryUserDefaults'
      ),
      'Privacy manifest must declare UserDefaults access'
    );
  });

  it('2. Legal Single Source (privacyPolicyContent.ts) covers Apple & Play Bilingual Sections', () => {
    const ids = POLICY_SECTIONS.map((s) => s.id);
    for (const reqId of [
      'privacy_charter',
      'terms_of_service',
      'moe_curriculum',
      'minors_coppa',
      'ai_transparency',
      'account_deletion',
      'sub_processors',
    ]) {
      assert.ok(ids.includes(reqId), `Missing section: ${reqId}`);
    }
    for (const sec of POLICY_SECTIONS) {
      assert.ok(sec.content.length >= 2 && sec.contentEn.length >= 2, `${sec.id} must have full AR & EN clauses`);
    }
    assert.ok(COPYRIGHT_POLICY_VERSION.includes('2026.3'));
    assert.ok(OPERATOR_DISCLAIMER_AR.includes('غير حكومية'));
    assert.ok(OPERATOR_DISCLAIMER_EN.includes('non-governmental'));
    assert.strictEqual(DPO_CONTACT_EMAIL, 'privacy@lms-yemen.com');
    assert.strictEqual(SUPPORT_CONTACT_EMAIL, 'support@lms-yemen.com');
    assert.strictEqual(DELETION_PORTAL_URL, 'https://lms-yemen.com/account-deletion');
  });

  it('3. CopyrightPolicyModal matches exact POLICY_SECTIONS IDs and uses mobile-safe print', () => {
    const modal = fs.readFileSync(path.resolve('src/components/Legal/CopyrightPolicyModal.tsx'), 'utf8');
    assert.ok(!modal.includes("case 'lms_platform'"), 'Obsolete lms_platform case must be gone');
    assert.ok(!modal.includes("case 'student_privacy'"), 'Obsolete student_privacy case must be gone');
    assert.ok(modal.includes("case 'privacy_charter'"));
    assert.ok(modal.includes("case 'ai_transparency'"));
    assert.ok(!modal.includes("window.open('/copyright"), 'Must not open broken /copyright popup path');
  });

  it('4. Mobile API Origin, Bearer Token & CORS Fixes Prevent Broken file:// Deletion & Consent Calls', () => {
    const deletionModal = fs.readFileSync(path.resolve('src/components/Privacy/DeleteAccountModal.tsx'), 'utf8');
    assert.ok(deletionModal.includes("resolveApiUrl('/api/v1/user/account')"));
    assert.ok(deletionModal.includes('supabase.auth.getSession()'));
    assert.ok(!deletionModal.includes('(window as any).supabase'), 'Broken window.supabase access must be gone');

    const privacyTab = fs.readFileSync(path.resolve('src/components/Privacy/PrivacySettingsTab.tsx'), 'utf8');
    assert.ok(privacyTab.includes("resolveApiUrl('/api/v1/user/export')"));
    assert.ok(!privacyTab.includes('(window as any).supabase'));

    const consentMgr = fs.readFileSync(path.resolve('src/lib/consentManager.ts'), 'utf8');
    assert.ok(consentMgr.includes("resolveApiUrl('/api/v1/consents')"));

    const apiIndex = fs.readFileSync(path.resolve('api/index.ts'), 'utf8');
    assert.ok(apiIndex.includes('Access-Control-Allow-Methods'));
    assert.ok(apiIndex.includes('registerModerationRoutes'));
  });

  it('5. Apple 3.1.1 / 4.8 / 2.1 Compliance: Payments, OAuth & Placeholder Contacts Gated Properly', () => {
    const authPage = fs.readFileSync(path.resolve('src/pages/AuthPage.tsx'), 'utf8');
    assert.ok(!authPage.includes('967770000000'), 'Placeholder WhatsApp number 967770000000 must be removed');
    assert.ok(authPage.includes('{!isMobileApp() && (') && authPage.includes('handleGoogleLogin'), 'Google OAuth must be hidden on mobile builds');
    assert.ok(authPage.includes('to="/privacy-policy"') && authPage.includes('to="/terms"'), 'Privacy & EULA links required');

    const parentDash = fs.readFileSync(path.resolve('src/components/ParentDashboard.tsx'), 'utf8');
    assert.ok(!parentDash.includes('967771234567'), 'Placeholder WhatsApp number 967771234567 must be removed');

    const subMgmt = fs.readFileSync(path.resolve('src/components/SubscriptionManagement.tsx'), 'utf8');
    assert.ok(subMgmt.includes('{!isMobileApp() && (') && subMgmt.includes('YemenPaymentGuideCard'), 'Bank transfer & retail pricing must hide inside mobile store build');
  });

  it('6. Apple 1.2 UGC Moderation & COPPA Parental Gate Work Correctly', () => {
    assert.strictEqual(containsObjectionableContent('شرح رائع للدرس الأول'), false);
    assert.strictEqual(containsObjectionableContent('this is fuck spam'), true);
    assert.strictEqual(isMinorGradeProfile('4'), true);
    assert.strictEqual(isMinorGradeProfile('9'), false);

    const postCard = fs.readFileSync(path.resolve('src/features/social-hub/components/PostCard.tsx'), 'utf8');
    assert.ok(postCard.includes('UgcModerationControls'), 'PostCard must include Report & Block controls');

    const noteSection = fs.readFileSync(path.resolve('src/components/NoteSection.tsx'), 'utf8');
    assert.ok(noteSection.includes('UgcModerationControls'), 'NoteSection must include Report & Block controls');
    assert.ok(noteSection.includes('containsObjectionableContent'), 'NoteSection must filter abusive text');
  });

  it('7. Hosted Static HTML Legal Files & public/web/ Mirrors Stay Synchronized Bilingual', () => {
    const targets = [
      'privacy-policy.html',
      'terms-of-service.html',
      'terms.html',
      'property.html',
      'intellectual-property.html',
      'account-deletion.html',
      'delete-account.html',
      'data-deletion.html',
    ];
    for (const file of targets) {
      const rootHtml = fs.readFileSync(path.resolve('public', file), 'utf8');
      const webHtml = fs.readFileSync(path.resolve('public/web', file), 'utf8');
      assert.strictEqual(rootHtml, webHtml, `public/${file} and public/web/${file} must stay identical`);
      assert.ok(rootHtml.includes('Non-Government Platform Notice'), `${file} must display English disclaimer`);
      assert.ok(rootHtml.includes('support@lms-yemen.com') && rootHtml.includes('privacy@lms-yemen.com'));
    }

    const privacyHtml = fs.readFileSync(path.resolve('public/privacy-policy.html'), 'utf8');
    assert.ok(privacyHtml.includes('Privacy Policy') && privacyHtml.includes('Zero Advertising'));
    const termsHtml = fs.readFileSync(path.resolve('public/terms-of-service.html'), 'utf8');
    assert.ok(termsHtml.includes('Zero Tolerance') && termsHtml.includes('24 hours'));
    const deletionHtml = fs.readFileSync(path.resolve('public/account-deletion.html'), 'utf8');
    assert.ok(deletionHtml.includes('within 24 hours') && deletionHtml.includes('privacy@lms-yemen.com'));
  });

  it('8. Dynamic Support WhatsApp defaults to 785662525 (967785662525) with zero fake numbers', () => {
    assert.strictEqual(DEFAULT_SUPPORT_WHATSAPP_LOCAL, '785662525');
    assert.strictEqual(DEFAULT_SUPPORT_WHATSAPP_INTL, '967785662525');
    assert.strictEqual(normalizeSupportWhatsapp('785662525'), '967785662525');
    assert.strictEqual(normalizeSupportWhatsapp('0785662525'), '967785662525');
    assert.strictEqual(normalizeSupportWhatsapp('+967 785 662 525'), '967785662525');
    assert.strictEqual(normalizeSupportWhatsapp('777112233'), '967777112233');
    assert.strictEqual(extractLocalWhatsapp('967785662525'), '785662525');
    assert.strictEqual(buildSupportWhatsappUrl(), 'https://wa.me/967785662525');

    const downloadPage = fs.readFileSync(path.resolve('src/pages/DownloadAppPage.tsx'), 'utf8');
    assert.ok(!downloadPage.includes('967777000000'), 'DownloadAppPage must not contain fake 967777000000');
    assert.ok(downloadPage.includes('useSupportContact'));

    const paymentCard = fs.readFileSync(path.resolve('src/components/Subscription/YemenPaymentGuideCard.tsx'), 'utf8');
    assert.ok(!paymentCard.includes('967770000000'), 'YemenPaymentGuideCard must not contain fake 967770000000');
    assert.ok(paymentCard.includes('useSupportContact'));

    const authPage = fs.readFileSync(path.resolve('src/pages/AuthPage.tsx'), 'utf8');
    assert.ok(authPage.includes('useSupportContact'), 'AuthPage must use dynamic support WhatsApp');
  });

  it('9. AuthPage Rules-of-Hooks, Focus Timer Hardening & Docs URL Compliance', () => {
    const authPage = fs.readFileSync(path.resolve('src/pages/AuthPage.tsx'), 'utf8');

    // Verify NATIVE_CREDENTIAL_RESULT and NATIVE_AUTH_RESTORE useEffects are independent (no nested hooks)
    const restoreIdx = authPage.indexOf("onNativeMessage('NATIVE_AUTH_RESTORE'");
    const credIdx = authPage.indexOf("onNativeMessage('NATIVE_CREDENTIAL_RESULT'");
    assert.ok(restoreIdx !== -1 && credIdx !== -1, 'Both native message listeners must exist');
    const firstIdx = Math.min(restoreIdx, credIdx);
    const secondIdx = Math.max(restoreIdx, credIdx);
    const between = authPage.slice(firstIdx, secondIdx);
    assert.ok(
      between.includes('}, []);'),
      'First native message useEffect must close cleanly before second useEffect starts (no nested hooks)'
    );
    const nestedEffectLines = authPage
      .split(/\r?\n/)
      .filter((line) => /^\s{4,}useEffect\s*\(/.test(line));
    assert.strictEqual(nestedEffectLines.length, 0, 'AuthPage must have zero nested useEffect calls');

    // Verify ref-based focus timer cleanup in handleGoogleLogin
    assert.ok(authPage.includes('clearGoogleFocusGuard'), 'Must define clearGoogleFocusGuard cleanup helper');
    assert.ok(authPage.includes('googleAuthAttemptRef'), 'Must guard Google focus timer with attempt counter ref');
    assert.ok(!authPage.includes('doc.lms-yemen.com'), 'Must not contain broken doc.lms-yemen.com');
    assert.ok(authPage.includes('OFFICIAL_DOCS_URL'), 'Must reference OFFICIAL_DOCS_URL');
  });

  it('10. Expo WebView Hardening, Origin Whitelist, Mixed Content & External URL Guard', async () => {
    const expoApp = fs.readFileSync(path.resolve('lms-yemen-expo/App.tsx'), 'utf8');

    // Preserve Task 2 expo-print & PRINT_HTML
    assert.ok(expoApp.includes("import * as Print from 'expo-print'"), 'Must preserve expo-print import');
    assert.ok(expoApp.includes("case 'PRINT_HTML':"), 'Must preserve PRINT_HTML handler');

    // WebView security hardening
    assert.ok(!expoApp.includes("originWhitelist={['*']}"), 'Must NOT use wildcard originWhitelist');
    for (const origin of [
      'file://*',
      'https://lms-yemen.com*',
      'https://*.lms-yemen.com*',
      'https://*.supabase.co*',
      'about:blank',
    ]) {
      assert.ok(expoApp.includes(`'${origin}'`), `originWhitelist must include ${origin}`);
    }
    assert.ok(expoApp.includes('mixedContentMode="never"'), 'mixedContentMode must be "never"');
    assert.ok(expoApp.includes('appVersion={CURRENT_APP_VERSION}'), 'NativeMoreSheet must receive CURRENT_APP_VERSION');
    assert.ok(expoApp.includes('dispatchGoogleAuthCodeOnce'), 'Must deduplicate NATIVE_GOOGLE_AUTH_CODE dispatch');
    assert.ok(
      !expoApp.includes("type: 'HEADER_VISIBILITY'"),
      'Redundant scroll HEADER_VISIBILITY emitter in injected script must be removed'
    );
    assert.ok(
      expoApp.includes('EXPO_PUBLIC_SUPABASE_URL') || expoApp.includes('SUPABASE_URL'),
      'OAuth host verification must support configured Supabase URL dynamically'
    );

    const guard = await import('../lms-yemen-expo/externalUrlGuard');
    assert.strictEqual(guard.isTrustedInAppNavigationUrl('https://lms-yemen.com/courses-v2'), true);
    assert.strictEqual(guard.isTrustedInAppNavigationUrl('https://docs.lms-yemen.com'), false);
    assert.strictEqual(guard.isAllowedExternalUrl('HTTPS://DOCS.LMS-YEMEN.COM'), true);
    assert.strictEqual(guard.isAllowedExternalUrl('MAILTO:support@lms-yemen.com'), true);
    assert.strictEqual(guard.isAllowedExternalUrl('javascript:alert(1)'), false);

    for (const socialUrl of [
      'https://x.com/lms_yemen',
      'https://twitter.com/lms_yemen',
      'https://facebook.com/lmsyemen',
      'https://t.me/lms_yemen',
      'https://youtube.com/@lms-yemen',
      'https://instagram.com/lms_yemen',
      'https://tiktok.com/@lms_yemen',
      'https://wa.me/967785662525',
      'HTTPS://DOCS.LMS-YEMEN.COM/guide',
      'https://play.google.com/store/apps/details?id=com.lmsyemen.expo',
    ]) {
      assert.strictEqual(
        guard.shouldRouteOutOfWebView(socialUrl, true),
        'external',
        `${socialUrl} must route out of privileged file:// WebView`
      );
    }
    assert.strictEqual(
      guard.shouldRouteOutOfWebView('https://thirdparty-example.org/page', true),
      'external',
      'Top-frame third-party external URLs must route out of WebView'
    );
    assert.strictEqual(
      guard.shouldRouteOutOfWebView('https://lms-yemen.com/courses-v2', true),
      'allow',
      'Trusted LMS origin stays inside WebView'
    );
  });

  it('11. NativeMoreSheet Uses docs.lms-yemen.com, Dynamic Social Links & Role-Aware About/Rate/Contact', () => {
    const moreSheet = fs.readFileSync(path.resolve('lms-yemen-expo/components/NativeMoreSheet.tsx'), 'utf8');
    assert.ok(!moreSheet.includes('doc.lms-yemen.com'), 'Must not contain broken doc.lms-yemen.com');
    assert.ok(moreSheet.includes('https://docs.lms-yemen.com'), 'Must use https://docs.lms-yemen.com');
    assert.ok(moreSheet.includes('/api/v1/config/social_links'), 'Must fetch dynamic social_links config');
    assert.ok(moreSheet.includes('عن المنصة'), 'Must include About Us section');
    assert.ok(moreSheet.includes('قيّم التطبيق'), 'Must include Rate Us section');
    assert.ok(moreSheet.includes('تواصل معنا'), 'Must include Contact Us section');
    assert.ok(
      moreSheet.includes('student') && moreSheet.includes('teacher') && moreSheet.includes('parent'),
      'Must support student, teacher, and parent roles'
    );
    assert.ok(moreSheet.includes('themeMode'), 'Must support dark/light theme ergonomics');
  });

  it('12. Version 1.0.15 (versionCode 21), Manifest Queries, Play Assets & Play Client Helpers', async () => {
    const appJson = JSON.parse(fs.readFileSync(path.resolve('lms-yemen-expo/app.json'), 'utf8'));
    assert.strictEqual(appJson.expo.version, '1.0.15');
    assert.strictEqual(appJson.expo.android.versionCode, 21);

    const expoPkg = JSON.parse(fs.readFileSync(path.resolve('lms-yemen-expo/package.json'), 'utf8'));
    assert.strictEqual(expoPkg.version, '1.0.15');
    assert.ok(expoPkg.dependencies['expo-print'], 'expo-print must be preserved in lms-yemen-expo/package.json');

    const { APP_VERSION_NAME, APP_VERSION_CODE } = await import('../lms-yemen-expo/services/versionUtils');
    assert.strictEqual(APP_VERSION_NAME, '1.0.15');
    assert.strictEqual(APP_VERSION_CODE, 21);

    const buildGradle = fs.readFileSync(path.resolve('lms-yemen-expo/android/app/build.gradle'), 'utf8');
    assert.ok(buildGradle.includes('versionCode 21'));
    assert.ok(buildGradle.includes('versionName "1.0.15"'));

    const manifest = fs.readFileSync(path.resolve('lms-yemen-expo/android/app/src/main/AndroidManifest.xml'), 'utf8');
    assert.ok(
      manifest.includes('<package android:name="com.android.chrome"/>') ||
        manifest.includes('<package android:name="com.android.chrome" />'),
      'AndroidManifest <queries> must include com.android.chrome'
    );
    assert.ok(manifest.includes('android:allowBackup="false"'));

    const assetScript = fs.readFileSync(path.resolve('scripts/generate-google-play-assets.cjs'), 'utf8');
    assert.ok(!assetScript.includes('الرسمية'), 'Feature graphic must NOT contain الرسمية policy risk');
    assert.ok(!assetScript.includes('🇾🇪'), 'Feature graphic must NOT contain raw flag emoji');

    // Verify generated icon is 512x512 32-bit RGBA (colorType 6)
    const iconBuf = fs.readFileSync(path.resolve('google-play-assets/google-play-icon-512x512.png'));
    assert.strictEqual(iconBuf.readUInt32BE(16), 512);
    assert.strictEqual(iconBuf.readUInt32BE(20), 512);
    assert.strictEqual(iconBuf[24], 8, 'Icon must be 8-bit per channel');
    assert.strictEqual(iconBuf[25], 6, 'Icon must be 32-bit RGBA (colorType 6 with alpha channel)');

    // Verify 6 distinct 1080x1920 screenshots with unique SHA-256 hashes
    const crypto = await import('crypto');
    const shotFiles = fs
      .readdirSync(path.resolve('google-play-assets'))
      .filter((f) => /^screenshot-[1-6]-.+\.png$/.test(f))
      .sort();
    assert.strictEqual(shotFiles.length, 6, 'Must have 6 phone screenshots in google-play-assets/');
    const hashes = new Set<string>();
    for (const file of shotFiles) {
      const buf = fs.readFileSync(path.resolve('google-play-assets', file));
      assert.strictEqual(buf.readUInt32BE(16), 1080, `${file} width must be 1080`);
      assert.strictEqual(buf.readUInt32BE(20), 1920, `${file} height must be 1920`);
      hashes.add(crypto.createHash('sha256').update(buf).digest('hex'));
    }
    assert.strictEqual(hashes.size, 6, 'All 6 phone screenshots must have unique SHA-256 hashes');

    const playClient = await import('../scripts/lib/googlePlayClient');
    assert.strictEqual(typeof playClient.updateAppDetails, 'function');
    assert.strictEqual(typeof playClient.listListingImages, 'function');
    assert.strictEqual(typeof playClient.deleteListingImages, 'function');
    assert.strictEqual(typeof playClient.uploadListingImage, 'function');
    await assert.rejects(
      () =>
        playClient.updateAppDetails({
          editId: '1',
          token: 'fake',
          contactWebsite: 'https://lmsyemen.vercel.app',
        }),
      /lms-yemen\.com/
    );
  });

  it('13. Google Play Misleading Claims Compliance: non-government disclaimer + functional MoE source URLs in Store Listings & App UI', () => {
    const storeScript = fs.readFileSync(path.resolve('scripts/update-store-listings.ts'), 'utf8');
    assert.ok(
      storeScript.includes("title: 'المدرسة الرقمية الذكية'") &&
        storeScript.includes("title: 'Smart Digital School'"),
      'Store titles must be المدرسة الرقمية الذكية (ar) and Smart Digital School (en-US)'
    );
    assert.ok(
      !storeScript.includes("title: 'LMS Yemen"),
      'Store titles must not use LMS Yemen prefix'
    );
    assert.ok(
      storeScript.includes('لا يمثل وزارة التربية والتعليم أو أي جهة حكومية') &&
        storeScript.includes('does NOT represent the Ministry of Education or any government entity'),
      'Store listings (ar & en-US) must include clear non-government disclaimer'
    );
    assert.ok(
      storeScript.includes('https://e-learning-moe.edu.ye/') &&
        storeScript.includes('https://moe-ye.net') &&
        storeScript.includes('https://moe-ye.org'),
      'Store listings must cite e-learning-moe.edu.ye (Yemen IPs) + global MoE source URLs'
    );
    assert.ok(
      storeScript.includes('video: \'https://www.youtube.com/watch?v=-J3NUxvFmq0\'') &&
        storeScript.includes('https://www.youtube.com/shorts/-J3NUxvFmq0') &&
        storeScript.includes('https://www.youtube.com/shorts/Goe7SBu4Lvc'),
      'Store listings must wire Student (-J3NUxvFmq0) & Teacher (Goe7SBu4Lvc) walkthrough videos'
    );

    const enStrings = fs.readFileSync(
      path.resolve('lms-yemen-expo/android/app/src/main/res/values-en/strings.xml'),
      'utf8'
    );
    assert.ok(
      enStrings.includes('<string name="app_name">Smart Digital School</string>'),
      'Android English locale app_name must be Smart Digital School'
    );

    const moreSheet = fs.readFileSync(path.resolve('lms-yemen-expo/components/NativeMoreSheet.tsx'), 'utf8');
    assert.ok(
      moreSheet.includes('https://e-learning-moe.edu.ye/') &&
        moreSheet.includes('https://moe-ye.net') &&
        moreSheet.includes('https://www.youtube.com/shorts/-J3NUxvFmq0') &&
        moreSheet.includes('https://www.youtube.com/shorts/Goe7SBu4Lvc') &&
        moreSheet.includes('لا يمثل وزارة التربية والتعليم أو أي جهة حكومية') &&
        moreSheet.includes('Smart Digital School is an independent educational app'),
      'NativeMoreSheet must surface bilingual disclaimer, material source links, and overview video rows'
    );

    const infoHub = fs.readFileSync(path.resolve('src/components/common/PlatformInfoHub.tsx'), 'utf8');
    assert.ok(
      infoHub.includes('NON_AFFILIATION_DISCLAIMER_AR') &&
        infoHub.includes('NON_AFFILIATION_DISCLAIMER_EN') &&
        infoHub.includes('OFFICIAL_MOE_ELEARNING_URL') &&
        infoHub.includes('OFFICIAL_MOE_PORTAL_URL') &&
        infoHub.includes('OFFICIAL_MOE_INFO_URL') &&
        infoHub.includes('STUDENT_OVERVIEW_VIDEO_URL') &&
        infoHub.includes('TEACHER_OVERVIEW_VIDEO_URL'),
      'PlatformInfoHub AboutUsDialog must surface bilingual disclaimer, material source links, and walkthrough videos'
    );

    const downloadPage = fs.readFileSync(path.resolve('src/pages/DownloadAppPage.tsx'), 'utf8');
    assert.ok(
      downloadPage.includes('STUDENT_OVERVIEW_VIDEO_URL') && downloadPage.includes('TEACHER_OVERVIEW_VIDEO_URL'),
      'DownloadAppPage app showcase card must expose Student & Teacher overview videos'
    );

    const privacyPage = fs.readFileSync(path.resolve('src/pages/PrivacyPolicyPage.tsx'), 'utf8');
    assert.ok(
      privacyPage.includes('NON_AFFILIATION_DISCLAIMER_AR') &&
        privacyPage.includes('OFFICIAL_MOE_ELEARNING_URL') &&
        privacyPage.includes('https://moe-ye.net'),
      'PrivacyPolicyPage must display non-affiliation disclaimer and material source URLs'
    );
  });
});
