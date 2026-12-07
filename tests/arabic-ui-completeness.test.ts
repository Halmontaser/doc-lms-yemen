import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

describe('Arabic UI & Yemen MoE Localization Completeness Suite', () => {
  const components = [
    'src/components/Privacy/GranularConsentModal.tsx',
    'src/components/Privacy/PrivacySettingsTab.tsx',
    'src/components/Privacy/DeleteAccountModal.tsx',
    'src/lib/consentManager.ts'
  ];

  it('1. Verifies that all privacy components exist on disk', () => {
    for (const relPath of components) {
      const fullPath = path.resolve(relPath);
      assert.ok(fs.existsSync(fullPath), `File must exist: ${relPath}`);
    }
  });

  it('2. Verifies that all files contain Yemen Ministry of Education identifiers', () => {
    const consentManagerContent = fs.readFileSync('src/lib/consentManager.ts', 'utf8');
    const tabContent = fs.readFileSync('src/components/Privacy/PrivacySettingsTab.tsx', 'utf8');
    const modalContent = fs.readFileSync('src/components/Privacy/GranularConsentModal.tsx', 'utf8');

    assert.ok(consentManagerContent.includes('وزارة التربية والتعليم - الجمهورية اليمنية'));
    assert.ok(tabContent.includes('منصة تعليمية مستقلة غير حكومية 🇾🇪'));
    assert.ok(modalContent.includes('وزارة التربية والتعليم - الجمهورية اليمنية 🇾🇪'));
  });

  it('3. Verifies zero remnant KSA / PDPL branding in active UI components', () => {
    for (const relPath of components) {
      const content = fs.readFileSync(relPath, 'utf8');
      assert.ok(!content.includes('المملكة العربية السعودية'), `${relPath} must not contain KSA references`);
      assert.ok(!content.includes('SDAIA'), `${relPath} must not contain SDAIA references`);
    }
  });

  it('4. Verifies account deletion modal provides clear Arabic confirmation with zero OTP requirement', () => {
    const modalContent = fs.readFileSync('src/components/Privacy/DeleteAccountModal.tsx', 'utf8');
    assert.ok(modalContent.includes('تأكيد الحذف'));
    assert.ok(!modalContent.toLowerCase().includes('otp'), 'Must not require OTP');
    assert.ok(modalContent.includes('حذف الحساب والبيانات نهائياً'));
  });
});
