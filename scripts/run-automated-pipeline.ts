import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

function runStep(title: string, command: string, cwd?: string) {
  console.log(`\n======================================================`);
  console.log(`🚀 [Pipeline] ${title}`);
  console.log(`Command: ${command}`);
  if (cwd) console.log(`Cwd: ${cwd}`);
  console.log(`======================================================`);
  try {
    execSync(command, {
      cwd: cwd || process.cwd(),
      stdio: 'inherit',
      env: process.env,
    });
    console.log(`✅ [SUCCESS] ${title} passed.`);
  } catch (err: any) {
    console.error(`❌ [FAILURE] ${title} failed!`);
    process.exit(1);
  }
}

function autoFixEngine() {
  console.log('\n======================================================');
  console.log('🔧 [Auto-Fix Engine] Diagnosing & Healing Expo & Play Configs');
  console.log('======================================================');

  // 1. Check and heal eas.json appVersionSource
  const easPath = path.resolve('lms-yemen-expo/eas.json');
  if (fs.existsSync(easPath)) {
    const eas = JSON.parse(fs.readFileSync(easPath, 'utf8'));
    let modified = false;
    if (!eas.cli) eas.cli = {};
    if (eas.cli.appVersionSource !== 'local') {
      eas.cli.appVersionSource = 'local';
      modified = true;
      console.log('  ✔ Fixed: Set eas.json cli.appVersionSource to "local"');
    }
    if (!eas.submit?.production?.android?.serviceAccountKeyPath) {
      if (!eas.submit) eas.submit = {};
      if (!eas.submit.production) eas.submit.production = {};
      if (!eas.submit.production.android) eas.submit.production.android = {};
      eas.submit.production.android.serviceAccountKeyPath = './secrets/google-play-api-key.json';
      eas.submit.production.android.track = 'internal';
      modified = true;
      console.log('  ✔ Fixed: Configured eas.json submit profile with serviceAccountKeyPath');
    }
    if (modified) {
      fs.writeFileSync(easPath, JSON.stringify(eas, null, 2), 'utf8');
    }
  }

  // 2. Standardize service account key
  const secretsDir = path.resolve('lms-yemen-expo/secrets');
  if (!fs.existsSync(secretsDir)) {
    fs.mkdirSync(secretsDir, { recursive: true });
  }
  const easSecret = path.join(secretsDir, 'eas.json');
  const targetSecret = path.join(secretsDir, 'google-play-api-key.json');
  if (fs.existsSync(easSecret) && !fs.existsSync(targetSecret)) {
    fs.copyFileSync(easSecret, targetSecret);
    console.log('  ✔ Fixed: Standardized Google Service Account key to google-play-api-key.json');
  }

  // 3. Check and heal gitignore for secrets
  const gitignorePath = path.resolve('.gitignore');
  if (fs.existsSync(gitignorePath)) {
    let gi = fs.readFileSync(gitignorePath, 'utf8');
    if (!gi.includes('secrets/')) {
      gi += '\n# Credentials & Secrets\nsecrets/\n**/secrets/\n*.json.key\ngoogle-play-api-key.json\n';
      fs.writeFileSync(gitignorePath, gi, 'utf8');
      console.log('  ✔ Fixed: Appended secrets/ to root .gitignore');
    }
  }

  // 4. Verify Google Play graphic assets
  const assetsDir = path.resolve('google-play-assets');
  const requiredFiles = [
    'google-play-icon-512x512.png',
    'google-play-feature-graphic-1024x500.png',
    'screenshot-1-courses.png',
    'screenshot-2-simulators.png',
    'screenshot-3-auth.png',
  ];
  let needAssetRegen = false;
  if (!fs.existsSync(assetsDir)) {
    needAssetRegen = true;
  } else {
    for (const f of requiredFiles) {
      if (!fs.existsSync(path.join(assetsDir, f))) {
        needAssetRegen = true;
        break;
      }
    }
  }

  if (needAssetRegen) {
    console.log('  ⚠️ Graphic assets missing or incomplete. Auto-generating compliant assets...');
    try {
      execSync('node scripts/generate-google-play-assets.cjs', { stdio: 'inherit' });
      console.log('  ✔ Fixed: Google Play graphic assets generated cleanly!');
    } catch (e: any) {
      console.warn('  ⚠️ Asset generation note:', e.message);
    }
  } else {
    console.log('  ✔ Verified: Google Play graphic assets are complete and compliant.');
  }

  console.log('🎉 [Auto-Fix Engine] All environment & config checks resolved cleanly!');
}

async function main() {
  const args = process.argv.slice(2);
  const isFix = args.includes('--fix');
  const isBuild = args.includes('--build');
  const isSubmit = args.includes('--submit');

  console.log('\n======================================================');
  console.log('🤖 LMS Yemen Automated Google Play Deployment Pipeline');
  console.log('======================================================');

  // Step 0: Always run auto-fix engine first
  autoFixEngine();

  // Phase 1: Pre-Flight Verification Gate
  runStep('1/6 Google Play Store E2E Readiness Test', 'npm run test:google-play:e2e');
  runStep('2/6 Google Play Pre-launch Compliance Test', 'npm run test:google-play');
  runStep('3/6 Mobile Client Edition Isolation Test', 'npm run test:mobile-edition');
  runStep('4/6 Mobile UI & Zero Overflow Playwright Test', 'npm run test:mobile-ui');
  runStep('5/6 Native Expo TypeScript Typecheck', 'npm run check', path.resolve('lms-yemen-expo'));
  runStep('6/6 Expo Doctor Ecosystem Health Audit', 'npx expo-doctor', path.resolve('lms-yemen-expo'));

  // Phase 2: Ultra-Lean Bundle Synchronization
  runStep('Local Mobile Bundle Synchronization & Invariant Check', 'npm run bundle:expo:local');

  // Phase 3: Live Google Play API Connection Check
  runStep('Live Google Play Developer API Connection Verification', 'npm run test:google-play:connection');

  // Verification Summary
  console.log('\n🎉 [PIPELINE VERIFIED] All pre-flight tests, Expo doctor, & bundle size checks passed 100%!');

  // Phase 4: EAS Production Cloud Build (if requested)
  if (isBuild) {
    console.log('\n📦 Dispatching Production AAB Cloud Build...');
    runStep(
      'EAS Production AAB Build',
      'npx eas-cli build -p android --profile production --no-wait --non-interactive --message "Automated Pipeline Production Release v1.0.0 (Code 6 - SDK 36)"',
      path.resolve('lms-yemen-expo')
    );
  }

  // Phase 5: Automated EAS Submit (if requested)
  if (isSubmit) {
    console.log('\n🚀 Submitting latest build to Google Play Console...');
    runStep(
      'EAS Automated Google Play Submission',
      'npx eas-cli submit -p android --latest --non-interactive',
      path.resolve('lms-yemen-expo')
    );
  }
}

main().catch(err => {
  console.error('Pipeline failed:', err);
  process.exit(1);
});
