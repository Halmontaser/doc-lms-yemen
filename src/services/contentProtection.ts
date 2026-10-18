/**
 * Content Protection — server-side crypto, signing, quota & licensing helpers.
 *
 * Runs in Node (server.ts via tsx and api/index.ts via Vercel Node runtime).
 * Crypto contract (must match src/lib/contentCrypto.ts on the client):
 *
 *   device keypair : ECDH P-256 (client keeps the private key non-extractable)
 *   wrap           : HKDF-SHA256(sharedSecret, salt=∅, info=`${wrapInfo}|${kid}`) → AES-256-GCM key
 *                    then AES-256-GCM encrypts the 32-byte content key.
 *   sharedSecret   : ECDH(serverEphemeralPriv, devicePublic) — matches
 *                    WebCrypto deriveBits(ECDH) on the client (both return the
 *                    P-256 x-coordinate).
 */
import {
  createPublicKey,
  createCipheriv,
  generateKeyPairSync,
  diffieHellman,
  hkdfSync,
  randomBytes,
  createHash,
} from 'node:crypto';

// ── Config ────────────────────────────────────────────────────────────
export type ContentSigningMode = 'off' | 'shadow' | 'enforce';

export function contentSigningMode(): ContentSigningMode {
  const v = (process.env.CONTENT_SIGNING_MODE || 'off').toLowerCase();
  return v === 'enforce' ? 'enforce' : v === 'shadow' ? 'shadow' : 'off';
}

export function isContentProtectionEnabled(): boolean {
  return contentSigningMode() !== 'off';
}

export function contentTokenSecret(): string {
  return (
    process.env.CONTENT_TOKEN_SECRET ||
    process.env.VITE_JWT_SECRET ||
    'nexus_lms_super_secure_jwt_secret_key_2026'
  );
}

export function contentTokenTtlSeconds(): number {
  const n = Number(process.env.CONTENT_TOKEN_TTL_SECONDS || 300);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 900) : 300;
}

export function weeklyQuotaForRole(role?: string | null): number {
  // Students: 1 unit/week (configurable). Teachers/admins/super-admins: unlimited.
  if (!role || role === 'student') {
    const n = Number(process.env.DOWNLOAD_QUOTA_WEEKLY_STUDENT || 1);
    return Number.isFinite(n) && n >= 0 ? n : 1;
  }
  return Number.MAX_SAFE_INTEGER;
}

export function licenseTtlDays(): number {
  const n = Number(process.env.OFFLINE_LICENSE_TTL_DAYS || 30);
  return Number.isFinite(n) && n > 0 ? n : 30;
}

// ── Hashing / identity helpers ────────────────────────────────────────
export function sha256Hex(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

export function isoWeekStart(d: Date = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7; // Monday=1 … Sunday=7
  date.setUTCDate(date.getUTCDate() - day + 1);
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

export function clientIp(req: any): string {
  return (
    req.headers?.['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
    req.headers?.['x-real-ip']?.toString()?.trim() ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

// ── Content key wrapping (server side) ────────────────────────────────
export interface WrappedContentKey {
  kid: string;
  epk: any; // server ephemeral public JWK
  wrappedKey: string; // base64(AES-256-GCM ciphertext || auth tag)
  wrapIv: string; // base64 12-byte IV
  wrapInfo: string;
}

export function generateContentKey(): { key: Buffer; kid: string } {
  const key = randomBytes(32);
  const kid = createHash('sha256').update(key).digest('hex');
  return { key, kid };
}

export function wrapContentKeyForDevice(
  contentKey: Buffer,
  devicePublicJwk: any,
  kid: string,
  wrapInfo: string = 'lms-yemen/unit-content-key/v1'
): WrappedContentKey {
  // 1. Ephemeral server keypair (P-256)
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const epk = publicKey.export({ format: 'jwk' });

  // 2. Shared secret = ECDH(serverPriv, devicePub)
  const devicePublicKey = createPublicKey({ key: devicePublicJwk, format: 'jwk' });
  const shared = diffieHellman({ privateKey, publicKey: devicePublicKey });

  // 3. Derive AES-256-GCM key via HKDF-SHA256
  const info = Buffer.from(`${wrapInfo}|${kid}`, 'utf8');
  const wrapKey = new Uint8Array(hkdfSync('sha256', shared, Buffer.alloc(0), info, 32) as ArrayBuffer);

  // 4. Encrypt content key (AES-256-GCM)
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', wrapKey, iv);
  const ciphertext = Buffer.concat([cipher.update(contentKey), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    kid,
    epk,
    wrappedKey: Buffer.concat([ciphertext, tag]).toString('base64'),
    wrapIv: iv.toString('base64'),
    wrapInfo,
  };
}

// ── R2 presigning ─────────────────────────────────────────────────────
export type R2BucketHint = 'images' | 'courses';

export function inferBucketForKey(key: string): R2BucketHint {
  const k = key.toLowerCase();
  if (/\.(webp|png|jpe?g|svg|gif)$/.test(k)) return 'images';
  return 'courses';
}

export function r2BucketName(bucket: R2BucketHint): string {
  if (bucket === 'images') {
    return process.env.R2_BUCKET_NAME_IMAGES || 'coursesimages';
  }
  return process.env.R2_BUCKET_NAME || 'courses';
}

async function getS3Client() {
  const { S3Client } = await import('@aws-sdk/client-s3');
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error('Missing R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)');
  }
  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export async function presignR2Key(
  key: string,
  bucket: R2BucketHint,
  expiresIn = 120
): Promise<string> {
  const { GetObjectCommand } = await import('@aws-sdk/client-s3');
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
  const s3 = await getS3Client();
  const command = new GetObjectCommand({ Bucket: r2BucketName(bucket), Key: key });
  return getSignedUrl(s3, command, { expiresIn });
}

/** Validates that a requested key stays within curriculum content prefixes. */
export function isAllowedContentKey(key: string): boolean {
  if (!key || typeof key !== 'string') return false;
  const clean = key.replace(/\\/g, '/').replace(/^\/+/, '');
  if (clean.includes('..')) return false;
  if (/^https?:\/\//i.test(clean)) return false;
  return /^(courses|static-courses|classrooms|uploads|[a-z0-9_-]+)\//i.test(clean) || /\.(html|webp|png|jpe?g|svg|json|mp3|wav|zip)$/i.test(clean);
}

// ── Content JWT (iframe embeds) ───────────────────────────────────────
// Reuses the zero-dependency HS256 JWT already shipped in src/lib/jwt-auth.ts.
export async function signContentToken(payload: {
  sub: string;
  role: string;
  allowedCourses: string[];
  ttlSeconds?: number;
  deviceId?: string;
}): Promise<{ token: string; expiresAt: number }> {
  const { createJwt } = await import('../lib/jwt-auth');
  const ttl = payload.ttlSeconds || contentTokenTtlSeconds();
  const token = await createJwt(
    {
      sub: payload.sub,
      role: payload.role,
      allowedCourses: payload.allowedCourses?.length ? payload.allowedCourses : ['*'],
      deviceId: payload.deviceId,
    },
    contentTokenSecret(),
    ttl
  );
  return { token, expiresAt: Math.floor(Date.now() / 1000) + ttl };
}

// ── Tiny in-memory sliding-window rate limiter (no external dep) ──────
export function createRateLimiter(opts: { windowMs: number; max: number; keyFn?: (req: any) => string }) {
  const windowMs = opts.windowMs || 60_000;
  const max = opts.max || 120;
  const buckets = new Map<string, { start: number; count: number }>();

  // Periodic cleanup to avoid unbounded growth.
  const sweep = () => {
    const now = Date.now();
    for (const [k, b] of buckets) {
      if (now - b.start > windowMs) buckets.delete(k);
    }
  };
  setInterval(sweep, windowMs).unref?.();

  return (req: any, res: any, next: any) => {
    const key = (opts.keyFn ? opts.keyFn(req) : clientIp(req)) || 'unknown';
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || now - b.start > windowMs) {
      b = { start: now, count: 0 };
      buckets.set(key, b);
    }
    b.count++;
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - b.count)));
    if (b.count > max) {
      return res.status(429).json({ error: 'rate_limited', message: 'طلبات كثيرة جداً، حاول لاحقاً' });
    }
    next();
  };
}
