import { publishHeadless } from './publish-google-play-headless';
import { readExpoAppMetadata } from './lib/googlePlayClient';

async function main() {
  const meta = readExpoAppMetadata();
  console.log(`🚀 Publishing LMS Yemen v${meta.versionName} (Code ${meta.versionCode}) to Closed Testing (alpha)...`);
  await publishHeadless([`--track=alpha`, `--code=${meta.versionCode}`, `--version=${meta.versionName}`, ...process.argv.slice(2)]);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
