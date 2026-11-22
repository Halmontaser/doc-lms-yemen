import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';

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
  const signature = signer.sign(key.private_key, 'base64')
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

async function main() {
  const keyPath = path.resolve('lms-yemen-expo/secrets/google-play-api-key.json');
  if (!fs.existsSync(keyPath)) {
    console.error(`❌ Key file not found at: ${keyPath}`);
    process.exit(1);
  }

  const key: ServiceAccountKey = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  console.log('==================================================================');
  console.log('🚀 LMS YEMEN: PUBLISH TO CLOSED TESTING (ALPHA TRACK)');
  console.log(`Service Account: ${key.client_email}`);
  console.log('==================================================================\n');

  console.log('🔄 Step 1: Requesting OAuth2 Access Token from Google...');
  const token = await getAccessToken(key);
  console.log('✅ Step 1: OAuth2 token obtained.');

  const pkg = 'com.lmsyemen.expo';
  console.log(`\n🔄 Step 2: Creating new edit session for package "${pkg}"...`);
  const editRes = await apiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits`,
    'POST',
    token
  );

  if (editRes.status !== 200 || !editRes.data?.id) {
    throw new Error(`Failed to create edit: ${JSON.stringify(editRes)}`);
  }
  const editId = editRes.data.id;
  console.log(`✅ Step 2: Edit session active: ${editId}`);

  console.log('\n🔄 Step 3: Updating Closed Testing ("alpha") track to Version 1.0.3 (Code 9)...');
  const trackPayload = {
    track: 'alpha',
    releases: [
      {
        name: '1.0.3',
        versionCodes: ['9'],
        status: 'completed',
        releaseNotes: [
          {
            language: 'ar',
            text: 'إصدار 1.0.3: إصلاح استقرار متصفح المدرسة الرقمية للأندرويد، ومعالجة أخطاء الروابط ومسارات المناهج الحديثة (/courses-v2)، وإلغاء الوميض وتأمين التصفح دون إنترنت.',
          },
          {
            language: 'en-US',
            text: 'Release 1.0.3: Fix Android digital school browser stability, resolve relative asset paths and modern curriculum routes (/courses-v2), eliminate screen flicker, and enhance offline resilience.',
          },
        ],
      },
    ],
  };

  const updateRes = await apiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/tracks/alpha`,
    'PUT',
    token,
    trackPayload
  );

  if (updateRes.status !== 200) {
    console.error('❌ Failed to update alpha track:', JSON.stringify(updateRes.data));
    // Clean up edit
    await apiRequest(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}`,
      'DELETE',
      token
    );
    process.exit(1);
  }
  console.log('✅ Step 3: Alpha track updated successfully:', JSON.stringify(updateRes.data.releases, null, 2));

  console.log('\n🔄 Step 4: Committing edit session to Google Play Console...');
  const commitRes = await apiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}:commit`,
    'POST',
    token
  );

  if (commitRes.status !== 200) {
    console.error('❌ Failed to commit edit:', JSON.stringify(commitRes.data));
    process.exit(1);
  }

  console.log('🎉 [SUCCESS] Version 1.0.3 (Code 9) is now PUBLISHED in Closed Testing (alpha) track!');
  console.log('Submission ID:', commitRes.data.id || editId);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
