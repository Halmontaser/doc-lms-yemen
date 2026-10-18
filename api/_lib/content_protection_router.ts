/**
 * Content Protection & Encrypted Offline Unit Downloads — shared Express router.
 * Registered by BOTH server.ts (local dev) and api/index.ts (Vercel serverless).
 */
import {
  isContentProtectionEnabled,
  contentSigningMode,
  signContentToken,
  presignR2Key,
  inferBucketForKey,
  isAllowedContentKey,
  weeklyQuotaForRole,
  licenseTtlDays,
  isoWeekStart,
  clientIp,
  sha256Hex,
  generateContentKey,
  wrapContentKeyForDevice,
  createRateLimiter,
  type R2BucketHint,
} from '../../src/services/contentProtection';

export function registerContentProtectionRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  authenticateUser: any
) {
  const admin = () => getSupabaseAdmin();

  const signLimiter = createRateLimiter({ windowMs: 60_000, max: 300, keyFn: (r) => `sign:${r.user?.id || clientIp(r)}` });
  const licenseLimiter = createRateLimiter({ windowMs: 60_000, max: 10, keyFn: (r) => `lic:${r.user?.id || clientIp(r)}` });

  async function audit(entry: { user_id?: string; device_id?: string; resource_kind: string; resource_id: string; action: string; ip_hash?: string; ua_hash?: string; meta?: any }) {
    try {
      await admin().from('content_access_audit').insert({
        user_id: entry.user_id || null,
        device_id: entry.device_id || null,
        resource_kind: entry.resource_kind,
        resource_id: entry.resource_id,
        action: entry.action,
        ip_hash: entry.ip_hash || null,
        ua_hash: entry.ua_hash || null,
        meta: entry.meta || null,
      });
    } catch (_e) {
      // audit must never break the request path
    }
  }

  async function getRole(userId: string): Promise<string> {
    try {
      const { data } = await admin().from('profiles').select('role').eq('id', userId).maybeSingle();
      return data?.role || 'student';
    } catch {
      return 'student';
    }
  }

  /** True when the user is allowed to download offline content (grace → open). */
  async function canDownload(userId: string, role: string): Promise<boolean> {
    if (process.env.CONTENT_REQUIRE_ENTITLEMENT !== 'true') return true; // launch grace period
    if (['teacher', 'school_admin', 'super_admin', 'admin'].includes(role)) return true;
    try {
      const [sub, prof] = await Promise.all([
        admin().from('subscriptions').select('id').eq('user_id', userId).eq('status', 'active').limit(1).maybeSingle(),
        admin().from('profiles').select('is_pioneer, tenant_id').eq('id', userId).maybeSingle(),
      ]);
      if (sub?.data) return true;
      if (prof?.data?.is_pioneer) return true;
      if (prof?.data?.tenant_id) {
        const { data: tenant } = await admin().from('tenants').select('is_active').eq('id', prof.data.tenant_id).maybeSingle();
        if (tenant?.is_active) return true;
      }
    } catch (_e) {}
    return false;
  }

  // ── 1. Health / config probe ───────────────────────────────────────
  app.get('/api/content/health', (_req: any, res: any) => {
    res.json({ success: true, mode: contentSigningMode(), protection: isContentProtectionEnabled() });
  });

  // ── 2. Register device ─────────────────────────────────────────────
  app.post('/api/content/device/register', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const { device_id, public_key_jwk, platform, label, fingerprint_hash, app_version } = req.body || {};
    if (!device_id || !public_key_jwk) {
      return res.status(400).json({ error: 'device_id and public_key_jwk are required' });
    }
    try {
      const { data, error } = await admin()
        .from('content_devices')
        .upsert(
          {
            user_id: userId,
            device_id: String(device_id),
            public_key_jwk,
            platform: platform || 'web',
            label: label || null,
            fingerprint_hash: fingerprint_hash ? sha256Hex(String(fingerprint_hash)) : null,
            app_version: app_version || null,
            last_seen_at: new Date().toISOString(),
            revoked_at: null,
          },
          { onConflict: 'user_id,device_id' }
        )
        .select('id, device_id, last_seen_at')
        .maybeSingle();

      if (error) throw error;
      await audit({ user_id: userId, device_id: String(device_id), resource_kind: 'device', resource_id: String(device_id), action: 'register' });
      res.json({ success: true, device: data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 3. Mint short-lived content JWT for iframe viewers ─────────────
  app.post('/api/content/access-token', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const { subject_codes, device_id, ttl } = req.body || {};
    try {
      const role = await getRole(userId);
      const { token, expiresAt } = await signContentToken({
        sub: userId,
        role,
        allowedCourses: Array.isArray(subject_codes) ? subject_codes : [],
        deviceId: device_id || undefined,
        ttlSeconds: ttl,
      });
      await audit({ user_id: userId, device_id: device_id || null, resource_kind: 'access-token', resource_id: 'iframe', action: 'sign' });
      res.json({ success: true, token, expiresAt });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 4. Presign curriculum object keys (short TTL) ──────────────────
  app.post('/api/content/sign', authenticateUser, signLimiter, async (req: any, res: any) => {
    const userId = req.user.id;
    const { keys, items, bucket, expiresIn } = req.body || {};

    const requests: { key: string; bucket: R2BucketHint }[] = [];
    if (Array.isArray(items)) {
      for (const it of items) {
        if (it && it.key) requests.push({ key: it.key, bucket: (it.bucket || inferBucketForKey(it.key)) as R2BucketHint });
      }
    } else if (Array.isArray(keys)) {
      for (const k of keys) requests.push({ key: k, bucket: (bucket || inferBucketForKey(k)) as R2BucketHint });
    }

    if (requests.length === 0) {
      return res.status(400).json({ error: 'keys or items are required' });
    }
    if (requests.length > 200) {
      return res.status(400).json({ error: 'too_many_keys', message: 'عدد كبير جداً من المفاتيح' });
    }
    for (const r of requests) {
      if (!isAllowedContentKey(r.key)) {
        return res.status(400).json({ error: 'invalid_key', message: `مفتاح غير مسموح: ${r.key}` });
      }
    }

    try {
      const ttl = Math.min(Number(expiresIn) || 120, 300);
      const urls: Record<string, string> = {};
      for (const r of requests) {
        urls[r.key] = await presignR2Key(r.key, r.bucket, ttl);
      }
      await audit({ user_id: userId, resource_kind: 'sign', resource_id: requests.map((r) => r.key).slice(0, 20).join(','), action: 'sign', meta: { count: requests.length, ttl } });
      res.json({ success: true, urls, expiresIn: ttl });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 5. Request a unit download license (quota + entitlement + wrap) ─
  app.post('/api/units/download-license', authenticateUser, licenseLimiter, async (req: any, res: any) => {
    const userId = req.user.id;
    const { module_id, unit_code, course_id, academic_year, device_id } = req.body || {};
    if (!unit_code) return res.status(400).json({ error: 'unit_code is required' });
    if (!device_id) return res.status(400).json({ error: 'device_id is required (register the device first)' });

    try {
      const role = await getRole(userId);
      if (!(await canDownload(userId, role))) {
        return res.status(403).json({ error: 'entitlement_required', message: 'يتطلب هذا المحتوى اشتراكاً أو نقاطاً' });
      }

      // Resolve device + its public key
      const { data: deviceRow } = await admin()
        .from('content_devices')
        .select('id, public_key_jwk, revoked_at')
        .eq('user_id', userId)
        .eq('device_id', String(device_id))
        .maybeSingle();

      if (!deviceRow) {
        return res.status(404).json({ error: 'device_not_registered', message: 'سجّل الجهاز أولاً' });
      }
      if (deviceRow.revoked_at) {
        return res.status(403).json({ error: 'device_revoked', message: 'تم تعطيل هذا الجهاز' });
      }

      // Idempotency: same unit on same device → return existing active license.
      const { data: existing } = await admin()
        .from('unit_download_licenses')
        .select('*')
        .eq('user_id', userId)
        .eq('device_id', deviceRow.id)
        .eq('unit_code', String(unit_code))
        .eq('status', 'active')
        .maybeSingle();

      if (existing) {
        return res.json({ success: true, license: existing, reissued: false });
      }

      // Weekly quota (authoritative, atomic). Teachers/admins are unlimited.
      const quotaMax = weeklyQuotaForRole(role);
      const weekStart = isoWeekStart();
      if (quotaMax < 1_000_000) {
        const { data: allowed } = await admin()
          .rpc('content_try_consume_download_quota', { p_user_id: userId, p_week_start: weekStart, p_max: quotaMax });
        if (allowed === false) {
          return res.status(429).json({
            error: 'weekly_quota_exceeded',
            message: 'لا يمكنك تنزيل أكثر من وحدة واحدة في الأسبوع',
            week_start: weekStart,
            max: quotaMax,
          });
        }
      }

      // Mint content key and wrap it to this device's public key.
      const { key: contentKey, kid } = generateContentKey();
      const wrapInfo = 'lms-yemen/unit-content-key/v1';
      const wrapped = wrapContentKeyForDevice(contentKey, deviceRow.public_key_jwk, kid, wrapInfo);

      const expiresAt = new Date(Date.now() + licenseTtlDays() * 86_400_000).toISOString();
      const { data: license, error } = await admin()
        .from('unit_download_licenses')
        .insert({
          user_id: userId,
          device_id: deviceRow.id,
          course_id: course_id || null,
          module_id: module_id || null,
          academic_year: academic_year || null,
          unit_code: String(unit_code),
          content_key_kid: kid,
          epk_jwk: wrapped.epk,
          wrapped_key: wrapped.wrappedKey,
          wrap_iv: wrapped.wrapIv,
          wrap_info: wrapInfo,
          status: 'active',
          expires_at: expiresAt,
        })
        .select('*')
        .maybeSingle();

      if (error) throw error;

      await audit({ user_id: userId, device_id: String(device_id), resource_kind: 'license', resource_id: String(unit_code), action: 'download', meta: { week_start: weekStart } });

      res.json({
        success: true,
        license,
        quota: { week_start: weekStart, max: quotaMax, consumed: 1 },
        grace: process.env.CONTENT_REQUIRE_ENTITLEMENT !== 'true',
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 6. Revalidate a license (periodic online check) ─────────────────
  app.post('/api/units/license/:id/revalidate', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const { id } = req.params;
    const { device_id } = req.body || {};
    try {
      const { data: license } = await admin()
        .from('unit_download_licenses')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();

      if (!license) return res.status(404).json({ error: 'license_not_found' });
      if (license.status === 'revoked') return res.json({ success: false, valid: false, reason: 'revoked' });

      const role = await getRole(userId);
      if (!(await canDownload(userId, role))) {
        await admin().from('unit_download_licenses').update({ status: 'expired' }).eq('id', id);
        return res.json({ success: false, valid: false, reason: 'entitlement_required' });
      }

      const expiresAt = new Date(Date.now() + licenseTtlDays() * 86_400_000).toISOString();
      await admin()
        .from('unit_download_licenses')
        .update({ status: 'active', revalidated_at: new Date().toISOString(), expires_at: expiresAt })
        .eq('id', id);

      await audit({ user_id: userId, device_id: device_id || null, resource_kind: 'license', resource_id: String(license.unit_code), action: 'revalidate' });
      res.json({ success: true, valid: true, expiresAt });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 7. Revoke a license ─────────────────────────────────────────────
  app.post('/api/units/license/:id/revoke', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const { id } = req.params;
    try {
      const { data: license } = await admin()
        .from('unit_download_licenses')
        .select('id, unit_code')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();
      if (!license) return res.status(404).json({ error: 'license_not_found' });

      await admin().from('unit_download_licenses').update({ status: 'revoked', revoked_at: new Date().toISOString() }).eq('id', id);
      await audit({ user_id: userId, resource_kind: 'license', resource_id: String(license.unit_code), action: 'revoke' });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 8. List my licenses ─────────────────────────────────────────────
  app.get('/api/units/my-licenses', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    try {
      const { data, error } = await admin()
        .from('unit_download_licenses')
        .select('id, unit_code, module_id, course_id, academic_year, status, issued_at, expires_at, device_id')
        .eq('user_id', userId)
        .order('issued_at', { ascending: false });
      if (error) throw error;
      res.json({ success: true, licenses: data || [] });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
}
