import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Native snapshot of the WebView (file://) localStorage.
 *
 * Why: the offline shell runs from file:///android_asset/web/, whose localStorage can be
 * cleared by the WebView on storage pressure / app updates. That wiped the Supabase session
 * and the saved-account list, forcing the user to log in again. The web app already
 * persists sessions "like the web", so we persist its storage natively and re-inject it
 * before the page scripts run.
 */
const SNAPSHOT_KEY = '@lms_yemen_web_storage_snapshot_v1';
const MAX_TOTAL_BYTES = 180_000;

/** Only storage keys the app actually needs to stay logged in / remember accounts. */
const ALLOWED_KEY = /^(sb-[a-z0-9]+-auth-token$|sb-[a-z0-9]+-auth-token-code-verifier$|lms_remembered_accounts_v1$|supabase\.auth\.token$|lms_.*)/i;

export interface WebStorageSnapshot {
  entries: Record<string, string>;
  updatedAt: number;
}

function filterEntries(raw: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  let total = 0;
  for (const [key, value] of Object.entries(raw || {})) {
    if (typeof value !== 'string') continue;
    if (!ALLOWED_KEY.test(key)) continue;
    total += key.length + value.length;
    if (total > MAX_TOTAL_BYTES) break;
    out[key] = value;
  }
  return out;
}

export async function saveWebStorageSnapshot(raw: Record<string, unknown>): Promise<void> {
  try {
    const entries = filterEntries(raw);
    if (Object.keys(entries).length === 0) return;
    const snapshot: WebStorageSnapshot = { entries, updatedAt: Date.now() };
    await AsyncStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {}
}

export async function loadWebStorageSnapshot(): Promise<WebStorageSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WebStorageSnapshot;
    if (!parsed?.entries || Object.keys(parsed.entries).length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearWebStorageSnapshot(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SNAPSHOT_KEY);
  } catch {}
}

/**
 * JS that runs BEFORE any page script (injectedJavaScriptBeforeContentLoaded) and writes the
 * snapshot back into localStorage, so Supabase rehydrates the session on cold start.
 */
export function buildRestoreScript(snapshot: WebStorageSnapshot | null): string {
  if (!snapshot || Object.keys(snapshot.entries).length === 0) return '';
  const payload = JSON.stringify(snapshot.entries);
  return `(function(){try{var data=${payload};for(var k in data){try{localStorage.setItem(k,data[k]);}catch(e){}}}catch(e){}})();true;`;
}

/** JS that collects the relevant localStorage keys and posts them to the native container. */
export const COLLECT_STORAGE_SCRIPT = `(function(){try{var out={};var re=/^(sb-[a-z0-9]+-auth-token$|sb-[a-z0-9]+-auth-token-code-verifier$|lms_remembered_accounts_v1$|supabase\\\\.auth\\\\.token$|lms_)/i;for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&re.test(k)){out[k]=localStorage.getItem(k);}}window.ReactNativeWebView.postMessage(JSON.stringify({type:'LMS_STORAGE_SNAPSHOT',payload:{entries:out}}));}catch(e){}}})();true;`;
