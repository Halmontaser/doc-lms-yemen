import {
  getAndroidPublisherToken,
  getTestersGroups,
  getTrackDetails,
  loadServiceAccountKey,
  updateTestersGroups,
  withPlayEdit,
} from './lib/googlePlayClient';

function parseCliArgs() {
  const args = process.argv.slice(2);
  let group = '';
  let add = false;
  let track = 'alpha';

  for (const arg of args) {
    if (arg === '--add') add = true;
    else if (arg.startsWith('--group=')) group = arg.slice('--group='.length);
    else if (arg.startsWith('--track=')) track = arg.slice('--track='.length);
  }

  if (add && !group) {
    group = 'lms-yemen-testers@googlegroups.com';
  }

  return { add, group, track };
}

async function main() {
  const { add, group, track } = parseCliArgs();
  const key = loadServiceAccountKey();
  const pkg = 'com.lmsyemen.expo';

  console.log('==================================================================');
  console.log('👥 LMS YEMEN: GOOGLE PLAY CLOSED TESTERS OPERATIONS');
  console.log(`Service Account : ${key.client_email}`);
  console.log(`Target Track    : ${track.toUpperCase()}`);
  console.log('==================================================================\n');

  const token = await getAndroidPublisherToken(key);

  if (add && group) {
    await withPlayEdit({ packageName: pkg, token, autoCommit: true }, async editId => {
      const currentRes = await getTestersGroups(pkg, editId, track, token);
      const existingGroups: string[] = currentRes.data?.googleGroups || [];
      if (!existingGroups.includes(group)) {
        existingGroups.push(group);
      }
      const updateRes = await updateTestersGroups(pkg, editId, track, existingGroups, token);
      if (updateRes.status !== 200) {
        throw new Error(`Failed to update testers: ${JSON.stringify(updateRes.data)}`);
      }
      console.log('✅ Google Groups updated:', updateRes.data?.googleGroups);
    });
    console.log('🎉 [SUCCESS] Google Group registered for Closed Testing!');
  } else {
    await withPlayEdit({ packageName: pkg, token, autoCommit: false }, async editId => {
      console.log('📊 Current Testers Configuration:');
      for (const t of ['alpha', 'internal', 'production']) {
        const [testersRes, trackRes] = await Promise.all([
          getTestersGroups(pkg, editId, t, token),
          getTrackDetails(pkg, editId, t, token),
        ]);
        console.log(`\n• Track [${t}]:`);
        console.log(
          `  - Releases: ${JSON.stringify(
            trackRes.data?.releases?.map((r: any) => ({ version: r.name, code: r.versionCodes, status: r.status }))
          )}`
        );
        console.log(`  - Google Groups: ${JSON.stringify(testersRes.data?.googleGroups || [])}`);
      }
    });
  }

  console.log('\n==================================================================');
  console.log('🔗 CANONICAL TESTER OPT-IN URLS:');
  console.log(`1. Web Opt-In Link: https://play.google.com/apps/testing/${pkg}`);
  console.log(`2. Store Link     : https://play.google.com/store/apps/details?id=${pkg}`);
  console.log('==================================================================\n');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
