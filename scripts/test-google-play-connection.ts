import {
  getAndroidPublisherToken,
  loadServiceAccountKey,
  withPlayEdit,
} from './lib/googlePlayClient';

async function main() {
  const key = loadServiceAccountKey();
  console.log(`🔑 Service Account: ${key.client_email}`);

  console.log('🔄 Step 1: Requesting OAuth2 Access Token from Google...');
  const accessToken = await getAndroidPublisherToken(key);
  console.log('✅ Step 1: Successfully authenticated with Google OAuth2!');

  const packageName = 'com.lmsyemen.expo';
  console.log(`🔄 Step 2: Testing Google Play Android Developer API for package "${packageName}"...`);

  try {
    await withPlayEdit({ packageName, token: accessToken, autoCommit: false }, async editId => {
      console.log('🎉 [SUCCESS] The connection to Google Play Console is ACTIVE and FULLY AUTHORIZED!');
      console.log(`Active Edit Session ID (verified & auto-cleaned): ${editId}`);
    });
  } catch (err: any) {
    console.log(`\nHTTP Response Code: ${err.statusCode || 'ERR'}`);
    console.log('ℹ️ Google Play API Response:', JSON.stringify(err.body || err.message, null, 2));
    if (err.statusCode === 403) {
      console.log('\n⚠️ ACTION REQUIRED IN GOOGLE PLAY CONSOLE:');
      console.log('1. Go to: https://play.google.com/console/u/0/developers/users-and-permissions');
      console.log(`2. Invite user: ${key.client_email}`);
      console.log('3. Grant Releases permission for "com.lmsyemen.expo".');
    }
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Connection test error:', err.message);
  process.exit(1);
});
