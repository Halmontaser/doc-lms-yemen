/**
 * Client-side content crypto (WebCrypto).
 *
 * Contract (must match src/services/contentProtection.ts server side):
 *   - device keypair  : ECDH P-256, private key non-extractable, persisted in IDB.
 *   - shared secret   : deriveBits(ECDH, 256) === server crypto.diffieHellman (P-256 x).
 *   - key wrap        : HKDF-SHA256(shared, salt=∅, info=`${wrapInfo}|${kid}`) → AES-256-GCM,
 *                       then AES-256-GCM decrypts the wrapped 32-byte content key.
 *   - at-rest assets  : AES-256-GCM(contentKey) per asset, iv per asset.
 */

const IDB_NAME = 'lms-device-keys';
const IDB_VERSION = 1;
const STORE = 'keys';
const DEVICE_KEY_ID = 'device';
const WRAP_INFO = 'lms-yemen/unit-content-key/v1';

export interface WrappedKeyPayload {
  kid: string;
  epk: any; // server ephemeral public JWK (P-256)
  wrappedKey: string; // base64(AES-GCM ciphertext || tag)
  wrapIv: string; // base64 12-byte IV
  wrapInfo: string;
}

export interface EncryptedBlob {
  iv: string; // base64
  data: string; // base64(ciphertext || tag)
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function openKeyDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(key: string): Promise<any | null> {
  const db = await openKeyDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, value: any): Promise<void> {
  const db = await openKeyDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
  } catch (_e) {}
}

interface DeviceKeypair {
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  publicKeyJwk: any;
}

async function generateDeviceKeypair(): Promise<DeviceKeypair> {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false, // non-extractable private key
    ['deriveBits']
  );
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return { privateKey: pair.privateKey, publicKey: pair.publicKey, publicKeyJwk };
}

/**
 * Get (or create) the device ECDH keypair. The private key is non-extractable and
 * persists across reloads; clearing site data destroys it (device must re-register,
 * which triggers a fresh license request under the weekly quota).
 */
export async function getOrCreateDeviceKeypair(): Promise<DeviceKeypair> {
  const existing = await idbGet(DEVICE_KEY_ID);
  if (existing && existing.privateKey && existing.publicKeyJwk) {
    return existing as DeviceKeypair;
  }
  const pair = await generateDeviceKeypair();
  await idbPut(DEVICE_KEY_ID, {
    privateKey: pair.privateKey,
    publicKey: pair.publicKey,
    publicKeyJwk: pair.publicKeyJwk,
  });
  return pair;
}

export async function getDevicePublicKeyJwk(): Promise<any> {
  const { publicKeyJwk } = await getOrCreateDeviceKeypair();
  return publicKeyJwk;
}

/**
 * Unwrap a server-minted content key for this device. Returns a non-extractable
 * AES-GCM CryptoKey used to encrypt/decrypt offline assets.
 */
export async function unwrapContentKey(payload: WrappedKeyPayload): Promise<CryptoKey> {
  const { privateKey } = await getOrCreateDeviceKeypair();

  const epk = await crypto.subtle.importKey(
    'jwk',
    payload.epk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const shared = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: epk },
    privateKey,
    256
  );

  const hkdfKey = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  const info = new TextEncoder().encode(`${payload.wrapInfo || WRAP_INFO}|${payload.kid}`);
  const wrapKey = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  const iv = b64ToBytes(payload.wrapIv);
  const cipher = b64ToBytes(payload.wrappedKey);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, wrapKey, cipher);

  return crypto.subtle.importKey('raw', plain, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptAsset(contentKey: CryptoKey, plaintext: ArrayBuffer | Uint8Array): Promise<EncryptedBlob> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = plaintext instanceof Uint8Array ? plaintext : new Uint8Array(plaintext);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, contentKey, data);
  return { iv: bytesToB64(iv), data: bytesToB64(new Uint8Array(cipher)) };
}

export async function decryptAsset(contentKey: CryptoKey, blob: EncryptedBlob): Promise<ArrayBuffer> {
  const iv = b64ToBytes(blob.iv);
  const cipher = b64ToBytes(blob.data);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, contentKey, cipher);
}

export { WRAP_INFO };
