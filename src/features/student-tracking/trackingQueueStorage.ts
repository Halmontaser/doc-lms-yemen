import type { OfflineTrackingQueueItem, StudentTrackingSummary } from './types';

const TRACKING_DB_NAME = 'lms-student-tracking-db';
const TRACKING_DB_VERSION = 1;
const STORE_QUEUE = 'tracking_queue';
const LS_QUEUE_KEY = 'lms_student_tracking_queue_v1';
const LS_SUMMARY_PREFIX = 'lms_student_tracking_summary_v1_';
export const TRACKING_QUEUE_UPDATED_EVENT = 'lms:tracking-queue-updated';

function emitQueueUpdated(count: number): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    const evt =
      typeof CustomEvent !== 'undefined'
        ? new CustomEvent(TRACKING_QUEUE_UPDATED_EVENT, { detail: { count } })
        : ({ type: TRACKING_QUEUE_UPDATED_EVENT, detail: { count } } as any);
    window.dispatchEvent(evt);
  } catch {
    // Ignore in non-DOM mocks
  }
}

function getLocalStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Restricted WebView
  }
  return null;
}

function readQueueFromLocalStorage(): OfflineTrackingQueueItem[] {
  const ls = getLocalStorageSafe();
  if (!ls) return [];
  try {
    const raw = ls.getItem(LS_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueueToLocalStorage(items: OfflineTrackingQueueItem[]): void {
  const ls = getLocalStorageSafe();
  if (!ls) return;
  try {
    ls.setItem(LS_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Storage quota fallback
  }
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openTrackingDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(TRACKING_DB_NAME, TRACKING_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          const store = db.createObjectStore(STORE_QUEUE, { keyPath: 'clientId' });
          store.createIndex('by_occurred_at', 'occurredAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

export function getPendingTrackingCountSync(): number {
  return readQueueFromLocalStorage().length;
}

export function enqueueTrackingItemSync(item: OfflineTrackingQueueItem): void {
  const existing = readQueueFromLocalStorage();
  const idx = existing.findIndex((x) => x.clientId === item.clientId);
  if (idx >= 0) {
    existing[idx] = item;
  } else {
    existing.push(item);
  }
  writeQueueToLocalStorage(existing);
  emitQueueUpdated(existing.length);
}

export async function enqueueTrackingItem(item: OfflineTrackingQueueItem): Promise<void> {
  // Always mirror to localStorage fallback for synchronous/file:// resilience
  enqueueTrackingItemSync(item);

  const db = await openTrackingDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getQueuedTrackingItems(): Promise<OfflineTrackingQueueItem[]> {
  const db = await openTrackingDb();
  if (!db) {
    return readQueueFromLocalStorage().sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  }

  const idbItems = await new Promise<OfflineTrackingQueueItem[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  const merged = new Map<string, OfflineTrackingQueueItem>();
  for (const item of readQueueFromLocalStorage()) {
    merged.set(item.clientId, item);
  }
  for (const item of idbItems) {
    merged.set(item.clientId, item);
  }
  return Array.from(merged.values()).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}

export async function removeQueuedTrackingItems(clientIds: string[]): Promise<void> {
  if (!clientIds || clientIds.length === 0) return;
  const idSet = new Set(clientIds);

  const remaining = readQueueFromLocalStorage().filter((item) => !idSet.has(item.clientId));
  writeQueueToLocalStorage(remaining);
  emitQueueUpdated(remaining.length);

  const db = await openTrackingDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      const store = tx.objectStore(STORE_QUEUE);
      for (const id of clientIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearTrackingQueue(): Promise<void> {
  writeQueueToLocalStorage([]);
  emitQueueUpdated(0);
  const db = await openTrackingDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getPendingTrackingCount(): Promise<number> {
  const items = await getQueuedTrackingItems();
  return items.length;
}

export function saveLocalTrackingSummary(userId: string, summary: StudentTrackingSummary): void {
  if (!userId) return;
  const ls = getLocalStorageSafe();
  if (!ls) return;
  try {
    ls.setItem(`${LS_SUMMARY_PREFIX}${userId}`, JSON.stringify(summary));
  } catch {
    // Ignore storage quota issues
  }
}

export function getLocalTrackingSummary(userId: string): StudentTrackingSummary | null {
  if (!userId) return null;
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const raw = ls.getItem(`${LS_SUMMARY_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as StudentTrackingSummary) : null;
  } catch {
    return null;
  }
}

export function clearLocalTrackingSummary(userId?: string | null): void {
  const ls = getLocalStorageSafe();
  if (!ls) return;
  try {
    if (userId) {
      ls.removeItem(`${LS_SUMMARY_PREFIX}${userId}`);
      return;
    }
    if (typeof ls.length === 'number' && typeof ls.key === 'function') {
      const toRemove: string[] = [];
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (k && k.startsWith(LS_SUMMARY_PREFIX)) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => ls.removeItem(k));
    }
  } catch {
    // Ignore storage access errors
  }
}
