import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { Platform } from 'react-native';

export type TelemetryLevel = 'info' | 'warning' | 'error' | 'fatal';
export type TelemetryType = 'crash' | 'error' | 'performance' | 'webview' | 'sync' | 'network' | 'lifecycle';

export interface TelemetryEvent {
  id: string;
  type: TelemetryType;
  name: string;
  timestamp: number;
  level: TelemetryLevel;
  payload: Record<string, any>;
  networkState?: {
    isConnected: boolean | null;
    type?: string;
    isInternetReachable?: boolean | null;
    latencyMs?: number;
  };
  appVersion: string;
  os: 'android' | 'ios' | 'web';
  osVersion: string | number;
}

export interface TelemetryConfig {
  enabled: boolean;
  sampleRate: number; // 0.0 to 1.0 (default 0.2 for normal, 1.0 for errors)
  maxBufferSize: number; // default 100
  apiBaseUrl: string;
}

import { APP_VERSION_NAME } from './versionUtils';

const STORAGE_BUFFER_KEY = '@lms_yemen_telemetry_buffer_v1';
const CURRENT_APP_VERSION = APP_VERSION_NAME;
const MAX_DEFAULT_BUFFER = 100;
const BATCH_FLUSH_LIMIT = 10;

class NativeTelemetryService {
  private buffer: TelemetryEvent[] = [];
  private isFlushing = false;
  private isOnline = true;
  private config: TelemetryConfig = {
    enabled: true,
    sampleRate: 0.2,
    maxBufferSize: MAX_DEFAULT_BUFFER,
    apiBaseUrl: 'https://lms-yemen.com',
  };
  private lastPingLatencyMs: number | null = null;
  private listeners: Set<(bufferCount: number, isFlushing: boolean) => void> = new Set();
  private isInitialized = false;

  constructor() {
    this.loadBufferFromStorage();
    this.initNetworkListener();
  }

  public init(config?: Partial<TelemetryConfig>) {
    if (config) {
      this.config = { ...this.config, ...config };
    }
    if (!this.isInitialized) {
      this.initGlobalErrorHandler();
      this.isInitialized = true;
    }
  }

  public setApiBaseUrl(url: string) {
    this.config.apiBaseUrl = url;
  }

  private initNetworkListener() {
    NetInfo.addEventListener((state: NetInfoState) => {
      const online = Boolean(state.isConnected && (state.isInternetReachable ?? true));
      const wasOffline = !this.isOnline;
      this.isOnline = online;

      if (wasOffline && online) {
        // Automatically flush buffered telemetry when coming back online
        this.flush();
      }
    });
  }

  /**
   * Installs global uncaught JavaScript exception handler in React Native
   */
  private initGlobalErrorHandler() {
    if (typeof (global as any).ErrorUtils !== 'undefined') {
      const previousHandler = (global as any).ErrorUtils.getGlobalHandler();
      (global as any).ErrorUtils.setGlobalHandler((error: any, isFatal?: boolean) => {
        this.captureCrash(error, isFatal);
        if (typeof previousHandler === 'function') {
          previousHandler(error, isFatal);
        }
      });
    }
  }

  private async loadBufferFromStorage() {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_BUFFER_KEY);
      if (raw) {
        this.buffer = JSON.parse(raw);
        this.notify();
      }
    } catch {
      this.buffer = [];
    }
  }

  private async persistBuffer() {
    try {
      await AsyncStorage.setItem(STORAGE_BUFFER_KEY, JSON.stringify(this.buffer));
      this.notify();
    } catch {}
  }

  public subscribe(listener: (bufferCount: number, isFlushing: boolean) => void): () => void {
    this.listeners.add(listener);
    listener(this.buffer.length, this.isFlushing);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach(fn => fn(this.buffer.length, this.isFlushing));
  }

  /**
   * Yemen MoE Student Privacy: Scrub sensitive tokens, passwords, and PII
   */
  private sanitizePayload(data: Record<string, any>): Record<string, any> {
    if (!data || typeof data !== 'object') return {};
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(data)) {
      const lower = key.toLowerCase();
      if (
        lower.includes('token') ||
        lower.includes('password') ||
        lower.includes('secret') ||
        lower.includes('authorization') ||
        lower.includes('cookie') ||
        lower === 'email' ||
        lower === 'phone' ||
        lower === 'ip' ||
        lower === 'ip_address'
      ) {
        continue; // drop PII and security tokens
      }

      if (value && typeof value === 'object' && !Array.isArray(value)) {
        sanitized[key] = this.sanitizePayload(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Measures network ping round-trip latency to the LMS server
   */
  public async measureLatencyMs(): Promise<number> {
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const res = await fetch(`${this.config.apiBaseUrl}/api/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const latency = Date.now() - start;
        this.lastPingLatencyMs = latency;
        return latency;
      }
      return -1;
    } catch {
      return -1;
    }
  }

  public getLastPingLatencyMs(): number | null {
    return this.lastPingLatencyMs;
  }

  /**
   * Main event capture entrypoint
   */
  public async captureEvent(params: {
    type: TelemetryType;
    name: string;
    level?: TelemetryLevel;
    payload?: Record<string, any>;
  }): Promise<TelemetryEvent | null> {
    if (!this.config.enabled) return null;

    const level = params.level || 'info';

    // Apply sampling for non-error events
    if (level === 'info' && Math.random() > this.config.sampleRate) {
      return null;
    }

    const netInfo = await NetInfo.fetch();
    const cleanPayload = this.sanitizePayload(params.payload || {});

    const event: TelemetryEvent = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      type: params.type,
      name: params.name,
      timestamp: Date.now(),
      level,
      payload: cleanPayload,
      networkState: {
        isConnected: netInfo.isConnected,
        type: netInfo.type,
        isInternetReachable: netInfo.isInternetReachable,
        latencyMs: this.lastPingLatencyMs ?? undefined,
      },
      appVersion: CURRENT_APP_VERSION,
      os: Platform.OS as 'android' | 'ios',
      osVersion: Platform.Version,
    };

    // FIFO queue eviction if buffer exceeds limit
    if (this.buffer.length >= this.config.maxBufferSize) {
      this.buffer.shift();
    }

    this.buffer.push(event);
    await this.persistBuffer();

    if (this.isOnline) {
      this.flush();
    }

    return event;
  }

  /**
   * Shortcut for capturing uncaught runtime crashes
   */
  public captureCrash(error: any, isFatal = true) {
    return this.captureEvent({
      type: 'crash',
      name: error?.name || 'UncaughtException',
      level: isFatal ? 'fatal' : 'error',
      payload: {
        message: error?.message || String(error),
        stack: error?.stack || null,
        isFatal,
      },
    });
  }

  /**
   * Flushes buffered telemetry events to server
   */
  public async flush(): Promise<{ sent: number; remaining: number }> {
    if (this.isFlushing || this.buffer.length === 0 || !this.isOnline) {
      return { sent: 0, remaining: this.buffer.length };
    }

    this.isFlushing = true;
    this.notify();

    const batch = this.buffer.slice(0, BATCH_FLUSH_LIMIT);
    let sentCount = 0;

    try {
      const response = await fetch(`${this.config.apiBaseUrl}/api/v1/telemetry/report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Version': CURRENT_APP_VERSION,
          'X-Platform': Platform.OS,
        },
        body: JSON.stringify({ events: batch }),
      });

      if (response.ok || response.status === 202) {
        sentCount = batch.length;
        this.buffer = this.buffer.slice(batch.length);
        await this.persistBuffer();
      }
    } catch {
      // Keep in buffer for next flush attempt
    } finally {
      this.isFlushing = false;
      this.notify();
    }

    return { sent: sentCount, remaining: this.buffer.length };
  }

  public getBufferedCount(): number {
    return this.buffer.length;
  }

  public async clearBuffer(): Promise<void> {
    this.buffer = [];
    await AsyncStorage.removeItem(STORAGE_BUFFER_KEY);
    this.notify();
  }
}

export const nativeTelemetry = new NativeTelemetryService();
