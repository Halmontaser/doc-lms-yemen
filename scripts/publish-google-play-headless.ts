import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';
import dns from 'dns';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}

interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  token_uri: string;
}

function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(key: ServiceAccountKey): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claimSet = {
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: key.token_uri,
    exp: now + 3600,
    iat: now,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedClaim = base64UrlEncode(JSON.stringify(claimSet));
  const signatureInput = `${encodedHeader}.${encodedClaim}`;

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signatureInput);
  signer.end();
  const signature = signer
    .sign(key.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const jwt = `${signatureInput}.${signature}`;
  const postData = `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`;

  return new Promise((resolve, reject) => {
    const req = https.request(
      key.token_uri,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData),
        },
      },
      res => {
        let body = '';
        res.on('data', chunk => (body += chunk));
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve(JSON.parse(body).access_token);
          } else {
            reject(new Error(`Failed to obtain Google OAuth2 token (${res.statusCode}): ${body}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function apiRequest(url: string, method: string, token: string, body?: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = https.request(
      url,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(data
            ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
            : { 'Content-Length': 0 }),
        },
      },
      res => {
        let resBody = '';
        res.on('data', c => (resBody += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: resBody ? JSON.parse(resBody) : {} });
          } catch {
            resolve({ status: res.statusCode, raw: resBody });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

export function parseArgs(args: string[]) {
  const options: Record<string, string> = {
    track: 'internal',
  };

  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      options.help = 'true';
    } else if (arg.startsWith('--track=')) {
      options.track = arg.split('=')[1].toLowerCase();
    } else if (arg.startsWith('--code=')) {
      options.code = arg.split('=')[1];
    } else if (arg.startsWith('--version=')) {
      options.version = arg.split('=')[1];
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
  --track=<internal|alpha>   Target release track (default: internal)
  --code=<versionCode>       Android versionCode (e.g. 9)
  --version=<versionName>    App versionName (e.g. 1.0.3)
  --help, -h                 Show this help message
`);
    return { success: true, action: 'help' };
  }

  const validTracks = ['internal', 'alpha', 'beta', 'production'];
  if (!validTracks.includes(options.track)) {
    throw new Error(`Invalid track: "${options.track}". Supported tracks: ${validTracks.join(', ')}`);
  }

  // Load app.json metadata defaults
  const appJsonPath = path.resolve('lms-yemen-expo/app.json');
  let defaultCode = '9';
  let defaultVersion = '1.0.3';
  if (fs.existsSync(appJsonPath)) {
    try {
      const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
      if (appJson.expo?.android?.versionCode) {
        defaultCode = String(appJson.expo.android.versionCode);
      }
      if (appJson.expo?.version) {
        defaultVersion = String(appJson.expo.version);
      }
    } catch {}
  }

  const versionCode = options.code || defaultCode;
  const versionName = options.version || defaultVersion;
  const track = options.track;

  const keyPath = path.resolve('lms-yemen-expo/secrets/google-play-api-key.json');
  if (!fs.existsSync(keyPath)) {
    throw new Error(`Google Play API key file not found at: ${keyPath}`);
  }

  const key: ServiceAccountKey = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  console.log('==================================================================');
  console.log('🚀 LMS YEMEN: HEADLESS GOOGLE PLAY PUBLISHER (expo-play-internal)');
  console.log(`Service Account : ${key.client_email}`);
  console.log(`Target Track    : ${track.toUpperCase()}`);
  console.log(`Version         : ${versionName} (Code ${versionCode})`);
  console.log(`Headless Mode   : 100% Non-interactive`);
  console.log('==================================================================\n');

  console.log('🔄 Step 1: Minting OAuth2 Access Token via JWT RS256...');
  const token = await getAccessToken(key);
  console.log('✅ Step 1: OAuth2 Access Token obtained.');

  const pkg = 'com.lmsyemen.expo';
  console.log(`\n🔄 Step 2: Creating new edit session for package "${pkg}"...`);
  const editRes = await apiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits`,
    'POST',
    token
  );

  if (editRes.status !== 200 || !editRes.data?.id) {
    throw new Error(`Failed to create edit session: ${JSON.stringify(editRes)}`);
  }
  const editId = editRes.data.id;
  console.log(`✅ Step 2: Edit session active: ${editId}`);

  console.log(`\n🔄 Step 3: Updating Track "${track}" to Version ${versionName} (Code ${versionCode})...`);
  const trackPayload = {
    track,
    releases: [
      {
        name: versionName,
        versionCodes: [versionCode],
        status: 'completed',
        releaseNotes: [
          {
            language: 'ar',
            text: `إصدار ${versionName}: تحسين استقرار متصفح المدرسة الرقمية للأندرويد، ودعم مسارات المناهج الحديثة (/courses-v2)، وإلغاء الوميض وتأمين التصفح دون إنترنت.`,
          },
          {
            language: 'en-US',
            text: `Release ${versionName}: Enhance Android digital school browser stability, resolve relative asset paths and modern curriculum routes (/courses-v2), eliminate screen flicker, and enhance offline resilience.`,
          },
        ],
      },
    ],
  };

  const updateRes = await apiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/tracks/${track}`,
    'PUT',
    token,
    trackPayload
  );

  if (updateRes.status !== 200) {
    console.error(`❌ Failed to update track "${track}":`, JSON.stringify(updateRes.data));
    // Clean up edit
    await apiRequest(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}`,
      'DELETE',
      token
    );
    throw new Error(`Google Play API returned error on track update: ${JSON.stringify(updateRes.data)}`);
  }
  console.log(`✅ Step 3: Track "${track}" updated successfully.`);

  console.log('\n🔄 Step 4: Committing edit session to Google Play Console headlessly...');
  const commitRes = await apiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}:commit`,
    'POST',
    token
  );

  if (commitRes.status !== 200) {
    throw new Error(`Failed to commit edit session: ${JSON.stringify(commitRes.data)}`);
  }

  const submissionId = commitRes.data.id || editId;
  console.log(`🎉 [SUCCESS] Version ${versionName} (Code ${versionCode}) is now PUBLISHED to Track "${track}"!`);
  console.log(`Submission ID: ${submissionId}`);

  return {
    success: true,
    track,
    versionName,
    versionCode,
    submissionId,
  };
}

if (process.argv[1] && process.argv[1].endsWith('publish-google-play-headless.ts')) {
  publishHeadless().catch(err => {
    console.error('Fatal headless publisher error:', err);
    process.exit(1);
  });
}
