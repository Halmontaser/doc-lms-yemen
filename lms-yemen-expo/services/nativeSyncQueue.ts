import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

export type ActionType =
  | 'QUIZ_SUBMISSION'
  | 'LESSON_PROGRESS'
  | 'UNIT_COMPLETION'
  | 'POINTS_AWARD'
  | 'XAPI_STATEMENT'
  | 'STUDY_SESSION';

export interface SyncQueueItem {
  id: string;
  actionType: ActionType;
  payload: any;
  queuedAt: number;
  attempts: number;
  status: 'pending' | 'syncing' | 'failed' | 'synced';
  error?: string;
}

const SYNC_QUEUE_KEY = '@lms_yemen_offline_sync_queue_v1';
type QueueListener = (items: SyncQueueItem[], isSyncing: boolean) => void;

class NativeSyncQueueService {
  private listeners: Set<QueueListener> = new Set();
  private isSyncing = false;
  private isOnline = true;
  private apiBaseUrl = 'https://lms-yemen.com';
  private getAuthToken?: () => Promise<string | null>;

  constructor() {
    this.initNetworkListener();
  }

  public setApiBaseUrl(url: string) {
    this.apiBaseUrl = url;
  }

  public setAuthTokenProvider(provider: () => Promise<string | null>) {
    this.getAuthToken = provider;
  }

  private initNetworkListener() {
    NetInfo.addEventListener((state: NetInfoState) => {
      const online = Boolean(state.isConnected && (state.isInternetReachable ?? true));
      const wasOffline = !this.isOnline;
      this.isOnline = online;

      if (wasOffline && online) {
        // Auto-flush queue on reconnect
        this.flushQueue();
      }
    });
  }

  public subscribe(listener: QueueListener): () => void {
    this.listeners.add(listener);
    this.getQueue().then(queue => listener(queue, this.isSyncing));
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(queue: SyncQueueItem[]) {
    this.listeners.forEach(fn => fn(queue, this.isSyncing));
  }

  public async getQueue(): Promise<SyncQueueItem[]> {
    try {
      const raw = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      if (!raw) return [];
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  public async enqueue(actionType: ActionType, payload: any): Promise<SyncQueueItem> {
    const item: SyncQueueItem = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      actionType,
      payload,
      queuedAt: Date.now(),
      attempts: 0,
      status: 'pending',
    };

    const current = await this.getQueue();
    const updated = [...current, item];
    await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(updated));
    this.notify(updated);

    if (this.isOnline) {
      this.flushQueue();
    }

    return item;
  }

  public async getPendingCount(): Promise<number> {
    const queue = await this.getQueue();
    return queue.filter(q => q.status === 'pending' || q.status === 'failed').length;
  }

  public async flushQueue(): Promise<{ synced: number; failed: number }> {
    if (this.isSyncing || !this.isOnline) {
      return { synced: 0, failed: 0 };
    }

    this.isSyncing = true;
    const queue = await this.getQueue();
    this.notify(queue);

    let synced = 0;
    let failed = 0;
    const remaining: SyncQueueItem[] = [];

    for (const item of queue) {
      try {
        item.status = 'syncing';
        item.attempts += 1;

        const authToken = this.getAuthToken ? await this.getAuthToken().catch(() => null) : null;
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Idempotency-Key': item.id,
        };
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`;
        }

        // Post to unified sync endpoint with idempotency key
        const response = await fetch(`${this.apiBaseUrl}/api/v1/sync/offline_event`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id: item.id,
            actionType: item.actionType,
            payload: item.payload,
            clientTimestamp: item.queuedAt,
          }),
        });

        if (response.ok || response.status === 409) {
          // 200/201 Success, or 409 Conflict (already recorded idempotently on server)
          synced += 1;
        } else {
          item.status = 'failed';
          item.error = `HTTP ${response.status}`;
          failed += 1;
          remaining.push(item);
        }
      } catch (err: any) {
        item.status = 'failed';
        item.error = err.message || 'Network error';
        failed += 1;
        remaining.push(item);
      }
    }

    await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(remaining));
    this.isSyncing = false;
    this.notify(remaining);

    return { synced, failed };
  }

  public async clearQueue(): Promise<void> {
    await AsyncStorage.removeItem(SYNC_QUEUE_KEY);
    this.notify([]);
  }
}

export const nativeSyncQueue = new NativeSyncQueueService();
