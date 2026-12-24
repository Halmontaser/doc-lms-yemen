/**
 * Credit-service crypto: AES-256-GCM encryption for provider API keys and
 * transaction payloads, plus SHA-256 integrity hashes for the buy/sell ledger.
 *
 * Master key: AI_CREDIT_MASTER_KEY (env) or derived from SUPABASE_SERVICE_ROLE_KEY.
 */
import crypto from 'node:crypto';

function getMasterKey(): Buffer {
  const raw = process.env.AI_CREDIT_MASTER_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return crypto.createHash('sha256').update(raw + ':lms-yemen:ai-credit-vault:v1').digest();
}

/** Encrypt a secret → base64(iv || authTag || ciphertext). */
export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getMasterKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain ?? ''), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64');
}

/** Decrypt a secret produced by encryptSecret. Throws on tamper/wrong key. */
export function decryptSecret(payload: string): string {
  const buf = Buffer.from(String(payload ?? ''), 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', getMasterKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}

/** SHA-256 integrity hash over ordered fields (detects tampering of ledger rows). */
export function integrityHash(fields: Array<string | number | null | undefined>): string {
  return crypto
    .createHash('sha256')
    .update(fields.map((f) => String(f ?? '')).join('|'))
    .digest('hex');
}

/** Last 4 chars of a key for display only (never store the full key in plaintext). */
export function keyHint(secret: string): string {
  const s = String(secret ?? '').trim();
  return s.length <= 4 ? '••••' : s.slice(-4);
}
