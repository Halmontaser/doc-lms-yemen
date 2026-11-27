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
    assert.strictEqual(DELETION_PORTAL_URL, 'https://lmsyemen.vercel.app/account-deletion');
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
});
