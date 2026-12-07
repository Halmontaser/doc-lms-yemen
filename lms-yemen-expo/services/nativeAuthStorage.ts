import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PersistedSessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt?: number;
  userId?: string;
  email?: string;
  updatedAt: number;
}

export interface RememberedAccountSummary {
  identifier: string;
  fullName?: string | null;
  role?: string | null;
  grade?: string | null;
  lastProvider?: 'password' | 'google' | string;
  updatedAt: number;
}

const SESSION_TOKENS_SECURE_KEY = 'lms_yemen_auth_session_v1';
const REMEMBERED_ACCOUNTS_KEY = '@lms_yemen_remembered_accounts_v1';
const MAX_REMEMBERED_ACCOUNTS = 3;

class NativeAuthStorageService {
  /**
   * Saves Supabase session tokens securely in Android Keystore / iOS Keychain.
   * Never stores plaintext passwords.
   */
  public async saveSessionTokens(payload: {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    userId?: string;
    email?: string;
  }): Promise<void> {
    if (!payload.accessToken || !payload.refreshToken) return;
    const record: PersistedSessionTokens = {
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      expiresAt: payload.expiresAt,
      userId: payload.userId,
      email: payload.email,
      updatedAt: Date.now(),
    };
    try {
      await SecureStore.setItemAsync(SESSION_TOKENS_SECURE_KEY, JSON.stringify(record));
    } catch (err) {
      console.warn('[NativeAuthStorage] SecureStore save error:', err);
    }
  }

  public async getSessionTokens(): Promise<PersistedSessionTokens | null> {
    try {
      const raw = await SecureStore.getItemAsync(SESSION_TOKENS_SECURE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PersistedSessionTokens;
      if (!parsed?.accessToken || !parsed?.refreshToken) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  public async clearSessionTokens(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(SESSION_TOKENS_SECURE_KEY);
    } catch {}
  }

  /**
   * Persists non-secret remembered account summaries (identifier, display name, role, provider)
   * so the user never has to re-type their email, phone, or student code.
   */
  public async saveRememberedAccount(account: Omit<RememberedAccountSummary, 'updatedAt'>): Promise<RememberedAccountSummary[]> {
    const cleanIdentifier = String(account.identifier || '').trim();
    if (!cleanIdentifier) return this.getRememberedAccounts();

    try {
      const existing = await this.getRememberedAccounts();
      const filtered = existing.filter(
        (item) => item.identifier.toLowerCase() !== cleanIdentifier.toLowerCase()
      );
      const next: RememberedAccountSummary[] = [
        {
          identifier: cleanIdentifier,
          fullName: account.fullName || null,
          role: account.role || null,
          grade: account.grade || null,
          lastProvider: account.lastProvider || 'password',
          updatedAt: Date.now(),
        },
        ...filtered,
      ].slice(0, MAX_REMEMBERED_ACCOUNTS);

      await AsyncStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(next));
      return next;
    } catch {
      return [];
    }
  }

  public async getRememberedAccounts(): Promise<RememberedAccountSummary[]> {
    try {
      const raw = await AsyncStorage.getItem(REMEMBERED_ACCOUNTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  public async removeRememberedAccount(identifier: string): Promise<RememberedAccountSummary[]> {
    const clean = String(identifier || '').trim().toLowerCase();
    try {
      const existing = await this.getRememberedAccounts();
      const next = existing.filter((item) => item.identifier.toLowerCase() !== clean);
      await AsyncStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(next));
      return next;
    } catch {
      return [];
    }
  }
}

export const nativeAuthStorage = new NativeAuthStorageService();
