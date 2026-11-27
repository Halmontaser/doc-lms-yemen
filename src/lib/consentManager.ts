/**
 * Yemen Ministry of Education - Student Data Protection & Dynamic Consent Gatekeeper
 * وزارة التربية والتعليم - الجمهورية اليمنية 🇾🇪
 * 
 * Enforces zero-telemetry by default.
 * Hydrates dynamic consent definitions from system_app_config.
 * 100% Arabic interface, instant real-time revocation, and audit logging.
 */

import { resolveApiUrl } from './apiOrigin';

export type ConsentType = 'essential' | 'analytics' | 'guidance';

export interface ConsentCategoryConfig {
  id: ConsentType;
  title: string;
  description: string;
  required: boolean;
  default: boolean;
}

export interface ConsentState {
  essential: boolean;
  analytics: boolean;
  guidance: boolean;
  policyVersion: string;
  updatedAt: string | null;
}

const STORAGE_KEY = 'lms_yemen_moe_consent_v1';
export const CURRENT_POLICY_VERSION = '2026.YEMEN.MOE.1';

// Strict default: Non-essential tracking is strictly FALSE
const DEFAULT_CONSENT_STATE: ConsentState = {
  essential: true, // Operational authentication & student record linking
  analytics: false, // Optional: performance diagnostics (default false)
  guidance: false,  // Optional: direct notifications & reminders (default false)
  policyVersion: CURRENT_POLICY_VERSION,
  updatedAt: null,
};

type ConsentListener = (state: ConsentState) => void;
const listeners: Set<ConsentListener> = new Set();

class ConsentManager {
  private state: ConsentState;
  private dynamicCategories: ConsentCategoryConfig[] | null = null;

  constructor() {
    this.state = this.loadFromStorage();
    this.hydrateFromDynamicConfig();
  }

  private loadFromStorage(): ConsentState {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return { ...DEFAULT_CONSENT_STATE };
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_CONSENT_STATE };
      const parsed = JSON.parse(raw);
      return {
        essential: true,
        analytics: Boolean(parsed.analytics),
        guidance: Boolean(parsed.guidance),
        policyVersion: parsed.policyVersion || CURRENT_POLICY_VERSION,
        updatedAt: parsed.updatedAt || null,
      };
    } catch {
      return { ...DEFAULT_CONSENT_STATE };
    }
  }

  /**
   * Dynamically loads latest consent categories from system_app_config table
   * without requiring app redeployment.
   */
  async hydrateFromDynamicConfig(): Promise<ConsentCategoryConfig[]> {
    if (this.dynamicCategories) return this.dynamicCategories;
    try {
      if (typeof window !== 'undefined') {
        const res = await fetch(resolveApiUrl('/api/v1/config/consent_toggles'));
        if (res.ok) {
          const json = await res.json();
          if (json.data?.categories) {
            this.dynamicCategories = json.data.categories;
            return this.dynamicCategories!;
          }
        }
      }
    } catch {}

    // Fallback default Yemeni educational consent categories
    this.dynamicCategories = [
      {
        id: 'essential',
        title: 'الخدمات الأساسية والتوثيق التعليمي',
        description: 'إلزامية لتسجيل الدخول وحفظ السجل الأكاديمي والتقدم الدراسي المعتمد.',
        required: true,
        default: true
      },
      {
        id: 'analytics',
        title: 'تحسين الأداء وتشخيص الأعطال البرمجية',
        description: 'اختيارية للمساعدة في قياس سرعة تحميل الدروس وتفادي انقطاع المحتوى في بيئات الإنترنت الضعيفة.',
        required: false,
        default: false
      },
      {
        id: 'guidance',
        title: 'الإرشادات والتنبيهات الدراسية المباشرة',
        description: 'اختيارية لاستقبال مواعيد الاختبارات الوزارية وجداول الدروس التفاعلية.',
        required: false,
        default: false
      }
    ];
    return this.dynamicCategories;
  }

  private saveToStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch (e) {
      console.warn('[ConsentManager] Could not persist consent to localStorage:', e);
    }
  }

  private notify() {
    for (const listener of listeners) {
      try {
        listener({ ...this.state });
      } catch (err) {
        console.error('[ConsentManager] Listener error:', err);
      }
    }
  }

  getConsentState(): ConsentState {
    return { ...this.state };
  }

  /**
   * Fast gatekeeper check: returns true ONLY if user explicitly opted in
   */
  hasConsent(type: ConsentType): boolean {
    if (type === 'essential') return true;
    return Boolean(this.state[type]);
  }

  async setConsent(
    type: ConsentType,
    granted: boolean,
    options?: {
      userId?: string;
      token?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<boolean> {
    const nowIso = new Date().toISOString();

    this.state = {
      ...this.state,
      [type]: granted,
      policyVersion: CURRENT_POLICY_VERSION,
      updatedAt: nowIso,
    };
    this.saveToStorage();
    this.notify();

    // Notify React Native WebView if running inside Expo
    if (typeof window !== 'undefined' && (window as any).ReactNativeWebView) {
      try {
        (window as any).ReactNativeWebView.postMessage(
          JSON.stringify({
            type: 'YEMEN_CONSENT_CHANGE',
            payload: { consentType: type, granted, timestamp: nowIso },
          })
        );
      } catch {}
    }

    // Record to backend audit ledger
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (options?.token) {
        headers['Authorization'] = `Bearer ${options.token}`;
      }

      const res = await fetch(resolveApiUrl('/api/v1/consents'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          user_id: options?.userId,
          consent_type: type,
          granted,
          policy_version: CURRENT_POLICY_VERSION,
          metadata: options?.metadata || {},
        }),
      });

      return res.ok;
    } catch (err) {
      console.warn('[ConsentManager] Could not record consent to backend ledger:', err);
      return false;
    }
  }

  async setAllConsents(
    consents: { essential: boolean; analytics: boolean; guidance: boolean },
    options?: { userId?: string; token?: string }
  ): Promise<void> {
    await Promise.all([
      this.setConsent('essential', consents.essential, options),
      this.setConsent('analytics', consents.analytics, options),
      this.setConsent('guidance', consents.guidance, options),
    ]);
  }

  reset() {
    this.state = { ...DEFAULT_CONSENT_STATE };
    this.saveToStorage();
    this.notify();
  }

  subscribe(listener: ConsentListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
}

export const consentManager = new ConsentManager();
