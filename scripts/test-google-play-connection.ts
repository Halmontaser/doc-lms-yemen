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
  const signature = signer.sign(key.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const jwt = `${signatureInput}.${signature}`;

  return new Promise((resolve, reject) => {
    const postData = `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`;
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
            const data = JSON.parse(body);
            resolve(data.access_token);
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

async function verifyGooglePlayApi(accessToken: string, packageName: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`;
    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Length': 0,
        },
      },
      res => {
        let body = '';
        res.on('data', chunk => (body += chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            body: body ? JSON.parse(body) : {},
          });
        });
      }
    );
    req.on('error', reject);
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
  console.log(`🔑 Service Account: ${key.client_email}`);

  console.log('🔄 Step 1: Requesting OAuth2 Access Token from Google...');
  const accessToken = await getAccessToken(key);
  console.log('✅ Step 1: Successfully authenticated with Google OAuth2!');

  const packageName = 'com.lmsyemen.expo';
  console.log(`🔄 Step 2: Testing Google Play Android Developer API for package "${packageName}"...`);
  const result = await verifyGooglePlayApi(accessToken, packageName);

  console.log(`\nHTTP Response Code: ${result.statusCode}`);
  if (result.statusCode === 200) {
    console.log('🎉 [SUCCESS] The connection to Google Play Console is ACTIVE and FULLY AUTHORIZED!');
    console.log(`Active Edit Session ID: ${result.body.id}`);
    console.log('You are ready for 100% automated EAS submit deployments!');
  } else {
    console.log('ℹ️ Google Play API Response:');
    console.log(JSON.stringify(result.body, null, 2));

    if (result.statusCode === 403) {
      console.log('\n⚠️ ACTION REQUIRED IN GOOGLE PLAY CONSOLE:');
      console.log('The Service Account authenticated with Google Cloud, but still needs permission in Google Play Console.');
      console.log('1. Go to: https://play.google.com/console/u/0/developers/users-and-permissions');
      console.log(`2. Click "Invite new users" and enter: ${key.client_email}`);
      console.log('3. Grant Releases permission for "com.lmsyemen.expo" and click "Send invite".');
    } else if (result.statusCode === 404) {
      console.log('\n⚠️ The app package has not been initialized or the first release is still pending initial upload in Google Play Console.');
    }
  }
}

main().catch(err => {
  console.error('Connection test error:', err.message);
  process.exit(1);
});
