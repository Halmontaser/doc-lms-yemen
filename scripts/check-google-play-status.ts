import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';
import dns from 'dns';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}

function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(key: any): Promise<string> {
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
    const req = https.request(key.token_uri, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData),
      },
    }, res => {
      let body = '';
      res.on('data', chunk => (body += chunk));
      res.on('end', () => {
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
          resolve(JSON.parse(body).access_token);
        } else {
          reject(new Error(`Failed: ${body}`));
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function apiRequest(url: string, method: string, token: string, body?: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = https.request(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : { 'Content-Length': 0 }),
      },
    }, res => {
      let resBody = '';
      res.on('data', c => (resBody += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(resBody) });
        } catch {
          resolve({ status: res.statusCode, raw: resBody });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function run() {
  const keyPath = path.resolve('lms-yemen-expo/secrets/google-play-api-key.json');
  const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  const token = await getAccessToken(key);
  const pkg = 'com.lmsyemen.expo';

  const editRes = await apiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits`, 'POST', token);
  const editId = editRes.data.id;
  console.log('Edit ID:', editId);

  for (const track of ['internal', 'alpha']) {
    const trackRes = await apiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/tracks/${track}`, 'GET', token);
    console.log(`Track ${track}:`, JSON.stringify(trackRes.data, null, 2));
    const testerRes = await apiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/testers/${track}`, 'GET', token);
    console.log(`Testers ${track}:`, JSON.stringify(testerRes.data, null, 2));
  }

  // Also check bundles
  const bundles = await apiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/bundles`, 'GET', token);
  console.log('Bundles:', JSON.stringify(bundles.data, null, 2));

  // Also check details
  const details = await apiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/details`, 'GET', token);
  console.log('Details:', JSON.stringify(details.data, null, 2));

  // Check country availability
  try {
    const countries = await apiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/countryavailability`, 'GET', token);
    console.log('Country Availability:', JSON.stringify(countries.data, null, 2));
  } catch (e: any) {
    console.log('Country Availability error:', e.message);
  }

  // Check listings
  const listings = await apiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/listings`, 'GET', token);
  console.log('Listings:', JSON.stringify(listings.data, null, 2));

  // Delete the edit so we don't leave lingering open edits
  await apiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}`, 'DELETE', token);
  console.log('Edit deleted cleanly.');
}

run().catch(console.error);
