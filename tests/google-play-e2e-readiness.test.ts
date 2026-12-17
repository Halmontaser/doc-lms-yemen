import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { app } from '../api/index';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const supabaseAnonKey =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxNTExMDQsImV4cCI6MjA5MDcyNzEwNH0.x-UTV2Ex0Q6CdZGOE044tN0fJR0-dt2qEzCM4ONahg0';

describe('Google Play Store Automated E2E Readiness & Data Integrity Suite', () => {
  let server: http.Server;
  let localBaseUrl: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address() as any;
        localBaseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    try {
      (server as any).closeAllConnections?.();
    } catch {}
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('1. Reviewer & Test Credentials: All 3 multi-task user roles authenticate cleanly without OTP', async () => {
    assert.ok(supabaseUrl, 'Supabase URL must be configured');
    assert.ok(supabaseAnonKey, 'Supabase Anon Key must be configured');
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    // Test Student Role
    const studentRes = await supabase.auth.signInWithPassword({
      email: 'demo@test.com',
      password: 'Password123!'
    });
    assert.strictEqual(studentRes.error, null, 'Student login must succeed: ' + studentRes.error?.message);
    assert.ok(studentRes.data.user?.id, 'Student user ID must exist');

    // Test Teacher Role
    const teacherRes = await supabase.auth.signInWithPassword({
      email: 'hossam@lms.com',
      password: 'Password123!'
    });
    assert.strictEqual(teacherRes.error, null, 'Teacher login must succeed: ' + teacherRes.error?.message);
    assert.ok(teacherRes.data.user?.id, 'Teacher user ID must exist');

    // Test Parent Role
    const parentRes = await supabase.auth.signInWithPassword({
      email: 'parent123@lms.com',
      password: 'Password123!'
    });
    assert.strictEqual(parentRes.error, null, 'Parent login must succeed: ' + parentRes.error?.message);
    assert.ok(parentRes.data.user?.id, 'Parent user ID must exist');
  });

  it('2. Institutional Legal Charter & Privacy Framework: Comprehensive 6-section legal compliance', () => {
    const appSource = fs.readFileSync('src/App.tsx', 'utf8');
    assert.ok(appSource.includes('/privacy-policy'), 'Must explicitly register /privacy-policy route');
    assert.ok(appSource.includes('/terms-of-service'), 'Must explicitly register /terms-of-service route');
    assert.ok(appSource.includes('/account-deletion'), 'Must explicitly register /account-deletion route');

    const deletionComp = fs.readFileSync('src/pages/PublicAccountDeletionPage.tsx', 'utf8');
    assert.ok(deletionComp.includes('حذف الحساب') || deletionComp.includes('حذف بياناتك'), 'Must contain account deletion text');

    const privacyComp = fs.readFileSync('src/pages/PrivacyPolicyPage.tsx', 'utf8');
    assert.ok(privacyComp.includes('ميثاق الخصوصية'), 'Must contain legal title');
    assert.ok(privacyComp.includes('Sub-processors'), 'Must reference sub-processors table');

    const policyDoc = fs.readFileSync('src/docs/privacyPolicyContent.ts', 'utf8');
    assert.ok(policyDoc.includes('privacy_charter'), 'Must define privacy_charter');
    assert.ok(policyDoc.includes('terms_of_service'), 'Must define terms_of_service');
    assert.ok(policyDoc.includes('moe_curriculum'), 'Must define moe_curriculum');
    assert.ok(policyDoc.includes('minors_coppa'), 'Must define minors_coppa');
    assert.ok(policyDoc.includes('account_deletion'), 'Must define account_deletion');
    assert.ok(policyDoc.includes('sub_processors'), 'Must define sub_processors');
    assert.ok(policyDoc.includes('Supabase Inc.'), 'Must disclose Supabase');
    assert.ok(policyDoc.includes('Cloudflare Inc.'), 'Must disclose Cloudflare');
    assert.ok(policyDoc.includes('Functional Software Inc. (Sentry)'), 'Must disclose Sentry');
    assert.ok(policyDoc.includes('legal@lms-yemen.com'), 'Must declare legal email');
    assert.ok(policyDoc.includes('privacy@lms-yemen.com'), 'Must declare DPO email');
  });

  it('3. Digital Asset Links: Manifest supports com.lmsyemen.expo with valid SHA-256 fingerprints', async () => {
    // 1. Check local endpoint
    const res = await fetch(`${localBaseUrl}/.well-known/assetlinks.json`);
    assert.strictEqual(res.status, 200, 'Local assetlinks must return HTTP 200');
    const json = await res.json();
    assert.ok(Array.isArray(json), 'Assetlinks must return a JSON array');
    const expoEntry = json.find((e: any) => e.target.package_name === 'com.lmsyemen.expo');
    assert.ok(expoEntry, 'com.lmsyemen.expo must be in assetlinks');
    assert.ok(expoEntry.target.sha256_cert_fingerprints.length > 0);

    // 2. Check static file in public/
    const staticFile = path.resolve('public/.well-known/assetlinks.json');
    assert.ok(fs.existsSync(staticFile), 'public/.well-known/assetlinks.json must exist');
    const staticJson = JSON.parse(fs.readFileSync(staticFile, 'utf8'));
    const staticExpoEntry = staticJson.find((e: any) => e.target.package_name === 'com.lmsyemen.expo');
    assert.ok(staticExpoEntry, 'public assetlinks must include com.lmsyemen.expo');
  });

  it('4. Dynamic Version Control API: App update endpoint responds with active control parameters', async () => {
    const res = await fetch(`${localBaseUrl}/api/v1/config/app_update_control`);
    assert.strictEqual(res.status, 200, 'Dynamic config endpoint must return HTTP 200');
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data.min_version);
    assert.ok(json.data.latest_version);
  });

  it('5. Google Play Store Graphic Assets: Exact 512x512 icon and 1024x500 banner exist with correct dimensions', () => {
    const iconPath = path.resolve('google-play-assets/google-play-icon-512x512.png');
    assert.ok(fs.existsSync(iconPath), 'google-play-icon-512x512.png must exist');
    const iconBuf = fs.readFileSync(iconPath);
    const iconW = iconBuf.readUInt32BE(16);
    const iconH = iconBuf.readUInt32BE(20);
    assert.strictEqual(iconW, 512, 'Icon width must be exactly 512');
    assert.strictEqual(iconH, 512, 'Icon height must be exactly 512');
    assert.ok(iconBuf.length < 1024 * 1024, 'Icon size must be < 1024 KB');

    const bannerPath = path.resolve('google-play-assets/google-play-feature-graphic-1024x500.png');
    assert.ok(fs.existsSync(bannerPath), 'google-play-feature-graphic-1024x500.png must exist');
    const bannerBuf = fs.readFileSync(bannerPath);
    const bannerW = bannerBuf.readUInt32BE(16);
    const bannerH = bannerBuf.readUInt32BE(20);
    assert.strictEqual(bannerW, 1024, 'Banner width must be exactly 1024');
    assert.strictEqual(bannerH, 500, 'Banner height must be exactly 500');
    assert.ok(bannerBuf.length < 15 * 1024 * 1024, 'Banner size must be < 15 MB');
  });

  it('6. Native Embedded Bundle Invariant: Local web bundle excludes courses, APKs & sourcemaps', () => {
    const webAssetsDir = path.resolve('lms-yemen-expo/android/app/src/main/assets/web');
    assert.ok(fs.existsSync(webAssetsDir), 'web assets directory must exist');
    assert.ok(fs.existsSync(path.join(webAssetsDir, 'index.html')), 'index.html must exist in assets');

    const coursesDir = path.join(webAssetsDir, 'courses');
    assert.ok(!fs.existsSync(coursesDir), 'public/courses must NOT be embedded in assets');

    let totalSize = 0;
    const forbiddenFiles: string[] = [];
    function calcDir(d: string) {
      const items = fs.readdirSync(d, { withFileTypes: true });
      for (const item of items) {
        const p = path.join(d, item.name);
        if (item.isDirectory()) {
          calcDir(p);
        } else {
          if (item.name.endsWith('.apk') || item.name.endsWith('.aab') || item.name.endsWith('.map')) {
            forbiddenFiles.push(item.name);
          }
          totalSize += fs.statSync(p).size;
        }
      }
    }
    calcDir(webAssetsDir);
    assert.deepStrictEqual(forbiddenFiles, [], 'assets/web must not contain .apk, .aab, or .map files');
    const mb = totalSize / (1024 * 1024);
    assert.ok(mb < 100.0, `Embedded web bundle size (${mb.toFixed(2)} MB) must stay under Google Play base delivery ceiling`);
  });

  it('7. Android SDK & Permission Minimization: Meets Google Play Store 2024-2026 mandates', () => {
    const gradleCombined = `${fs.readFileSync('lms-yemen-expo/android/build.gradle', 'utf8')}\n${fs.readFileSync('lms-yemen-expo/android/gradle.properties', 'utf8')}`;
    assert.ok(gradleCombined.includes('android.targetSdkVersion=36') || gradleCombined.includes("?: '36'"), 'targetSdkVersion must be 36+');
    assert.ok(gradleCombined.includes('android.compileSdkVersion=36') || gradleCombined.includes("?: '36'"), 'compileSdkVersion must be 36+');

    const manifest = fs.readFileSync('lms-yemen-expo/android/app/src/main/AndroidManifest.xml', 'utf8');
    const isRemovedOrAbsent = (perm: string) =>
      manifest
        .split(/\r?\n/)
        .filter((l) => l.includes(perm))
        .every((l) => l.includes('tools:node="remove"'));
    assert.ok(isRemovedOrAbsent('android.permission.READ_EXTERNAL_STORAGE'), 'Must NOT request READ_EXTERNAL_STORAGE');
    assert.ok(isRemovedOrAbsent('android.permission.WRITE_EXTERNAL_STORAGE'), 'Must NOT request WRITE_EXTERNAL_STORAGE');
    assert.ok(isRemovedOrAbsent('android.permission.SYSTEM_ALERT_WINDOW'), 'Must NOT request SYSTEM_ALERT_WINDOW');
    assert.ok(isRemovedOrAbsent('android.permission.ACCESS_FINE_LOCATION'), 'Must NOT request ACCESS_FINE_LOCATION');
    assert.ok(manifest.includes('android.permission.INTERNET'), 'Must include INTERNET permission');
    assert.ok(manifest.includes('android:usesCleartextTraffic="false"'), 'Must disable cleartext traffic');
  });

});
