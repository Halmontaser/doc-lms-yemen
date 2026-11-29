import path from 'path';
import {
  PlayTrack,
  getAndroidPublisherToken,
  loadServiceAccountKey,
  promotePlayTrack,
  readExpoAppMetadata,
  updateTrackRelease,
  uploadAabBundle,
  withPlayEdit,
} from './lib/googlePlayClient';

export function parseArgs(args: string[]) {
  const options: Record<string, string> = {
    track: 'internal',
  };

  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      options.help = 'true';
    } else if (arg.startsWith('--track=')) {
      options.track = arg.slice('--track='.length).toLowerCase();
    } else if (arg.startsWith('--code=')) {
      options.code = arg.slice('--code='.length);
    } else if (arg.startsWith('--version=')) {
      options.version = arg.slice('--version='.length);
    } else if (arg.startsWith('--aab=')) {
      options.aab = arg.slice('--aab='.length);
    } else if (arg.startsWith('--promote-from=')) {
      options.promoteFrom = arg.slice('--promote-from='.length).toLowerCase();
    } else if (arg.startsWith('--rollout=')) {
      options.rollout = arg.slice('--rollout='.length);
    }
  }

  return options;
}

export async function publishHeadless(cliArgs = process.argv.slice(2)) {
  const options = parseArgs(cliArgs);

  if (options.help) {
    console.log(`
LMS Yemen Headless Google Play Publisher (expo-play-internal)
Usage:
  npx tsx scripts/publish-google-play-headless.ts [options]

Options:
  --track=<internal|alpha|beta|production>   Target release track (default: internal)
  --code=<versionCode>                       Android versionCode (defaults to app.json)
  --version=<versionName>                    App versionName (defaults to app.json)
  --aab=<path-to-bundle.aab>                 Upload local .aab binary in the same atomic edit
  --promote-from=<internal|alpha|beta>       Promote latest active release to --track
  --rollout=<0.1..1.0>                       Staged rollout fraction (default: 1.0 completed)
  --help, -h                                 Show this help message
`);
    return { success: true, action: 'help' };
  }

  const validTracks: PlayTrack[] = ['internal', 'alpha', 'beta', 'production'];
  if (!validTracks.includes(options.track as PlayTrack)) {
    throw new Error(`Invalid track: "${options.track}". Supported tracks: ${validTracks.join(', ')}`);
  }

  const meta = readExpoAppMetadata();
  const track = options.track as PlayTrack;
  const rolloutFraction = options.rollout ? Number(options.rollout) : undefined;
  const key = loadServiceAccountKey();

  console.log('==================================================================');
  console.log('🚀 LMS YEMEN: HEADLESS GOOGLE PLAY PUBLISHER (expo-play-internal)');
  console.log(`Service Account : ${key.client_email}`);
  console.log(`Target Track    : ${track.toUpperCase()}`);
  console.log('==================================================================\n');

  const token = await getAndroidPublisherToken(key);

  if (options.promoteFrom) {
    if (!validTracks.includes(options.promoteFrom as PlayTrack)) {
      throw new Error(`Invalid source track: "${options.promoteFrom}"`);
    }
    const promoted = await promotePlayTrack({
      packageName: meta.packageName,
      fromTrack: options.promoteFrom as PlayTrack,
      toTrack: track,
      rolloutFraction,
      token,
    });
    console.log(
      `🎉 [PROMOTED] ${options.promoteFrom} -> ${track} (${promoted.releaseName} / codes ${promoted.versionCodes.join(',')})`
    );
    return {
      success: true,
      track,
      versionName: promoted.releaseName,
      versionCode: promoted.versionCodes[0],
      submissionId: promoted.submissionId,
    };
  }

  let versionCode = options.code || meta.versionCode;
  const versionName = options.version || meta.versionName;

  const { submissionId } = await withPlayEdit(
    { packageName: meta.packageName, token, autoCommit: true },
    async editId => {
      if (options.aab) {
        const uploaded = await uploadAabBundle(meta.packageName, editId, options.aab, token);
        versionCode = String(uploaded.versionCode);
        console.log(`✅ Uploaded AAB bundle with versionCode: ${versionCode}`);
      }

      await updateTrackRelease({
        packageName: meta.packageName,
        editId,
        track,
        versionCodes: [versionCode],
        releaseName: versionName,
        rolloutFraction,
        token,
      });
    }
  );

  console.log(`🎉 [SUCCESS] Version ${versionName} (Code ${versionCode}) PUBLISHED to "${track}"! ID: ${submissionId}`);
  return {
    success: true,
    track,
    versionName,
    versionCode,
    submissionId,
  };
}

if (path.basename(process.argv[1] || '') === 'publish-google-play-headless.ts') {
  publishHeadless().catch(err => {
    console.error('Fatal headless publisher error:', err);
    process.exit(1);
  });
}
