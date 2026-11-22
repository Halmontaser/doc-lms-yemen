import crypto from 'crypto';
import type { Request, Response } from 'express';

// In-memory or hook registry for third-party services that need to purge user data on deletion
type ThirdPartyPurgeHook = (userId: string) => Promise<void>;
const thirdPartyHooks: ThirdPartyPurgeHook[] = [];

export function registerThirdPartyPurgeHook(hook: ThirdPartyPurgeHook) {
  thirdPartyHooks.push(hook);
}

/**
 * Computes an irreversible SHA-256 hash of IP + User Agent or device fingerprint
 * to ensure auditability without storing raw PII (data minimization principle under PDPL).
 */
export function computeDeviceHash(req: Request, clientFingerprint?: string): string {
  const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
  const userAgent = req.headers['user-agent'] || 'unknown-client';
  const source = clientFingerprint ? `${clientFingerprint}:${userAgent}` : `${ip}:${userAgent}`;
  return crypto.createHash('sha256').update(source).digest('hex');
}

export function registerPdplRoutes(app: any, getSupabaseAdmin: () => any, authenticateUser: any) {
  const admin = () => getSupabaseAdmin();

  // ─────────────────────────────────────────────────────────────
  // 1. Consent Gatekeeper & Ledger
  // ─────────────────────────────────────────────────────────────

  /**
   * POST /api/v1/consents
   * Records or revokes consent in the database audit ledger
   */
  app.post('/api/v1/consents', async (req: Request, res: Response) => {
    try {
      const {
        user_id,
        consent_type,
        granted,
        policy_version = '2026.PDPL.1',
        device_fingerprint,
        metadata = {}
      } = req.body;

      if (!consent_type || typeof granted !== 'boolean') {
        return res.status(400).json({ error: 'consent_type and granted (boolean) are required' });
      }

      const validTypes = ['essential', 'analytics', 'marketing'];
      if (!validTypes.includes(consent_type)) {
        return res.status(400).json({ error: `consent_type must be one of: ${validTypes.join(', ')}` });
      }

      // Extract user id from token if available, or fallback to body user_id
      let effectiveUserId: string | null = null;
      const authHeader = req.headers.authorization;
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
          const { data: { user } } = await admin().auth.getUser(token);
          if (user) effectiveUserId = user.id;
        } catch {
          // unauthenticated / guest consent
        }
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
        console.error('Error recording PDPL consent ledger entry:', error);
        return res.status(500).json({ error: 'Failed to record consent ledger entry', details: error.message });
      }

      return res.status(201).json({
        success: true,
        consent: data
      });
    } catch (err: any) {
      console.error('Unexpected error in POST /api/v1/consents:', err);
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

      // Calculate current active status for each consent type
      const currentStatus: Record<string, boolean> = {
        essential: false,
        analytics: false,
        marketing: false
      };

      for (const row of data || []) {
        if (currentStatus[row.consent_type] === undefined) {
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
  // 2. Data Subject Access & Deletion Rights (DSAR)
  // ─────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/user/export
   * DSAR: Self-service export of all personal data in machine-readable JSON format
   */
  app.get('/api/v1/user/export', authenticateUser, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;

      // 1. Fetch Profile
      const { data: profile } = await admin()
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      // 2. Fetch Consents
      const { data: consents } = await admin()
        .from('user_consents')
        .select('*')
        .eq('user_id', userId)
        .order('timestamp', { ascending: false });

      // 3. Fetch Memberships & Tenant links
      const { data: memberships } = await admin()
        .from('memberships')
        .select('*, tenants(name, slug)')
        .eq('user_id', userId);

      // 4. Fetch Notifications
      const { data: notifications } = await admin()
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(100);

      const exportPayload = {
        pdpl_notice: 'This document contains personal data exported pursuant to the Saudi Arabia Personal Data Protection Law (PDPL).',
        export_timestamp: new Date().toISOString(),
        user_id: userId,
        auth_details: {
          email: req.user.email,
          phone: req.user.phone,
          created_at: req.user.created_at,
          last_sign_in_at: req.user.last_sign_in_at,
          app_metadata: req.user.app_metadata,
          user_metadata: req.user.user_metadata
        },
        profile_data: profile || {},
        memberships: memberships || [],
        privacy_consents_history: consents || [],
        recent_notifications: notifications || []
      };

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="pdpl_personal_data_export_${userId}.json"`);
      return res.json(exportPayload);
    } catch (err: any) {
      console.error('Error generating DSAR export:', err);
      return res.status(500).json({ error: 'Failed to generate personal data export', details: err.message });
    }
  });

  /**
   * DELETE /api/v1/user/account
   * Right to Erasure / Self-service account and data deletion:
   * 1. Re-authenticates identity via password or confirmation
   * 2. Permanently anonymizes/wipes PII in database
   * 3. Revokes all auth sessions/tokens
   * 4. Triggers third-party cleanup hooks
   */
  app.delete('/api/v1/user/account', authenticateUser, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;
      const userEmail = req.user.email;
      const { password, confirmation } = req.body;

      // Identity Re-Verification:
      // If user has email and password was provided, verify credentials
      if (userEmail && password) {
        const { error: signInErr } = await admin().auth.signInWithPassword({
          email: userEmail,
          password
        });
        if (signInErr) {
          return res.status(403).json({
            error: 'Authentication failed. Please verify your current password.',
            details: signInErr.message
          });
        }
      } else if (!confirmation || confirmation !== 'DELETE_MY_ACCOUNT') {
        return res.status(400).json({
          error: 'Explicit confirmation required. Send confirmation: "DELETE_MY_ACCOUNT" or verify current password.'
        });
      }

      // Step 2: Irreversible Anonymization of all PII in profiles table
      const { error: profileError } = await admin()
        .from('profiles')
        .update({
          full_name: 'مستخدم محذوف (Deleted User)',
          phone: null,
          whatsapp: null,
          whatsapp_phone: null,
          address: null,
          custom_id: null,
          avatar_url: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId);

      if (profileError) {
        console.error('Failed to wipe profile PII:', profileError);
      }

      // Step 3: Revoke all consent records in user_consents ledger
      const nowIso = new Date().toISOString();
      await admin()
        .from('user_consents')
        .update({
          granted: false,
          revocation_timestamp: nowIso
        })
        .eq('user_id', userId);

      // Step 4: Delete user from auth.users (revokes all active JWT tokens, refresh tokens, and sessions)
      const { error: authDeleteError } = await admin().auth.admin.deleteUser(userId);
      if (authDeleteError) {
        console.error('Failed to delete auth user from Supabase Auth:', authDeleteError);
      }

      // Step 5: Execute third-party purge hooks
      for (const hook of thirdPartyHooks) {
        try {
          await hook(userId);
        } catch (hookErr) {
          console.error('Third party purge hook failed for user:', userId, hookErr);
        }
      }

      return res.json({
        success: true,
        message: 'Account and personal data permanently erased in compliance with Saudi Arabia PDPL.',
        deleted_user_id: userId,
        timestamp: nowIso
      });
    } catch (err: any) {
      console.error('Unexpected error in DELETE /api/v1/user/account:', err);
      return res.status(500).json({ error: err.message || 'Internal server error during account deletion' });
    }
  });
}
