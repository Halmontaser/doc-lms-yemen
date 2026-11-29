import {
  getAndroidPublisherToken,
  getListings,
  getTestersGroups,
  getTrackDetails,
  listBundles,
  loadServiceAccountKey,
  playApiRequest,
  withPlayEdit,
} from './lib/googlePlayClient';

async function run() {
  const key = loadServiceAccountKey();
  const token = await getAndroidPublisherToken(key);
  const pkg = 'com.lmsyemen.expo';

  await withPlayEdit({ packageName: pkg, token, autoCommit: false }, async editId => {
    console.log('Edit ID:', editId);

    for (const track of ['internal', 'alpha', 'production']) {
      const [trackRes, testerRes] = await Promise.all([
        getTrackDetails(pkg, editId, track, token),
        getTestersGroups(pkg, editId, track, token),
      ]);
      console.log(`Track ${track}:`, JSON.stringify(trackRes.data, null, 2));
      console.log(`Testers ${track}:`, JSON.stringify(testerRes.data, null, 2));
    }

    const [bundles, details, listings] = await Promise.all([
      listBundles(pkg, editId, token),
      playApiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/details`, 'GET', token),
      getListings(pkg, editId, token),
    ]);

    console.log('Bundles:', JSON.stringify(bundles.data, null, 2));
    console.log('Details:', JSON.stringify(details.data, null, 2));
    console.log('Listings:', JSON.stringify(listings.data, null, 2));
  });

  console.log('Edit deleted cleanly.');
}

run().catch(console.error);
