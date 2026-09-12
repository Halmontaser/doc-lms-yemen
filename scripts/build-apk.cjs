const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function curlPost(url, payloadJson) {
  const tempJson = path.resolve(__dirname, 'temp_payload.json');
  fs.writeFileSync(tempJson, payloadJson, 'utf-8');
  try {
    const cmd = `curl.exe -s --connect-timeout 60 --max-time 120 -X POST -H "Content-Type: application/json" -H "platform-identifier: ServerUI" -H "platform-identifier-version: 1.0.0" --data-binary @"${tempJson}" "${url}"`;
    const res = execSync(cmd, { encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024 });
    return res;
  } finally {
    if (fs.existsSync(tempJson)) fs.unlinkSync(tempJson);
  }
}

function curlGet(url) {
  const cmd = `curl.exe -s --connect-timeout 60 --max-time 120 "${url}"`;
  return execSync(cmd, { encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024 });
}

function curlDownload(url, destPath) {
  const cmd = `curl.exe -s --connect-timeout 60 --max-time 300 -o "${destPath}" "${url}"`;
  execSync(cmd, { stdio: 'inherit' });
}

async function main() {
  console.log('Reading signing.keystore...');
  const keystorePath = path.resolve(__dirname, '../release/signing.keystore');
  const keystoreBuffer = fs.readFileSync(keystorePath);
  const keystoreBase64 = `data:application/octet-stream;base64,${keystoreBuffer.toString('base64')}`;

  const payload = {
    additionalTrustedOrigins: [],
    appVersion: "1.0.1.0",
    appVersionCode: 2,
    backgroundColor: "#020617",
    display: "standalone",
    enableSiteSettingsShortcut: true,
    enableNotifications: false,
    includeSourceCode: false,
    fallbackType: "customtabs",
    features: {
      locationDelegation: {
        enabled: true
      },
      playBilling: {
        enabled: false
      }
    },
    host: "https://lms-yemen.com",
    iconUrl: "https://lms-yemen.com/logo.png",
    launcherName: "المدرسة الذكية",
    name: "المدرسة الرقمية الذكية",
    maskableIconUrl: "https://lms-yemen.com/logo.png",
    navigationColor: "#0a1628",
    navigationColorDark: "#020617",
    navigationDividerColor: "#0a1628",
    navigationDividerColorDark: "#020617",
    orientation: "portrait",
    packageId: "com.lmsyemen.app",
    pwaUrl: "https://lms-yemen.com",
    splashScreenFadeOutDuration: 300,
    startUrl: "/",
    themeColor: "#0a1628",
    themeColorDark: "#020617",
    webManifestUrl: "https://lms-yemen.com/manifest.webmanifest",
    signingMode: "mine",
    signing: {
      file: keystoreBase64,
      alias: "lms-yemen",
      keyPassword: "i5lAq9TkOj7U",
      storePassword: "i5lAq9TkOj7U",
      fullName: "LMS Yemen Admin",
      organization: "المدرسة الرقمية الذكية",
      organizationalUnit: "Engineering",
      countryCode: "YE"
    }
  };

  console.log('Enqueuing package job to CloudAPK using curl...');
  const jobId = curlPost("https://pwabuilder-cloudapk.azurewebsites.net/enqueuePackageJob", JSON.stringify(payload)).trim();
  console.log(`Job enqueued successfully. Job ID: ${jobId}`);

  console.log('Polling for job completion...');
  let completed = false;
  let attempts = 0;
  while (!completed && attempts < 100) {
    attempts++;
    await new Promise(r => setTimeout(r, 4000));
    try {
      const rawRes = curlGet(`https://pwabuilder-cloudapk.azurewebsites.net/getPackageJob?id=${encodeURIComponent(jobId)}`);
      const jobData = JSON.parse(rawRes);
      console.log(`[Attempt ${attempts}] Status: ${jobData.status}`);
      if (jobData.logs && jobData.logs.length > 0) {
        console.log(`Latest log: ${jobData.logs[jobData.logs.length - 1]}`);
      }

      if (jobData.status === 'Completed') {
        completed = true;
        console.log('Build completed! Downloading zip package...');
        const zipPath = path.resolve(__dirname, '../release/lms-yemen-v2.zip');
        curlDownload(`https://pwabuilder-cloudapk.azurewebsites.net/downloadPackageZip?id=${encodeURIComponent(jobId)}`, zipPath);
        const stats = fs.statSync(zipPath);
        console.log(`Downloaded ${stats.size} bytes to ${zipPath}`);
        return;
      } else if (jobData.status === 'Failed') {
        throw new Error(`Build failed. Logs:\n${(jobData.logs || []).join('\n')}`);
      }
    } catch (err) {
      if (err.message && err.message.includes('Build failed')) throw err;
      console.log(`Poll error: ${err.message}, will retry...`);
    }
  }
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
