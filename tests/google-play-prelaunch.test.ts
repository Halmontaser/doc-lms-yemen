import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { app } from '../api/index';

describe('Google Play Store Pre-Launch Compliance & Build Hardening Suite', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address() as any;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('1. Target & Compile SDK: Android API level satisfies Google Play Store 2024/2025/2026 mandates', () => {
    const gradlePath = path.resolve('lms-yemen-expo/android/build.gradle');
    const gradlePropsPath = path.resolve('lms-yemen-expo/android/gradle.properties');
    assert.ok(fs.existsSync(gradlePath), 'build.gradle must exist');
    assert.ok(fs.existsSync(gradlePropsPath), 'gradle.properties must exist');
    const combined = `${fs.readFileSync(gradlePath, 'utf8')}\n${fs.readFileSync(gradlePropsPath, 'utf8')}`;

    assert.ok(
      combined.includes('android.compileSdkVersion=36') || combined.includes("?: '36'"),
      'compileSdkVersion must be 36'
    );
    assert.ok(
      combined.includes('android.targetSdkVersion=36') || combined.includes("?: '36'"),
      'targetSdkVersion must be 36 (Android 16+)'
    );
  });

  it('2. Permissions Minimization: Zero excessive or restricted permissions in AndroidManifest.xml', () => {
    const manifestPath = path.resolve('lms-yemen-expo/android/app/src/main/AndroidManifest.xml');
    assert.ok(fs.existsSync(manifestPath), 'AndroidManifest.xml must exist');
    const manifest = fs.readFileSync(manifestPath, 'utf8');

    // Forbidden excessive permissions must be absent or explicitly removed via tools:node="remove"
    const isPermittedLine = (perm: string) => {
      const lines = manifest.split(/\r?\n/).filter((l) => l.includes(perm));
      return lines.every((l) => l.includes('tools:node="remove"'));
    };
    assert.ok(isPermittedLine('SYSTEM_ALERT_WINDOW'), 'SYSTEM_ALERT_WINDOW must be absent or removed via tools:node="remove"');
    assert.ok(isPermittedLine('READ_EXTERNAL_STORAGE'), 'READ_EXTERNAL_STORAGE must be absent or removed via tools:node="remove"');
    assert.ok(isPermittedLine('WRITE_EXTERNAL_STORAGE'), 'WRITE_EXTERNAL_STORAGE must be absent or removed via tools:node="remove"');

    // Security flags
    assert.ok(manifest.includes('android:usesCleartextTraffic="false"'), 'Cleartext traffic must be disabled');
    assert.ok(manifest.includes('android:allowBackup="false"'), 'allowBackup must be false');
    assert.ok(manifest.includes('android:autoVerify="true"'), 'autoVerify must be true for App Links');
  });

  it('3. App Permissions Config: app.json matches sanitized permissions list', () => {
    const appJsonPath = path.resolve('lms-yemen-expo/app.json');
    assert.ok(fs.existsSync(appJsonPath), 'app.json must exist');
    const json = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));

    const permissions = json.expo.android.permissions;
    assert.ok(!permissions.includes('android.permission.SYSTEM_ALERT_WINDOW'));
    assert.ok(!permissions.includes('android.permission.READ_EXTERNAL_STORAGE'));
    assert.ok(!permissions.includes('android.permission.WRITE_EXTERNAL_STORAGE'));
  });

  it('4. Data Safety: Public account deletion web portal exists for Google Play store listing', () => {
    const pagePath = path.resolve('src/pages/PublicAccountDeletionPage.tsx');
    assert.ok(fs.existsSync(pagePath), 'PublicAccountDeletionPage.tsx must exist');
    const pageContent = fs.readFileSync(pagePath, 'utf8');

    assert.ok(pageContent.includes('طلب حذف الحساب والبيانات الشخصية'));
    assert.ok(pageContent.includes('support@lms-yemen.com'));

    const appContent = fs.readFileSync('src/App.tsx', 'utf8');
    assert.ok(appContent.includes('/delete-account'), '/delete-account route must be registered');
    assert.ok(appContent.includes('/data-deletion'), '/data-deletion route must be registered');
  });

  it('5. Digital Asset Links: GET /.well-known/assetlinks.json returns valid Google Play verification format', async () => {
    const res = await fetch(`${baseUrl}/.well-known/assetlinks.json`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.ok(Array.isArray(json));
    assert.strictEqual(json[0].relation[0], 'delegate_permission/common.handle_all_urls');
    assert.strictEqual(json[0].target.namespace, 'android_app');
    assert.strictEqual(json[0].target.package_name, 'com.lmsyemen.expo');
    assert.ok(json[0].target.sha256_cert_fingerprints.length > 0);
  });

  it('6. Dynamic App Version Control: GET /api/v1/config/app_update_control returns valid control structure', async () => {
    const res = await fetch(`${baseUrl}/api/v1/config/app_update_control`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data.min_version, 'min_version must be defined');
    assert.ok(json.data.latest_version, 'latest_version must be defined');
    assert.strictEqual(typeof json.data.force_update, 'boolean');
  });

  it('7. Production Artifacts: Web PWA and Mobile bundle have been successfully generated', () => {
    const webDistIndex = path.resolve('dist/index.html');
    assert.ok(fs.existsSync(webDistIndex), 'Web dist/index.html must exist from build');

    const mobileDistMeta = path.resolve('lms-yemen-expo/dist/metadata.json');
    assert.ok(fs.existsSync(mobileDistMeta), 'Mobile dist/metadata.json must exist from expo export');
  });

  it('8. Lean Assets & Zero-Bloat Invariant: Application binary excludes heavy course media and map files', () => {
    const appJson = JSON.parse(fs.readFileSync('lms-yemen-expo/app.json', 'utf8'));
    const patterns = appJson.expo.assetBundlePatterns;
    assert.ok(!patterns.includes('**/*'), 'assetBundlePatterns must NOT include indiscriminate wildcard **/*');
    assert.ok(patterns.includes('assets/*.png'), 'assetBundlePatterns must be constrained to image assets');

    const gradleAppContent = fs.readFileSync('lms-yemen-expo/android/app/build.gradle', 'utf8');
    assert.ok(gradleAppContent.includes('*.map'), 'build.gradle must explicitly ignore *.map from asset packaging');
    assert.ok(!fs.existsSync('lms-yemen-expo/android/app/src/main/assets/web/courses'), 'public/courses must NOT be embedded in android assets');

    const gradleProps = fs.readFileSync('lms-yemen-expo/android/gradle.properties', 'utf8');
    assert.ok(
      gradleProps.includes('android.enableMinifyInReleaseBuilds=true') ||
        gradleProps.includes('android.enableProguardInReleaseBuilds=true'),
      'Proguard / R8 minification must be enabled'
    );
    assert.ok(gradleProps.includes('android.enableShrinkResourcesInReleaseBuilds=true'), 'Resource shrinking must be enabled');
  });
});
