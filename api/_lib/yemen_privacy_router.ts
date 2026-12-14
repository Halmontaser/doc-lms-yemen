import crypto from 'crypto';
import type { Request, Response } from 'express';

// In-memory cache for dynamic system configs to minimize DB queries and ensure ultra-fast response times
const configCache: Map<string, { data: any; expiry: number }> = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function invalidateSystemConfigCache(key?: string) {
  if (key) {
    configCache.delete(key);
  } else {
    configCache.clear();
  }
}

const DEFAULT_SUPPORT_CONTACT = {
  whatsapp: '967785662525',
  whatsapp_local: '785662525',
  support_email: 'support@lms-yemen.com',
};

export const SOCIAL_CHANNEL_KEYS = [
  'x',
  'facebook',
  'telegram',
  'youtube',
  'instagram',
  'tiktok',
  'whatsapp',
  'docs',
  'website',
] as const;

export type SocialChannelKey = (typeof SOCIAL_CHANNEL_KEYS)[number];

export interface SocialChannelConfig {
  enabled: boolean;
  url: string;
}

export type SocialLinksConfig = Record<SocialChannelKey, SocialChannelConfig>;

export const DEFAULT_SOCIAL_LINKS: SocialLinksConfig = {
  x: { enabled: false, url: '' },
  facebook: { enabled: false, url: '' },
  telegram: { enabled: false, url: '' },
  youtube: { enabled: false, url: '' },
  instagram: { enabled: false, url: '' },
  tiktok: { enabled: false, url: '' },
  whatsapp: { enabled: true, url: 'https://wa.me/967777490306' },
  docs: { enabled: true, url: 'https://docs.lms-yemen.com' },
  website: { enabled: true, url: 'https://lms-yemen.com' },
};

export function isValidHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeSocialLinksConfig(raw: any): SocialLinksConfig {
  const out = {} as SocialLinksConfig;
  const source = raw && typeof raw === 'object' ? raw : {};
  for (const key of SOCIAL_CHANNEL_KEYS) {
    const fallback = DEFAULT_SOCIAL_LINKS[key];
    const entry = source[key];
    if (entry && typeof entry === 'object') {
      const rawUrl = typeof entry.url === 'string' ? entry.url.trim() : '';
      const safeUrl = rawUrl === '' ? '' : (isValidHttpUrl(rawUrl) ? rawUrl : '');
      out[key] = {
        enabled: Boolean(entry.enabled),
        url: safeUrl,
      };
    } else {
      out[key] = { ...fallback };
    }
  }
  return out;
}

export function computeDeviceHash(req: Request, clientFingerprint?: string): string {
  const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
  const userAgent = req.headers['user-agent'] || 'unknown-client';
  const source = clientFingerprint ? `${clientFingerprint}:${userAgent}` : `${ip}:${userAgent}`;
  return crypto.createHash('sha256').update(source).digest('hex');
}

export function registerYemenPrivacyAndConfigRoutes(app: any, getSupabaseAdmin: () => any, authenticateUser: any) {
  const admin = () => getSupabaseAdmin();

  // ─────────────────────────────────────────────────────────────
  // 1. Dynamic Database Configuration Endpoint (Zero Deployment Updates)
  // ─────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/config/:key
   * Retrieves dynamic config (e.g., privacy_charter, consent_toggles, app_update_control, offline_sync_settings)
   */
  app.get('/api/v1/config/:key', async (req: Request, res: Response) => {
    try {
      const { key } = req.params;
      const now = Date.now();

      // Check in-memory cache
      const cached = configCache.get(key);
      if (cached && cached.expiry > now) {
        return res.json({ success: true, cached: true, data: cached.data });
      }

      const { data, error } = await admin()
        .from('system_app_config')
        .select('key, value, description, updated_at')
        .eq('key', key)
        .eq('is_public', true)
        .maybeSingle();

      if (error) {
        if (key === 'support_contact') {
          return res.json({ success: true, cached: false, data: DEFAULT_SUPPORT_CONTACT });
        }
        if (key === 'social_links') {
          return res.json({ success: true, cached: false, data: DEFAULT_SOCIAL_LINKS });
        }
        console.warn(`[system_app_config] Error fetching key "${key}":`, error.message);
        return res.status(500).json({ error: 'Failed to fetch configuration', details: error.message });
      }

      if (!data) {
        if (key === 'support_contact') {
          return res.json({ success: true, cached: false, data: DEFAULT_SUPPORT_CONTACT });
        }
        if (key === 'social_links') {
          return res.json({ success: true, cached: false, data: DEFAULT_SOCIAL_LINKS });
        }
        return res.status(404).json({ error: `Configuration key "${key}" not found` });
      }

      const resolvedValue = key === 'social_links'
        ? normalizeSocialLinksConfig(data.value)
        : data.value;

      // Populate in-memory cache
      configCache.set(key, { data: resolvedValue, expiry: now + CACHE_TTL_MS });

      return res.json({
        success: true,
        cached: false,
        data: resolvedValue,
        updated_at: data.updated_at
      });
    } catch (err: any) {
      if (req.params?.key === 'social_links') {
        return res.json({ success: true, cached: false, data: DEFAULT_SOCIAL_LINKS });
      }
      if (req.params?.key === 'support_contact') {
        return res.json({ success: true, cached: false, data: DEFAULT_SUPPORT_CONTACT });
      }
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  });

  // ─────────────────────────────────────────────────────────────
  // 2. Yemen MoE Consent Ledger
  // ─────────────────────────────────────────────────────────────

  /**
   * POST /api/v1/consents
   * Records or revokes consent in compliance with Yemen MoE student privacy guidelines
   */
  app.post('/api/v1/consents', async (req: Request, res: Response) => {
    try {
      const {
        user_id,
        consent_type,
        granted,
        policy_version = '2026.YEMEN.MOE.1',
        device_fingerprint,
        metadata = {}
      } = req.body;

      if (!consent_type || typeof granted !== 'boolean') {
        return res.status(400).json({ error: 'consent_type and granted (boolean) are required' });
      }

      const validTypes = ['essential', 'analytics', 'guidance', 'marketing'];
      if (!validTypes.includes(consent_type)) {
        return res.status(400).json({ error: `consent_type must be one of: ${validTypes.join(', ')}` });
      }

      // Extract user id from token or body
      let effectiveUserId: string | null = null;
      const authHeader = req.headers.authorization;
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
          const { data: { user } } = await admin().auth.getUser(token);
          if (user) effectiveUserId = user.id;
        } catch {}
      }
      if (!effectiveUserId && user_id) {
        effectiveUserId = user_id;
      }

      const ipOrDeviceHash = computeDeviceHash(req, device_fingerprint);
      const timestamp = new Date().toISOString();
      const revocationTimestamp = granted ? null : timestamp;

      const record = {
        user_id: effectiveUserId,
        consent_type,
        granted,
        policy_version,
        ip_or_device_hash: ipOrDeviceHash,
        timestamp,
        revocation_timestamp: revocationTimestamp,
        metadata: {
          ...metadata,
          jurisdiction: 'Yemen Ministry of Education (وزارة التربية والتعليم)',
          userAgent: req.headers['user-agent'] || 'unknown',
          recorded_at: timestamp
        }
      };

      const { data, error } = await admin()
        .from('user_consents')
        .insert(record)
        .select()
        .single();

      if (error) {
        console.error('Error recording Yemen consent ledger entry:', error);
        return res.status(500).json({ error: 'Failed to record consent entry', details: error.message });
      }

      return res.status(201).json({
        success: true,
        consent: data
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  });

  /**
   * GET /api/v1/consents
   * Retrieves active consents and audit history for the authenticated user
   */
  app.get('/api/v1/consents', authenticateUser, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;

      const { data, error } = await admin()
        .from('user_consents')
        .select('*')
        .eq('user_id', userId)
        .order('timestamp', { ascending: false });

      if (error) {
        return res.status(500).json({ error: 'Failed to fetch user consents', details: error.message });
      }

      const currentStatus: Record<string, boolean> = {
        essential: true,
        analytics: false,
        guidance: false
      };

      for (const row of data || []) {
        if (currentStatus[row.consent_type] === undefined || currentStatus[row.consent_type] === false) {
          currentStatus[row.consent_type] = row.granted;
        }
      }

      return res.json({
        success: true,
        currentStatus,
        history: data || []
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  });

  // ─────────────────────────────────────────────────────────────
  // 3. Data Subject Access & Account Erasure (No OTP Dependency)
  // ─────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/user/export
   * Generates a portable JSON export of student/teacher data
   */
  app.get('/api/v1/user/export', authenticateUser, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;

      const { data: profile } = await admin()
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      const { data: consents } = await admin()
        .from('user_consents')
        .select('*')
        .eq('user_id', userId)
        .order('timestamp', { ascending: false });

      const { data: memberships } = await admin()
        .from('memberships')
        .select('*, tenants(name, slug)')
        .eq('user_id', userId);

      const exportPayload = {
        educational_entity: 'وزارة التربية والتعليم - الجمهورية اليمنية 🇾🇪 | المدرسة الرقمية الذكية',
        export_timestamp: new Date().toISOString(),
        user_id: userId,
        auth_details: {
          email: req.user.email,
          phone: req.user.phone,
          created_at: req.user.created_at,
          last_sign_in_at: req.user.last_sign_in_at,
          user_metadata: req.user.user_metadata
        },
        profile_data: profile || {},
        memberships: memberships || [],
        privacy_consents_history: consents || []
      };

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="lms_yemen_data_export_${userId}.json"`);
      return res.json(exportPayload);
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to generate personal data export', details: err.message });
    }
  });

  /**
   * DELETE /api/v1/user/account
   * Self-service permanent erasure of account and personal data (No OTP requirement)
   * Verified via:
   * 1. Existing account password, OR
   * 2. Arabic confirmation phrase ("تأكيد الحذف" or "DELETE_MY_ACCOUNT")
   */
  app.delete('/api/v1/user/account', authenticateUser, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;
      const userEmail = req.user.email;
      const { password, confirmation } = req.body;

      let verified = false;

      // 1. Password verification if password is provided
      if (userEmail && password) {
        const { error: signInErr } = await admin().auth.signInWithPassword({
          email: userEmail,
          password
        });
        if (!signInErr) {
          verified = true;
        } else {
          return res.status(403).json({
            error: 'كلمة المرور غير صحيحة. يرجى التأكد وإعادة المحاولة.'
          });
        }
      }

      // 2. Phrase confirmation fallback
      const cleanConfirmation = (confirmation || '').trim();
      if (!verified && (cleanConfirmation === 'DELETE_MY_ACCOUNT' || cleanConfirmation === 'تأكيد الحذف')) {
        verified = true;
      }

      if (!verified) {
        return res.status(400).json({
          error: 'يلزم تأكيد الهوية بإدخال كلمة المرور الحالية أو كتابة عبارة "تأكيد الحذف".'
        });
      }

      // Irreversible PII Anonymization & Cascade Cleanup across user tables
      const nowIso = new Date().toISOString();
      const safeDeleteByUser = async (table: string, col: string = 'user_id') => {
        try {
          await admin().from(table).delete().eq(col, userId);
        } catch {}
      };

      await Promise.all([
        safeDeleteByUser('social_comments', 'user_id'),
        safeDeleteByUser('social_posts', 'user_id'),
        safeDeleteByUser('social_friendships', 'user_id'),
        safeDeleteByUser('social_friendships', 'friend_id'),
        safeDeleteByUser('notes', 'user_id'),
        safeDeleteByUser('notifications', 'user_id'),
        safeDeleteByUser('blocked_users', 'blocker_id'),
        safeDeleteByUser('blocked_users', 'blocked_id'),
      ]);

      await admin()
        .from('profiles')
        .update({
          full_name: 'مستخدم محذوف (Deleted User)',
          username: null,
          phone: null,
          whatsapp: null,
          whatsapp_phone: null,
          address: null,
          custom_id: null,
          avatar_url: null,
          updated_at: nowIso
        })
        .eq('id', userId);

      // Revoke all consent entries in ledger
      await admin()
        .from('user_consents')
        .update({
          granted: false,
          revocation_timestamp: nowIso
        })
        .eq('user_id', userId);

      // Permanently remove from auth.users (invalidates all JWT sessions & refresh tokens immediately)
      await admin().auth.admin.deleteUser(userId);

      return res.json({
        success: true,
        message: 'تم محو الحساب وكافة البيانات الشخصية بصورة نهائية بنجاح.',
        deleted_user_id: userId,
        timestamp: nowIso
      });
    } catch (err: any) {
      console.error('Error during account erasure:', err);
      return res.status(500).json({ error: err.message || 'حدث خطأ أثناء تنفيذ عملية حذف الحساب' });
    }
  });
}
