import { execSync } from 'child_process';
import path from 'path';
import { publishHeadless, parseArgs } from './publish-google-play-headless';

async function main() {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  if (options.help) {
    console.log(`
LMS Yemen Headless Automated Release Runner (expo-play-internal)
Usage:
  npm run play:headless -- [options]

Options:
  --track=<internal|alpha>   Target release track (default: internal)
  --code=<versionCode>       Android versionCode (e.g. 9)
  --version=<versionName>    App versionName (e.g. 1.0.3)
  --help, -h                 Show this help message
`);
    process.exit(0);
  }

  console.log('==================================================================');
  console.log('⚡ LMS YEMEN: RUN HEADLESS EXPO PLAY PIPELINE');
  console.log(`Mode: 100% Non-interactive | Target Track: ${options.track.toUpperCase()}`);
  console.log('==================================================================\n');

  // Step 1: Headless Verification Gate
  console.log('🧪 [Step 1/3] Running Headless Verification Gates...');
  try {
    execSync('npx tsx --test tests/mobile-client-edition.test.ts tests/courses-v2-routes.test.ts', {
      stdio: 'inherit',
      env: { ...process.env, CI: '1' },
    });
    console.log('✅ [Step 1/3] Verification gates passed.\n');
  } catch (err) {
    console.error('❌ [Step 1/3] Verification gates failed!');
    process.exit(1);
  }

  // Step 2: Headless Local Web Asset Bundler
  console.log('📦 [Step 2/3] Synchronizing Clean Web Bundle into Android Assets...');
  try {
    execSync('npm run bundle:expo:local', {
      stdio: 'inherit',
      env: { ...process.env, CI: '1' },
    });
    console.log('✅ [Step 2/3] Local web bundle synchronized and zero-bloat invariants verified.\n');
  } catch (err) {
    console.error('❌ [Step 2/3] Web asset bundling failed!');
    process.exit(1);
  }

  // Step 3: Headless Google Play Publishing
  console.log(`🚀 [Step 3/3] Publishing to Google Play Track "${options.track}"...`);
  try {
    const result = await publishHeadless(args);
    console.log('\n🎉 [COMPLETE] Headless Expo Play pipeline finished successfully!');
    console.log(`Track: ${result.track} | Version: ${result.versionName} (${result.versionCode})`);
  } catch (err: any) {
    console.error(`❌ [Step 3/3] Google Play publishing failed:`, err?.message || err);
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal pipeline error:', err);
  process.exit(1);
});
