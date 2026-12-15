import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';
import dns from 'dns';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}

export type PlayTrack = 'internal' | 'alpha' | 'beta' | 'production';

export interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  token_uri: string;
}

export interface PlayReleaseNote {
  language: string;
  text: string;
}

export interface PlayEditTransport {
  createEdit: (packageName: string, token: string) => Promise<string>;
  deleteEdit: (packageName: string, editId: string, token: string) => Promise<void>;
  commitEdit: (packageName: string, editId: string, token: string) => Promise<{ id: string }>;
}

const DEFAULT_PACKAGE = 'com.lmsyemen.expo';
const DEFAULT_KEY_PATH = 'lms-yemen-expo/secrets/google-play-api-key.json';

function base64UrlEncode(input: string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function loadServiceAccountKey(keyPath = DEFAULT_KEY_PATH): ServiceAccountKey {
  const resolved = path.resolve(keyPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Google Play API key file not found at: ${resolved}`);
  }
  return JSON.parse(fs.readFileSync(resolved, 'utf8'));
}

export function readExpoAppMetadata(appJsonPath = 'lms-yemen-expo/app.json'): {
  versionName: string;
  versionCode: string;
  packageName: string;
} {
  let versionName = '1.0.9';
  let versionCode = '15';
  let packageName = DEFAULT_PACKAGE;
  const resolved = path.resolve(appJsonPath);
  if (fs.existsSync(resolved)) {
    try {
      const json = JSON.parse(fs.readFileSync(resolved, 'utf8'));
      if (json.expo?.version) versionName = String(json.expo.version);
      if (json.expo?.android?.versionCode) versionCode = String(json.expo.android.versionCode);
      if (json.expo?.android?.package) packageName = String(json.expo.android.package);
    } catch {}
  }
  return { versionName, versionCode, packageName };
}

export async function getAndroidPublisherToken(key: ServiceAccountKey): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const encodedHeader = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const encodedClaim = base64UrlEncode(
    JSON.stringify({
      iss: key.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: key.token_uri,
      exp: now + 3600,
      iat: now,
    })
  );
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

export function playApiRequest(
  url: string,
  method: string,
  token: string,
  body?: any
): Promise<{ status: number | undefined; data?: any; raw?: string }> {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = https.request(
      url,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(payload
            ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
            : { 'Content-Length': 0 }),
        },
      },
      res => {
        let resBody = '';
        res.on('data', chunk => (resBody += chunk));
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
    if (payload) req.write(payload);
    req.end();
  });
}

function playBinaryUpload(
  url: string,
  token: string,
  filePath: string
): Promise<{ status: number | undefined; data?: any; raw?: string }> {
  const absPath = path.resolve(filePath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`AAB file not found: ${absPath}`);
  }
  const stat = fs.statSync(absPath);

  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/octet-stream',
          'Content-Length': stat.size,
        },
      },
      res => {
        let resBody = '';
        res.on('data', chunk => (resBody += chunk));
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
    const stream = fs.createReadStream(absPath);
    stream.on('error', reject);
    stream.pipe(req);
  });
}

export async function createPlayEdit(packageName: string, token: string): Promise<string> {
  const res = await playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits`,
    'POST',
    token
  );
  if (res.status !== 200 || !res.data?.id) {
    const err: any = new Error(`Failed to create Play edit (${res.status}): ${JSON.stringify(res.data || res.raw)}`);
    err.statusCode = res.status;
    err.body = res.data;
    throw err;
  }
  return String(res.data.id);
}

export async function deletePlayEdit(packageName: string, editId: string, token: string): Promise<void> {
  await playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}`,
    'DELETE',
    token
  ).catch(() => {});
}

export async function commitPlayEdit(
  packageName: string,
  editId: string,
  token: string
): Promise<{ id: string }> {
  let res = await playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}:commit`,
    'POST',
    token
  );
  if (
    res.status === 400 &&
    String(res.data?.error?.message || res.raw || '').includes('changesNotSentForReview')
  ) {
    res = await playApiRequest(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}:commit?changesNotSentForReview=true`,
      'POST',
      token
    );
  }
  if (res.status !== 200) {
    throw new Error(`Failed to commit Play edit (${res.status}): ${JSON.stringify(res.data || res.raw)}`);
  }
  return { id: String(res.data?.id || editId) };
}

/**
 * Executes operations inside a Google Play edit session and ensures uncommitted
 * sessions are always deleted on failure or read-only inspection.
 */
export async function withPlayEdit<T>(
  opts: {
    packageName?: string;
    token: string;
    autoCommit?: boolean;
    transport?: PlayEditTransport;
  },
  fn: (editId: string) => Promise<T>
): Promise<{ result: T; submissionId?: string }> {
  const pkg = opts.packageName || DEFAULT_PACKAGE;
  const transport: PlayEditTransport = opts.transport || {
    createEdit: createPlayEdit,
    deleteEdit: deletePlayEdit,
    commitEdit: commitPlayEdit,
  };

  const editId = await transport.createEdit(pkg, opts.token);
  let committed = false;

  try {
    const result = await fn(editId);
    if (opts.autoCommit) {
      const committedRes = await transport.commitEdit(pkg, editId, opts.token);
      committed = true;
      return { result, submissionId: committedRes.id };
    }
    return { result };
  } finally {
    if (!committed) {
      await transport.deleteEdit(pkg, editId, opts.token);
    }
  }
}

export async function uploadAabBundle(
  packageName: string,
  editId: string,
  aabPath: string,
  token: string
): Promise<{ versionCode: number }> {
  const url = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${packageName}/edits/${editId}/bundles?uploadType=media`;
  const res = await playBinaryUpload(url, token, aabPath);
  if (res.status !== 200 || !res.data?.versionCode) {
    throw new Error(`Failed to upload AAB bundle (${res.status}): ${JSON.stringify(res.data || res.raw)}`);
  }
  return { versionCode: Number(res.data.versionCode) };
}

export function buildDefaultReleaseNotes(versionName: string): PlayReleaseNote[] {
  return [
    {
      language: 'ar',
      text: `إصدار ${versionName}: تحسين استقرار تطبيق المدرسة الرقمية الذكية للأندرويد، ودعم مسارات المناهج التفاعلية (/courses-v2)، وتصفح الوحدات دون إنترنت بسلاسة.`,
    },
    {
      language: 'en-US',
      text: `Release ${versionName}: Enhance Android digital school stability, modern curriculum routes (/courses-v2), embedded viewer controls, and offline resilience.`,
    },
  ];
}

export function buildTrackReleasePayload(params: {
  track: PlayTrack;
  versionCodes: string[];
  releaseName: string;
  rolloutFraction?: number;
  releaseNotes?: PlayReleaseNote[];
}) {
  const fraction = params.rolloutFraction;
  const isStaged = typeof fraction === 'number' && fraction > 0 && fraction < 1;

  const release: Record<string, any> = {
    name: params.releaseName,
    versionCodes: params.versionCodes,
    status: isStaged ? 'inProgress' : 'completed',
    releaseNotes: params.releaseNotes || buildDefaultReleaseNotes(params.releaseName),
  };

  if (isStaged) {
    release.userFraction = Number(fraction.toFixed(4));
  }

  return {
    track: params.track,
    releases: [release],
  };
}

export async function updateTrackRelease(params: {
  packageName?: string;
  editId: string;
  track: PlayTrack;
  versionCodes: string[];
  releaseName: string;
  rolloutFraction?: number;
  releaseNotes?: PlayReleaseNote[];
  token: string;
}) {
  const pkg = params.packageName || DEFAULT_PACKAGE;
  const payload = buildTrackReleasePayload(params);
  const res = await playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${params.editId}/tracks/${params.track}`,
    'PUT',
    params.token,
    payload
  );
  if (res.status !== 200) {
    throw new Error(`Track update failed (${res.status}): ${JSON.stringify(res.data || res.raw)}`);
  }
  return res.data;
}

export async function getTrackDetails(packageName: string, editId: string, track: string, token: string) {
  return playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/tracks/${track}`,
    'GET',
    token
  );
}

export async function getTestersGroups(packageName: string, editId: string, track: string, token: string) {
  return playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/testers/${track}`,
    'GET',
    token
  );
}

export async function updateTestersGroups(
  packageName: string,
  editId: string,
  track: string,
  googleGroups: string[],
  token: string
) {
  return playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/testers/${track}`,
    'PUT',
    token,
    { googleGroups }
  );
}

export async function listBundles(packageName: string, editId: string, token: string) {
  return playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/bundles`,
    'GET',
    token
  );
}

export async function getListings(packageName: string, editId: string, token: string) {
  return playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/listings`,
    'GET',
    token
  );
}

export async function updateAppDetails(params: {
  packageName?: string;
  editId: string;
  token: string;
  defaultLanguage?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactWebsite?: string;
}) {
  const pkg = params.packageName || DEFAULT_PACKAGE;
  const website = (params.contactWebsite || 'https://lms-yemen.com').trim();
  let parsed: URL;
  try {
    parsed = new URL(website);
  } catch {
    throw new Error(`Invalid contactWebsite URL: must use https://lms-yemen.com domain`);
  }
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:' || (host !== 'lms-yemen.com' && !host.endsWith('.lms-yemen.com'))) {
    throw new Error(`Invalid contactWebsite "${website}": must belong to https://lms-yemen.com`);
  }

  const body: Record<string, string> = {
    contactWebsite: website,
  };
  if (params.defaultLanguage) body.defaultLanguage = params.defaultLanguage;
  if (params.contactEmail) body.contactEmail = params.contactEmail;
  if (params.contactPhone) body.contactPhone = params.contactPhone;

  const res = await playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${params.editId}/details`,
    'PUT',
    params.token,
    body
  );
  if (res.status && res.status >= 400) {
    throw new Error(`Failed to update app details (${res.status}): ${JSON.stringify(res.data || res.raw)}`);
  }
  return res.data;
}

export async function listListingImages(
  packageName: string,
  editId: string,
  language: string,
  imageType: string,
  token: string
) {
  return playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/listings/${encodeURIComponent(language)}/${encodeURIComponent(imageType)}`,
    'GET',
    token
  );
}

export async function deleteListingImages(
  packageName: string,
  editId: string,
  language: string,
  imageType: string,
  token: string
) {
  return playApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/edits/${editId}/listings/${encodeURIComponent(language)}/${encodeURIComponent(imageType)}`,
    'DELETE',
    token
  );
}

export async function uploadListingImage(
  packageName: string,
  editId: string,
  language: string,
  imageType: string,
  filePath: string,
  token: string
) {
  const absPath = path.resolve(filePath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Listing image file not found: ${absPath}`);
  }
  const stat = fs.statSync(absPath);
  const contentType = absPath.toLowerCase().endsWith('.jpg') || absPath.toLowerCase().endsWith('.jpeg')
    ? 'image/jpeg'
    : 'image/png';
  const url = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${packageName}/edits/${editId}/listings/${encodeURIComponent(language)}/${encodeURIComponent(imageType)}?uploadType=media`;

  return new Promise<{ status: number | undefined; data?: any; raw?: string }>((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': contentType,
          'Content-Length': stat.size,
        },
      },
      res => {
        let resBody = '';
        res.on('data', chunk => (resBody += chunk));
        res.on('end', () => {
          try {
            const parsed = resBody ? JSON.parse(resBody) : {};
            if (res.statusCode && res.statusCode >= 400) {
              reject(new Error(`Failed to upload listing image (${res.statusCode}): ${resBody}`));
              return;
            }
            resolve({ status: res.statusCode, data: parsed });
          } catch {
            resolve({ status: res.statusCode, raw: resBody });
          }
        });
      }
    );
    req.on('error', reject);
    const stream = fs.createReadStream(absPath);
    stream.on('error', reject);
    stream.pipe(req);
  });
}

export async function promotePlayTrack(params: {
  packageName?: string;
  fromTrack: PlayTrack;
  toTrack: PlayTrack;
  rolloutFraction?: number;
  releaseNotes?: PlayReleaseNote[];
  token: string;
}): Promise<{ versionCodes: string[]; releaseName: string; submissionId: string }> {
  const pkg = params.packageName || DEFAULT_PACKAGE;
  const out = await withPlayEdit(
    { packageName: pkg, token: params.token, autoCommit: true },
    async editId => {
      const sourceRes = await getTrackDetails(pkg, editId, params.fromTrack, params.token);
      if (sourceRes.status !== 200) {
        throw new Error(`Could not inspect source track "${params.fromTrack}": ${JSON.stringify(sourceRes.data)}`);
      }
      const releases: any[] = sourceRes.data?.releases || [];
      const activeRelease =
        releases.find(r => r.status === 'completed' || r.status === 'inProgress') || releases[0];
      if (!activeRelease?.versionCodes?.length) {
        throw new Error(`No published release found on track "${params.fromTrack}" to promote.`);
      }

      const versionCodes = activeRelease.versionCodes.map(String);
      const releaseName = String(activeRelease.name || readExpoAppMetadata().versionName);

      await updateTrackRelease({
        packageName: pkg,
        editId,
        track: params.toTrack,
        versionCodes,
        releaseName,
        rolloutFraction: params.rolloutFraction,
        releaseNotes: params.releaseNotes,
        token: params.token,
      });

      return { versionCodes, releaseName };
    }
  );

  return {
    versionCodes: out.result.versionCodes,
    releaseName: out.result.releaseName,
    submissionId: out.submissionId || '',
  };
}
