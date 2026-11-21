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
            reject(new Error(`Failed to obtain Google OAuth2 token: ${body}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function httpsGet(url: string, token: string): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { Authorization: `Bearer ${token}` } }, res => {
      let d = '';
      res.on('data', c => (d += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode || 0, body: JSON.parse(d) });
        } catch {
          resolve({ status: res.statusCode || 0, body: d });
        }
      });
    }).on('error', reject);
  });
}

function checkPublicUrl(url: string): Promise<{ url: string; status: number }> {
  return new Promise(resolve => {
    https.get(url, res => {
      resolve({ url, status: res.statusCode || 0 });
    }).on('error', () => {
      resolve({ url, status: 0 });
    });
  });
}

async function main() {
  const keyPath = path.resolve('lms-yemen-expo/secrets/google-play-api-key.json');
  if (!fs.existsSync(keyPath)) {
    console.error(`❌ Key file not found: ${keyPath}`);
    process.exit(1);
  }

  const key: ServiceAccountKey = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  const token = await getAccessToken(key);
  const pkg = 'com.lmsyemen.expo';

  // 1. Create temporary read edit session
  const editRes: any = await new Promise((resolve, reject) => {
    const req = https.request(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Length': 0 },
      },
      res => {
        let d = '';
        res.on('data', c => (d += c));
        res.on('end', () => resolve(JSON.parse(d)));
      }
    );
    req.write('');
    req.end();
  });

  const editId = editRes.id;
  console.log('======================================================');
  console.log('🔍 [LIVE EVALUATION] LMS Yemen Google Play Status');
  console.log('======================================================');
  console.log(`Package: ${pkg}`);
  console.log(`Active Google Play Edit Session: ${editId}`);

  // 2. Tracks Evaluation
  const tracks = await httpsGet(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/tracks`,
    token
  );
  console.log('\n📡 [RELEASE TRACKS STATUS]:');
  for (const t of tracks.body.tracks || []) {
    console.log(`  • Track: "${t.track}"`);
    if (t.releases && t.releases.length > 0) {
      for (const r of t.releases) {
        console.log(`    - Name: ${r.name}`);
        console.log(`    - Version Codes: ${JSON.stringify(r.versionCodes)}`);
        console.log(`    - Status: ${r.status}`);
        if (r.releaseNotes) {
          console.log(`    - Release Notes: ${r.releaseNotes.map((n: any) => `[${n.language}] ${n.text}`).join(' | ')}`);
        }
      }
    } else {
      console.log('    - Status: Empty / Unreleased');
    }
  }

  // 3. Bundles Evaluation
  const bundles = await httpsGet(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/bundles`,
    token
  );
  console.log('\n📦 [APP BUNDLES IN PLAY CONSOLE]:');
  for (const b of bundles.body.bundles || []) {
    console.log(`  • VersionCode: ${b.versionCode} | SHA1: ${b.sha1}`);
  }

  // 4. Listings Evaluation
  const listings = await httpsGet(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/listings`,
    token
  );
  console.log('\n📝 [STORE LISTINGS EVALUATION]:');
  for (const l of listings.body.listings || []) {
    console.log(`  • Language: [${l.language}]`);
    console.log(`    - Title: "${l.title}"`);
    console.log(`    - Short Description: "${l.shortDescription}"`);
    console.log(`    - Full Description Preview: "${l.fullDescription.slice(0, 100)}..."`);
  }

  // 5. App Details Evaluation
  const details = await httpsGet(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/details`,
    token
  );
  console.log('\nℹ️ [APP DETAILS & CONTACT]:');
  console.log(`  • Default Language: ${details.body.defaultLanguage}`);
  console.log(`  • Contact Email: ${details.body.contactEmail}`);
  console.log(`  • Contact Website: ${details.body.contactWebsite}`);

  // 6. External Web Endpoints Check
  console.log('\n🌐 [EXTERNAL WEB & COMPLIANCE ENDPOINTS]:');
  const urlsToCheck = [
    'https://play.google.com/apps/testing/com.lmsyemen.expo',
    'https://lms-yemen.pages.dev/privacy-policy',
    'https://lms-yemen.pages.dev/account-deletion',
  ];
  for (const u of urlsToCheck) {
    const res = await checkPublicUrl(u);
    console.log(`  • ${res.url} -> HTTP ${res.status} ${res.status === 200 || res.status === 302 ? '✅ OK' : '⚠️'}`);
  }
  console.log('\n======================================================');
  console.log('✅ Evaluation Complete.');
  console.log('======================================================');
}

main().catch(err => {
  console.error('Evaluation error:', err);
  process.exit(1);
});
