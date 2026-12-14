import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Native credential vault ("remember password", ON by default).
 *
 * - Passwords live only in Android Keystore / iOS Keychain (SecureStore), never in the WebView.
 * - One record per saved account so a child can sign in by tapping their name.
 * - The user can turn it off in the app settings (NativeMoreSheet) — turning it off wipes
 *   every stored password and blocks future saves.
 */
const RECORDS_KEY = 'lms_yemen_credential_records_v1';
const REMEMBER_KEY = '@lms_yemen_remember_password_v1';

interface CredentialRecord {
  identifier: string;
  password: string;
  updatedAt: number;
}

const norm = (id: string) => String(id || '').trim().toLowerCase();

async function readRecords(): Promise<CredentialRecord[]> {
  try {
    const raw = await SecureStore.getItemAsync(RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeRecords(records: CredentialRecord[]): Promise<void> {
  try {
    await SecureStore.setItemAsync(RECORDS_KEY, JSON.stringify(records.slice(0, 5)));
  } catch {}
}

export async function isRememberPasswordEnabled(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(REMEMBER_KEY);
    return raw === null ? true : raw === '1'; // default: ON
  } catch {
    return true;
  }
}

export async function setRememberPasswordEnabled(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(REMEMBER_KEY, enabled ? '1' : '0');
    if (!enabled) await clearAllCredentials();
  } catch {}
}

export async function saveCredential(identifier: string, password: string): Promise<void> {
  if (!identifier || !password) return;
  if (!(await isRememberPasswordEnabled())) return;
  const records = await readRecords();
  const key = norm(identifier);
  const next = records.filter(r => norm(r.identifier) !== key);
  next.unshift({ identifier: String(identifier).trim(), password, updatedAt: Date.now() });
  await writeRecords(next);
}

export async function getCredential(identifier: string): Promise<{ identifier: string; password: string } | null> {
  if (!identifier) return null;
  if (!(await isRememberPasswordEnabled())) return null;
  const key = norm(identifier);
  const records = await readRecords();
  const hit = records.find(r => norm(r.identifier) === key);
  return hit ? { identifier: hit.identifier, password: hit.password } : null;
}

export async function clearAllCredentials(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(RECORDS_KEY);
  } catch {}
}

export async function hasRememberedCredentials(): Promise<boolean> {
  const records = await readRecords();
  return records.length > 0;
}
